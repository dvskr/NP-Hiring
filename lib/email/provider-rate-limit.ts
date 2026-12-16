import { PROVIDER_UNAVAILABLE, type SendFailure } from '@/lib/email/send-outcome';

export const PROVIDER_REQUESTS_PER_SECOND = 10;
export const SEND_SPACING_MS = 115;
export const RATE_LIMIT_RETRY_DELAYS_MS: readonly number[] = [1_100, 2_300];
export const WAIT_BUDGET_MS = 12_000;
export const UNANSWERED_SENDS_BEFORE_PAUSE = 3;
export const PROVIDER_PAUSE_MS = 60_000;

let nextSlotMs = 0;
let consecutiveUnanswered = 0;
let pausedUntilMs = 0;

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isProviderPaused(now = Date.now()): boolean {
    return now < pausedUntilMs;
}

export function resetProviderRateLimiterForTests(): void {
    nextSlotMs = 0;
    consecutiveUnanswered = 0;
    pausedUntilMs = 0;
}

export interface ProviderSendEnvelope<T = unknown> {
    data: T | null;
    error: SendFailure | null;
}

function isRetryableRateLimit(error: SendFailure | null | undefined): boolean {
    if (!error) return false;
    if (error.name === 'daily_quota_exceeded' || error.name === 'monthly_quota_exceeded') return false;
    return error.statusCode === 429 || error.name === 'rate_limit_exceeded';
}

export async function sendPastRateLimit<T>(
    send: () => Promise<ProviderSendEnvelope<T>>,
): Promise<ProviderSendEnvelope<T>> {
    let waitedMs = 0;
    for (let attempt = 0; attempt <= RATE_LIMIT_RETRY_DELAYS_MS.length; attempt += 1) {
        const now = Date.now();
        const waitForSlot = Math.max(0, nextSlotMs - now);
        nextSlotMs = Math.max(now, nextSlotMs) + SEND_SPACING_MS;
        if (waitForSlot > 0) await sleep(waitForSlot);

        try {
            const res = await send();
            if (!res.error) {
                consecutiveUnanswered = 0;
                pausedUntilMs = 0;
                return res;
            }
            if (isRetryableRateLimit(res.error) && attempt < RATE_LIMIT_RETRY_DELAYS_MS.length) {
                const delay = RATE_LIMIT_RETRY_DELAYS_MS[attempt] + Math.floor(Math.random() * 250);
                if (waitedMs + delay <= WAIT_BUDGET_MS) {
                    waitedMs += delay;
                    await sleep(delay);
                    continue;
                }
            }
            return res;
        } catch (err) {
            consecutiveUnanswered += 1;
            if (consecutiveUnanswered >= UNANSWERED_SENDS_BEFORE_PAUSE) {
                pausedUntilMs = Date.now() + PROVIDER_PAUSE_MS;
            }
            if (attempt >= RATE_LIMIT_RETRY_DELAYS_MS.length) {
                return {
                    data: null,
                    error: {
                        name: PROVIDER_UNAVAILABLE,
                        statusCode: null,
                        message: err instanceof Error ? err.message : 'Mail provider did not answer',
                    },
                };
            }
        }
    }
    return { data: null, error: { name: PROVIDER_UNAVAILABLE, statusCode: null, message: 'Mail provider unavailable' } };
}
