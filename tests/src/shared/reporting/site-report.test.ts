/**
 * @file Exercises safe site-report context validation and GitHub issue creation.
 */

import { describe, expect, it } from 'vitest';

import {
    browserContextFromUserAgent,
    composeSiteReportUrl,
    createSiteReportReporter,
    type SiteReportBrowserRuntime,
    type SiteReportTab,
} from '../../../../src/shared/reporting/site-report';

const manifest = { version: '1.2.3' };

/**
 * Creates an observable browser runtime for site-report tests.
 *
 * @param tab - Active tab returned by the tabs API.
 * @param options - Optional browser behavior overrides.
 * @param options.create - Tab creation implementation.
 * @param options.manifest - Manifest returned by the runtime API.
 * @param options.manifest.version - Extension version returned by the runtime API.
 * @param options.userAgent - Browser user agent exposed to the reporter.
 *
 * @returns - Browser runtime with query and creation counters.
 */
function runtime(
    tab?: SiteReportTab,
    options: {
        readonly create?: () => Promise<unknown>;
        readonly manifest?: { readonly version: string };
        readonly userAgent?: string;
    } = {},
): SiteReportBrowserRuntime & { queries: number; creates: Record<string, unknown>[] } {
    const result = {
        queries: 0,
        creates: [] as Record<string, unknown>[],
        tabs: {
            query: () => {
                result.queries += 1;
                return Promise.resolve(tab ? [tab] : []);
            },
            create: (properties: Record<string, unknown>) => {
                result.creates.push(properties);
                return options.create ? options.create() : Promise.resolve(undefined);
            },
        },
        runtime: { getManifest: () => options.manifest ?? manifest },
        navigator: { userAgent: options.userAgent ?? 'Mozilla/5.0 Chrome/139.0.0.0' },
    };
    return result;
}

describe('site report composer', () => {
    it('uses one fixed GitHub destination and editable encoded fields', () => {
        const url = composeSiteReportUrl({
            reason: 'Dates are not working correctly',
            hostname: 'github.com',
            currentUrl: 'https://github.com/acme/repo/issues/1?filter=all#discussion',
            extensionVersion: '1.2.3',
            browser: 'Chrome',
        });
        if (!url) {
            throw new Error('report URL was not composed');
        }
        const parsed = new URL(url);
        expect(parsed.origin).toBe('https://github.com');
        expect(parsed.pathname).toBe('/maximtop/no-more-ago/issues/new');
        expect(parsed.searchParams.get('template')).toBe('site-report.yml');
        expect(parsed.searchParams.get('reason')).toBe('Dates are not working correctly');
        expect(parsed.searchParams.has('hostname')).toBe(false);
        expect(parsed.searchParams.get('current_url')).toBe(
            'https://github.com/acme/repo/issues/1?filter=all#discussion',
        );
        expect(parsed.searchParams.get('extension_version')).toBe('1.2.3');
        expect(parsed.searchParams.get('browser')).toBe('Chrome');
    });

    it('keeps generic Options site fields and reason editable and blank', () => {
        const url = composeSiteReportUrl({ extensionVersion: '1.2.3', browser: 'Firefox' });
        if (!url) {
            throw new Error('generic report URL was not composed');
        }
        const params = new URL(url).searchParams;
        expect(params.get('template')).toBe('site-report.yml');
        expect(params.has('reason')).toBe(false);
        expect(params.has('hostname')).toBe(false);
        expect(params.has('current_url')).toBe(false);
        expect(params.get('browser')).toBe('Firefox');
    });

    it.each([
        [{ hostname: 'github.com', currentUrl: 'ftp://github.com/a' }],
        [{ hostname: 'github.com', currentUrl: 'https://user:pass@github.com/a' }],
        [{ hostname: 'github.com', currentUrl: 'https://example.com/a' }],
        [{ currentUrl: 'https://github.com/a' }],
    ])('omits a page URL that is not provably the reported site %j', (context) => {
        expect(composeSiteReportUrl(context)).toBeNull();
    });

    it.each([
        ['Firefox/142.0', 'Firefox'],
        ['Mozilla Edg/139.0', 'Edge'],
        ['Mozilla Chrome/139.0', 'Chrome'],
        ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) '
            + 'Version/17.6 Safari/605.1.15', 'Safari'],
        ['Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36', 'Chrome'],
        ['Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 (KHTML, like Gecko) Safari/605.1.15', 'Other'],
        ['OtherBrowser/1.0', 'Other'],
    ] as const)('derives coarse browser context for %s', (userAgent, expected) => {
        expect(browserContextFromUserAgent(userAgent)).toBe(expected);
    });
});

describe('site report browser boundary', () => {
    it('does no tab work before an explicit report call', async () => {
        const browser = runtime({
            url: 'https://github.com/acme/repo',
            incognito: false,
            windowId: 4,
        });
        const reporter = createSiteReportReporter(browser);
        expect(browser.queries).toBe(0);
        expect(browser.creates).toHaveLength(0);
        const result = await reporter.openPopupReport({ hostname: 'github.com' });
        expect(result.ok).toBe(true);
        expect(browser.queries).toBe(1);
        expect(browser.creates).toHaveLength(1);
        const url = new URL(String(browser.creates[0]?.url));
        expect(url.searchParams.get('reason')).toBe('Dates are not working correctly');
        expect(url.searchParams.get('current_url')).toBe('https://github.com/acme/repo');
        expect(browser.creates[0]?.windowId).toBeUndefined();
    });

    it('selects the generic malfunction reason for an HTTP site', async () => {
        const browser = runtime({ url: 'http://example.test/path', incognito: false });
        const result = await createSiteReportReporter(browser).openPopupReport({
            hostname: 'example.test',
        });
        expect(result.ok).toBe(true);
        expect(new URL(String(browser.creates[0]?.url)).searchParams.get('reason')).toBe(
            'Dates are not working correctly',
        );
    });

    it('keeps a private report in its originating window', async () => {
        const browser = runtime({
            url: 'https://github.com/private',
            incognito: true,
            windowId: 42,
        });
        const result = await createSiteReportReporter(browser).openPopupReport({
            hostname: 'github.com',
        });
        expect(result.ok).toBe(true);
        expect(browser.creates[0]?.windowId).toBe(42);
    });

    it.each([
        [{ url: 'chrome://settings', incognito: false }, 'restricted-page'],
        [{ url: 'https://example.com/private', incognito: false }, 'hostname-mismatch'],
        [{ url: 'https://user:pass@github.com/private', incognito: false }, 'restricted-page'],
        [{ url: 'https://github.com/private', incognito: true }, 'private-window'],
    ] as const)('rejects unsafe active tab context %j', async (tab, error) => {
        const browser = runtime(tab);
        const result = await createSiteReportReporter(browser).openPopupReport({
            hostname: 'github.com',
        });
        expect(result).toEqual({ ok: false, error });
        expect(browser.creates).toHaveLength(0);
    });

    it('opens a generic Options report without querying the active tab', async () => {
        const browser = runtime(undefined);
        const result = await createSiteReportReporter(browser).openOptionsReport();
        expect(result.ok).toBe(true);
        expect(browser.queries).toBe(0);
        const params = new URL(String(browser.creates[0]?.url)).searchParams;
        expect(params.has('hostname')).toBe(false);
        expect(params.has('current_url')).toBe(false);
        expect(params.has('reason')).toBe(false);
    });

    it('does not retry a failed open or duplicate an in-flight request', async () => {
        let release: (() => void) | undefined;
        const pending = new Promise<void>((resolve) => {
            release = resolve;
        });
        const browser = runtime(
            { url: 'https://github.com/repo', incognito: false },
            { create: () => pending },
        );
        const reporter = createSiteReportReporter(browser);
        const first = reporter.openPopupReport({ hostname: 'github.com' });
        const duplicate = await reporter.openPopupReport({
            hostname: 'github.com',
        });
        expect(duplicate).toEqual({ ok: false, error: 'busy' });
        release?.();
        expect((await first).ok).toBe(true);
        expect(browser.creates).toHaveLength(1);

        const failedBrowser = runtime(
            { url: 'https://github.com/repo', incognito: false },
            { create: () => Promise.reject(new Error('blocked')) },
        );
        const failed = await createSiteReportReporter(failedBrowser).openPopupReport({
            hostname: 'github.com',
        });
        expect(failed).toEqual({ ok: false, error: 'open-failed' });
        expect(failedBrowser.creates).toHaveLength(1);
    });

    it.each([
        ['no active tab', () => runtime(undefined)],
        ['more than one active tab', () => {
            const browser = runtime({ url: 'https://github.com/a', incognito: false });
            const query = browser.tabs?.query;
            if (!browser.tabs || !query) {
                throw new Error('Expected tab API');
            }
            browser.tabs.query = async (...args) => [...await query(...args), ...await query(...args)];
            return browser;
        }],
        ['an active tab without a URL', () => runtime({ incognito: false })],
        ['a rejected tab query', () => {
            const browser = runtime({ url: 'https://github.com/a', incognito: false });
            if (!browser.tabs) {
                throw new Error('Expected tab API');
            }
            browser.tabs.query = () => Promise.reject(new Error('no permission'));
            return browser;
        }],
    ])('reports a missing tab for %s and opens nothing', async (_name, build) => {
        const browser = build();
        const result = await createSiteReportReporter(browser).openPopupReport({ hostname: 'github.com' });
        expect(result).toEqual({ ok: false, error: 'missing-tab' });
        expect(browser.creates).toHaveLength(0);
    });

    it('reports an unavailable browser when the tabs API is absent', async () => {
        const reporter = createSiteReportReporter({ runtime: { getManifest: () => manifest } });
        expect(await reporter.openPopupReport({ hostname: 'github.com' }))
            .toEqual({ ok: false, error: 'browser-unavailable' });
        expect(await reporter.openOptionsReport())
            .toEqual({ ok: false, error: 'browser-unavailable' });
    });

    it.each([
        ['no runtime API', (tab?: SiteReportTab): SiteReportBrowserRuntime => ({
            tabs: {
                query: () => Promise.resolve(tab ? [tab] : []),
                create: () => Promise.resolve(undefined),
            },
        })],
        ['a throwing manifest read', (tab?: SiteReportTab): SiteReportBrowserRuntime => ({
            ...runtime(tab),
            runtime: {
                getManifest: (): never => {
                    throw new Error('manifest unavailable');
                },
            },
        })],
    ])('refuses to report without an extension version: %s', async (_name, build) => {
        const popupBrowser = build({ url: 'https://github.com/a', incognito: false });
        expect(await createSiteReportReporter(popupBrowser).openPopupReport({ hostname: 'github.com' }))
            .toEqual({ ok: false, error: 'invalid-context' });

        const optionsBrowser = build(undefined);
        expect(await createSiteReportReporter(optionsBrowser).openOptionsReport())
            .toEqual({ ok: false, error: 'invalid-context' });
    });

    it('accepts another report after a rejected one', async () => {
        const browser = runtime({ url: 'https://example.com/a', incognito: false });
        const reporter = createSiteReportReporter(browser);
        expect(await reporter.openPopupReport({ hostname: 'github.com' }))
            .toEqual({ ok: false, error: 'hostname-mismatch' });
        expect((await reporter.openPopupReport({ hostname: 'example.com' })).ok).toBe(true);
    });
});
