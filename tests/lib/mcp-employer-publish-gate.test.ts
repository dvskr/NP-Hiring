/**
 * The employer AI connector publishes an employer's posting only through the
 * website's own gate (lib/employer/owner-publish-gate.ts, the rule of
 * app/api/employer/jobs/[jobId]/toggle-publish).
 *
 * Before 2026-12-17, set_posting_live (live: true) and unarchive_job_posting
 * checked only a moderation hold and expiry, so an employer could abandon
 * checkout, or revive a refunded or disputed posting, and go live for free;
 * archive_job_posting only unpublished, so nothing stayed archived.
 *
 * The database is a fake: findFirst returns the fixture posting, and the one
 * write is recorded. Every fixture is fictional.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const h = vi.hoisted(() => ({
    posting: null as Record<string, unknown> | null,
    updates: [] as Array<{ where: Record<string, unknown>; data: Record<string, unknown> }>,
    failUpdate: null as unknown,
}));

vi.mock('@/lib/prisma', () => ({
    prisma: {
        employerJob: { findFirst: vi.fn(async () => h.posting) },
        job: {
            update: vi.fn(async (args: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
                if (h.failUpdate) throw h.failUpdate;
                h.updates.push(args);
                return { id: args.where.id };
            }),
        },
    },
}));
vi.mock('@/lib/employer/paid-post-edit-alert', () => ({ queuePaidPostEditAlert: vi.fn(async () => undefined) }));

import type { ToolContext } from '@/lib/mcp/server/types';
import { setPostingLive } from '@/lib/mcp/tools/employer-core';
import { archiveJobPosting, unarchiveJobPosting } from '@/lib/mcp/tools/employer-extended';
import { DIRECTLY_REPUBLISHABLE_STATUSES, OWNER_PUBLISH_REFUSAL_TEXT } from '@/lib/employer/owner-publish-gate';

const ctx = {
    endpoint: 'employer',
    access: { userId: 'sb-employer-fic', role: 'employer' },
    baseUrl: 'https://np.example',
    ip: '127.0.0.1',
    requestMeta: undefined,
} as unknown as ToolContext;

const FUTURE = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
const PAST = new Date(Date.now() - 24 * 60 * 60 * 1000);

function posting(over: { paymentStatus?: string; adminHoldAt?: Date | null; archivedAt?: Date | null; expiresAt?: Date | null } = {}) {
    return {
        id: 'ej-fic-1',
        jobId: 'job-fic-1',
        userId: 'sb-employer-fic',
        paymentStatus: over.paymentStatus ?? 'paid',
        job: {
            id: 'job-fic-1',
            title: 'Family Nurse Practitioner (Fictional)',
            adminHoldAt: over.adminHoldAt ?? null,
            archivedAt: over.archivedAt ?? null,
            expiresAt: over.expiresAt === undefined ? FUTURE : over.expiresAt,
        },
    };
}

const live = (on = true) => setPostingLive.run({ posting_id: 'job-fic-1', live: on }, ctx);

beforeEach(() => {
    h.posting = posting();
    h.updates = [];
    h.failUpdate = null;
});

describe('set_posting_live: going live passes the website gate', () => {
    it.each(['paid', 'free', 'promo', 'pack'])('a %s posting goes live, and the write checks every gate again', async (paymentStatus) => {
        h.posting = posting({ paymentStatus });

        const outcome = await live();

        expect(outcome.isError).toBeFalsy();
        expect(h.updates).toHaveLength(1);
        const { where, data } = h.updates[0];
        expect(where).toMatchObject({
            id: 'job-fic-1',
            adminHoldAt: null,
            archivedAt: null,
            employerJobs: { is: { paymentStatus: { in: ['paid', 'free', 'promo', 'pack'] } } },
        });
        expect(where.OR).toEqual([{ expiresAt: null }, { expiresAt: { gte: expect.any(Date) } }]);
        expect(data).toMatchObject({ isPublished: true, isManuallyUnpublished: false });
    });

    it('refuses an abandoned checkout (pending) and writes nothing', async () => {
        h.posting = posting({ paymentStatus: 'pending' });

        const outcome = await live();

        expect(outcome).toMatchObject({ isError: true, text: OWNER_PUBLISH_REFUSAL_TEXT.unpaid });
        expect(h.updates).toEqual([]);
    });

    it.each(['refunded', 'disputed', 'expired', 'plan', 'unknown-state'])('refuses a %s posting and writes nothing', async (paymentStatus) => {
        h.posting = posting({ paymentStatus });

        const outcome = await live();

        expect(outcome).toMatchObject({ isError: true, text: OWNER_PUBLISH_REFUSAL_TEXT.payment_invalid });
        expect(h.updates).toEqual([]);
    });

    it('refuses an archived posting, even a paid one', async () => {
        h.posting = posting({ archivedAt: new Date('2026-12-10T00:00:00Z') });

        const outcome = await live();

        expect(outcome).toMatchObject({ isError: true, text: OWNER_PUBLISH_REFUSAL_TEXT.archived });
        expect(h.updates).toEqual([]);
    });

    it('refuses an expired posting', async () => {
        h.posting = posting({ expiresAt: PAST });

        const outcome = await live();

        expect(outcome).toMatchObject({ isError: true, text: OWNER_PUBLISH_REFUSAL_TEXT.expired });
        expect(h.updates).toEqual([]);
    });

    it('names the moderation hold first, as the website does, whatever else is true', async () => {
        h.posting = posting({ adminHoldAt: new Date('2026-12-10T00:00:00Z'), paymentStatus: 'pending', archivedAt: PAST });

        const outcome = await live();

        expect(outcome).toMatchObject({ isError: true, text: OWNER_PUBLISH_REFUSAL_TEXT.admin_hold });
        expect(h.updates).toEqual([]);
    });

    it('a refund or archive landing between the read and the write leaves it off', async () => {
        h.failUpdate = Object.assign(new Error('No record was found for an update.'), { code: 'P2025' });

        const outcome = await live();

        expect(outcome.isError).toBe(true);
        expect(outcome.text).toMatch(/changed while it was being updated/);
    });

    it('a pause needs no payment and is written as the website writes one', async () => {
        h.posting = posting({ paymentStatus: 'pending' });

        const outcome = await live(false);

        expect(outcome.isError).toBeFalsy();
        expect(h.updates).toHaveLength(1);
        expect(h.updates[0]).toEqual({
            where: { id: 'job-fic-1' },
            data: { isPublished: false, isManuallyUnpublished: true, unpublishedAt: expect.any(Date) },
        });
    });
});

describe('archive and restore match the dashboard', () => {
    it('archive marks the posting archived as well as unpublished', async () => {
        const outcome = await archiveJobPosting.run({ posting_id: 'job-fic-1' }, ctx);

        expect(outcome.isError).toBeFalsy();
        expect(h.updates).toEqual([{
            where: { id: 'job-fic-1' },
            data: { archivedAt: expect.any(Date), isPublished: false, isManuallyUnpublished: true },
        }]);
    });

    it('restore takes an unpaid archived posting out of the archive and leaves it paused', async () => {
        h.posting = posting({ paymentStatus: 'pending', archivedAt: new Date('2026-12-10T00:00:00Z') });

        const outcome = await unarchiveJobPosting.run({ posting_id: 'job-fic-1' }, ctx);

        expect(outcome.isError).toBeFalsy();
        expect(h.updates).toEqual([{ where: { id: 'job-fic-1' }, data: { archivedAt: null } }]);
        expect(outcome.structured).toMatchObject({ isPublished: false });
    });

    it('restore never publishes, even a paid posting', async () => {
        h.posting = posting({ archivedAt: new Date('2026-12-10T00:00:00Z') });

        await unarchiveJobPosting.run({ posting_id: 'job-fic-1' }, ctx);

        expect(h.updates.every((u) => !('isPublished' in u.data))).toBe(true);
    });

    it('a posting that is not archived is left alone', async () => {
        const outcome = await unarchiveJobPosting.run({ posting_id: 'job-fic-1' }, ctx);

        expect(outcome.isError).toBeFalsy();
        expect(h.updates).toEqual([]);
    });

    it('a moderation hold refuses the restore', async () => {
        h.posting = posting({ adminHoldAt: new Date('2026-12-10T00:00:00Z'), archivedAt: new Date('2026-12-10T00:00:00Z') });

        const outcome = await unarchiveJobPosting.run({ posting_id: 'job-fic-1' }, ctx);

        expect(outcome.isError).toBe(true);
        expect(h.updates).toEqual([]);
    });
});

describe('one rule, two places', () => {
    it("the connector's republishable payments are exactly the website route's", () => {
        const route = fs.readFileSync(path.join(process.cwd(), 'app/api/employer/jobs/[jobId]/toggle-publish/route.ts'), 'utf8');
        const listed = /DIRECTLY_REPUBLISHABLE_STATUSES: ReadonlySet<string> = new Set\(\[([^\]]*)\]\)/.exec(route);
        expect(listed).not.toBeNull();
        const routeStatuses = (listed?.[1] ?? '').split(',').map((s) => s.trim().replace(/^'|'$/g, '')).filter(Boolean);
        expect([...DIRECTLY_REPUBLISHABLE_STATUSES].sort()).toEqual(routeStatuses.sort());
    });
});
