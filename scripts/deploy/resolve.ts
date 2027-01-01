/**
 * @file Resolve one published release and verify it against master, before anything is
 * downloaded or built from it.
 */

import { execFileSync } from 'node:child_process';

import { RELEASE_TAG_PATTERN } from './constants';
import { releaseVersion, requireConfiguration } from './release';

import type { PublishedRelease } from './release';

/**
 * A published stable release whose tag is verified against master.
 */
export interface ResolvedRelease {
    /**
     * GitHub repository holding the release, as `owner/name`.
     */
    repository: string;

    /**
     * Path of the GitHub Actions step-output file.
     */
    output: string;

    /**
     * Release tag, `vX.Y.Z`.
     */
    tag: string;

    /**
     * Release version: the tag without the `v` prefix.
     */
    version: string;

    /**
     * Commit the tag points to. Check out this, never the tag name, which a branch can shadow.
     */
    commit: string;
}

/**
 * Resolve the selected or latest release and verify its tag shape, publication state,
 * ancestry and tagged package version.
 *
 * @param env Deployment configuration; credential values are never logged.
 * @param configuration Store identifiers and credentials required before Git is touched.
 *
 * @returns The verified release.
 *
 * @throws If release context, configuration, ancestry or the tagged version cannot be verified.
 */
export const resolveRelease = (env: NodeJS.ProcessEnv, configuration: string[]): ResolvedRelease => {
    requireConfiguration(['GITHUB_REPOSITORY', 'GITHUB_OUTPUT', 'GH_TOKEN'], env);
    const repository = env.GITHUB_REPOSITORY ?? '';
    const output = env.GITHUB_OUTPUT ?? '';
    const tag = env.INPUT_TAG?.trim();
    if (tag && !RELEASE_TAG_PATTERN.test(tag)) {
        throw new Error('Release tag must match vX.Y.Z');
    }
    const viewArgs = [
        'release', 'view', ...(tag ? [tag] : []),
        '--repo', repository, '--json', 'tagName,isDraft,isPrerelease',
    ];
    const releaseJson = execFileSync('gh', viewArgs, { encoding: 'utf8' });
    const release = JSON.parse(releaseJson) as PublishedRelease;
    const version = releaseVersion(release);
    requireConfiguration(configuration, env);
    execFileSync('git', ['fetch', '--no-tags', 'origin', 'master']);
    const revParse = ['rev-parse', 'FETCH_HEAD^{commit}'];
    const master = execFileSync('git', revParse, { encoding: 'utf8' }).trim();
    execFileSync('git', ['fetch', '--no-tags', 'origin', `refs/tags/${release.tagName}`]);
    const commit = execFileSync('git', revParse, { encoding: 'utf8' }).trim();
    try {
        execFileSync('git', ['merge-base', '--is-ancestor', commit, master]);
    } catch {
        throw new Error(`Release ${release.tagName} must be reachable from master`);
    }
    const pkg = JSON.parse(execFileSync('git', ['show', `${commit}:package.json`], {
        encoding: 'utf8',
    })) as { version?: unknown };
    if (pkg.version !== version) {
        throw new Error('Tagged package.json version does not match release tag');
    }
    return {
        repository,
        output,
        tag: release.tagName,
        version,
        commit,
    };
};
