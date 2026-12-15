/**
 * lib/bot-detection.ts: who is a person, for job views, apply clicks and
 * short link clicks. Self-contained like the module (it imports nothing else
 * and mocks nothing), so a sibling site can copy the two files together.
 *
 * The production request log of 2026-12-15 is the reason for the first
 * block: most of the day's counted job views came from three automated
 * browsers whose user agents look like any person's. Their user
 * agent cannot give them away, and no rule may try (one on browser versions
 * would also catch people on managed computers): the people signal, tested
 * further down, is what keeps them out of the counts.
 */
import { describe, expect, it } from 'vitest';
import {
    HUMAN_VIEW_SIGNALS,
    MAX_VIEW_BEACON_LENGTH,
    classifyUserAgent,
    classifyViewBeacon,
    isHumanViewSignal,
    viewBeaconFor,
} from '@/lib/bot-detection';

const AUTOMATION_WITH_ORDINARY_USER_AGENTS = [
    ['Linux Chrome 152', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36'],
    ['Windows Chrome 154', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/154.0.0.0 Safari/537.36'],
    ['Windows Chrome 145', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36'],
] as const;

const PERSON_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const GOOGLEBOT_UA = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

describe('classifyUserAgent: what a user agent alone cannot tell', () => {
    it.each(AUTOMATION_WITH_ORDINARY_USER_AGENTS)('passes the automated browser sending %s, which only the people signal catches', (_name, ua) => {
        expect(classifyUserAgent(ua)).toEqual({ isBot: false, botName: null, reason: null });
    });

    it.each([
        ['Internet Explorer 11', 'Mozilla/5.0 (Windows NT 6.1; WOW64; Trident/7.0; rv:11.0) like Gecko'],
        ['Chrome 49 on Windows XP', 'Mozilla/5.0 (Windows NT 5.1) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/49.0.2623.112 Safari/537.36'],
        ['Safari 9 on an old iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 9_3_5 like Mac OS X) AppleWebKit/601.1.46 (KHTML, like Gecko) Version/9.0 Mobile/13G36 Safari/601.1'],
        ['Firefox 78', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:78.0) Gecko/20100101 Firefox/78.0'],
    ])('never flags an old browser by its version: %s', (_name, ua) => {
        expect(classifyUserAgent(ua).isBot).toBe(false);
    });

    it.each([
        ['Pinterest app on Android', 'Mozilla/5.0 (Linux; Android 13; SM-S911U Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.6099.144 Mobile Safari/537.36 [Pinterest/Android]'],
        ['Pinterest app on iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [Pinterest/iOS]'],
        ['Facebook app on iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/441.0.0.38.109;FBBV/553000000]'],
        ['LinkedIn app', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.29.1'],
        ['TikTok app', 'Mozilla/5.0 (Linux; Android 12; SM-A525F Build/SP1A.210812.016; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/119.0.6045.193 Mobile Safari/537.36 BytedanceWebview/d8a21c6'],
        ['a CUBOT phone', 'Mozilla/5.0 (Linux; Android 11; CUBOT X50) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'],
        ['a CUBOT phone, model with underscores', 'Mozilla/5.0 (Linux; Android 10; CUBOT_P40 Build/QP1A.190711.020) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'],
    ])('passes a person in %s', (_name, ua) => {
        expect(classifyUserAgent(ua).isBot).toBe(false);
    });
});

describe('classifyUserAgent: clients that name themselves', () => {
    it.each([
        ['meta-webindexer', 'meta-webindexer/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/web-crawlers)', 'ai'],
        ['headless-chrome', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36', 'automation'],
        ['lighthouse', 'Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse', 'monitor'],
        ['googleother', 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.204 Mobile Safari/537.36 (compatible; GoogleOther)', 'search'],
        ['google-inspection', 'Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)', 'search'],
        ['googlebot', GOOGLEBOT_UA, 'search'],
        ['gptbot', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)', 'ai'],
        ['chatgpt-user', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot', 'ai'],
        ['oai-search', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot', 'ai'],
        ['claudebot', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)', 'ai'],
        ['claude-fetcher', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)', 'ai'],
        ['perplexitybot', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)', 'ai'],
        ['perplexity-user', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)', 'ai'],
        ['bytespider', 'Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)', 'ai'],
        ['ccbot', 'CCBot/2.0 (https://commoncrawl.org/faq/)', 'ai'],
        ['meta-externalagent', 'meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)', 'preview'],
        ['amazonbot', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Amazonbot/0.1; +https://developer.amazon.com/support/amazonbot) Chrome/119.0.6045.214 Safari/537.36', 'search'],
        ['ahrefs', 'Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)', 'seo-tool'],
        ['pinterestbot', 'Pinterest/0.2 (+https://www.pinterest.com/bot.html)', 'preview'],
        ['curl', 'curl/8.4.0', 'http-client'],
    ] as const)('names %s', (name, ua, reason) => {
        expect(classifyUserAgent(ua)).toEqual({ isBot: true, botName: name, reason });
    });

    it('catches a client that calls itself a bot or crawler without being listed', () => {
        expect(classifyUserAgent('Mozilla/5.0 (compatible; ExampleIndexBot/0.3; +https://example.com/bot)')).toMatchObject({ isBot: true, reason: 'generic' });
        expect(classifyUserAgent('Mozilla/5.0 (compatible; example-crawler/2.0)')).toMatchObject({ isBot: true, reason: 'generic' });
    });

    it('names a TelegramBot preview Telegram, though it also says TwitterBot', () => {
        expect(classifyUserAgent('TelegramBot (like TwitterBot)').botName).toBe('telegrambot');
    });
});

describe('classifyUserAgent: missing and short user agents', () => {
    it.each([null, undefined, '', '   '])('treats %j as a bot', (ua) => {
        expect(classifyUserAgent(ua)).toEqual({ isBot: true, botName: 'unknown-or-missing', reason: 'missing' });
    });

    it('treats a user agent too short for any browser as a bot', () => {
        expect(classifyUserAgent('Mozilla/5.0')).toEqual({ isBot: true, botName: 'short-user-agent', reason: 'too-short' });
    });

    it('answers a frozen object', () => {
        expect(Object.isFrozen(classifyUserAgent('curl/8.0'))).toBe(true);
        expect(Object.isFrozen(classifyUserAgent(PERSON_UA))).toBe(true);
    });
});

describe('the people signals', () => {
    it('are the five interactions a person makes on a page', () => {
        expect([...HUMAN_VIEW_SIGNALS]).toEqual(['scroll', 'wheel', 'pointerdown', 'touchstart', 'keydown']);
        expect(Object.isFrozen(HUMAN_VIEW_SIGNALS)).toBe(true);
    });

    it('accept only those names', () => {
        for (const signal of HUMAN_VIEW_SIGNALS) expect(isHumanViewSignal(signal)).toBe(true);
        for (const other of ['load', 'mousemove', 'focus', 'visibilitychange', 'SCROLL', '', null, 1, {}]) {
            expect(isHumanViewSignal(other)).toBe(false);
        }
    });
});

describe('viewBeaconFor: when the page sends its view beacon', () => {
    const moment = { eventType: 'scroll', visible: true, webdriver: false, alreadySent: false };

    it('sends { human: true, via } for the first interaction on a page on screen', () => {
        for (const signal of HUMAN_VIEW_SIGNALS) {
            expect(viewBeaconFor({ ...moment, eventType: signal })).toEqual({ human: true, via: signal });
        }
    });

    it('sends nothing under automation', () => {
        expect(viewBeaconFor({ ...moment, webdriver: true })).toBeNull();
    });

    it('sends nothing for a page that is not on screen', () => {
        expect(viewBeaconFor({ ...moment, visible: false })).toBeNull();
    });

    it('sends nothing twice for one job in one tab', () => {
        expect(viewBeaconFor({ ...moment, alreadySent: true })).toBeNull();
    });

    it('sends nothing for an event that is not a person interacting', () => {
        expect(viewBeaconFor({ ...moment, eventType: 'load' })).toBeNull();
        expect(viewBeaconFor({ ...moment, eventType: 'mousemove' })).toBeNull();
    });
});

describe('classifyViewBeacon: whether a posted view is a person', () => {
    const beacon = (body: unknown) => JSON.stringify(body);

    it('counts a person: a browser user agent and { human: true, via }', () => {
        for (const signal of HUMAN_VIEW_SIGNALS) {
            expect(classifyViewBeacon({ userAgent: PERSON_UA, body: beacon({ human: true, via: signal }) })).toEqual({ isBot: false, reason: null });
        }
    });

    it('does not count a known bot, whatever its body says', () => {
        expect(classifyViewBeacon({ userAgent: GOOGLEBOT_UA, body: beacon({ human: true, via: 'scroll' }) })).toEqual({ isBot: true, reason: 'user-agent' });
        expect(classifyViewBeacon({ userAgent: null, body: beacon({ human: true, via: 'scroll' }) })).toEqual({ isBot: true, reason: 'user-agent' });
    });

    it.each(AUTOMATION_WITH_ORDINARY_USER_AGENTS)('does not count the automated browser sending %s when it posts without the signal', (_name, ua) => {
        expect(classifyViewBeacon({ userAgent: ua, body: null })).toEqual({ isBot: true, reason: 'no-human-signal' });
    });

    it('does not count a body that reports automation', () => {
        expect(classifyViewBeacon({ userAgent: PERSON_UA, body: beacon({ human: true, via: 'scroll', webdriver: true }) })).toEqual({ isBot: true, reason: 'webdriver' });
    });

    it.each([
        ['no body', null],
        ['an empty body', ''],
        ['a body that is not JSON', 'human=true&via=scroll'],
        ['a JSON value that is not an object', beacon(['human', 'scroll'])],
        ['human not exactly true', beacon({ human: 'true', via: 'scroll' })],
        ['no via', beacon({ human: true })],
        ['an unknown via', beacon({ human: true, via: 'load' })],
        ['a body far larger than a beacon', beacon({ human: true, via: 'scroll', pad: 'x'.repeat(2000) })],
    ])('does not count %s', (_name, body) => {
        expect(classifyViewBeacon({ userAgent: PERSON_UA, body })).toEqual({ isBot: true, reason: 'no-human-signal' });
    });

    it('accepts exactly what viewBeaconFor sends', () => {
        const sent = viewBeaconFor({ eventType: 'touchstart', visible: true, webdriver: false, alreadySent: false });
        expect(classifyViewBeacon({ userAgent: PERSON_UA, body: JSON.stringify(sent) }).isBot).toBe(false);
    });

    it('reads a body up to MAX_VIEW_BEACON_LENGTH, which every real beacon fits well inside', () => {
        for (const signal of HUMAN_VIEW_SIGNALS) {
            expect(JSON.stringify({ human: true, via: signal }).length).toBeLessThan(MAX_VIEW_BEACON_LENGTH / 10);
        }
        const atLimit = JSON.stringify({ human: true, via: 'scroll', pad: '' });
        const padded = atLimit.replace('"pad":""', `"pad":"${'x'.repeat(MAX_VIEW_BEACON_LENGTH - atLimit.length)}"`);
        expect(padded).toHaveLength(MAX_VIEW_BEACON_LENGTH);
        expect(classifyViewBeacon({ userAgent: PERSON_UA, body: padded }).isBot).toBe(false);
        expect(classifyViewBeacon({ userAgent: PERSON_UA, body: `${padded} ` })).toEqual({ isBot: true, reason: 'no-human-signal' });
    });
});
