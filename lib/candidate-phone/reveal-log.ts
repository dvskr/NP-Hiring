/**
 * The reveal log (2026-12-16): every Show phone number press that shows a number is limited and
 * recorded.
 *
 *   - A rate limit per employer, keyed by the employer's user id, never an IP (an office shares one):
 *     PHONE_REVEALS_PER_MINUTE presses a minute, refusals included, so ids cannot be walked.
 *   - A daily cap counted from the log itself: PHONE_REVEALS_PER_DAY different job seekers in a
 *     rolling 24 hours, the daily unlock cap's figure (config.dailyUnlockCap). Showing a number
 *     already shown today again costs nothing, and is still recorded.
 *   - One audit row per number shown (candidate_phone_reveals): which employer, which job seeker,
 *     when, and what allowed it. Never the number. The rows go with either account (a cascading key).
 *
 * The cap check and the row are one step per employer, inside a transaction holding an advisory
 * lock keyed on the employer (the pattern lib/applications/submit-direct-application.ts uses): two
 * presses at once cannot both pass the cap. If the row cannot be written the press fails and no
 * number is shown. Server only. Nothing here logs.
 */
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/rate-limit';
import { config } from '@/lib/config';

/** Presses a minute, per employer. */
export const PHONE_REVEALS_PER_MINUTE = 10;
/** Different job seekers a day (rolling 24 hours), per employer: the daily unlock cap's figure. */
export const PHONE_REVEALS_PER_DAY: number = config.dailyUnlockCap;

const DAY_MS = 24 * 60 * 60 * 1000;
// A double press waits for the first.
const LOCK_WAIT_MS = 5_000;
const LOCK_HOLD_MS = 15_000;

export type RevealVia = 'unlock' | 'application';

export interface RevealEntry {
    readonly viewerId: string;
    readonly candidateId: string;
    readonly via: RevealVia;
    readonly applicationId: string | null;
}

export type RevealRate = { readonly allowed: true } | { readonly allowed: false; readonly retryAfterSeconds: number };

/** The per-employer limit, by user id. */
export async function checkRevealRate(viewerId: string): Promise<RevealRate> {
    const { success, reset } = await checkRateLimit(`ratelimit:candidate-phone:${viewerId}`, {
        limit: PHONE_REVEALS_PER_MINUTE,
        windowSeconds: 60,
    });
    if (success) return { allowed: true };
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((reset - Date.now()) / 1000)) };
}

export type RecordedReveal =
    | { readonly ok: true }
    | { readonly ok: false; readonly reason: 'daily_cap'; readonly limit: number };

async function capThenRecord(tx: Prisma.TransactionClient, entry: RevealEntry, now: Date): Promise<RecordedReveal> {
    // $executeRaw: the lock function returns void, which Prisma cannot read as a column.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`candidate-phone:${entry.viewerId}`}))`;
    const shownToday = await tx.candidatePhoneReveal.findMany({
        where: { viewerId: entry.viewerId, createdAt: { gte: new Date(now.getTime() - DAY_MS) } },
        distinct: ['candidateId'],
        select: { candidateId: true },
    });
    const shownAlready = shownToday.some((row) => row.candidateId === entry.candidateId);
    if (!shownAlready && shownToday.length >= PHONE_REVEALS_PER_DAY) {
        return { ok: false, reason: 'daily_cap', limit: PHONE_REVEALS_PER_DAY };
    }
    await tx.candidatePhoneReveal.create({
        data: {
            viewerId: entry.viewerId,
            candidateId: entry.candidateId,
            via: entry.via,
            applicationId: entry.applicationId,
        },
    });
    return { ok: true };
}

/** The daily cap, then the audit row, as one serialized step per employer. */
export async function recordReveal(entry: RevealEntry, now: Date): Promise<RecordedReveal> {
    return prisma.$transaction((tx) => capThenRecord(tx, entry, now), { maxWait: LOCK_WAIT_MS, timeout: LOCK_HOLD_MS });
}
