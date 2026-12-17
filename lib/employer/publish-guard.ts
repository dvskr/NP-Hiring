import crypto from 'crypto';
import { Redis } from '@upstash/redis';

export const PUBLISH_CLAIM_TTL_SECONDS = 60 * 60 * 24;
export const PUBLISH_IN_PROGRESS_CODE = 'publish_in_progress';

function getRedis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

export function publishRequestKey(userId: string, body: unknown): string {
  return crypto.createHash('sha256').update(`${userId}\n${canonicalJson(body)}`).digest('hex');
}

export type PublishClaimResult =
  | { kind: 'claimed'; key: string | null }
  | { kind: 'in_progress' }
  | { kind: 'replay'; payload: Record<string, unknown> };

export async function claimPublishRequest(userId: string, body: unknown): Promise<PublishClaimResult> {
  const redis = getRedis();
  if (!redis) return { kind: 'claimed', key: null };

  const hash = publishRequestKey(userId, body);
  const redisKey = `np_hiring:publish-claim:v1:${hash}`;
  try {
    const acquired = await redis.set(redisKey, JSON.stringify({ status: 'in_progress', at: Date.now() }), {
      nx: true,
      ex: 360,
    });
    if (acquired === 'OK') return { kind: 'claimed', key: redisKey };

    const existing = await redis.get<string | Record<string, unknown>>(redisKey);
    const parsed = typeof existing === 'string' ? (JSON.parse(existing) as Record<string, unknown>) : existing;
    if (parsed && parsed.status === 'done' && parsed.payload && typeof parsed.payload === 'object') {
      return { kind: 'replay', payload: parsed.payload as Record<string, unknown> };
    }
    return { kind: 'in_progress' };
  } catch {
    return { kind: 'claimed', key: null };
  }
}

export async function completePublishClaim(redisKey: string | null, payload: Record<string, unknown>): Promise<void> {
  if (!redisKey) return;
  const redis = getRedis();
  if (!redis) return;
  await redis.set(redisKey, JSON.stringify({ status: 'done', payload }), { ex: PUBLISH_CLAIM_TTL_SECONDS }).catch(() => {});
}

export async function releasePublishClaim(redisKey: string | null): Promise<void> {
  if (!redisKey) return;
  const redis = getRedis();
  if (!redis) return;
  await redis.del(redisKey).catch(() => {});
}
