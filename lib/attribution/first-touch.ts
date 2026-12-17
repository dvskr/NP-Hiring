import { parseAttributionCookie } from '@/lib/analytics';
import { FIRST_TOUCH_TTL_MS, validHost, validSlug } from '@/lib/attribution/first-touch-rules';

export { FIRST_TOUCH_TTL_MS, validHost, validSlug };

export const FIRST_TOUCH_KEY = 'np_hiring_first_touch';
const CLOCK_SKEW_MS = 24 * 60 * 60 * 1000;

export interface FirstTouch {
  readonly referrerHost: string | null;
  readonly source: string | null;
  readonly medium: string | null;
  readonly campaign: string | null;
  readonly at: string;
}

function bareHost(host: string): string {
  return host.toLowerCase().replace(/^www\./, '');
}

export function referrerHostOf(referrer: string, ownHost: string): string | null {
  if (!referrer) return null;
  let url: URL;
  try {
    url = new URL(referrer);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = validHost(url.hostname);
  if (!host || bareHost(host) === bareHost(ownHost)) return null;
  return host;
}

interface Campaign {
  source: string | null;
  medium: string | null;
  campaign: string | null;
}

export function campaignFromSearch(search: string): Campaign {
  const params = new URLSearchParams(search);
  return {
    source: validSlug(params.get('utm_source')),
    medium: validSlug(params.get('utm_medium')),
    campaign: validSlug(params.get('utm_campaign')),
  };
}

export function buildFirstTouch(input: {
  referrer: string;
  ownHost: string;
  cookie: string;
  search: string;
  now: Date;
}): FirstTouch {
  const rawCookie = parseAttributionCookie(input.cookie) as Record<string, string | undefined> | null;
  const fromAddress = campaignFromSearch(input.search);
  const campaign: Campaign = rawCookie
    ? {
        source: rawCookie.campaign_source ?? rawCookie.source ?? null,
        medium: rawCookie.campaign_medium ?? rawCookie.medium ?? null,
        campaign: rawCookie.campaign_name ?? rawCookie.campaign ?? null,
      }
    : fromAddress;
  return {
    referrerHost: referrerHostOf(input.referrer, input.ownHost),
    ...campaign,
    at: input.now.toISOString(),
  };
}

export function serializeFirstTouch(touch: FirstTouch): string {
  return JSON.stringify(touch);
}

export function parseStoredFirstTouch(raw: string | null, now: Date): FirstTouch | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const record = parsed as Record<string, unknown>;
  if (typeof record.at !== 'string') return null;
  const at = Date.parse(record.at);
  if (Number.isNaN(at)) return null;
  if (at > now.getTime() + CLOCK_SKEW_MS || now.getTime() - at > FIRST_TOUCH_TTL_MS) return null;
  return {
    referrerHost: validHost(record.referrerHost),
    source: validSlug(record.source),
    medium: validSlug(record.medium),
    campaign: validSlug(record.campaign),
    at: new Date(at).toISOString(),
  };
}

function browserStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function readFirstTouch(now: Date = new Date()): FirstTouch | null {
  try {
    const storage = browserStorage();
    return storage ? parseStoredFirstTouch(storage.getItem(FIRST_TOUCH_KEY), now) : null;
  } catch {
    return null;
  }
}

export function recordFirstTouch(now: Date = new Date()): void {
  try {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const storage = browserStorage();
    if (!storage) return;
    if (parseStoredFirstTouch(storage.getItem(FIRST_TOUCH_KEY), now)) return;
    const touch = buildFirstTouch({
      referrer: document.referrer || '',
      ownHost: window.location.hostname || '',
      cookie: document.cookie || '',
      search: window.location.search || '',
      now,
    });
    if (!touch.referrerHost && !touch.source && !touch.medium && !touch.campaign) return;
    storage.setItem(FIRST_TOUCH_KEY, serializeFirstTouch(touch));
  } catch {
    // Storage refused (private mode / blocked) — record nothing.
  }
}
