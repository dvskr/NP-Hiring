/**
 * Who is a person: the one place the job board decides it, for job views,
 * apply clicks and short link clicks. Self-contained on purpose (no imports at
 * all), so it runs in the browser and on the server, and a sibling site can
 * copy it whole together with tests/lib/bot-detection.test.ts.
 *
 * Exports
 *   classifyUserAgent(userAgent) -> { isBot, botName, reason }
 *       Known bots, crawlers, link previewers, monitors and HTTP libraries,
 *       by the user agent alone.
 *       reason: 'missing' | 'too-short' | 'preview' | 'search' | 'ai'
 *             | 'seo-tool' | 'automation' | 'monitor' | 'http-client'
 *             | 'generic', or null for a browser.
 *   HUMAN_VIEW_SIGNALS, HumanViewSignal, isHumanViewSignal(value)
 *       The interactions that show a person is on a job page:
 *       'scroll' | 'wheel' | 'pointerdown' | 'touchstart' | 'keydown'.
 *   ViewBeaconBody = { human: true, via: HumanViewSignal }
 *       What the job page posts when it counts a view.
 *   viewBeaconFor({ eventType, visible, webdriver, alreadySent }) -> ViewBeaconBody | null
 *       Browser side: whether this interaction sends the view beacon.
 *   classifyViewBeacon({ userAgent, body }) -> { isBot, reason }
 *       Server side: whether a posted view beacon is a person.
 *       reason: 'user-agent' | 'webdriver' | 'no-human-signal', or null for
 *       a person.
 *   MAX_VIEW_BEACON_LENGTH
 *       The longest body a beacon has; a longer one is not read.
 *
 * Why both halves: a user agent is only what the client says it is.
 * Automation driving a real browser sends an ordinary one (on 2026-12-15
 * most job views counted as people came from three such browsers), and no
 * rule may guess from browser versions, because people on managed computers
 * run old ones. What automation rarely does is scroll, tap or type on the
 * page, so a view counts only when the page reports one of those first.
 *
 * What it cannot stop: the signal is the client's word. A script that posts
 * { human: true, via } itself, or a browser driven to scroll, tap or type,
 * still counts. 'scroll' is the weakest of the five: a script that scrolls
 * the page to load more of it fires it too. It keeps out the automation that
 * only loads and renders pages, which is what filled the counts.
 */

// ─── User agents ───

/** Why a user agent reads as automated. */
export type UserAgentBotReason =
    /** No user agent, or only spaces. Real browsers always send one. */
    | 'missing'
    /** Shorter than any browser's, and no named bot. */
    | 'too-short'
    /** Builds a link card when someone shares a URL. */
    | 'preview'
    /** Indexes pages for a search engine. */
    | 'search'
    /** Fetches pages for an AI model or assistant. */
    | 'ai'
    /** SEO and marketing crawlers. */
    | 'seo-tool'
    /** A headless or automated browser that says so. */
    | 'automation'
    /** Uptime and performance checkers. */
    | 'monitor'
    /** A programming library or command line client. */
    | 'http-client'
    /** Names itself a bot, crawler, spider or scraper without being one we list. */
    | 'generic';

export interface UserAgentClass {
    readonly isBot: boolean;
    /** Short label of the matched client (e.g. 'googlebot'), null for a browser. */
    readonly botName: string | null;
    /** Why it is a bot, null for a browser. */
    readonly reason: UserAgentBotReason | null;
}

interface BotRule {
    readonly pattern: RegExp;
    readonly name: string;
    readonly reason: UserAgentBotReason;
}

/** Shorter than any browser's user agent: "Mozilla/5.0" alone is 11 characters. */
const MIN_BROWSER_UA_LENGTH = 20;

const rule = (pattern: RegExp, name: string, reason: UserAgentBotReason): BotRule =>
    Object.freeze({ pattern, name, reason });

// Order matters: a more specific name comes before any name it contains.
// TelegramBot's real user agent is "TelegramBot (like TwitterBot)", so
// Telegram is tested before Twitter, and every named rule before the generic
// words at the end.
const NAMED_RULES: ReadonlyArray<BotRule> = Object.freeze([
    // Link previews.
    rule(/facebookexternalhit/i, 'facebookexternalhit', 'preview'),
    rule(/facebookcatalog/i, 'facebookcatalog', 'preview'),
    rule(/\bfacebot\b/i, 'facebot', 'preview'),
    rule(/Meta-ExternalAgent/i, 'meta-externalagent', 'preview'),
    rule(/Meta-ExternalFetcher/i, 'meta-externalfetcher', 'preview'),
    rule(/meta-webindexer/i, 'meta-webindexer', 'ai'),
    rule(/LinkedInBot/i, 'linkedinbot', 'preview'),
    rule(/TelegramBot/i, 'telegrambot', 'preview'),
    rule(/Twitterbot/i, 'twitterbot', 'preview'),
    rule(/Slackbot/i, 'slackbot', 'preview'),
    rule(/Discordbot/i, 'discordbot', 'preview'),
    rule(/WhatsApp/i, 'whatsapp', 'preview'),
    // The crawler sends "Pinterest/0.2" or "Pinterestbot/1.0". The app's own
    // browser adds "[Pinterest/Android]" or "[Pinterest/iOS]" to a person's
    // user agent, so only a version number after the slash marks the crawler.
    rule(/Pinterest(?:bot)?\/\d/i, 'pinterestbot', 'preview'),
    rule(/redditbot/i, 'redditbot', 'preview'),
    rule(/SkypeUriPreview/i, 'skype-preview', 'preview'),
    rule(/vkShare/i, 'vk-share', 'preview'),
    rule(/Embedly/i, 'embedly', 'preview'),
    rule(/Iframely/i, 'iframely', 'preview'),
    // Search engines. Google's inspection and other fetchers carry no "bot".
    rule(/Googlebot/i, 'googlebot', 'search'),
    rule(/AdsBot-Google/i, 'adsbot-google', 'search'),
    rule(/Google-InspectionTool/i, 'google-inspection', 'search'),
    rule(/GoogleOther/i, 'googleother', 'search'),
    rule(/Storebot-Google|Google-Read-Aloud|Mediapartners-Google|FeedFetcher-Google|APIs-Google|Google-Site-Verification/i, 'google-fetcher', 'search'),
    rule(/Bingbot/i, 'bingbot', 'search'),
    rule(/BingPreview/i, 'bing-preview', 'search'),
    rule(/DuckDuckBot/i, 'duckduckbot', 'search'),
    rule(/Yandex/i, 'yandex', 'search'),
    rule(/Baiduspider/i, 'baidu', 'search'),
    rule(/Applebot/i, 'applebot', 'search'),
    rule(/Amazonbot/i, 'amazonbot', 'search'),
    rule(/PetalBot/i, 'petalbot', 'search'),
    rule(/slurp/i, 'slurp', 'search'),
    // AI crawlers, and assistants fetching a page for someone's question.
    rule(/OAI-SearchBot/i, 'oai-search', 'ai'),
    rule(/GPTBot/i, 'gptbot', 'ai'),
    rule(/ChatGPT-User/i, 'chatgpt-user', 'ai'),
    rule(/ClaudeBot/i, 'claudebot', 'ai'),
    rule(/Claude-User|Claude-SearchBot/i, 'claude-fetcher', 'ai'),
    rule(/anthropic-ai/i, 'anthropic-ai', 'ai'),
    rule(/PerplexityBot/i, 'perplexitybot', 'ai'),
    rule(/Perplexity-User/i, 'perplexity-user', 'ai'),
    rule(/Bytespider/i, 'bytespider', 'ai'),
    rule(/CCBot/i, 'ccbot', 'ai'),
    rule(/cohere-ai/i, 'cohere-ai', 'ai'),
    rule(/MistralAI-User/i, 'mistralai-user', 'ai'),
    rule(/DuckAssistBot/i, 'duckassistbot', 'ai'),
    rule(/Diffbot/i, 'diffbot', 'ai'),
    rule(/YouBot/i, 'youbot', 'ai'),
    // SEO crawlers. Moz by name only: a bare "moz" matches "Mozilla", which
    // opens every browser's user agent.
    rule(/semrush/i, 'semrush', 'seo-tool'),
    rule(/ahrefs/i, 'ahrefs', 'seo-tool'),
    rule(/rogerbot/i, 'rogerbot', 'seo-tool'),
    rule(/DotBot/i, 'dotbot', 'seo-tool'),
    rule(/moz\.com/i, 'moz', 'seo-tool'),
    rule(/MJ12bot|majestic/i, 'majestic', 'seo-tool'),
    rule(/serpstat/i, 'serpstat', 'seo-tool'),
    // Automated browsers that name themselves, and page checkers.
    rule(/HeadlessChrome/i, 'headless-chrome', 'automation'),
    rule(/\bPhantomJS\b/i, 'phantomjs', 'automation'),
    rule(/\bPlaywright\b/i, 'playwright', 'automation'),
    rule(/Puppeteer/i, 'puppeteer', 'automation'),
    rule(/Lighthouse/i, 'lighthouse', 'monitor'),
    rule(/PageSpeed/i, 'pagespeed', 'monitor'),
    rule(/GTmetrix/i, 'gtmetrix', 'monitor'),
    rule(/UptimeRobot/i, 'uptimerobot', 'monitor'),
    rule(/Pingdom/i, 'pingdom', 'monitor'),
    rule(/Better-Uptime/i, 'betteruptime', 'monitor'),
    rule(/StatusCake/i, 'statuscake', 'monitor'),
    rule(/statuspage/i, 'statuspage', 'monitor'),
    rule(/monitoring/i, 'monitoring', 'monitor'),
    // Libraries and command line clients.
    rule(/curl/i, 'curl', 'http-client'),
    rule(/wget/i, 'wget', 'http-client'),
    rule(/python-requests/i, 'python-requests', 'http-client'),
    rule(/python-urllib|aiohttp|python-httpx/i, 'python-http', 'http-client'),
    rule(/axios/i, 'axios', 'http-client'),
    rule(/node-fetch|undici/i, 'node-fetch', 'http-client'),
    rule(/go-http-client/i, 'go-http-client', 'http-client'),
    rule(/okhttp/i, 'okhttp', 'http-client'),
    rule(/Apache-HttpClient/i, 'apache-httpclient', 'http-client'),
    rule(/java\//i, 'java', 'http-client'),
    rule(/ruby/i, 'ruby', 'http-client'),
    rule(/libwww-perl/i, 'libwww-perl', 'http-client'),
    rule(/Scrapy/i, 'scrapy', 'http-client'),
]);

// A phone maker's name ends in "bot", and its models put it in the user agent
// ("Android 11; CUBOT X50", "CUBOT_P40"): a person, whatever the generic rule
// below says.
const PHONE_BRANDS_ENDING_IN_BOT = /cubot/gi;

const GENERIC_RULES: ReadonlyArray<BotRule> = Object.freeze([
    rule(/bot/i, 'generic-bot', 'generic'),
    rule(/crawl/i, 'generic-crawler', 'generic'),
    rule(/spider/i, 'generic-spider', 'generic'),
    rule(/scraper/i, 'generic-scraper', 'generic'),
]);

const BROWSER: UserAgentClass = Object.freeze({ isBot: false, botName: null, reason: null });

const asBot = (botName: string, reason: UserAgentBotReason): UserAgentClass =>
    Object.freeze({ isBot: true, botName, reason });

/** Classify one user agent. Frozen result, never throws. */
export function classifyUserAgent(userAgent: string | null | undefined): UserAgentClass {
    if (!userAgent || userAgent.trim().length === 0) return asBot('unknown-or-missing', 'missing');

    for (const { pattern, name, reason } of NAMED_RULES) {
        if (pattern.test(userAgent)) return asBot(name, reason);
    }
    const withoutPhoneBrands = userAgent.replace(PHONE_BRANDS_ENDING_IN_BOT, '');
    for (const { pattern, name, reason } of GENERIC_RULES) {
        if (pattern.test(withoutPhoneBrands)) return asBot(name, reason);
    }
    if (userAgent.trim().length < MIN_BROWSER_UA_LENGTH) return asBot('short-user-agent', 'too-short');
    return BROWSER;
}

// ─── The people signal on a job page ───

/**
 * The interactions that show a person is on the page. A person scrolls with
 * a wheel or trackpad (wheel), a finger (touchstart), the keyboard (keydown)
 * or the scroll bar (pointerdown, scroll); a page that is only loaded and
 * rendered sends none of them.
 */
export const HUMAN_VIEW_SIGNALS = Object.freeze(['scroll', 'wheel', 'pointerdown', 'touchstart', 'keydown'] as const);

export type HumanViewSignal = (typeof HUMAN_VIEW_SIGNALS)[number];

export function isHumanViewSignal(value: unknown): value is HumanViewSignal {
    return typeof value === 'string' && (HUMAN_VIEW_SIGNALS as readonly string[]).includes(value);
}

/** What the job page posts when it counts a view: the interaction that showed a person. */
export interface ViewBeaconBody {
    readonly human: true;
    readonly via: HumanViewSignal;
}

export interface ViewBeaconMoment {
    /** The DOM event's type. */
    readonly eventType: string;
    /** document.visibilityState is 'visible'. */
    readonly visible: boolean;
    /** navigator.webdriver: true when automation drives the browser. */
    readonly webdriver: boolean;
    /** This tab already counted this job (sessionStorage). */
    readonly alreadySent: boolean;
}

/**
 * Browser side: the beacon to send for this interaction, or null to send
 * nothing. At most one per job per tab, only for a page on screen, never
 * under automation, and only for an interaction a person makes.
 */
export function viewBeaconFor(moment: ViewBeaconMoment): ViewBeaconBody | null {
    if (moment.webdriver || moment.alreadySent || !moment.visible) return null;
    if (!isHumanViewSignal(moment.eventType)) return null;
    const beacon: ViewBeaconBody = { human: true, via: moment.eventType };
    return Object.freeze(beacon);
}

/** Why a posted view is not counted as a person. */
export type ViewBotReason =
    /** classifyUserAgent says bot. */
    | 'user-agent'
    /** The body reports webdriver: true (automation that still posted). */
    | 'webdriver'
    /** No body, a body that is not JSON, or no { human: true, via } with a known via. */
    | 'no-human-signal';

export interface ViewBeaconVerdict {
    readonly isBot: boolean;
    /** Why it is not a person, null for a person. */
    readonly reason: ViewBotReason | null;
}

export interface ViewBeaconRequest {
    /** The request's User-Agent header. */
    readonly userAgent: string | null | undefined;
    /** The request body as text (null or '' when there is none). */
    readonly body: string | null | undefined;
}

/**
 * A beacon body is a few dozen bytes; anything far larger is not ours, and a
 * server can decline to read it at all (its Content-Length says so).
 */
export const MAX_VIEW_BEACON_LENGTH = 1024;

function parseBody(body: string | null | undefined): Record<string, unknown> | null {
    if (!body || body.length > MAX_VIEW_BEACON_LENGTH) return null;
    try {
        const parsed: unknown = JSON.parse(body);
        return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
            ? (parsed as Record<string, unknown>)
            : null;
    } catch {
        return null;
    }
}

const PERSON: ViewBeaconVerdict = Object.freeze({ isBot: false, reason: null });
const notPerson = (reason: ViewBotReason): ViewBeaconVerdict => Object.freeze({ isBot: true, reason });

/**
 * Server side: a posted view is a person only when the user agent is not a
 * known bot and the body carries { human: true, via } with a known via.
 * Checked in that order, so the reason names the first test that failed.
 */
export function classifyViewBeacon(request: ViewBeaconRequest): ViewBeaconVerdict {
    if (classifyUserAgent(request.userAgent).isBot) return notPerson('user-agent');
    const body = parseBody(request.body);
    if (!body) return notPerson('no-human-signal');
    if (body.webdriver === true) return notPerson('webdriver');
    if (body.human !== true || !isHumanViewSignal(body.via)) return notPerson('no-human-signal');
    return PERSON;
}
