/**
 * @file Derives the coarse browser family recorded in diagnostics.
 */

import { DIAGNOSTIC_BROWSER_FAMILY, type DiagnosticBrowserFamily } from '../../shared/diagnostics/contracts';

/**
 * Maps a user agent to a coarse browser family, so diagnostics never store the user agent itself.
 *
 * @param userAgent - Browser user-agent value; empty when the context exposes none.
 *
 * @returns - Browser family permitted in diagnostics.
 */
export function browserFamilyFromUserAgent(userAgent: string): DiagnosticBrowserFamily {
    if (/Firefox|FxiOS/iu.test(userAgent)) {
        return DIAGNOSTIC_BROWSER_FAMILY.FIREFOX;
    }
    if (/Chrome|Chromium|Edg|OPR/iu.test(userAgent)) {
        return DIAGNOSTIC_BROWSER_FAMILY.CHROMIUM;
    }
    // Checked after Chromium, whose user agent carries a Safari token too.
    if (/Safari/iu.test(userAgent)) {
        return DIAGNOSTIC_BROWSER_FAMILY.SAFARI;
    }
    return DIAGNOSTIC_BROWSER_FAMILY.OTHER;
}
