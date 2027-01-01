// @vitest-environment node

/**
 * @file Verifies the build-number, option, and API-key rules of the Safari commands.
 */

import { describe, expect, it } from 'vitest';

import {
    appStoreConnectAuthenticationArgs,
    parseFlags,
    readBuildNumber,
    validateBuildNumber,
} from '../../../scripts/safari/config';

describe('Apple build number', () => {
    it.each(['1', '57.1', '9999.99.99'])('accepts %s', (value) => {
        expect(validateBuildNumber(value)).toBe(value);
    });

    it.each([
        ['', 'one to three'],
        ['0', 'one to three'],
        ['0.1', 'one to three'],
        ['1.2.3.4', 'one to three'],
        ['1.x', 'one to three'],
        ['v1', 'one to three'],
        ['10000', 'Apple limits'],
        ['1.100', 'Apple limits'],
        ['1.1.100', 'Apple limits'],
    ])('rejects %j', (value, reason) => {
        expect(() => validateBuildNumber(value)).toThrow(reason);
    });

    it('prefers the environment over the fallback and validates whichever it uses', () => {
        expect(readBuildNumber({ SAFARI_BUILD_NUMBER: '57.1' }, '1')).toBe('57.1');
        expect(readBuildNumber({}, '1')).toBe('1');
        expect(readBuildNumber({})).toBeUndefined();
        expect(() => readBuildNumber({ SAFARI_BUILD_NUMBER: 'latest' }, '1')).toThrow('one to three');
    });
});

describe('Safari command flags', () => {
    it('reports each accepted flag', () => {
        expect(parseFlags(['--unsigned'], ['unsigned', 'reuse-web-extension']))
            .toEqual({ unsigned: true, 'reuse-web-extension': false });
        expect(parseFlags([], ['unsigned'])).toEqual({ unsigned: false });
    });

    it.each([
        [['--help'], []],
        [['--unsigned'], []],
        [['--unsinged'], ['unsigned']],
        [['safari'], ['unsigned']],
        [['--unsigned=yes'], ['unsigned']],
    ])('rejects %j when the command accepts %j', (args, flags) => {
        expect(() => parseFlags(args, flags)).toThrow();
    });
});

describe('App Store Connect API key arguments', () => {
    const complete = {
        APP_STORE_CONNECT_API_KEY_PATH: '/keys/AuthKey_FIXTURE.p8',
        APP_STORE_CONNECT_API_KEY_ID: 'FIXTURE',
        APP_STORE_CONNECT_API_ISSUER_ID: 'fixture-issuer',
    };

    it('passes nothing for a signed-in Xcode account', () => {
        expect(appStoreConnectAuthenticationArgs({})).toEqual([]);
    });

    it('passes the complete key', () => {
        expect(appStoreConnectAuthenticationArgs(complete)).toEqual([
            '-authenticationKeyPath',
            '/keys/AuthKey_FIXTURE.p8',
            '-authenticationKeyID',
            'FIXTURE',
            '-authenticationKeyIssuerID',
            'fixture-issuer',
        ]);
    });

    it.each(Object.keys(complete))('rejects a key without %s', (name) => {
        expect(() => appStoreConnectAuthenticationArgs({ ...complete, [name]: '' }))
            .toThrow('must be configured together');
    });
});
