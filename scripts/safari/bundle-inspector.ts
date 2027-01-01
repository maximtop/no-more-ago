/**
 * @file Reads bundle metadata and code signatures with the macOS command-line tools.
 */

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Signer of one code signature.
 */
export interface BundleSigner {
    /**
     * Team identifier of the signature; empty for an ad-hoc signature.
     */
    readonly team: string;

    /**
     * Certificate chain names reported by codesign, leaf first.
     */
    readonly authorities: readonly string[];
}

/**
 * Read-only view of a built app that the artifact validation depends on.
 */
export interface BundleInspector {
    /**
     * Reports whether a file or directory exists.
     *
     * @param target - Path to check.
     *
     * @returns - Whether the path exists.
     */
    exists(target: string): boolean;

    /**
     * Reads one text file.
     *
     * @param file - File to read.
     *
     * @returns - Its UTF-8 contents.
     */
    readText(file: string): string;

    /**
     * Reads one raw value from a bundle's Info.plist.
     *
     * @param bundlePath - App or extension bundle.
     * @param key - Info.plist key.
     *
     * @returns - Value as text.
     */
    readInfoValue(bundlePath: string, key: string): string;

    /**
     * Lists the architecture slices of one executable.
     *
     * @param executable - Mach-O executable.
     *
     * @returns - Architecture names.
     */
    readArchitectures(executable: string): string[];

    /**
     * Verifies that a bundle's code signature is intact.
     *
     * @param target - Signed bundle.
     *
     * @throws If the signature is missing or broken.
     */
    verifySignature(target: string): void;

    /**
     * Reads the effective code-signing entitlements of a bundle.
     *
     * @param target - Signed bundle.
     *
     * @returns - Entitlement dictionary.
     *
     * @throws If the bundle carries no entitlements.
     */
    readEntitlements(target: string): Record<string, unknown>;

    /**
     * Reads the team identifier and certificate chain of a signature.
     *
     * @param target - Signed bundle.
     *
     * @returns - Signer reported by codesign.
     */
    readSigner(target: string): BundleSigner;
}

/**
 * Inspector backed by `plutil`, `lipo`, and `codesign`.
 */
export const macBundleInspector: BundleInspector = {
    exists: existsSync,
    readText: (file) => readFileSync(file, 'utf8'),
    readInfoValue: (bundlePath, key) => {
        return execFileSync('plutil', ['-extract', key, 'raw', path.join(bundlePath, 'Contents/Info.plist')], {
            encoding: 'utf8',
        }).trim();
    },
    readArchitectures: (executable) => {
        return execFileSync('lipo', ['-archs', executable], { encoding: 'utf8' }).trim().split(/\s+/u);
    },
    verifySignature: (target) => {
        execFileSync('codesign', ['--verify', '--strict', target], { stdio: 'inherit' });
    },
    readEntitlements: (target) => {
        const plist = execFileSync('codesign', ['--display', '--xml', '--entitlements', '-', target], {
            encoding: 'utf8',
            // A piped stderr stays quiet on success and becomes part of the error on failure.
            stdio: ['ignore', 'pipe', 'pipe'],
        });
        if (!plist.includes('<plist')) {
            throw new Error(`Missing entitlements for ${target}`);
        }
        const json = execFileSync('plutil', ['-convert', 'json', '-o', '-', '-'], { input: plist, encoding: 'utf8' });
        return JSON.parse(json) as Record<string, unknown>;
    },
    readSigner: (target) => {
        // codesign prints signature details to stderr.
        const result = spawnSync('codesign', ['--display', '--verbose=4', target], { encoding: 'utf8' });
        const output = `${result.stdout}\n${result.stderr}`;
        return {
            team: /^TeamIdentifier=(.+)$/mu.exec(output)?.[1] ?? '',
            authorities: [...output.matchAll(/^Authority=(.+)$/gmu)].map((match) => match[1] ?? ''),
        };
    },
};
