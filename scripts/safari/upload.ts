/**
 * @file Exports the validated signed archive and uploads it to App Store Connect.
 */

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { SAFARI_SIGNING, validateSafariArtifact } from './artifact.ts';
import {
    APPLE_TEAM_IDENTIFIER,
    APP_STORE_INSTALLER_IDENTITY,
    APP_STORE_SIGNING_IDENTITY,
    SAFARI_APP_BUNDLE_IDENTIFIER,
    SAFARI_APP_STORE_APP_PROFILE,
    SAFARI_APP_STORE_EXTENSION_PROFILE,
    SAFARI_ARCHIVE_APP_PATH,
    SAFARI_ARCHIVE_PATH,
    SAFARI_EXTENSION_BUNDLE_IDENTIFIER,
    SAFARI_OUTPUT_PATH,
    appStoreConnectAuthenticationArgs,
    parseFlags,
    readBuildNumber,
    readPackageVersion,
    run,
    runCommand,
} from './config.ts';

const EXPORT_OPTIONS = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>destination</key>
    <string>upload</string>
    <key>manageAppVersionAndBuildNumber</key>
    <false/>
    <key>method</key>
    <string>app-store-connect</string>
    <key>signingStyle</key>
    <string>manual</string>
    <key>signingCertificate</key>
    <string>${APP_STORE_SIGNING_IDENTITY}</string>
    <key>installerSigningCertificate</key>
    <string>${APP_STORE_INSTALLER_IDENTITY}</string>
    <key>provisioningProfiles</key>
    <dict>
        <key>${SAFARI_APP_BUNDLE_IDENTIFIER}</key>
        <string>${SAFARI_APP_STORE_APP_PROFILE}</string>
        <key>${SAFARI_EXTENSION_BUNDLE_IDENTIFIER}</key>
        <string>${SAFARI_APP_STORE_EXTENSION_PROFILE}</string>
    </dict>
    <key>teamID</key>
    <string>${APPLE_TEAM_IDENTIFIER}</string>
</dict>
</plist>
`;

runCommand(() => {
    parseFlags(process.argv.slice(2), []);
    validateSafariArtifact({
        appPath: SAFARI_ARCHIVE_APP_PATH,
        version: readPackageVersion(),
        buildNumber: readBuildNumber(process.env),
        universal: true,
        signing: SAFARI_SIGNING.APP_STORE,
    });

    const exportPath = path.join(SAFARI_OUTPUT_PATH, 'store/upload');
    const exportOptionsPath = path.join(SAFARI_OUTPUT_PATH, 'store/ExportOptions.plist');
    rmSync(exportPath, { recursive: true, force: true });
    mkdirSync(path.dirname(exportOptionsPath), { recursive: true });
    writeFileSync(exportOptionsPath, EXPORT_OPTIONS, { mode: 0o600 });
    run('xcodebuild', [
        '-exportArchive',
        '-archivePath',
        SAFARI_ARCHIVE_PATH,
        '-exportPath',
        exportPath,
        '-exportOptionsPlist',
        exportOptionsPath,
        ...appStoreConnectAuthenticationArgs(process.env),
    ]);
    process.stdout.write('Safari build uploaded to App Store Connect for processing.\n');
});
