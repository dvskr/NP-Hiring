/**
 * The promo-end notice run (lib/promo-end-notice/run.ts), against an
 * in-memory ledger that keeps the two guarantees the database gives the real
 * store (tests/lib/promo-end-notice-store.test.ts pins those):
 *   - starting a step is one claim on a unique key: a second start of the
 *     same step finds it taken, however the two runs interleave;
 *   - taking a recipient moves it out of 'pending' in one conditional write:
 *     only one run can take it.
 * Every store call yields first, so two runs started together interleave.
 *
 * What is proved: nothing at all happens while the approval is false, once
 * the promo is over, or while sending is paused; the notice goes once to the
 * employers segment and the team gets one copy; a rerun, a retry after a run
 * that died, and two overlapping runs mail nobody twice; the reminder goes
 * once, from December 29, only to employers who have not posted since the
 * notice; and nothing is mailed after the free period, even when it ends
 * during a run.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { brand } from '@/config/brand';
import { config } from '@/lib/config';
import type { BroadcastRecipient } from '@/lib/admin/broadcast-recipients';
import type { PromoEndStep } from '@/lib/promo-end-notice/schedule';

const approval = vi.hoisted(() => ({ approved: true }));
vi.mock('@/lib/promo-end-notice/settings', () => ({
    get PROMO_END_NOTICE_APPROVED() {
        return approval.approved;
    },
    PROMO_END_NOTICE_APPROVED_ON: '2026-12-15',
}));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

import {
    runPromoEndNotice,
    type PromoEndDeps,
    type PromoEndMailer,
    type PromoEndRecipient,
    type PromoEndStore,
    type RecipientOutcome,
    type StartedSteps,
} from '@/lib/promo-end-notice/run';

const PROMO_END = Date.parse(config.promoEndsAt);
const NOTICE_DAY = new Date('2026-12-16T15:00:00.000Z');
const DEC_20 = new Date('2026-12-20T15:00:00.000Z');
const DEC_28 = new Date('2026-12-28T15:00:00.000Z');
const DEC_29 = new Date('2026-12-29T15:00:00.000Z');
const DEC_30 = new Date('2026-12-30T15:00:00.000Z');
const DEC_31_LATE_HAWAII = new Date('2027-01-01T09:30:00.000Z');
const JAN_1 = new Date('2027-01-01T15:00:00.000Z');

const TEAM = 'team@board.example';
const EMPLOYERS: readonly BroadcastRecipient[] = [
    { email: 'ana@clinic-one.example', firstName: 'Ana' },
    { email: 'ben@clinic-two.example', firstName: null },
    { email: 'cara@clinic-three.example', firstName: 'Cara' },
    { email: 'dev@clinic-four.example', firstName: 'Dev' },
    { email: 'eli@clinic-five.example', firstName: 'Eli' },
];
const SUPPRESSED = 'eli@clinic-five.example';
const MAILABLE = EMPLOYERS.map((e) => e.email).filter((e) => e !== SUPPRESSED);

const yieldTurn = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

interface LedgerBroadcast {
    id: string;
    step: PromoEndStep;
    subject: string;
    body: string;
    status: string;
    createdAt: Date;
    finishedAt: Date | null;
    sentCount: number;
    failedCount: number;
}

interface LedgerRecipient {
    id: string;
    broadcastId: string;
    email: string;
    status: string;
    error: string | null;
}

/** An in-memory ledger with the database's two guarantees, every call a turn of its own. */
class FakeLedger implements PromoEndStore {
    readonly claims = new Map<string, { createdAt: Date; broadcastId?: string }>();
    readonly broadcasts: LedgerBroadcast[] = [];
    readonly recipients: LedgerRecipient[] = [];
    /** Posts published, by account address. */
    readonly posts: Array<{ email: string; createdAt: Date }> = [];
    /** The database's clock: deps() points it at the run's. */
    clock: () => Date = () => NOTICE_DAY;
    /** Test hooks. */
    failPendingReadAfter = Infinity;
    failRecordFor: string | null = null;
    private pendingReads = 0;
    private nextId = 1;

    async readSteps(): Promise<StartedSteps> {
        await yieldTurn();
        const steps: StartedSteps = {};
        for (const step of ['notice', 'reminder'] as const) {
            const claim = this.claims.get(`step:${step}`);
            if (!claim?.broadcastId) continue;
            const broadcast = this.broadcasts.find((b) => b.id === claim.broadcastId);
            if (!broadcast) continue;
            steps[step] = {
                broadcastId: broadcast.id,
                startedAt: claim.createdAt,
                finishedAt: broadcast.finishedAt,
                copyClaimed: this.claims.has(`copy:${step}`),
            };
        }
        return steps;
    }

    async startStep(
        step: PromoEndStep,
        ledger: { subject: string; body: string },
        recipients: readonly BroadcastRecipient[],
        now: Date,
    ): Promise<boolean> {
        await yieldTurn();
        // The unique claim and the rows are one transaction: all or nothing.
        if (this.claims.has(`step:${step}`)) return false;
        const id = `b${this.nextId++}`;
        this.broadcasts.push({ id, step, ...ledger, status: 'scheduled', createdAt: now, finishedAt: null, sentCount: 0, failedCount: 0 });
        for (const r of recipients) {
            this.recipients.push({ id: `r${this.nextId++}`, broadcastId: id, email: r.email, status: 'pending', error: null });
        }
        this.claims.set(`step:${step}`, { createdAt: now, broadcastId: id });
        return true;
    }

    async pendingRecipients(broadcastId: string, limit: number): Promise<readonly PromoEndRecipient[]> {
        await yieldTurn();
        this.pendingReads += 1;
        if (this.pendingReads > this.failPendingReadAfter) throw new Error('connection lost');
        return this.recipients
            .filter((r) => r.broadcastId === broadcastId && r.status === 'pending')
            .slice(0, limit)
            .map((r) => ({ id: r.id, email: r.email }));
    }

    async takeRecipient(recipientId: string): Promise<boolean> {
        await yieldTurn();
        const row = this.recipients.find((r) => r.id === recipientId);
        if (!row || row.status !== 'pending') return false;
        row.status = 'sending';
        return true;
    }

    async returnRecipient(recipientId: string): Promise<void> {
        await yieldTurn();
        const row = this.recipients.find((r) => r.id === recipientId);
        if (row?.status === 'sending') row.status = 'pending';
    }

    async recordOutcome(recipientId: string, broadcastId: string, outcome: RecipientOutcome): Promise<void> {
        await yieldTurn();
        const row = this.recipients.find((r) => r.id === recipientId);
        if (!row) throw new Error('no such recipient');
        if (row.email === this.failRecordFor) {
            this.failRecordFor = null;
            throw new Error('connection lost');
        }
        row.status = outcome.status;
        row.error = outcome.status === 'sent' ? null : outcome.error;
        const broadcast = this.broadcasts.find((b) => b.id === broadcastId);
        if (broadcast && outcome.status === 'sent') broadcast.sentCount += 1;
        if (broadcast && outcome.status === 'failed') broadcast.failedCount += 1;
    }

    async finishIfDone(broadcastId: string): Promise<boolean> {
        await yieldTurn();
        if (this.recipients.some((r) => r.broadcastId === broadcastId && r.status === 'pending')) return false;
        const broadcast = this.broadcasts.find((b) => b.id === broadcastId);
        if (broadcast) {
            broadcast.status = broadcast.failedCount > 0 && broadcast.sentCount === 0 ? 'failed' : 'sent';
            broadcast.finishedAt = this.clock();
        }
        return true;
    }

    async countSent(broadcastId: string): Promise<number> {
        await yieldTurn();
        return this.recipients.filter((r) => r.broadcastId === broadcastId && r.status === 'sent').length;
    }

    async claimCopy(step: PromoEndStep): Promise<boolean> {
        await yieldTurn();
        if (this.claims.has(`copy:${step}`)) return false;
        this.claims.set(`copy:${step}`, { createdAt: new Date() });
        return true;
    }

    async releaseCopy(step: PromoEndStep): Promise<void> {
        await yieldTurn();
        this.claims.delete(`copy:${step}`);
    }

    async publishedSince(emails: readonly string[], since: Date): Promise<ReadonlySet<string>> {
        await yieldTurn();
        const wanted = new Set(emails.map((e) => e.toLowerCase()));
        return new Set(
            this.posts
                .filter((p) => p.createdAt.getTime() >= since.getTime() && wanted.has(p.email.toLowerCase()))
                .map((p) => p.email.toLowerCase()),
        );
    }

    statusOf(email: string, step: PromoEndStep): string | undefined {
        const broadcast = this.broadcasts.find((b) => b.step === step);
        return this.recipients.find((r) => r.broadcastId === broadcast?.id && r.email === email)?.status;
    }
}

interface Sent {
    to: string;
    subject: string;
    html: string;
}

class FakeMailer implements PromoEndMailer {
    readonly sent: Sent[] = [];
    failNextSendTo: string | null = null;
    onSend: ((count: number) => void) | null = null;

    async isSuppressed(email: string): Promise<boolean> {
        await yieldTurn();
        return email === SUPPRESSED;
    }

    async unsubscribeToken(email: string): Promise<string> {
        await yieldTurn();
        return `tok-${email.split('@')[0]}`;
    }

    async send(to: string, subject: string, html: string): Promise<{ success: boolean; error?: string }> {
        await yieldTurn();
        if (this.failNextSendTo === to) {
            this.failNextSendTo = null;
            return { success: false, error: 'provider refused' };
        }
        this.sent.push({ to, subject, html });
        this.onSend?.(this.sent.length);
        return { success: true };
    }

    to(address: string): Sent[] {
        return this.sent.filter((s) => s.to === address);
    }

    employerSends(): Sent[] {
        return this.sent.filter((s) => s.to !== TEAM);
    }
}

let ledger: FakeLedger;
let mailer: FakeMailer;
let audience: ReturnType<typeof vi.fn>;

function deps(now: Date | (() => Date), overrides: Partial<PromoEndDeps> = {}): PromoEndDeps {
    const clock = typeof now === 'function' ? now : () => now;
    ledger.clock = clock;
    return {
        store: ledger,
        mailer,
        audience: audience as unknown as PromoEndDeps['audience'],
        clock,
        isPaused: () => false,
        renewalCheckoutOpen: () => false,
        teamInbox: TEAM,
        sleep: async () => undefined,
        ...overrides,
    };
}

/** Wraps every method of an object in a spy, so a test can assert none was called. */
function spied<T extends object>(target: T): T {
    for (const key of Object.getOwnPropertyNames(Object.getPrototypeOf(target)) as Array<keyof T>) {
        const value = target[key];
        if (key !== 'constructor' && typeof value === 'function') {
            (target as Record<keyof T, unknown>)[key] = vi.fn((value as (...a: unknown[]) => unknown).bind(target));
        }
    }
    return target;
}

function spiesCalled(target: object): string[] {
    return Object.entries(target)
        .filter(([, value]) => vi.isMockFunction(value) && (value as ReturnType<typeof vi.fn>).mock.calls.length > 0)
        .map(([key]) => key);
}

beforeEach(() => {
    approval.approved = true;
    ledger = new FakeLedger();
    mailer = new FakeMailer();
    audience = vi.fn(async () => EMPLOYERS);
});

describe('runs that do nothing at all', () => {
    it('while the approval is false: nothing is selected, sent or recorded', async () => {
        approval.approved = false;
        spied(ledger);
        spied(mailer);
        for (const now of [NOTICE_DAY, DEC_29, DEC_31_LATE_HAWAII]) {
            expect(await runPromoEndNotice(deps(now))).toEqual({ outcome: 'not-approved' });
        }
        expect(audience).not.toHaveBeenCalled();
        expect(spiesCalled(ledger)).toEqual([]);
        expect(spiesCalled(mailer)).toEqual([]);
        expect(ledger.claims.size + ledger.broadcasts.length + ledger.recipients.length).toBe(0);
    });

    it('once the promo is over: nothing, from its last instant on', async () => {
        spied(ledger);
        spied(mailer);
        for (const now of [new Date(PROMO_END), JAN_1]) {
            expect(await runPromoEndNotice(deps(now))).toEqual({ outcome: 'promo-over' });
        }
        expect(audience).not.toHaveBeenCalled();
        expect(spiesCalled(ledger)).toEqual([]);
        expect(spiesCalled(mailer)).toEqual([]);
    });

    it('while automated sending is paused: nothing', async () => {
        spied(ledger);
        spied(mailer);
        expect(await runPromoEndNotice(deps(NOTICE_DAY, { isPaused: () => true }))).toEqual({ outcome: 'paused' });
        expect(audience).not.toHaveBeenCalled();
        expect(spiesCalled(ledger)).toEqual([]);
        expect(spiesCalled(mailer)).toEqual([]);
    });
});

describe('the notice', () => {
    it('goes once to every employer the segment reaches, leaves a suppressed address out, and the team gets one copy', async () => {
        const run = await runPromoEndNotice(deps(NOTICE_DAY));

        expect(run).toMatchObject({ outcome: 'ran', started: 'notice' });
        expect(audience).toHaveBeenCalledTimes(1);
        expect(mailer.employerSends().map((s) => s.to).sort()).toEqual([...MAILABLE].sort());
        for (const sent of mailer.employerSends()) {
            expect(sent.subject).toBe(`Free job posts on ${brand.name} end ${config.promoEndsLabel}`);
            // Each recipient's own unsubscribe link.
            expect(sent.html).toContain(`/unsubscribe?token=tok-${sent.to.split('@')[0]}`);
        }
        expect(mailer.to(SUPPRESSED)).toEqual([]);
        expect(ledger.statusOf(SUPPRESSED, 'notice')).toBe('skipped');

        const copies = mailer.to(TEAM);
        expect(copies).toHaveLength(1);
        expect(copies[0].subject).toBe(`Copy, sent to ${MAILABLE.length} employers: Free job posts on ${brand.name} end ${config.promoEndsLabel}`);

        expect(ledger.broadcasts).toHaveLength(1);
        expect(ledger.broadcasts[0]).toMatchObject({ step: 'notice', status: 'sent', sentCount: MAILABLE.length });
    });

    it('a rerun the same day, the next day and a week later sends nothing more', async () => {
        await runPromoEndNotice(deps(NOTICE_DAY));
        const after = mailer.sent.length;
        await runPromoEndNotice(deps(new Date(NOTICE_DAY.getTime() + 60_000)));
        await runPromoEndNotice(deps(new Date('2026-12-17T15:00:00.000Z')));
        await runPromoEndNotice(deps(new Date('2026-12-23T15:00:00.000Z')));
        expect(mailer.sent).toHaveLength(after);
        expect(audience).toHaveBeenCalledTimes(1);
        expect(ledger.broadcasts).toHaveLength(1);
    });

    it('two overlapping runs mail each employer once, and the team once', async () => {
        await Promise.all([runPromoEndNotice(deps(NOTICE_DAY)), runPromoEndNotice(deps(NOTICE_DAY))]);
        for (const address of MAILABLE) expect(mailer.to(address), address).toHaveLength(1);
        expect(mailer.to(TEAM)).toHaveLength(1);
        expect(ledger.broadcasts).toHaveLength(1);
    });

    it('three overlapping runs, started apart, mail each employer once', async () => {
        const first = runPromoEndNotice(deps(NOTICE_DAY, { chunkSize: 2 }));
        await yieldTurn();
        const second = runPromoEndNotice(deps(NOTICE_DAY, { chunkSize: 1 }));
        await yieldTurn();
        await yieldTurn();
        const third = runPromoEndNotice(deps(NOTICE_DAY));
        await Promise.all([first, second, third]);
        for (const address of MAILABLE) expect(mailer.to(address), address).toHaveLength(1);
        expect(mailer.to(TEAM)).toHaveLength(1);
    });

    it('a run that dies part way is finished by the retry, and nobody is mailed twice', async () => {
        ledger.failPendingReadAfter = 1;
        await expect(runPromoEndNotice(deps(NOTICE_DAY, { chunkSize: 2 }))).rejects.toThrow('connection lost');
        const beforeRetry = mailer.employerSends().map((s) => s.to);
        expect(beforeRetry).toHaveLength(2);
        expect(mailer.to(TEAM)).toEqual([]);

        ledger.failPendingReadAfter = Infinity;
        await runPromoEndNotice(deps(new Date(NOTICE_DAY.getTime() + 5 * 60_000), { chunkSize: 2 }));
        for (const address of MAILABLE) expect(mailer.to(address), address).toHaveLength(1);
        expect(mailer.to(TEAM)).toHaveLength(1);
    });

    it('an employer whose email went out but whose record failed is never mailed again', async () => {
        ledger.failRecordFor = 'ben@clinic-two.example';
        await runPromoEndNotice(deps(NOTICE_DAY));
        await runPromoEndNotice(deps(new Date('2026-12-17T15:00:00.000Z')));
        expect(mailer.to('ben@clinic-two.example')).toHaveLength(1);
        for (const address of MAILABLE) expect(mailer.to(address), address).toHaveLength(1);
    });

    it('a send the provider refuses is recorded as failed and not retried', async () => {
        mailer.failNextSendTo = 'cara@clinic-three.example';
        await runPromoEndNotice(deps(NOTICE_DAY));
        await runPromoEndNotice(deps(new Date('2026-12-17T15:00:00.000Z')));
        expect(mailer.to('cara@clinic-three.example')).toEqual([]);
        expect(ledger.statusOf('cara@clinic-three.example', 'notice')).toBe('failed');
    });

    it('the time budget leaves the rest for the next daily run, which sends each of them once', async () => {
        let minutes = 0;
        // Every reading of the clock is a minute later; the budget is four minutes.
        const clock = (): Date => new Date(NOTICE_DAY.getTime() + 60_000 * minutes++);
        const first = await runPromoEndNotice(deps(clock, { timeBudgetMs: 4 * 60_000 }));
        expect(first).toMatchObject({ outcome: 'ran', started: 'notice' });
        const sentFirst = mailer.employerSends().length;
        expect(sentFirst).toBeGreaterThan(0);
        expect(sentFirst).toBeLessThan(MAILABLE.length);
        expect(mailer.to(TEAM)).toEqual([]);

        await runPromoEndNotice(deps(new Date('2026-12-17T15:00:00.000Z')));
        for (const address of MAILABLE) expect(mailer.to(address), address).toHaveLength(1);
        expect(mailer.to(TEAM)).toHaveLength(1);
    });

    it('a pause engaged during a run stops it before the next employer, who is mailed once after the pause', async () => {
        let paused = false;
        mailer.onSend = (count) => {
            if (count === 2) paused = true;
        };
        await runPromoEndNotice(deps(NOTICE_DAY, { isPaused: () => paused }));
        expect(mailer.employerSends()).toHaveLength(2);
        expect(mailer.to(TEAM)).toEqual([]);

        paused = false;
        mailer.onSend = null;
        await runPromoEndNotice(deps(new Date('2026-12-17T15:00:00.000Z'), { isPaused: () => paused }));
        for (const address of MAILABLE) expect(mailer.to(address), address).toHaveLength(1);
        expect(mailer.to(TEAM)).toHaveLength(1);
    });

    it('a team copy that failed is sent by the next run, once', async () => {
        mailer.failNextSendTo = TEAM;
        await runPromoEndNotice(deps(NOTICE_DAY));
        expect(mailer.to(TEAM)).toEqual([]);
        await runPromoEndNotice(deps(new Date('2026-12-17T15:00:00.000Z')));
        await runPromoEndNotice(deps(new Date('2026-12-18T15:00:00.000Z')));
        expect(mailer.to(TEAM)).toHaveLength(1);
        expect(mailer.employerSends()).toHaveLength(MAILABLE.length);
    });
});

describe('never after the free period', () => {
    it('a run the promo end overtakes stops before the next employer, and nobody is mailed after it', async () => {
        // Two employers are mailed before the promo ends; every later reading of the clock is past it.
        const clock = (): Date => new Date(mailer.sent.length < 2 ? PROMO_END - 1 : PROMO_END);
        await runPromoEndNotice(deps(clock));
        expect(mailer.employerSends()).toHaveLength(2);
        expect(mailer.to(TEAM)).toEqual([]);

        expect(await runPromoEndNotice(deps(JAN_1))).toEqual({ outcome: 'promo-over' });
        expect(mailer.employerSends()).toHaveLength(2);
        expect(mailer.to(TEAM)).toEqual([]);
    });
});

describe('the reminder', () => {
    async function noticeSent(): Promise<void> {
        await runPromoEndNotice(deps(NOTICE_DAY));
        mailer.sent.length = 0;
        audience.mockClear();
    }

    it('does not go on December 28', async () => {
        await noticeSent();
        const run = await runPromoEndNotice(deps(DEC_28));
        expect(run).toMatchObject({ outcome: 'ran', started: null });
        expect(mailer.sent).toEqual([]);
        expect(audience).not.toHaveBeenCalled();
    });

    it('goes on December 29 to the employers who have not published a post since the notice, once', async () => {
        await noticeSent();
        // Ana posted after the notice; Ben posted before it, which does not count.
        ledger.posts.push({ email: 'ANA@clinic-one.example', createdAt: DEC_20 });
        ledger.posts.push({ email: 'ben@clinic-two.example', createdAt: new Date('2026-12-10T15:00:00.000Z') });

        const run = await runPromoEndNotice(deps(DEC_29));
        expect(run).toMatchObject({ outcome: 'ran', started: 'reminder' });

        const expected = MAILABLE.filter((e) => e !== 'ana@clinic-one.example');
        expect(mailer.employerSends().map((s) => s.to).sort()).toEqual([...expected].sort());
        for (const sent of mailer.employerSends()) expect(sent.subject).toBe(`3 days left to post free on ${brand.name}`);
        expect(mailer.to(TEAM)).toHaveLength(1);
        expect(mailer.to(TEAM)[0].subject).toBe(`Copy, sent to ${expected.length} employers: 3 days left to post free on ${brand.name}`);

        await runPromoEndNotice(deps(DEC_30));
        await runPromoEndNotice(deps(DEC_31_LATE_HAWAII));
        expect(mailer.employerSends()).toHaveLength(expected.length);
        expect(mailer.to(TEAM)).toHaveLength(1);
        expect(ledger.broadcasts.map((b) => b.step)).toEqual(['notice', 'reminder']);
    });

    it('goes at the last run on December 31 when no earlier run sent it', async () => {
        await noticeSent();
        // Late on December 31 in Hawaii is night in the East: no reminder then.
        await runPromoEndNotice(deps(DEC_31_LATE_HAWAII));
        expect(mailer.sent).toEqual([]);
        await runPromoEndNotice(deps(new Date('2026-12-31T21:00:00.000Z')));
        expect(mailer.employerSends()).toHaveLength(MAILABLE.length);
        for (const sent of mailer.employerSends()) expect(sent.subject).toBe(`Last day to post free on ${brand.name}`);
    });

    it('does not go on January 1', async () => {
        await noticeSent();
        expect(await runPromoEndNotice(deps(JAN_1))).toEqual({ outcome: 'promo-over' });
        expect(mailer.sent).toEqual([]);
    });

    it('two overlapping runs on December 29 mail each employer one reminder', async () => {
        await noticeSent();
        await Promise.all([runPromoEndNotice(deps(DEC_29)), runPromoEndNotice(deps(DEC_29))]);
        for (const address of MAILABLE) expect(mailer.to(address), address).toHaveLength(1);
        expect(mailer.to(TEAM)).toHaveLength(1);
        expect(ledger.broadcasts.filter((b) => b.step === 'reminder')).toHaveLength(1);
    });

    it('is not sent the same day as a notice that went out on December 29', async () => {
        await runPromoEndNotice(deps(DEC_29));
        expect(mailer.employerSends()).toHaveLength(MAILABLE.length);
        await runPromoEndNotice(deps(new Date(DEC_29.getTime() + 60 * 60_000)));
        expect(mailer.employerSends()).toHaveLength(MAILABLE.length);
        await runPromoEndNotice(deps(DEC_30));
        expect(mailer.employerSends()).toHaveLength(2 * MAILABLE.length);
        for (const address of MAILABLE) expect(mailer.to(address).map((s) => s.subject)).toEqual([
            `Free job posts on ${brand.name} end ${config.promoEndsLabel}`,
            `2 days left to post free on ${brand.name}`,
        ]);
    });
});
