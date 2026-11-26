/**
 * @file Builds and validates a universal Xcode archive for the Mac App Store.
 */

import { existsSync, rmSync } from 'node:fs';
import path from 'node:path';

import { MANIFEST_FILE } from '../../src/shared/extension-files.ts';
import { BROWSER, BUILD_MODE } from '../build/contracts.ts';

import { SAFARI_SIGNING, validateSafariArtifact } from './artifact.ts';
import {
    APP_STORE_ARCHITECTURES,
    SAFARI_ARCHIVE_APP_PATH,
    SAFARI_ARCHIVE_PATH,
    SAFARI_OUTPUT_PATH,
    SAFARI_PROJECT_PATH,
    SAFARI_SCHEME,
    appStoreConnectAuthenticationArgs,
    parseFlags,
    readBuildNumber,
    readPackageVersion,
    run,
    runCommand,
    webExtensionPath,
} from './config.ts';

/**
 * Builds and validates an archive without Apple signing.
 */
const UNSIGNED_FLAG = 'unsigned';

/**
 * Archives the `pnpm release safari` output that is already on disk instead of rebuilding it,
 * so a workflow can finish every build that runs project code before it loads credentials.
 */
const REUSE_WEB_EXTENSION_FLAG = 'reuse-web-extension';

runCommand(() => {
    const flags = parseFlags(process.argv.slice(2), [UNSIGNED_FLAG, REUSE_WEB_EXTENSION_FLAG]);
    const unsigned = flags[UNSIGNED_FLAG];
    const version = readPackageVersion();
    const buildNumber = readBuildNumber(process.env, unsigned ? '1' : undefined);
    if (buildNumber === undefined) {
        throw new Error('SAFARI_BUILD_NUMBER is required for a signed archive');
    }

    if (!flags[REUSE_WEB_EXTENSION_FLAG]) {
        run('pnpm', [BUILD_MODE.RELEASE, BROWSER.SAFARI]);
    } else if (!existsSync(path.join(webExtensionPath(BUILD_MODE.RELEASE), MANIFEST_FILE))) {
        throw new Error(`Missing Safari WebExtension build: ${webExtensionPath(BUILD_MODE.RELEASE)}`);
    }

    // A fresh derived-data directory keeps resources removed since an earlier build out of the archive.
    const derivedDataPath = path.join(SAFARI_OUTPUT_PATH, 'xcode-store');
    rmSync(SAFARI_ARCHIVE_PATH, { recursive: true, force: true });
    rmSync(derivedDataPath, { recursive: true, force: true });
    run('xcodebuild', ['-version']);
    run('xcodebuild', [
        '-quiet',
        '-project',
        SAFARI_PROJECT_PATH,
        '-scheme',
        SAFARI_SCHEME,
        '-configuration',
        'Release',
        '-destination',
        'generic/platform=macOS',
        '-derivedDataPath',
        derivedDataPath,
        '-archivePath',
        SAFARI_ARCHIVE_PATH,
        `MARKETING_VERSION=${version}`,
        `CURRENT_PROJECT_VERSION=${buildNumber}`,
        `ARCHS=${APP_STORE_ARCHITECTURES.join(' ')}`,
        'ONLY_ACTIVE_ARCH=NO',
        // The Release configuration signs manually with the named Mac App Store profiles;
        // xcodebuild downloads the ones this Mac does not have yet.
        ...(unsigned
            ? ['CODE_SIGNING_ALLOWED=NO']
            : ['-allowProvisioningUpdates', ...appStoreConnectAuthenticationArgs(process.env)]),
        'archive',
    ]);

    validateSafariArtifact({
        appPath: SAFARI_ARCHIVE_APP_PATH,
        version,
        buildNumber,
        universal: true,
        signing: unsigned ? SAFARI_SIGNING.NONE : SAFARI_SIGNING.APP_STORE,
    });
    process.stdout.write(`${unsigned ? 'Unsigned' : 'Signed'} App Store archive validated: ${SAFARI_ARCHIVE_PATH}\n`);
});
