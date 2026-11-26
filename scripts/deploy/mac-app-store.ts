/**
 * @file Resolve the release whose source the Mac App Store workflow archives and uploads.
 */

import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

import { DeployMode } from './prepare';
import { resolveRelease } from './resolve';

/**
 * Signing material and App Store Connect API key required before the release is touched.
 */
export const MAC_APP_STORE_CONFIGURATION = [
    'MAC_APP_STORE_CERTIFICATE_P12_BASE64',
    'MAC_APP_STORE_CERTIFICATE_PASSWORD',
    'MAC_APP_STORE_INSTALLER_CERTIFICATE_P12_BASE64',
    'APP_STORE_CONNECT_API_KEY_P8_BASE64',
    'APP_STORE_CONNECT_API_KEY_ID',
    'APP_STORE_CONNECT_API_ISSUER_ID',
];

/**
 * Modes of the Mac App Store workflow. `Upload` delivers a build for processing; submitting it
 * for App Review stays a manual step, so there is no `Submit`.
 */
const MAC_APP_STORE_MODES: string[] = [DeployMode.Upload, DeployMode.Validate];

/**
 * Directory of the Xcode build scripts. The workflow runs them from the release tag, so a
 * release tagged before Safari support cannot be archived.
 */
const SAFARI_TOOLING_DIRECTORY = 'scripts/safari';

/**
 * Verify the release and the workflow configuration, and report the commit to archive.
 *
 * @param env Deployment configuration; credential values are never logged.
 *
 * @throws If the mode, the release, the configuration or the tagged Safari tooling is unusable.
 */
export const prepareMacAppStore = (env: NodeJS.ProcessEnv = process.env): void => {
    const mode = env.DEPLOY_MODE || DeployMode.Upload;
    if (!MAC_APP_STORE_MODES.includes(mode)) {
        throw new Error('Invalid deployment mode');
    }
    const {
        output,
        tag,
        version,
        commit,
    } = resolveRelease(env, MAC_APP_STORE_CONFIGURATION);
    const tooling = execFileSync('git', ['ls-tree', '--name-only', commit, `${SAFARI_TOOLING_DIRECTORY}/`], {
        encoding: 'utf8',
    });
    if (!tooling.trim()) {
        throw new Error(`Release ${tag} has no ${SAFARI_TOOLING_DIRECTORY}; choose a release with Safari support`);
    }
    appendFileSync(output, `tag=${tag}\nversion=${version}\ncommit=${commit}\n`);
    process.stdout.write(`Verified ${tag} (${commit}) for the Mac App Store in ${mode} mode\n`);
};
