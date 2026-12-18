import { Redis } from '@upstash/redis';
import { brand } from '@/config/brand';
import { logger } from '@/lib/logger';
import { redisKey } from '@/lib/redis-key';

export interface PaidPostEditEvent {
  readonly jobId: string;
  readonly title: string;
  readonly employer: string;
  readonly editedAt: string;
  readonly changedFields: readonly string[];
}

const QUEUE_KEY = redisKey('paid-post-edit-alerts:v1');

function getRedis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

export async function queuePaidPostEditAlert(event: PaidPostEditEvent): Promise<void> {
  const redis = getRedis();
  if (!redis) {
    logger.info('paid-post-edit-alert (no redis)', { jobId: event.jobId, title: event.title });
    return;
  }
  await redis.rpush(QUEUE_KEY, JSON.stringify(event)).catch(() => {});
  await redis.expire(QUEUE_KEY, 7 * 86400).catch(() => {});
}

export async function drainPaidPostEditAlerts(maxItems: number = 50): Promise<PaidPostEditEvent[]> {
  const redis = getRedis();
  if (!redis) return [];
  const items = await redis.lrange<string>(QUEUE_KEY, 0, maxItems - 1).catch(() => []);
  if (!items || items.length === 0) return [];
  await redis.ltrim(QUEUE_KEY, items.length, -1).catch(() => {});
  const out: PaidPostEditEvent[] = [];
  for (const raw of items) {
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (parsed && typeof parsed.jobId === 'string') out.push(parsed as PaidPostEditEvent);
    } catch {
      // ignore malformed entry
    }
  }
  return out;
}

export function buildSupportEditAlertSummary(events: readonly PaidPostEditEvent[]): { subject: string; text: string } {
  const subject = `[${brand.name}] ${events.length} live paid post edit${events.length === 1 ? '' : 's'}`;
  const text = events
    .map((e) => `- ${e.title} (${e.employer}) · ${e.changedFields.join(', ') || 'updated'} · ${e.editedAt}`)
    .join('\n');
  return { subject, text };
}
