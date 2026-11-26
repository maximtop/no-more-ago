/**
 * @file Verifies the coarse browser family derived for diagnostics.
 */

import { describe, expect, it } from 'vitest';

import { browserFamilyFromUserAgent } from '../../../../src/background/diagnostics/browser-family';

describe('diagnostic browser family', () => {
    it.each([
        ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:142.0) Gecko/20100101 Firefox/142.0', 'firefox'],
        ['Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36', 'chromium'],
        [
            'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36 Edg/139.0',
            'chromium',
        ],
        [
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) '
            + 'Version/17.6 Safari/605.1.15',
            'safari',
        ],
        ['OtherBrowser/1.0', 'other'],
        ['', 'other'],
    ])('maps %j to %s', (userAgent, expected) => {
        expect(browserFamilyFromUserAgent(userAgent)).toBe(expected);
    });
});
