import { Redis } from '@upstash/redis';
import { logger } from '@/lib/logger';
import { redisKey } from '@/lib/redis-key';

/**
 * The admin switch for the no-account note. OFF until an admin turns it on:
 * the key holds 'on' only after that, and a missing key, any other value, a
 * missing store or a failed read all read as off. Before 2026-12-17 a
 * missing key read as on, so anything wired to the switch would have started
 * on without anyone choosing it. The key carries this board's namespace
 * (lib/redis-key.ts), as every key in the shared store does.
 */
export const NO_ACCOUNT_NOTE_SWITCH_KEY = redisKey('switch:no-account-note');
const ON = 'on';
const STORE_TIMEOUT_MS = 2_000;

let client: Redis | null | undefined;
let localOn = false;

function store(): Redis | null {
  if (client !== undefined) return client;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  client = url && token ? new Redis({ url, token }) : null;
  return client;
}

function withinDeadline<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`no answer within ${STORE_TIMEOUT_MS} ms`)), STORE_TIMEOUT_MS);
  });
  return Promise.race([work, deadline]).finally(() => clearTimeout(timer));
}

export async function isNoAccountNoteOn(): Promise<boolean> {
  const redis = store();
  if (!redis) return process.env.NODE_ENV === 'production' ? false : localOn;
  try {
    return (await withinDeadline(redis.get<string>(NO_ACCOUNT_NOTE_SWITCH_KEY))) === ON;
  } catch (error) {
    logger.warn('no-account note switch read failed; defaulting off', { err: error instanceof Error ? error.name : typeof error });
    return false;
  }
}

export async function setNoAccountNoteOn(on: boolean): Promise<void> {
  const redis = store();
  if (!redis) {
    if (process.env.NODE_ENV === 'production') throw new Error('no store to keep the switch in');
    localOn = on;
    return;
  }
  if (on) await withinDeadline(redis.set(NO_ACCOUNT_NOTE_SWITCH_KEY, ON));
  else await withinDeadline(redis.del(NO_ACCOUNT_NOTE_SWITCH_KEY));
}
