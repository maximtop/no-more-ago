// @vitest-environment node

/**
 * @file Exercise the Mac App Store release preparation against simulated GitHub and Git responses.
 */

import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { MAC_APP_STORE_CONFIGURATION, prepareMacAppStore } from '../../scripts/deploy/mac-app-store';

vi.mock('node:child_process', () => ({ execFileSync: vi.fn() }));
vi.mock('node:fs', async (original) => ({
    ...await original<Record<string, unknown>>(),
    appendFileSync: vi.fn(),
}));

const envFor = (mode = 'upload'): NodeJS.ProcessEnv => {
    return {
        GITHUB_REPOSITORY: 'fixture/repository',
        GITHUB_OUTPUT: 'fixture-output',
        GH_TOKEN: 'fixture-token',
        DEPLOY_MODE: mode,
        ...Object.fromEntries(MAC_APP_STORE_CONFIGURATION.map((name) => [name, 'fixture'])),
    };
};
let release = { tagName: 'v1.2.3', isDraft: false, isPrerelease: false };
let safariTooling = 'scripts/safari/archive.ts\n';

beforeEach(() => {
    vi.resetAllMocks();
    release = { tagName: 'v1.2.3', isDraft: false, isPrerelease: false };
    safariTooling = 'scripts/safari/archive.ts\n';
    vi.mocked(execFileSync).mockImplementation((file, args) => {
        const command = `${file} ${(args as string[]).join(' ')}`;
        if (command.startsWith('gh release view')) {
            return JSON.stringify(release);
        }
        if (command.startsWith('git rev-parse')) {
            return 'fixture-commit\n';
        }
        if (command.startsWith('git show')) {
            return '{"version":"1.2.3"}';
        }
        if (command.startsWith('git ls-tree')) {
            return safariTooling;
        }
        return '';
    });
});

describe('Mac App Store release preparation', () => {
    it.each(['upload', 'validate'])('reports the tag, version and tagged commit in %s mode', (mode) => {
        prepareMacAppStore(envFor(mode));
        expect(appendFileSync).toHaveBeenCalledWith(
            'fixture-output',
            'tag=v1.2.3\nversion=1.2.3\ncommit=fixture-commit\n',
        );
    });

    it('refuses a mode the workflow does not offer before invoking external tools', () => {
        expect(() => {
            prepareMacAppStore(envFor('submit'));
        }).toThrow('mode');
        expect(execFileSync).not.toHaveBeenCalled();
    });

    it.each(['isDraft', 'isPrerelease'] as const)('rejects %s', (field) => {
        release[field] = true;
        expect(() => {
            prepareMacAppStore(envFor());
        }).toThrow('published stable');
        expect(appendFileSync).not.toHaveBeenCalled();
    });

    it.each(MAC_APP_STORE_CONFIGURATION)('stops before Git when %s is absent', (name) => {
        expect(() => {
            prepareMacAppStore({ ...envFor(), [name]: '' });
        }).toThrow(name);
        expect(execFileSync).toHaveBeenCalledTimes(1);
    });

    it('rejects a release tagged before Safari support', () => {
        safariTooling = '';
        expect(() => {
            prepareMacAppStore(envFor());
        }).toThrow('Safari support');
        expect(appendFileSync).not.toHaveBeenCalled();
    });
});
