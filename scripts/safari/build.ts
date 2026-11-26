/**
 * @file Builds and validates the locally installable Safari containing app.
 */

import { cpSync, rmSync } from 'node:fs';
import path from 'node:path';

import { BROWSER, BUILD_MODE } from '../build/contracts.ts';

import { SAFARI_SIGNING, validateSafariArtifact } from './artifact.ts';
import {
    SAFARI_APP_NAME,
    SAFARI_OUTPUT_PATH,
    SAFARI_PROJECT_PATH,
    SAFARI_SCHEME,
    parseFlags,
    readPackageVersion,
    run,
    runCommand,
} from './config.ts';

runCommand(() => {
    parseFlags(process.argv.slice(2), []);
    const version = readPackageVersion();
    const derivedDataPath = path.join(SAFARI_OUTPUT_PATH, 'xcode');
    const appPath = path.join(SAFARI_OUTPUT_PATH, 'dev', SAFARI_APP_NAME);

    // A fresh derived-data directory keeps resources removed since an earlier build out of the app.
    rmSync(path.dirname(appPath), { recursive: true, force: true });
    rmSync(derivedDataPath, { recursive: true, force: true });

    run('pnpm', [BUILD_MODE.DEV, BROWSER.SAFARI]);
    run('xcodebuild', ['-version']);
    run('xcodebuild', [
        '-quiet',
        '-project',
        SAFARI_PROJECT_PATH,
        '-scheme',
        SAFARI_SCHEME,
        '-configuration',
        'Debug',
        '-derivedDataPath',
        derivedDataPath,
        `MARKETING_VERSION=${version}`,
        // An ad-hoc signature carries the sandbox entitlements Safari requires to load a local
        // build and needs neither an Apple account nor a provisioning profile.
        'CODE_SIGN_IDENTITY=-',
        'CODE_SIGN_STYLE=Manual',
        'DEVELOPMENT_TEAM=',
        'build',
    ]);
    cpSync(path.join(derivedDataPath, 'Build/Products/Debug', SAFARI_APP_NAME), appPath, { recursive: true });

    validateSafariArtifact({
        appPath,
        version,
        universal: false,
        signing: SAFARI_SIGNING.AD_HOC,
    });
    process.stdout.write(`Safari app built and validated: ${appPath}\n`);
});
