/**
 * @file Shared paths, Apple identifiers, and process helpers for the Safari containing app.
 */

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { UI_LOCALES, type UiLocaleCode } from '../../src/shared/i18n/locales.ts';
import { BROWSER, type BuildMode } from '../build/contracts.ts';

/**
 * Repository root.
 */
export const ROOT_PATH = path.join(import.meta.dirname, '../..');

/**
 * Xcode project of the macOS containing app and its Safari Web Extension.
 */
export const SAFARI_PROJECT_PATH = path.join(ROOT_PATH, 'safari/macos/No More Ago/No More Ago.xcodeproj');

/**
 * Xcode scheme that builds the containing app together with the embedded extension.
 */
export const SAFARI_SCHEME = 'No More Ago';

/**
 * Root of every generated Safari output: derived data, apps, and archives.
 */
export const SAFARI_OUTPUT_PATH = path.join(ROOT_PATH, 'dist/safari');

/**
 * Xcode archive produced for Mac App Store upload.
 */
export const SAFARI_ARCHIVE_PATH = path.join(SAFARI_OUTPUT_PATH, 'store/No More Ago.xcarchive');

/**
 * Containing-app bundle name inside build products and archives.
 */
export const SAFARI_APP_NAME = 'No More Ago.app';

/**
 * Containing app inside the Xcode archive.
 */
export const SAFARI_ARCHIVE_APP_PATH = path.join(SAFARI_ARCHIVE_PATH, 'Products/Applications', SAFARI_APP_NAME);

/**
 * Extension bundle path relative to the containing app.
 */
export const SAFARI_EXTENSION_RELATIVE_PATH = 'Contents/PlugIns/No More Ago Extension.appex';

/**
 * Bundle identifier of the containing app and its App Store record.
 */
export const SAFARI_APP_BUNDLE_IDENTIFIER = 'dev.maximtop.no-more-ago.safari';

/**
 * Bundle identifier of the embedded Safari Web Extension.
 */
export const SAFARI_EXTENSION_BUNDLE_IDENTIFIER = 'dev.maximtop.no-more-ago.safari.Extension';

/**
 * Mac App Store category of the containing app.
 */
export const SAFARI_APP_CATEGORY = 'public.app-category.productivity';

/**
 * Apple Developer team that owns both bundle identifiers and signs the App Store build.
 */
export const APPLE_TEAM_IDENTIFIER = 'WF967PV46P';

/**
 * Certificate that signs both bundles for the Mac App Store.
 */
export const APP_STORE_SIGNING_IDENTITY = 'Apple Distribution';

/**
 * Certificate that signs the installer package uploaded to App Store Connect.
 */
export const APP_STORE_INSTALLER_IDENTITY = '3rd Party Mac Developer Installer';

/**
 * Architectures every Mac App Store executable must contain, in `lipo` order.
 */
export const APP_STORE_ARCHITECTURES = ['arm64', 'x86_64'] as const;

/**
 * Apple localization codes for the extension UI locales whose `_locales` code is not the Apple code
 * with an underscore in place of the hyphen.
 */
const APPLE_LOCALIZATION_OVERRIDES: Partial<Record<UiLocaleCode, string>> = {
    zh_CN: 'zh-Hans',
    zh_TW: 'zh-Hant',
};

/**
 * Localizations of the containing app, one per extension UI locale, named as Apple names its
 * `.lproj` folders.
 */
export const SAFARI_APP_LOCALIZATIONS: readonly string[] = UI_LOCALES.map(({ code }) => {
    return APPLE_LOCALIZATION_OVERRIDES[code] ?? code.replace('_', '-');
});

/**
 * String tables every containing-app localization must ship: the window text and the main menu.
 */
export const SAFARI_APP_STRING_TABLES = ['Localizable.strings', 'Main.strings'] as const;

/**
 * Name of the Mac App Store provisioning profile for the containing app. The Release
 * configuration of the Xcode project names the same profile in `PROVISIONING_PROFILE_SPECIFIER`.
 */
export const SAFARI_APP_STORE_APP_PROFILE = 'No More Ago Mac App Store';

/**
 * Name of the Mac App Store provisioning profile for the extension. The Release configuration
 * of the Xcode project names the same profile in `PROVISIONING_PROFILE_SPECIFIER`.
 */
export const SAFARI_APP_STORE_EXTENSION_PROFILE = 'No More Ago Safari Extension Mac App Store';

/**
 * Locates the unpacked Safari WebExtension that the Xcode project copies into the extension.
 *
 * @param mode - Build mode whose output is wanted.
 *
 * @returns - Directory written by `pnpm <mode> safari`.
 */
export function webExtensionPath(mode: BuildMode): string {
    return path.join(ROOT_PATH, 'dist', mode, BROWSER.SAFARI);
}

/**
 * Reads the public product version from package.json.
 *
 * @returns - Three-component product version accepted by Apple bundle metadata.
 *
 * @throws If package.json does not contain an `X.Y.Z` version.
 */
export function readPackageVersion(): string {
    const metadata = JSON.parse(readFileSync(path.join(ROOT_PATH, 'package.json'), 'utf8')) as {
        readonly version: string;
    };
    if (!/^\d+\.\d+\.\d+$/u.test(metadata.version)) {
        throw new Error('package.json must contain an X.Y.Z version');
    }
    return metadata.version;
}

/**
 * Validates an Apple bundle build number.
 *
 * @param value - Candidate build number.
 *
 * @returns - The build number: one to three integer components within Apple's digit limits.
 *
 * @throws If Apple bundle metadata would not accept the value.
 */
export function validateBuildNumber(value: string): string {
    if (!/^[1-9]\d*(?:\.\d+){0,2}$/u.test(value)) {
        throw new Error('SAFARI_BUILD_NUMBER must contain one to three integer components and start above zero');
    }
    const [major = 0, minor = 0, patch = 0] = value.split('.').map(Number);
    if (major > 9999 || minor > 99 || patch > 99) {
        throw new Error('SAFARI_BUILD_NUMBER components exceed Apple limits of four, two, and two digits');
    }
    return value;
}

/**
 * Reads the build number chosen for the current archive or upload.
 *
 * @param env - Environment that may carry `SAFARI_BUILD_NUMBER`.
 * @param fallback - Build number used when `SAFARI_BUILD_NUMBER` is unset, if any.
 *
 * @returns - Validated build number, or `undefined` when neither value is present.
 *
 * @throws If the chosen build number is malformed.
 */
export function readBuildNumber(env: NodeJS.ProcessEnv, fallback?: string): string | undefined {
    const value = env.SAFARI_BUILD_NUMBER ?? fallback;
    return value === undefined ? undefined : validateBuildNumber(value);
}

/**
 * Parses the boolean flags one Safari command accepts.
 *
 * @param args - Command-line arguments after the script name.
 * @param flags - Flag names the command accepts, without the leading dashes.
 *
 * @returns - Whether each accepted flag was passed.
 *
 * @throws If any other option or a positional argument was passed.
 */
export function parseFlags<Flag extends string>(
    args: readonly string[],
    flags: readonly Flag[],
): Record<Flag, boolean> {
    const { values } = parseArgs({
        args: [...args],
        options: Object.fromEntries(flags.map((flag) => [flag, { type: 'boolean' as const }])),
        strict: true,
        allowPositionals: false,
    });
    return Object.fromEntries(flags.map((flag) => [flag, values[flag] === true])) as Record<Flag, boolean>;
}

/**
 * Runs one fixed build tool without a shell and streams its output.
 *
 * @param command - Executable name.
 * @param args - Closed argument list chosen by the calling script.
 *
 * @throws If the tool cannot start or exits with a non-zero status.
 */
export function run(command: string, args: readonly string[]): void {
    process.stdout.write(`$ ${command} ${args.join(' ')}\n`);
    try {
        execFileSync(command, args, { cwd: ROOT_PATH, stdio: 'inherit' });
    } catch {
        // The tool has already printed its own diagnostics; Node's error object adds only noise.
        throw new Error(`${command} failed`);
    }
}

/**
 * Builds the optional App Store Connect API-key arguments for xcodebuild.
 *
 * @param env - Environment that may carry the three API-key variables.
 *
 * @returns - No arguments for a signed-in Xcode account, or the complete API-key arguments.
 *
 * @throws If only part of the API-key environment is configured.
 */
export function appStoreConnectAuthenticationArgs(env: NodeJS.ProcessEnv): string[] {
    const {
        APP_STORE_CONNECT_API_KEY_PATH: keyPath,
        APP_STORE_CONNECT_API_KEY_ID: keyId,
        APP_STORE_CONNECT_API_ISSUER_ID: issuerId,
    } = env;
    if (!keyPath && !keyId && !issuerId) {
        return [];
    }
    if (!keyPath || !keyId || !issuerId) {
        throw new Error(
            'APP_STORE_CONNECT_API_KEY_PATH, APP_STORE_CONNECT_API_KEY_ID, and '
            + 'APP_STORE_CONNECT_API_ISSUER_ID must be configured together',
        );
    }
    return [
        '-authenticationKeyPath',
        keyPath,
        '-authenticationKeyID',
        keyId,
        '-authenticationKeyIssuerID',
        issuerId,
    ];
}

/**
 * Runs one Safari command and reports a failure as a single line instead of a stack trace.
 *
 * @param command - Body of the command.
 */
export function runCommand(command: () => void): void {
    try {
        command();
    } catch (error) {
        console.error(error instanceof Error ? error.message : error);
        process.exitCode = 1;
    }
}
