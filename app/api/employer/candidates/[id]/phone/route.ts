import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { logger } from '@/lib/logger';
import { verifyCsrf } from '@/lib/csrf';
import { decideReveal, loadRevealFacts, type RevealRefusal } from '@/lib/candidate-phone/reveal-rule';
import { checkRevealRate, recordReveal } from '@/lib/candidate-phone/reveal-log';

/**
 * POST /api/employer/candidates/[id]/phone: Show phone number (2026-12-16).
 *
 * One job seeker per call, and only by POST: there is no GET, so no page load, link, prefetch or
 * list read can return a number, and a cross-site page cannot press it (verifyCsrf). The answer is
 * the number as E.164 and nothing else, never cached.
 *
 * Who may see it is lib/candidate-phone/reveal-rule.ts: an employer who unlocked the profile, or who
 * received the job seeker's application here and it is not withdrawn, while the job seeker's own
 * "Let employers call me about jobs" switch is on, their account is a job seeker's that is not
 * deleted, and the number is a valid US number. Each press is rate limited per employer by user id,
 * a number shown counts toward a daily cap of different job seekers, and each one shown writes a row
 * to the reveal log first (lib/candidate-phone/reveal-log.ts): a row that cannot be written shows no
 * number. Nothing here logs the number; a failure logs a fixed sentence and the error.
 */

type RouteContext = { params: Promise<{ id: string }> };

const NO_STORE = { 'Cache-Control': 'no-store, private' } as const;

/** A Supabase id is a UUID; anything far longer is not an account. */
const MAX_ID_LENGTH = 64;

const REFUSALS: Readonly<Record<RevealRefusal, { status: number; code: string; error: string }>> = {
    not_employer: { status: 403, code: 'NOT_EMPLOYER', error: 'Only employers can see a candidate\'s phone number.' },
    not_found: { status: 404, code: 'NOT_FOUND', error: 'Candidate not found.' },
    no_access: {
        status: 403,
        code: 'NO_ACCESS',
        error: 'You can see a phone number once you unlock the profile, or while the candidate\'s application to your job is open.',
    },
    not_shared: { status: 404, code: 'NOT_SHARED', error: 'This candidate has not shared a phone number for calls.' },
};

function refused(reason: RevealRefusal): NextResponse {
    const { status, code, error } = REFUSALS[reason];
    return NextResponse.json({ error, code }, { status, headers: NO_STORE });
}

function tooMany(code: 'RATE_LIMITED' | 'DAILY_CAP', error: string, extra: Record<string, unknown>, retryAfterSeconds: number): NextResponse {
    return NextResponse.json(
        { error, code, ...extra },
        { status: 429, headers: { ...NO_STORE, 'Retry-After': String(retryAfterSeconds) } },
    );
}

async function handlePost({ params }: RouteContext): Promise<NextResponse> {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE });

    // Before any read: refusals count too, so ids cannot be walked.
    const rate = await checkRevealRate(user.id);
    if (!rate.allowed) {
        return tooMany('RATE_LIMITED', 'Too many phone numbers at once. Please wait a moment and try again.', {}, rate.retryAfterSeconds);
    }

    const { id } = await params;
    if (typeof id !== 'string' || id.length === 0 || id.length > MAX_ID_LENGTH) return refused('not_found');

    // The session's user as the ownership rule reads it: a legacy post filed under an email counts
    // only once Supabase confirmed that email (lib/employer-ownership.ts).
    const facts = await loadRevealFacts(
        { id: user.id, email: user.email ?? null, email_confirmed_at: user.email_confirmed_at ?? null },
        id,
    );
    const decision = decideReveal(facts.viewerRole, facts.candidate, facts.access);
    if (!decision.ok) return refused(decision.reason);

    const recorded = await recordReveal(
        {
            viewerId: user.id,
            candidateId: id,
            via: decision.access.kind,
            applicationId: decision.access.kind === 'application' ? decision.access.applicationId : null,
        },
        new Date(),
    );
    if (!recorded.ok) {
        return tooMany(
            'DAILY_CAP',
            `You have seen ${recorded.limit} candidates' phone numbers in the last 24 hours, the most allowed. Please try again tomorrow.`,
            { limit: recorded.limit },
            60 * 60,
        );
    }

    return NextResponse.json({ phone: decision.phone }, { headers: NO_STORE });
}

export async function POST(req: NextRequest, ctx: RouteContext): Promise<NextResponse> {
    const csrfError = verifyCsrf(req);
    if (csrfError) return csrfError;
    try {
        return await handlePost(ctx);
    } catch (error) {
        logger.error('Candidate phone reveal failed', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500, headers: NO_STORE });
    }
}
