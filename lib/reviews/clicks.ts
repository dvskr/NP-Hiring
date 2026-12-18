import { Redis } from '@upstash/redis';
import { redisKey } from '@/lib/redis-key';
import { REVIEW_PLATFORMS, readReviewSettings, reviewLinkFor, type ReviewPlatform } from '@/lib/reviews/config';
import type { ReviewLineId, ReviewLineView } from '@/lib/reviews/line-copy';

const ALLOWED_SOURCES = new Set(['L1', 'L2', 'E1', 'E3', 'S1', 'B1']);

/** One day's counts, under this board's namespace: the writers and the admin reader share these. */
const clicksKey = (day: string): string => redisKey(`reviews:clicks:${day}`);
const asksKey = (day: string): string => redisKey(`reviews:asks:${day}`);

function getRedis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

export function reviewClickSourceOf(raw: string | null): string | null {
  return raw && ALLOWED_SOURCES.has(raw) ? raw : null;
}

export function reviewLineView(line: ReviewLineId): ReviewLineView | null {
  const settings = readReviewSettings();
  const platform: ReviewPlatform = line === 'L1' ? settings.mainPlatform : 'trustpilot';
  const link = reviewLinkFor(platform, settings);
  if (!link) return null;
  return {
    line,
    site: link.name,
    href: `/api/reviews/go?to=${platform}&from=${line}`,
  };
}

export async function recordReviewClick(input: { platform: ReviewPlatform; source: string }): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  const day = new Date().toISOString().slice(0, 10);
  const key = clicksKey(day);
  await Promise.all([
    redis.hincrby(key, `${input.platform}:${input.source}`, 1).catch(() => {}),
    redis.expire(key, 120 * 86400).catch(() => {}),
  ]);
}

export async function recordReviewAsk(platform: ReviewPlatform): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  const day = new Date().toISOString().slice(0, 10);
  const key = asksKey(day);
  await Promise.all([
    redis.hincrby(key, platform, 1).catch(() => {}),
    redis.expire(key, 120 * 86400).catch(() => {}),
  ]);
}

export interface ReviewPlatformSummary {
  readonly platform: ReviewPlatform;
  readonly name: string;
  readonly asks: number;
  readonly clicks: number;
  readonly clicksBySource: Record<string, number>;
}

export interface ReviewAdminFigures {
  readonly setup: {
    readonly mainSite: string;
    readonly mainSet: boolean;
    readonly trustpilotSet: boolean;
    readonly asksOn: boolean;
  };
  readonly totals: { readonly asks: number; readonly clicks: number };
  readonly platforms: readonly ReviewPlatformSummary[];
}

export async function loadReviewAdminFigures(days: number = 30): Promise<ReviewAdminFigures> {
  const settings = readReviewSettings();
  const mainLink = reviewLinkFor(settings.mainPlatform, settings);
  const byPlatform: Record<ReviewPlatform, { asks: number; clicks: number; clicksBySource: Record<string, number> }> = {
    g2: { asks: 0, clicks: 0, clicksBySource: {} },
    capterra: { asks: 0, clicks: 0, clicksBySource: {} },
    trustpilot: { asks: 0, clicks: 0, clicksBySource: {} },
  };

  const redis = getRedis();
  if (redis) {
    const now = Date.now();
    const dates = Array.from({ length: Math.min(Math.max(days, 1), 90) }, (_, i) =>
      new Date(now - i * 86400_000).toISOString().slice(0, 10),
    );
    const clickMaps = await Promise.all(
      dates.map((d) => redis.hgetall<Record<string, number | string>>(clicksKey(d)).catch(() => null)),
    );
    const askMaps = await Promise.all(
      dates.map((d) => redis.hgetall<Record<string, number | string>>(asksKey(d)).catch(() => null)),
    );
    for (const m of clickMaps) {
      if (!m) continue;
      for (const [k, raw] of Object.entries(m)) {
        const [plat, src] = k.split(':');
        const n = Number(raw) || 0;
        if (plat in byPlatform && src) {
          const entry = byPlatform[plat as ReviewPlatform];
          entry.clicks += n;
          entry.clicksBySource[src] = (entry.clicksBySource[src] || 0) + n;
        }
      }
    }
    for (const m of askMaps) {
      if (!m) continue;
      for (const [plat, raw] of Object.entries(m)) {
        const n = Number(raw) || 0;
        if (plat in byPlatform) byPlatform[plat as ReviewPlatform].asks += n;
      }
    }
  }

  const labels: Record<ReviewPlatform, string> = { g2: 'G2', capterra: 'Capterra', trustpilot: 'Trustpilot' };
  const platforms: ReviewPlatformSummary[] = REVIEW_PLATFORMS.map((p) => ({
    platform: p,
    name: labels[p],
    asks: byPlatform[p].asks,
    clicks: byPlatform[p].clicks,
    clicksBySource: byPlatform[p].clicksBySource,
  }));

  return {
    setup: {
      mainSite: settings.mainSiteName,
      mainSet: mainLink !== null,
      trustpilotSet: settings.trustpilotUrl !== null,
      asksOn: settings.asksApproved,
    },
    totals: {
      asks: platforms.reduce((s, r) => s + r.asks, 0),
      clicks: platforms.reduce((s, r) => s + r.clicks, 0),
    },
    platforms,
  };
}
