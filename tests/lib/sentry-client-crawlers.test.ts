/**
 * The browser Sentry client reports from visitors, not from crawlers.
 *
 * On 2026-11-28, three quarters of this site's browser reports came from
 * crawlers (Googlebot's renderer, Bingbot, AI and SEO crawlers). What fails in
 * a crawler's renderer comes from its own limits and spends the error
 * allowance this site shares with its sister board, so the client is off
 * there. The pattern names crawlers one by one, so a visitor whose phone
 * maker's name ends in "bot" still reports.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

const init = vi.fn();
vi.mock('@sentry/nextjs', () => ({
    init: (options: unknown) => init(options),
    captureRouterTransitionStart: vi.fn(),
}));
vi.mock('@/lib/private-url', () => ({ scrubSentryEvent: (event: unknown) => event }));

const previousDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

async function optionsFor(userAgent: string): Promise<{ enabled: boolean; ignoreErrors: RegExp[]; denyUrls: RegExp[] }> {
    vi.resetModules();
    init.mockReset();
    vi.stubGlobal('navigator', { userAgent });
    process.env.NEXT_PUBLIC_SENTRY_DSN = 'https://public@o1.ingest.sentry.io/1';
    await import('@/instrumentation-client');
    return init.mock.calls[0][0];
}

afterEach(() => {
    vi.unstubAllGlobals();
    if (previousDsn === undefined) delete process.env.NEXT_PUBLIC_SENTRY_DSN;
    else process.env.NEXT_PUBLIC_SENTRY_DSN = previousDsn;
});

const CRAWLERS: Record<string, string> = {
    'Googlebot smartphone': 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.8103.78 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Googlebot desktop': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/157.0.8103.78 Safari/537.36',
    Bingbot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0.1938.76 Safari/537.36',
    'a headless browser': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36',
};

const VISITORS: Record<string, string> = {
    'a Pixel phone': 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    'an iPhone': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    'a CUBOT phone': 'Mozilla/5.0 (Linux; Android 11; CUBOT X30 Build/RP1A.200720.011) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
};

describe('the browser Sentry client', () => {
    for (const [name, userAgent] of Object.entries(CRAWLERS)) {
        it(`stays off for ${name}`, async () => {
            expect((await optionsFor(userAgent)).enabled).toBe(false);
        });
    }

    for (const [name, userAgent] of Object.entries(VISITORS)) {
        it(`reports from ${name}`, async () => {
            expect((await optionsFor(userAgent)).enabled).toBe(true);
        });
    }

    it('ignores the two third-party messages whole, and an error of ours that shares their words', async () => {
        const { ignoreErrors, denyUrls } = await optionsFor(VISITORS['a Pixel phone']);
        const ignored = (message: string) => ignoreErrors.some((pattern) => pattern.test(message));

        expect(ignored('Invalid call to runtime.sendMessage(). Tab not found.')).toBe(true);
        expect(ignored('Error invoking postMessage: Java object is gone')).toBe(true);
        expect(ignored('Invalid call to runtime.sendMessage() while saving the alert')).toBe(false);
        expect(denyUrls.some((pattern) => pattern.test('chrome-extension://abcdef/content.js'))).toBe(true);
        expect(denyUrls.some((pattern) => pattern.test('https://board.example/_next/static/chunks/app.js'))).toBe(false);
    });
});
