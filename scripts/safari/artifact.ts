/**
 * @file Validates a built Safari containing app against the metadata Apple and Safari read.
 */

import path from 'node:path';

import { MANIFEST_FILE } from '../../src/shared/extension-files.ts';

import { macBundleInspector, type BundleInspector } from './bundle-inspector.ts';
import {
    APPLE_TEAM_IDENTIFIER,
    APP_STORE_ARCHITECTURES,
    APP_STORE_SIGNING_IDENTITY,
    SAFARI_APP_BUNDLE_IDENTIFIER,
    SAFARI_APP_CATEGORY,
    SAFARI_APP_LOCALIZATIONS,
    SAFARI_APP_STRING_TABLES,
    SAFARI_EXTENSION_BUNDLE_IDENTIFIER,
    SAFARI_EXTENSION_RELATIVE_PATH,
} from './config.ts';

/**
 * How a Safari artifact is expected to be signed.
 */
export const SAFARI_SIGNING = {
    /**
     * Unsigned archive built without Apple credentials; no signature is checked.
     */
    NONE: 'none',

    /**
     * Local build signed to run on this Mac; signatures and sandboxing are checked.
     */
    AD_HOC: 'ad-hoc',

    /**
     * Mac App Store build; the Apple team, its identifiers, and its profiles are checked as well.
     */
    APP_STORE: 'app-store',
} as const;

/**
 * Signing profile of one Safari artifact.
 */
export type SafariSigning = (typeof SAFARI_SIGNING)[keyof typeof SAFARI_SIGNING];

/**
 * Validation profile for one Safari artifact.
 */
export interface SafariArtifactExpectation {
    /**
     * Containing-app bundle to inspect.
     */
    readonly appPath: string;

    /**
     * Product version both bundles and the embedded manifest must carry.
     */
    readonly version: string;

    /**
     * Build number both bundles must carry, when the caller chose one.
     */
    readonly buildNumber?: string | undefined;

    /**
     * Whether every executable must contain both Apple Silicon and Intel slices.
     */
    readonly universal: boolean;

    /**
     * Signature the artifact must carry.
     */
    readonly signing: SafariSigning;
}

/**
 * Validates signatures, sandboxing, and, for the App Store, the team identity of both bundles.
 *
 * @param appPath - Containing app.
 * @param extensionPath - Embedded extension.
 * @param signing - Expected signature; never `none`.
 * @param inspector - Access to the built bundles.
 *
 * @throws If a signature or entitlement does not match the product contract.
 */
function validateSignatures(
    appPath: string,
    extensionPath: string,
    signing: SafariSigning,
    inspector: BundleInspector,
): void {
    for (const [target, bundleIdentifier] of [
        [extensionPath, SAFARI_EXTENSION_BUNDLE_IDENTIFIER],
        [appPath, SAFARI_APP_BUNDLE_IDENTIFIER],
    ] as const) {
        inspector.verifySignature(target);
        const entitlements = inspector.readEntitlements(target);
        if (entitlements['com.apple.security.app-sandbox'] !== true) {
            throw new Error(`Safari bundle is not sandboxed: ${target}`);
        }
        if (signing === SAFARI_SIGNING.APP_STORE) {
            const signer = inspector.readSigner(target);
            if (signer.team !== APPLE_TEAM_IDENTIFIER
                || !signer.authorities.some((name) => name.startsWith(`${APP_STORE_SIGNING_IDENTITY}:`))) {
                throw new Error(
                    `Safari bundle is not signed by ${APP_STORE_SIGNING_IDENTITY} for team `
                    + `${APPLE_TEAM_IDENTIFIER}: ${target}`,
                );
            }
            const applicationIdentifier = `${APPLE_TEAM_IDENTIFIER}.${bundleIdentifier}`;
            if (entitlements['com.apple.application-identifier'] !== applicationIdentifier) {
                throw new Error(`Safari bundle is not signed for ${applicationIdentifier}`);
            }
            const profilePath = path.join(target, 'Contents/embedded.provisionprofile');
            if (!inspector.exists(profilePath)) {
                throw new Error(`Missing Safari artifact: ${profilePath}`);
            }
        }
    }
}

/**
 * Validates the layout, Apple metadata, embedded manifest, and signatures of a Safari app.
 *
 * @param expectation - Artifact and validation profile.
 * @param inspector - Access to the built bundles; the macOS tools by default.
 *
 * @throws If any checked artifact contract is violated.
 */
export function validateSafariArtifact(
    expectation: SafariArtifactExpectation,
    inspector: BundleInspector = macBundleInspector,
): void {
    const { appPath, version } = expectation;
    const extensionPath = path.join(appPath, SAFARI_EXTENSION_RELATIVE_PATH);
    const resourcesPath = path.join(extensionPath, 'Contents/Resources');
    const manifestPath = path.join(resourcesPath, MANIFEST_FILE);
    for (const required of [
        appPath,
        extensionPath,
        manifestPath,
        path.join(appPath, 'Contents/Resources/AppIcon.icns'),
        path.join(appPath, 'Contents/Resources/PrivacyInfo.xcprivacy'),
        path.join(resourcesPath, 'PrivacyInfo.xcprivacy'),
        ...SAFARI_APP_LOCALIZATIONS.flatMap((localization) => {
            return SAFARI_APP_STRING_TABLES.map((table) => {
                return path.join(appPath, 'Contents/Resources', `${localization}.lproj`, table);
            });
        }),
    ]) {
        if (!inspector.exists(required)) {
            throw new Error(`Missing Safari artifact: ${required}`);
        }
    }

    if (inspector.readInfoValue(appPath, 'CFBundleIdentifier') !== SAFARI_APP_BUNDLE_IDENTIFIER
        || inspector.readInfoValue(extensionPath, 'CFBundleIdentifier') !== SAFARI_EXTENSION_BUNDLE_IDENTIFIER) {
        throw new Error('Unexpected Safari bundle identifiers');
    }
    for (const bundle of [appPath, extensionPath]) {
        if (inspector.readInfoValue(bundle, 'CFBundleShortVersionString') !== version) {
            throw new Error(`Safari bundle version must be ${version}: ${bundle}`);
        }
        if (inspector.readInfoValue(bundle, 'ITSAppUsesNonExemptEncryption') !== 'false') {
            throw new Error(`Safari export-compliance metadata is missing: ${bundle}`);
        }
    }
    const buildNumber = inspector.readInfoValue(appPath, 'CFBundleVersion');
    if (inspector.readInfoValue(extensionPath, 'CFBundleVersion') !== buildNumber
        || (expectation.buildNumber !== undefined && buildNumber !== expectation.buildNumber)) {
        throw new Error('Safari app and extension must carry the expected build number');
    }
    if (inspector.readInfoValue(appPath, 'LSApplicationCategoryType') !== SAFARI_APP_CATEGORY) {
        throw new Error(`Safari containing app must use the ${SAFARI_APP_CATEGORY} category`);
    }

    const manifest = JSON.parse(inspector.readText(manifestPath)) as {
        readonly version: string;
        readonly background: { readonly service_worker?: string };
    };
    if (manifest.version !== version || !manifest.background.service_worker) {
        throw new Error('Embedded Safari manifest must be the current service-worker build');
    }
    const serviceWorkerPath = path.join(resourcesPath, manifest.background.service_worker);
    if (!inspector.exists(serviceWorkerPath)) {
        throw new Error(`Missing Safari artifact: ${serviceWorkerPath}`);
    }

    if (expectation.universal) {
        for (const bundle of [appPath, extensionPath]) {
            const executable = path.join(
                bundle,
                'Contents/MacOS',
                inspector.readInfoValue(bundle, 'CFBundleExecutable'),
            );
            const architectures = inspector.readArchitectures(executable).sort();
            if (architectures.join(' ') !== APP_STORE_ARCHITECTURES.join(' ')) {
                throw new Error(`Mac App Store executable is not universal: ${executable}`);
            }
        }
    }
    if (expectation.signing !== SAFARI_SIGNING.NONE) {
        validateSignatures(appPath, extensionPath, expectation.signing, inspector);
    }
}
