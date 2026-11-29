/**
 * What the browser Sentry client leaves out, and what it must not.
 *
 * It ignores two third-party messages and the scripts that in-app browsers and
 * extensions inject. It does not look at the user agent: a filter that turned
 * it off for crawlers (2026-11-28) was taken out the next day, because the
 * posts it was measured on were session pings, which do not use the error
 * allowance, and Sentry filters crawler errors on arrival.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

const init = vi.fn();
vi.mock('@sentry/nextjs', () => ({
    init: (options: unknown) => init(options),
    captureRouterTransitionStart: vi.fn(),
}));
vi.mock('@/lib/private-url', () => ({ scrubSentryEvent: (event: unknown) => event }));

const previousDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
const DSN = 'https://public@o1.ingest.sentry.io/1';

interface ClientOptions { enabled: boolean; ignoreErrors: RegExp[]; denyUrls: RegExp[] }

async function optionsFor(userAgent: string, dsn: string = DSN): Promise<ClientOptions> {
    vi.resetModules();
    init.mockReset();
    vi.stubGlobal('navigator', { userAgent });
    process.env.NEXT_PUBLIC_SENTRY_DSN = dsn;
    await import('@/instrumentation-client');
    return init.mock.calls[0][0];
}

afterEach(() => {
    vi.unstubAllGlobals();
    if (previousDsn === undefined) delete process.env.NEXT_PUBLIC_SENTRY_DSN;
    else process.env.NEXT_PUBLIC_SENTRY_DSN = previousDsn;
});

const USER_AGENTS: Record<string, string> = {
    'a Pixel phone': 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    'an iPhone': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    'a CUBOT phone': 'Mozilla/5.0 (Linux; Android 11; CUBOT X30 Build/RP1A.200720.011) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
    Googlebot: 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.8103.78 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    Bingbot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0.1938.76 Safari/537.36',
    'a headless browser': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36',
};

describe('the browser Sentry client', () => {
    for (const [name, userAgent] of Object.entries(USER_AGENTS)) {
        it(`is on for ${name}`, async () => {
            expect((await optionsFor(userAgent)).enabled).toBe(true);
        });
    }

    it('is off where no DSN is set', async () => {
        expect((await optionsFor(USER_AGENTS['a Pixel phone'], '')).enabled).toBe(false);
    });

    it('ignores the two third-party messages whole, but not an error of ours that shares their words', async () => {
        const { ignoreErrors, denyUrls } = await optionsFor(USER_AGENTS['a Pixel phone']);
        const ignored = (message: string) => ignoreErrors.some((pattern) => pattern.test(message));

        expect(ignored('Invalid call to runtime.sendMessage(). Tab not found.')).toBe(true);
        expect(ignored('Error invoking postMessage: Java object is gone')).toBe(true);
        expect(ignored('Invalid call to runtime.sendMessage() while saving the alert')).toBe(false);
        expect(denyUrls.some((pattern) => pattern.test('chrome-extension://abcdef/content.js'))).toBe(true);
        expect(denyUrls.some((pattern) => pattern.test('https://board.example/_next/static/chunks/app.js'))).toBe(false);
    });
});
