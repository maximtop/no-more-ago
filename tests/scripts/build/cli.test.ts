/**
 * @file Verifies which browser targets each build command selects.
 */

import { describe, expect, it } from 'vitest';

import { createBuildRequest } from '../../../scripts/build/cli';
import { BROWSER, BUILD_MODE, RELEASE_ZIP_BROWSERS } from '../../../scripts/build/contracts';

describe('build target selection', () => {
    it('builds the release ZIP browsers by default and Safari only on request', () => {
        expect(createBuildRequest(BUILD_MODE.RELEASE, undefined, false).browsers)
            .toEqual(RELEASE_ZIP_BROWSERS);
        expect(RELEASE_ZIP_BROWSERS).not.toContain(BROWSER.SAFARI);
        expect(createBuildRequest(BUILD_MODE.RELEASE, BROWSER.SAFARI, false).browsers)
            .toEqual([BROWSER.SAFARI]);
        expect(createBuildRequest(BUILD_MODE.DEV, undefined, false).browsers).toEqual([BROWSER.CHROME]);
    });
});
