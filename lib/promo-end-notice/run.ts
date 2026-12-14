/**
 * One run of the promo-end notice: start the step that is due, then mail the
 * recipients of every started step that is not finished, then send the team
 * its copy of each finished step.
 *
 * Nothing at all happens (no read, no write, no send) while the owner's
 * approval is off (./settings.ts) or while automated sending is paused
 * (lib/outbound-kill-switch.ts). Once the promo is over a run sends nothing
 * and reads no audience: it only gives a step the promo end cut off its final
 * status, its pending recipients marked skipped, so admin History does not
 * show it as scheduled for ever.
 *
 * Who is written to is the admin broadcast's 'employers' segment
 * (lib/admin/broadcast-recipients.ts: accounts not suppressed or deleted,
 * less anyone who unsubscribed), each address checked against the
 * suppression list right before its send, with its own unsubscribe link and
 * List-Unsubscribe header (sendBroadcastEmail in lib/email-service.ts). The
 * ledger is the broadcast's: an EmailBroadcast per step with its
 * EmailBroadcastRecipient rows, and EmailSend rows for the sends and claims.
 *
 * Once only, whatever reruns, retries or overlaps (tests/lib/promo-end-notice-run.test.ts):
 *   - a step starts as one claim on a unique key, so a second start finds it
 *     taken (./store.ts);
 *   - a recipient is taken out of 'pending' before its send, in one
 *     conditional write, and never goes back once its send was tried. A run
 *     that dies after a send leaves the recipient taken: it may miss a
 *     record, never get a second email;
 *   - the team copy is a claim of its own, given back only when no copy can
 *     have left: the run failed before the send, or the provider itself
 *     refused it.
 *
 * Never after the free period: the promo clock is read again before every
 * recipient and the email is rendered at send time (./copy.ts returns null
 * from config.promoEndsAt on). The broadcast row stays 'scheduled', not
 * 'sending', so the generic stuck-broadcast sweep and the History tab's
 * Resume, which do not read the promo clock, never continue it.
 */
import { config } from '@/lib/config';
import { logger } from '@/lib/logger';
import type { BroadcastRecipient } from '@/lib/admin/broadcast-recipients';
import { PROMO_END_NOTICE_APPROVED } from './settings';
import { PROMO_END_STEPS, isReminderHour, stepToStart, type PromoEndStep } from './schedule';
import { promoEndContent, promoEndLedgerBody, renderPromoEndEmail, type PromoEndRenderOptions } from './copy';

/** Recipients read per query. */
const CHUNK_SIZE = 25;
/** The provider allows about 10 a second; one every 150 ms stays well under it. */
const EMAIL_DELAY_MS = 150;
/** Attempts per recipient when the provider answers that it is rate limited. */
const MAX_ATTEMPTS = 3;
/**
 * Sends in a row the provider did not accept (refused, or with an uncertain
 * outcome) after which the run stops and alerts, so a bad key, a spent quota
 * or an outage cannot run through the list.
 */
export const MAX_NOT_ACCEPTED_IN_A_ROW = 5;
/**
 * Uncertain outcomes in a row after which the run stops and alerts. Each one
 * is recorded as possibly sent and never mailed, so an outage costs a run at
 * most two employers. Both rows count since the last accepted send: a refusal
 * between two uncertain outcomes does not break this row, since only an
 * accepted send shows the provider is taking mail again
 * (tests/lib/promo-end-notice-uncertain-stop.test.ts).
 */
export const MAX_UNCERTAIN_IN_A_ROW = 2;
/**
 * Refusals of one address (at most one a run) after which it is failed for
 * good, so an address the provider will never take cannot hold its step open.
 */
export const MAX_REFUSALS_PER_RECIPIENT = 3;
/** Why a recipient still pending when the free period ended was never mailed. */
export const PROMO_ENDED_REASON = 'free period ended';
/** How an uncertain send is recorded: it may have gone, so it is never tried again. */
const POSSIBLY_SENT = 'possibly sent';
/**
 * How long a run keeps taking recipients. The route may run 300 seconds; a
 * run stops taking new recipients after this and the next run (there are
 * four a day) goes on with the rest.
 */
export const PROMO_END_TIME_BUDGET_MS = 240_000;

export interface PromoEndRecipient {
    readonly id: string;
    readonly email: string;
    /** How many runs the provider refused this recipient in. */
    readonly refusals: number;
}

/** What a send came to (./mailer.ts says how each is told apart). */
export type SendOutcome =
    | { readonly status: 'accepted' }
    /** The provider answered with an HTTP 4xx: it took nothing. */
    | { readonly status: 'refused'; readonly error: string; readonly rateLimited: boolean }
    /** Anything else (a 5xx, a timeout, no answer, no message id): the email may have gone. */
    | { readonly status: 'uncertain'; readonly error: string };

export type RecipientOutcome =
    | { readonly status: 'sent' }
    | { readonly status: 'failed'; readonly error: string }
    | { readonly status: 'skipped'; readonly error: string };

export interface StartedStep {
    readonly broadcastId: string;
    readonly startedAt: Date;
    /**
     * When the broadcast got its final status, no recipient being pending any
     * more; null while it is still going out.
     */
    readonly finishedAt: Date | null;
    /** The team copy has been claimed (sent, or being sent). */
    readonly copyClaimed: boolean;
}

export type StartedSteps = Partial<Record<PromoEndStep, StartedStep>>;

/** The ledger (./store.ts in production). */
export interface PromoEndStore {
    readSteps(): Promise<StartedSteps>;
    /** The broadcast, its recipients and the step's claim, all or nothing; false when another run holds the claim. */
    startStep(step: PromoEndStep, ledger: { subject: string; body: string }, recipients: readonly BroadcastRecipient[], now: Date): Promise<boolean>;
    /** Pending recipients not in `exclude` (the ones this run tried): never refused first, then the fewest refusals. */
    pendingRecipients(broadcastId: string, limit: number, exclude: ReadonlySet<string>): Promise<readonly PromoEndRecipient[]>;
    /** True only for the one run that moved the recipient out of 'pending'. */
    takeRecipient(recipientId: string): Promise<boolean>;
    /** Puts a taken recipient back to 'pending': stopped before its send, or refused (with its new refusal count). */
    returnRecipient(recipientId: string, refusal?: { count: number; error: string }): Promise<void>;
    recordOutcome(recipientId: string, broadcastId: string, outcome: RecipientOutcome, at: Date): Promise<void>;
    /** Gives the broadcast its final status once no recipient is pending; false while any is. */
    finishIfDone(broadcastId: string): Promise<boolean>;
    /** Marks every pending recipient skipped with `reason`, then gives the broadcast its final status. */
    closeStep(broadcastId: string, reason: string): Promise<void>;
    countSent(broadcastId: string): Promise<number>;
    claimCopy(step: PromoEndStep, to: string): Promise<boolean>;
    releaseCopy(step: PromoEndStep): Promise<void>;
    /** Of `emails`, the lower-cased ones whose account published a post at or after `since`. */
    publishedSince(emails: readonly string[], since: Date): Promise<ReadonlySet<string>>;
}

/** The broadcast's send path (lib/email-service.ts in production). */
export interface PromoEndMailer {
    isSuppressed(email: string): Promise<boolean>;
    unsubscribeToken(email: string): Promise<string>;
    /** Never throws: every failure is an outcome. */
    send(to: string, subject: string, html: string, unsubscribeToken: string): Promise<SendOutcome>;
}

export interface PromoEndDeps {
    readonly store: PromoEndStore;
    readonly mailer: PromoEndMailer;
    /** The employers segment as it stands (buildSegmentRecipients('employers')). */
    readonly audience: () => Promise<readonly BroadcastRecipient[]>;
    readonly clock: () => Date;
    readonly isPaused: () => boolean;
    /** A renewal can be bought right now (./renewal-open.ts); read at each render. */
    readonly renewalCheckoutOpen: () => boolean;
    /** Where the team copy of each email goes. */
    readonly teamInbox: string;
    /** Tells the team a run stopped on its own (sendCronFailureAlert in production). */
    readonly alert: (message: string) => Promise<void>;
    readonly sleep: (ms: number) => Promise<void>;
    readonly timeBudgetMs?: number;
    readonly chunkSize?: number;
}

export type StopReason = 'promo-over' | 'paused' | 'time' | 'off-hours' | 'provider-refusing' | 'provider-uncertain';

export interface StepReport {
    readonly step: PromoEndStep;
    readonly sent: number;
    readonly failed: number;
    readonly skipped: number;
    /** Refused by the provider and put back to pending for a later run. */
    readonly refused: number;
    readonly finished: boolean;
    readonly copySent: boolean;
    readonly stoppedBy: StopReason | null;
}

export type PromoEndRun =
    | { readonly outcome: 'not-approved' | 'paused' }
    /** The steps this run closed: the ones the promo end cut off. */
    | { readonly outcome: 'promo-over'; readonly closed: readonly PromoEndStep[] }
    | { readonly outcome: 'ran'; readonly started: PromoEndStep | null; readonly steps: readonly StepReport[] };

const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/** What an email's words depend on besides the clock, read again for each render. */
const renderOptions = (deps: PromoEndDeps): PromoEndRenderOptions => ({ renewalOpen: deps.renewalCheckoutOpen() });

/** Why this run must stop taking `step`'s recipients now, or null. */
function stopReason(deps: PromoEndDeps, runStartedAt: Date, step: PromoEndStep): StopReason | null {
    const now = deps.clock();
    if (!config.isPromoActive(now)) return 'promo-over';
    if (deps.isPaused()) return 'paused';
    // The reminder's day count is only true for every US zone inside these hours.
    if (step === 'reminder' && !isReminderHour(now)) return 'off-hours';
    if (now.getTime() - runStartedAt.getTime() >= (deps.timeBudgetMs ?? PROMO_END_TIME_BUDGET_MS)) return 'time';
    return null;
}

/** Sends once, retrying only a rate-limited refusal. */
async function sendWithRetry(deps: PromoEndDeps, to: string, subject: string, html: string, unsubscribeToken: string): Promise<SendOutcome> {
    for (let attempt = 1; ; attempt++) {
        const outcome = await deps.mailer.send(to, subject, html, unsubscribeToken);
        if (outcome.status !== 'refused' || !outcome.rateLimited || attempt >= MAX_ATTEMPTS) return outcome;
        await deps.sleep(EMAIL_DELAY_MS * 2 ** attempt);
    }
}

/**
 * What became of one recipient: 'refused' went back to pending, 'refused-out'
 * was failed for good after its last allowed refusal, 'uncertain' was recorded
 * as possibly sent.
 */
type Delivery = 'sent' | 'uncertain' | 'failed' | 'skipped' | 'refused' | 'refused-out' | 'gone' | StopReason;

/** A recipient the provider refused: back to pending with its count, or failed once it has had its last chance. */
async function refusedRecipient(deps: PromoEndDeps, broadcastId: string, recipient: PromoEndRecipient, error: string): Promise<'refused' | 'refused-out'> {
    const count = recipient.refusals + 1;
    if (count >= MAX_REFUSALS_PER_RECIPIENT) {
        await deps.store.recordOutcome(recipient.id, broadcastId, { status: 'failed', error: `refused ${count} times: ${error}` }, deps.clock());
        return 'refused-out';
    }
    await deps.store.returnRecipient(recipient.id, { count, error });
    return 'refused';
}

/** One recipient: taken, checked, rendered and sent at most once. */
async function deliver(deps: PromoEndDeps, step: PromoEndStep, broadcastId: string, recipient: PromoEndRecipient): Promise<Delivery> {
    if (!(await deps.store.takeRecipient(recipient.id))) return 'gone';
    let tried = false;
    try {
        if (await deps.mailer.isSuppressed(recipient.email)) {
            await deps.store.recordOutcome(recipient.id, broadcastId, { status: 'skipped', error: 'suppressed' }, deps.clock());
            return 'skipped';
        }
        const token = await deps.mailer.unsubscribeToken(recipient.email);
        const email = renderPromoEndEmail(step, deps.clock(), token, renderOptions(deps));
        if (email === null) {
            await deps.store.returnRecipient(recipient.id);
            return 'promo-over';
        }
        tried = true;
        const outcome = await sendWithRetry(deps, recipient.email, email.subject, email.html, token);
        if (outcome.status !== 'accepted' && deps.isPaused()) {
            // Refused by the brake inside the send path: nothing left, so it may go after the pause.
            await deps.store.returnRecipient(recipient.id);
            return 'paused';
        }
        if (outcome.status === 'refused') return await refusedRecipient(deps, broadcastId, recipient, outcome.error);
        const recorded: RecipientOutcome = outcome.status === 'accepted'
            ? { status: 'sent' }
            : { status: 'failed', error: `${POSSIBLY_SENT}: ${outcome.error}` };
        await deps.store.recordOutcome(recipient.id, broadcastId, recorded, deps.clock());
        return outcome.status === 'accepted' ? 'sent' : 'uncertain';
    } catch (err) {
        // Once a send was tried the recipient stays taken, recorded or not:
        // a missed record is better than a second email.
        logger.error('[PromoEndNotice] a recipient could not be completed', err, { step, broadcastId, recipientId: recipient.id });
        if (!tried) {
            await deps.store
                .recordOutcome(recipient.id, broadcastId, { status: 'failed', error: errorText(err) }, deps.clock())
                .catch((recordErr: unknown) => logger.error('[PromoEndNotice] could not record a failed recipient', recordErr, { recipientId: recipient.id }));
        }
        return 'failed';
    }
}

/** The team copy, ready to send: or null when it cannot be made now. */
async function prepareTeamCopy(deps: PromoEndDeps, step: PromoEndStep, broadcastId: string): Promise<{ subject: string; html: string; token: string } | null> {
    try {
        const reached = await deps.store.countSent(broadcastId);
        const token = await deps.mailer.unsubscribeToken(deps.teamInbox);
        const email = renderPromoEndEmail(step, deps.clock(), token, renderOptions(deps));
        if (email === null) return null;
        return { subject: `Copy, sent to ${reached} ${reached === 1 ? 'employer' : 'employers'}: ${email.subject}`, html: email.html, token };
    } catch (err) {
        logger.error('[PromoEndNotice] the team copy could not be prepared', err, { step });
        return null;
    }
}

/**
 * The team's copy of a finished step, sent once. Its claim is given back only
 * when no copy can have left, so a later run sends it: the run failed before
 * the send, or the provider itself refused it. A copy whose outcome is
 * uncertain keeps its claim and is never sent again.
 */
async function sendTeamCopy(deps: PromoEndDeps, step: PromoEndStep, broadcastId: string): Promise<boolean> {
    if (!(await deps.store.claimCopy(step, deps.teamInbox))) return false;
    const copy = await prepareTeamCopy(deps, step, broadcastId);
    if (copy === null) {
        await deps.store.releaseCopy(step);
        return false;
    }
    const outcome = await deps.mailer.send(deps.teamInbox, copy.subject, copy.html, copy.token);
    if (outcome.status === 'accepted') return true;
    if (outcome.status === 'refused') {
        await deps.store.releaseCopy(step);
    } else {
        logger.warn('[PromoEndNotice] the team copy may have gone, so it is not sent again', { step, error: outcome.error });
    }
    return false;
}

type Tally = { sent: number; failed: number; skipped: number; refused: number };

const STOPS: ReadonlySet<Delivery> = new Set<Delivery>(['promo-over', 'paused', 'time', 'off-hours', 'provider-refusing', 'provider-uncertain']);
/** Outcomes that say the provider did not take a send. */
const NOT_ACCEPTED: ReadonlySet<Delivery> = new Set<Delivery>(['refused', 'refused-out', 'uncertain']);

function count(tally: Tally, delivery: Delivery): void {
    if (delivery === 'sent') tally.sent += 1;
    else if (delivery === 'skipped') tally.skipped += 1;
    else if (delivery === 'refused') tally.refused += 1;
    else tally.failed += 1;
}

/**
 * Mails the step's pending recipients until none is left or the run must stop;
 * returns why it stopped. Each recipient is tried at most once a run: one the
 * provider refused waits for a later run. Two uncertain outcomes, or five
 * sends the provider did not take, since the last accepted send stop the run.
 */
async function sendPending(deps: PromoEndDeps, step: PromoEndStep, broadcastId: string, runStartedAt: Date, tally: Tally): Promise<StopReason | null> {
    const tried = new Set<string>();
    let notAcceptedInARow = 0;
    let uncertainInARow = 0;
    for (;;) {
        const batch = await deps.store.pendingRecipients(broadcastId, deps.chunkSize ?? CHUNK_SIZE, tried);
        if (batch.length === 0) return null;
        for (const recipient of batch) {
            const reason = stopReason(deps, runStartedAt, step);
            if (reason !== null) return reason;
            tried.add(recipient.id);
            const delivery = await deliver(deps, step, broadcastId, recipient);
            if (STOPS.has(delivery)) return delivery as StopReason;
            if (delivery === 'gone') continue;
            count(tally, delivery);
            if (delivery === 'sent') {
                notAcceptedInARow = 0;
                uncertainInARow = 0;
            }
            if (NOT_ACCEPTED.has(delivery)) notAcceptedInARow += 1;
            if (delivery === 'uncertain') uncertainInARow += 1;
            if (uncertainInARow >= MAX_UNCERTAIN_IN_A_ROW) return 'provider-uncertain';
            if (notAcceptedInARow >= MAX_NOT_ACCEPTED_IN_A_ROW) return 'provider-refusing';
            await deps.sleep(EMAIL_DELAY_MS);
        }
    }
}

/** Mails the pending recipients of one started step, then finishes it and sends the team copy. */
async function driveStep(deps: PromoEndDeps, step: PromoEndStep, started: StartedStep, runStartedAt: Date): Promise<StepReport> {
    const tally: Tally = { sent: 0, failed: 0, skipped: 0, refused: 0 };
    const alreadyFinished = started.finishedAt !== null;
    const stoppedBy = alreadyFinished ? null : await sendPending(deps, step, started.broadcastId, runStartedAt, tally);
    const finished = alreadyFinished || (stoppedBy === null && (await deps.store.finishIfDone(started.broadcastId)));
    const copySent = finished && !started.copyClaimed && stopReason(deps, runStartedAt, step) === null
        ? await sendTeamCopy(deps, step, started.broadcastId)
        : false;
    return { step, ...tally, finished, copySent, stoppedBy };
}

/** Starts `step`: its content now, its recipients from the segment, all in one claim. */
async function startStep(deps: PromoEndDeps, step: PromoEndStep, steps: StartedSteps, now: Date): Promise<boolean> {
    const content = promoEndContent(step, now, renderOptions(deps));
    if (content === null) return false;
    const employers = await deps.audience();
    let recipients = employers;
    const notice = steps.notice;
    if (step === 'reminder' && notice) {
        const posted = await deps.store.publishedSince(employers.map((e) => e.email), notice.startedAt);
        recipients = employers.filter((e) => !posted.has(e.email.toLowerCase()));
    }
    return deps.store.startStep(step, { subject: content.subject, body: promoEndLedgerBody(content) }, recipients, now);
}

/**
 * After the free period: each step the promo end cut off gets its final
 * status, with its pending recipients marked skipped. Reads the ledger only;
 * no audience, no mail. A closed step is finished, so later runs read and pass.
 */
async function closeCutOffSteps(deps: PromoEndDeps): Promise<PromoEndStep[]> {
    const steps = await deps.store.readSteps();
    const closed: PromoEndStep[] = [];
    for (const step of PROMO_END_STEPS) {
        const current = steps[step];
        if (!current || current.finishedAt !== null) continue;
        await deps.store.closeStep(current.broadcastId, PROMO_ENDED_REASON);
        closed.push(step);
    }
    return closed;
}

/** What the team is told when the provider stopped a step's run; null for any other end. */
function providerStopAlert(report: StepReport): string | null {
    if (report.stoppedBy === 'provider-refusing') {
        return `The email provider refused or did not answer ${MAX_NOT_ACCEPTED_IN_A_ROW} sends in a row, so the ${report.step} run stopped. Refused employers stay pending and a later run sends to them; check the provider key, quota and status.`;
    }
    if (report.stoppedBy === 'provider-uncertain') {
        return `The email provider gave no clear answer to ${MAX_UNCERTAIN_IN_A_ROW} sends in a row (a server error, a timeout or no answer), so the ${report.step} run stopped. Those employers are recorded as possibly sent and are not mailed again; the others stay pending for a later run. Check the provider status.`;
    }
    return null;
}

export async function runPromoEndNotice(deps: PromoEndDeps): Promise<PromoEndRun> {
    if (!PROMO_END_NOTICE_APPROVED) return { outcome: 'not-approved' };
    const runStartedAt = deps.clock();
    if (!config.isPromoActive(runStartedAt)) return { outcome: 'promo-over', closed: await closeCutOffSteps(deps) };
    if (deps.isPaused()) return { outcome: 'paused' };

    const before = await deps.store.readSteps();
    const due = stepToStart(
        {
            noticeStartedAt: before.notice?.startedAt ?? null,
            noticeFinishedAt: before.notice?.finishedAt ?? null,
            reminderStarted: before.reminder !== undefined,
        },
        runStartedAt,
    );
    const started = due !== null && (await startStep(deps, due, before, runStartedAt)) ? due : null;
    // Read again after any start, won or lost: a run that lost the claim helps send the step another run started.
    const steps = due !== null ? await deps.store.readSteps() : before;

    const reports: StepReport[] = [];
    for (const step of PROMO_END_STEPS) {
        const current = steps[step];
        if (!current) continue;
        const report = await driveStep(deps, step, current, runStartedAt);
        reports.push(report);
        if (report.stoppedBy !== null) break;
    }
    for (const report of reports) {
        const message = providerStopAlert(report);
        if (message !== null) await deps.alert(message);
    }
    return { outcome: 'ran', started, steps: reports };
}
