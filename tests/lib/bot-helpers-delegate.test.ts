/**
 * The two older bot helpers read lib/bot-detection.ts, the one set of rules:
 * isBotUserAgent (lib/bot-user-agent.ts) and identifyBot
 * (lib/shortlinks/bots.ts, short link clicks) answer what classifyUserAgent
 * answers, so a rule added there reaches every counter.
 */
import { describe, expect, it } from 'vitest';
import { classifyUserAgent } from '@/lib/bot-detection';
import { isBotUserAgent } from '@/lib/bot-user-agent';
import { identifyBot } from '@/lib/shortlinks/bots';

const SAMPLES = [
    null,
    'Mozilla/5.0',
    'meta-webindexer/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/web-crawlers)',
    'Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)',
    'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.204 Mobile Safari/537.36 (compatible; GoogleOther)',
    'Mozilla/5.0 (Linux; Android 13; SM-S911U Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.6099.144 Mobile Safari/537.36 [Pinterest/Android]',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/154.0.0.0 Safari/537.36',
];

describe('isBotUserAgent', () => {
    it.each(SAMPLES)('agrees with classifyUserAgent for %j', (ua) => {
        expect(isBotUserAgent(ua)).toBe(classifyUserAgent(ua).isBot);
    });
});

describe('identifyBot', () => {
    it.each(SAMPLES)('agrees with classifyUserAgent for %j', (ua) => {
        const { isBot, botName } = classifyUserAgent(ua);
        expect(identifyBot(ua)).toEqual({ isBot, botName });
    });

    it('now catches the crawlers the short link list did not name', () => {
        expect(identifyBot('Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)')).toEqual({ isBot: true, botName: 'google-inspection' });
        expect(identifyBot('meta-webindexer/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/web-crawlers)')).toEqual({ isBot: true, botName: 'meta-webindexer' });
    });

    it('no longer takes a person in the Pinterest app for the Pinterest crawler', () => {
        expect(identifyBot(SAMPLES[5])).toEqual({ isBot: false, botName: null });
    });
});
