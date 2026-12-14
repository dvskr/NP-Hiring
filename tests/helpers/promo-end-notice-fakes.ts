/**
 * In-memory stand-ins for the promo-end notice's ledger and mailer
 * (lib/promo-end-notice/run.ts), shared by its run suites.
 *
 * FakeLedger keeps the two guarantees the database gives the real store
 * (tests/lib/promo-end-notice-store.test.ts pins those): starting a step is
 * one claim on a unique key, and taking a recipient moves it out of
 * 'pending' in one conditional write. Every call yields first, so two runs
 * started together interleave. Its clock stands for the database's: the time
 * a step finishes is read from it.
 *
 * Fixtures are fictional.
 */
import { vi } from 'vitest';
import type { BroadcastRecipient } from '@/lib/admin/broadcast-recipients';
import type { PromoEndStep } from '@/lib/promo-end-notice/schedule';
import type {
    PromoEndDeps,
    PromoEndMailer,
    PromoEndRecipient,
    PromoEndStore,
    RecipientOutcome,
    SendOutcome,
    StartedSteps,
} from '@/lib/promo-end-notice/run';

export const TEAM = 'team@board.example';
export const EMPLOYERS: readonly BroadcastRecipient[] = [
    { email: 'ana@clinic-one.example', firstName: 'Ana' },
    { email: 'ben@clinic-two.example', firstName: null },
    { email: 'cara@clinic-three.example', firstName: 'Cara' },
    { email: 'dev@clinic-four.example', firstName: 'Dev' },
    { email: 'eli@clinic-five.example', firstName: 'Eli' },
];
export const SUPPRESSED = 'eli@clinic-five.example';
export const MAILABLE = EMPLOYERS.map((e) => e.email).filter((e) => e !== SUPPRESSED);

export const at = (iso: string): Date => new Date(iso);
/** The daily runs are at 15, 17, 19 and 21 UTC. */
export const NOTICE_DAY = at('2026-12-16T15:00:00.000Z');
export const DEC_28 = at('2026-12-28T15:00:00.000Z');
export const DEC_29 = at('2026-12-29T15:00:00.000Z');
export const DEC_30 = at('2026-12-30T15:00:00.000Z');
export const JAN_1 = at('2027-01-01T15:00:00.000Z');

export const yieldTurn = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

export interface LedgerBroadcast {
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

export interface LedgerRecipient {
    id: string;
    broadcastId: string;
    email: string;
    status: string;
    error: string | null;
    refusals: number;
}

export class FakeLedger implements PromoEndStore {
    readonly claims = new Map<string, { createdAt: Date; broadcastId?: string }>();
    readonly broadcasts: LedgerBroadcast[] = [];
    readonly recipients: LedgerRecipient[] = [];
    /** Posts published, by account address. */
    readonly posts: Array<{ email: string; createdAt: Date }> = [];
    /** The database's clock: makeDeps points it at the run's. */
    clock: () => Date = () => NOTICE_DAY;
    failPendingReadAfter = Infinity;
    failRecordFor: string | null = null;
    private pendingReads = 0;
    private nextId = 1;

    async readSteps(): Promise<StartedSteps> {
        await yieldTurn();
        const steps: StartedSteps = {};
        for (const step of ['notice', 'reminder'] as const) {
            const claim = this.claims.get(`step:${step}`);
            const broadcast = this.broadcasts.find((b) => b.id === claim?.broadcastId);
            if (!claim || !broadcast) continue;
            steps[step] = {
                broadcastId: broadcast.id,
                startedAt: claim.createdAt,
                finishedAt: broadcast.finishedAt,
                copyClaimed: this.claims.has(`copy:${step}`),
            };
        }
        return steps;
    }

    async startStep(step: PromoEndStep, ledger: { subject: string; body: string }, recipients: readonly BroadcastRecipient[], now: Date): Promise<boolean> {
        await yieldTurn();
        if (this.claims.has(`step:${step}`)) return false;
        const id = `b${this.nextId++}`;
        this.broadcasts.push({ id, step, ...ledger, status: 'scheduled', createdAt: now, finishedAt: null, sentCount: 0, failedCount: 0 });
        for (const r of recipients) {
            this.recipients.push({ id: `r${this.nextId++}`, broadcastId: id, email: r.email, status: 'pending', error: null, refusals: 0 });
        }
        this.claims.set(`step:${step}`, { createdAt: now, broadcastId: id });
        return true;
    }

    async pendingRecipients(broadcastId: string, limit: number, exclude: ReadonlySet<string> = new Set()): Promise<readonly PromoEndRecipient[]> {
        await yieldTurn();
        this.pendingReads += 1;
        if (this.pendingReads > this.failPendingReadAfter) throw new Error('connection lost');
        // Never refused first, then the fewest refusals (the real store orders by its refusal note).
        return this.recipients
            .filter((r) => r.broadcastId === broadcastId && r.status === 'pending' && !exclude.has(r.id))
            .sort((a, b) => a.refusals - b.refusals)
            .slice(0, limit)
            .map((r) => ({ id: r.id, email: r.email, refusals: r.refusals }));
    }

    async takeRecipient(recipientId: string): Promise<boolean> {
        await yieldTurn();
        const row = this.recipients.find((r) => r.id === recipientId);
        if (!row || row.status !== 'pending') return false;
        row.status = 'sending';
        return true;
    }

    async returnRecipient(recipientId: string, refusal?: { count: number; error: string }): Promise<void> {
        await yieldTurn();
        const row = this.recipients.find((r) => r.id === recipientId);
        if (row?.status !== 'sending') return;
        row.status = 'pending';
        if (refusal) {
            row.refusals = refusal.count;
            row.error = refusal.error;
        }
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

    private finalize(broadcastId: string): void {
        const broadcast = this.broadcasts.find((b) => b.id === broadcastId);
        if (!broadcast) return;
        broadcast.status = broadcast.failedCount > 0 && broadcast.sentCount === 0 ? 'failed' : 'sent';
        broadcast.finishedAt = this.clock();
    }

    async finishIfDone(broadcastId: string): Promise<boolean> {
        await yieldTurn();
        if (this.recipients.some((r) => r.broadcastId === broadcastId && r.status === 'pending')) return false;
        this.finalize(broadcastId);
        return true;
    }

    async closeStep(broadcastId: string, reason: string): Promise<void> {
        await yieldTurn();
        for (const row of this.recipients) {
            if (row.broadcastId === broadcastId && row.status === 'pending') {
                row.status = 'skipped';
                row.error = reason;
            }
        }
        this.finalize(broadcastId);
    }

    async countSent(broadcastId: string): Promise<number> {
        await yieldTurn();
        return this.recipients.filter((r) => r.broadcastId === broadcastId && r.status === 'sent').length;
    }

    async claimCopy(step: PromoEndStep): Promise<boolean> {
        await yieldTurn();
        if (this.claims.has(`copy:${step}`)) return false;
        this.claims.set(`copy:${step}`, { createdAt: this.clock() });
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
        return this.recipientOf(email, step)?.status;
    }

    recipientOf(email: string, step: PromoEndStep): LedgerRecipient | undefined {
        const broadcast = this.broadcasts.find((b) => b.step === step);
        return this.recipients.find((r) => r.broadcastId === broadcast?.id && r.email === email);
    }

    broadcastOf(step: PromoEndStep): LedgerBroadcast | undefined {
        return this.broadcasts.find((b) => b.step === step);
    }
}

export interface Sent {
    to: string;
    subject: string;
    html: string;
}

/** A provider refusal, as lib/promo-end-notice/mailer.ts reports one. */
export const REFUSED: SendOutcome = { status: 'refused', error: 'invalid_api_key: API key is invalid', rateLimited: false };
/** A send whose request may have left: the network failed before an answer came back. */
export const UNCERTAIN: SendOutcome = { status: 'uncertain', error: 'Unable to fetch data. The request could not be resolved.' };

export class FakeMailer implements PromoEndMailer {
    /** Accepted sends only. */
    readonly sent: Sent[] = [];
    /** Every attempt, accepted or not. */
    readonly attempts: Sent[] = [];
    /** Decides an attempt's outcome; null accepts it. */
    outcomeFor: ((to: string, attempt: number) => SendOutcome | null) | null = null;
    failTokenFor: string | null = null;
    onSend: ((count: number) => void) | null = null;

    async isSuppressed(email: string): Promise<boolean> {
        await yieldTurn();
        return email === SUPPRESSED;
    }

    async unsubscribeToken(email: string): Promise<string> {
        await yieldTurn();
        if (email === this.failTokenFor) {
            this.failTokenFor = null;
            throw new Error('connection lost');
        }
        return `tok-${email.split('@')[0]}`;
    }

    async send(to: string, subject: string, html: string): Promise<SendOutcome> {
        await yieldTurn();
        this.attempts.push({ to, subject, html });
        const decided = this.outcomeFor?.(to, this.attempts.length) ?? null;
        if (decided && decided.status !== 'accepted') return decided;
        this.sent.push({ to, subject, html });
        this.onSend?.(this.sent.length);
        return { status: 'accepted' };
    }

    to(address: string): Sent[] {
        return this.sent.filter((s) => s.to === address);
    }

    attemptsTo(address: string): Sent[] {
        return this.attempts.filter((s) => s.to === address);
    }

    employerSends(): Sent[] {
        return this.sent.filter((s) => s.to !== TEAM);
    }
}

export interface Harness {
    ledger: FakeLedger;
    mailer: FakeMailer;
    audience: ReturnType<typeof vi.fn>;
    alert: ReturnType<typeof vi.fn>;
    deps: (now: Date | (() => Date), overrides?: Partial<PromoEndDeps>) => PromoEndDeps;
}

/** A fresh ledger, mailer, audience and alert, and a deps builder over them. */
export function harness(): Harness {
    const ledger = new FakeLedger();
    const mailer = new FakeMailer();
    const audience = vi.fn(async () => EMPLOYERS);
    const alert = vi.fn(async () => undefined);
    const deps = (now: Date | (() => Date), overrides: Partial<PromoEndDeps> = {}): PromoEndDeps => {
        const clock = typeof now === 'function' ? now : () => now;
        ledger.clock = clock;
        return {
            store: ledger,
            mailer,
            audience: audience as unknown as PromoEndDeps['audience'],
            clock,
            isPaused: () => false,
            renewalCheckoutOpen: () => false,
            alert: alert as unknown as PromoEndDeps['alert'],
            teamInbox: TEAM,
            sleep: async () => undefined,
            ...overrides,
        };
    };
    return { ledger, mailer, audience, alert, deps };
}

/** Wraps every method of an object in a spy, so a test can assert which were called. */
export function spied<T extends object>(target: T): T {
    for (const key of Object.getOwnPropertyNames(Object.getPrototypeOf(target)) as Array<keyof T>) {
        const value = target[key];
        if (key !== 'constructor' && typeof value === 'function') {
            (target as Record<keyof T, unknown>)[key] = vi.fn((value as (...a: unknown[]) => unknown).bind(target));
        }
    }
    return target;
}

export function spiesCalled(target: object): string[] {
    return Object.entries(target)
        .filter(([, value]) => vi.isMockFunction(value) && (value as ReturnType<typeof vi.fn>).mock.calls.length > 0)
        .map(([key]) => key);
}
