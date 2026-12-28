// @vitest-environment node

/**
 * @file Verifies that Safari artifact validation rejects each broken bundle contract.
 */

import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
    SAFARI_SIGNING,
    validateSafariArtifact,
    type SafariArtifactExpectation,
} from '../../../scripts/safari/artifact';
import {
    APPLE_TEAM_IDENTIFIER,
    SAFARI_APP_BUNDLE_IDENTIFIER,
    SAFARI_APP_CATEGORY,
    SAFARI_APP_LOCALIZATIONS,
    SAFARI_APP_STRING_TABLES,
    SAFARI_EXTENSION_BUNDLE_IDENTIFIER,
    SAFARI_EXTENSION_RELATIVE_PATH,
} from '../../../scripts/safari/config';

import type { BundleInspector, BundleSigner } from '../../../scripts/safari/bundle-inspector';

const APP = '/build/No More Ago.app';
const EXTENSION = path.join(APP, SAFARI_EXTENSION_RELATIVE_PATH);
const RESOURCES = path.join(EXTENSION, 'Contents/Resources');
const MANIFEST = path.join(RESOURCES, 'manifest.json');
const APP_EXECUTABLE = path.join(APP, 'Contents/MacOS/No More Ago');
const EXTENSION_EXECUTABLE = path.join(EXTENSION, 'Contents/MacOS/No More Ago Extension');

/**
 * In-memory description of a built app; a test breaks one part of it.
 */
interface FakeApp {
    /**
     * Files and directories that exist.
     */
    readonly files: Set<string>;

    /**
     * Text files by path.
     */
    readonly text: Record<string, string>;

    /**
     * Info.plist values by bundle path.
     */
    readonly info: Record<string, Record<string, string>>;

    /**
     * Architecture slices by executable path.
     */
    readonly architectures: Record<string, string[]>;

    /**
     * Bundles whose signature fails verification.
     */
    readonly brokenSignatures: Set<string>;

    /**
     * Entitlements by bundle path.
     */
    readonly entitlements: Record<string, Record<string, unknown>>;

    /**
     * Signers by bundle path.
     */
    readonly signers: Record<string, BundleSigner>;
}

/**
 * Describes a correct universal Mac App Store build of version 1.2.3, build 57.1.
 *
 * @returns - Fresh description that a test may mutate.
 */
function appStoreApp(): FakeApp {
    const signer: BundleSigner = {
        team: APPLE_TEAM_IDENTIFIER,
        authorities: ['Apple Distribution: Fixture (FIXTURE)', 'Apple Worldwide Developer Relations'],
    };
    const info = (identifier: string, executable: string): Record<string, string> => {
        return {
            CFBundleIdentifier: identifier,
            CFBundleShortVersionString: '1.2.3',
            CFBundleVersion: '57.1',
            CFBundleExecutable: executable,
            ITSAppUsesNonExemptEncryption: 'false',
            LSApplicationCategoryType: SAFARI_APP_CATEGORY,
        };
    };
    const entitlements = (identifier: string): Record<string, unknown> => {
        return {
            'com.apple.security.app-sandbox': true,
            'com.apple.application-identifier': `${APPLE_TEAM_IDENTIFIER}.${identifier}`,
        };
    };
    return {
        files: new Set([
            APP,
            EXTENSION,
            MANIFEST,
            path.join(APP, 'Contents/Resources/AppIcon.icns'),
            path.join(APP, 'Contents/Resources/PrivacyInfo.xcprivacy'),
            ...SAFARI_APP_LOCALIZATIONS.flatMap((localization) => {
                return SAFARI_APP_STRING_TABLES.map((table) => {
                    return path.join(APP, 'Contents/Resources', `${localization}.lproj`, table);
                });
            }),
            path.join(RESOURCES, 'PrivacyInfo.xcprivacy'),
            path.join(RESOURCES, 'background.js'),
            path.join(APP, 'Contents/embedded.provisionprofile'),
            path.join(EXTENSION, 'Contents/embedded.provisionprofile'),
        ]),
        text: {
            [MANIFEST]: JSON.stringify({ version: '1.2.3', background: { service_worker: 'background.js' } }),
        },
        info: {
            [APP]: info(SAFARI_APP_BUNDLE_IDENTIFIER, 'No More Ago'),
            [EXTENSION]: info(SAFARI_EXTENSION_BUNDLE_IDENTIFIER, 'No More Ago Extension'),
        },
        architectures: {
            [APP_EXECUTABLE]: ['x86_64', 'arm64'],
            [EXTENSION_EXECUTABLE]: ['x86_64', 'arm64'],
        },
        brokenSignatures: new Set(),
        entitlements: {
            [APP]: entitlements(SAFARI_APP_BUNDLE_IDENTIFIER),
            [EXTENSION]: entitlements(SAFARI_EXTENSION_BUNDLE_IDENTIFIER),
        },
        signers: { [APP]: signer, [EXTENSION]: signer },
    };
}

/**
 * Exposes a described app through the inspector the validation reads.
 *
 * @param app - Described app.
 *
 * @returns - Inspector over the description.
 */
function inspectorOf(app: FakeApp): BundleInspector {
    return {
        exists: (target) => app.files.has(target),
        readText: (file) => app.text[file] ?? '',
        readInfoValue: (bundlePath, key) => app.info[bundlePath]?.[key] ?? '',
        readArchitectures: (executable) => [...app.architectures[executable] ?? []],
        verifySignature: (target) => {
            if (app.brokenSignatures.has(target)) {
                throw new Error(`invalid signature: ${target}`);
            }
        },
        readEntitlements: (target) => app.entitlements[target] ?? {},
        readSigner: (target) => app.signers[target] ?? { team: '', authorities: [] },
    };
}

const APP_STORE: SafariArtifactExpectation = {
    appPath: APP,
    version: '1.2.3',
    buildNumber: '57.1',
    universal: true,
    signing: SAFARI_SIGNING.APP_STORE,
};

/**
 * Validates a described app.
 *
 * @param app - Described app.
 * @param expectation - Validation profile; the Mac App Store profile by default.
 */
function validate(app: FakeApp, expectation: SafariArtifactExpectation = APP_STORE): void {
    validateSafariArtifact(expectation, inspectorOf(app));
}

describe('Safari artifact validation', () => {
    it('accepts a correct Mac App Store build', () => {
        expect(() => {
            validate(appStoreApp());
        }).not.toThrow();
    });

    it.each<[string, (app: FakeApp) => void, string]>([
        ['a missing extension bundle', (app) => app.files.delete(EXTENSION), 'Missing Safari artifact'],
        ['a missing manifest', (app) => app.files.delete(MANIFEST), 'Missing Safari artifact'],
        [
            'a missing localized menu',
            (app) => app.files.delete(path.join(APP, 'Contents/Resources/zh-Hant.lproj/Main.strings')),
            'Missing Safari artifact',
        ],
        [
            'missing localized window text',
            (app) => app.files.delete(path.join(APP, 'Contents/Resources/pt-BR.lproj/Localizable.strings')),
            'Missing Safari artifact',
        ],
        [
            'a missing privacy manifest',
            (app) => app.files.delete(path.join(RESOURCES, 'PrivacyInfo.xcprivacy')),
            'Missing Safari artifact',
        ],
        [
            'a foreign app identifier',
            (app) => Object.assign(app.info[APP] ?? {}, { CFBundleIdentifier: 'com.example.app' }),
            'bundle identifiers',
        ],
        [
            'a foreign extension identifier',
            (app) => Object.assign(app.info[EXTENSION] ?? {}, { CFBundleIdentifier: 'com.example.app.Extension' }),
            'bundle identifiers',
        ],
        [
            'an extension left at the project placeholder version',
            (app) => Object.assign(app.info[EXTENSION] ?? {}, { CFBundleShortVersionString: '0.0.0' }),
            'version must be 1.2.3',
        ],
        [
            'missing export-compliance metadata',
            (app) => Object.assign(app.info[APP] ?? {}, { ITSAppUsesNonExemptEncryption: '' }),
            'export-compliance',
        ],
        [
            'an extension with another build number',
            (app) => Object.assign(app.info[EXTENSION] ?? {}, { CFBundleVersion: '57.2' }),
            'build number',
        ],
        [
            'a build number other than the requested one',
            (app) => {
                Object.assign(app.info[APP] ?? {}, { CFBundleVersion: '56.1' });
                Object.assign(app.info[EXTENSION] ?? {}, { CFBundleVersion: '56.1' });
            },
            'build number',
        ],
        [
            'another store category',
            (app) => Object.assign(app.info[APP] ?? {}, { LSApplicationCategoryType: 'public.app-category.utilities' }),
            'category',
        ],
        [
            'a manifest from another version',
            (app) => Object.assign(app.text, {
                [MANIFEST]: JSON.stringify({ version: '1.2.2', background: { service_worker: 'background.js' } }),
            }),
            'service-worker build',
        ],
        [
            'a manifest without a service worker',
            (app) => Object.assign(app.text, {
                [MANIFEST]: JSON.stringify({ version: '1.2.3', background: { scripts: ['background.js'] } }),
            }),
            'service-worker build',
        ],
        [
            'a service worker that was not copied',
            (app) => app.files.delete(path.join(RESOURCES, 'background.js')),
            'Missing Safari artifact',
        ],
        [
            'an Apple Silicon-only extension',
            (app) => Object.assign(app.architectures, { [EXTENSION_EXECUTABLE]: ['arm64'] }),
            'not universal',
        ],
        ['a broken signature', (app) => app.brokenSignatures.add(APP), 'invalid signature'],
        [
            'an extension outside the sandbox',
            (app) => Object.assign(app.entitlements[EXTENSION] ?? {}, { 'com.apple.security.app-sandbox': false }),
            'not sandboxed',
        ],
        [
            'another team',
            (app) => Object.assign(app.signers, {
                [APP]: { team: 'OTHERTEAM1', authorities: ['Apple Distribution: Other (OTHERTEAM1)'] },
            }),
            'not signed by Apple Distribution',
        ],
        [
            'a development certificate',
            (app) => Object.assign(app.signers, {
                [EXTENSION]: { team: APPLE_TEAM_IDENTIFIER, authorities: ['Apple Development: Fixture (FIXTURE)'] },
            }),
            'not signed by Apple Distribution',
        ],
        [
            'a profile for another application identifier',
            (app) => Object.assign(app.entitlements[APP] ?? {}, {
                'com.apple.application-identifier': `${APPLE_TEAM_IDENTIFIER}.com.example.app`,
            }),
            'not signed for',
        ],
        [
            'a missing embedded profile',
            (app) => app.files.delete(path.join(EXTENSION, 'Contents/embedded.provisionprofile')),
            'Missing Safari artifact',
        ],
    ])('rejects %s', (_name, breakApp, reason) => {
        const app = appStoreApp();
        breakApp(app);
        expect(() => {
            validate(app);
        }).toThrow(reason);
    });

    it('checks an ad-hoc local build for a valid sandboxed signature but not for the Apple team', () => {
        const local = appStoreApp();
        Object.assign(local.signers, {
            [APP]: { team: '', authorities: [] },
            [EXTENSION]: { team: '', authorities: [] },
        });
        Object.assign(local.architectures, { [APP_EXECUTABLE]: ['arm64'], [EXTENSION_EXECUTABLE]: ['arm64'] });
        const profile: SafariArtifactExpectation = {
            appPath: APP,
            version: '1.2.3',
            universal: false,
            signing: SAFARI_SIGNING.AD_HOC,
        };
        expect(() => {
            validate(local, profile);
        }).not.toThrow();

        local.brokenSignatures.add(EXTENSION);
        expect(() => {
            validate(local, profile);
        }).toThrow('invalid signature');
    });

    it('checks no signature on an unsigned archive but still requires both architectures', () => {
        const unsigned = appStoreApp();
        unsigned.brokenSignatures.add(APP);
        const profile: SafariArtifactExpectation = { ...APP_STORE, signing: SAFARI_SIGNING.NONE };
        expect(() => {
            validate(unsigned, profile);
        }).not.toThrow();

        Object.assign(unsigned.architectures, { [APP_EXECUTABLE]: ['x86_64'] });
        expect(() => {
            validate(unsigned, profile);
        }).toThrow('not universal');
    });
});
