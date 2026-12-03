/**
 * A company page lists its open positions as the clay job card /jobs draws
 * (owner, 2026-12-03: "Why job cards are not clay cards and also very messy
 * with dashes"). Rendered, not read from source:
 *   - every position is the clay JobCard in its list layout, one card per
 *     row of the phone list, linking to its job page;
 *   - the card prints the title as a reader sees it (lib/display-job-title.ts):
 *     no feed breadcrumb, no "Job in <state>" tail, no separator dash;
 *   - an employer's own post keeps the Featured chip the card already draws;
 *   - the posted label reads the posting's own date, never the day the row
 *     reached the board;
 *   - the ItemList JSON-LD names each position with the title its card prints.
 */
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/link', () => ({
    default: ({ href, children, prefetch, ...rest }: { href: string; children?: unknown; prefetch?: boolean }) => {
        void prefetch;
        return createElement('a', { href, ...rest }, children as never);
    },
}));
vi.mock('next/navigation', async (importOriginal) => ({
    ...(await importOriginal<typeof import('next/navigation')>()),
    useSearchParams: () => new URLSearchParams(),
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
}));
vi.mock('next/image', () => ({
    default: ({ alt }: { alt?: string }) => createElement('img', { alt: alt ?? '' }),
}));
vi.mock('@/lib/hooks/useAppliedJobs', () => ({
    default: () => ({ isApplied: () => false, markApplied: vi.fn(), getAppliedDate: () => null }),
}));
vi.mock('@/lib/hooks/useSavedJobs', () => ({
    default: () => ({ isSaved: () => false, saveJob: vi.fn(), removeJob: vi.fn() }),
}));
// Hydrated, so the card computes its posted label as a browser would.
vi.mock('@/lib/hooks/useViewedJobs', () => ({
    useViewedJobs: () => ({ isViewed: () => false, markAsViewed: vi.fn(), isHydrated: true }),
}));
vi.mock('@/app/companies/[slug]/live-companies', () => ({
    loadLiveCompanies: async () => [{ name: 'Acme Clinic', normalizedName: 'acme-clinic', jobCount: 3 }],
    loadLiveCompaniesAfterMiss: async () => [],
}));
vi.mock('@/app/companies/[slug]/similar-employers', () => ({
    similarEmployerCandidates: async () => [],
    selectSimilarEmployers: () => [],
}));

import { prisma } from '@/lib/prisma';
import CompanyPage from '@/app/companies/[slug]/page';

const BREADCRUMB_TITLE = 'NP / Oncology / New York / Locum tenens / Locums NP/PA-Oncology Job in New York Job';
const DASHED_TITLE = 'Nurse Practitioner - Neurosurgery - Rotating - NYP/Columbia University Medical Center';
const POSTED = new Date('2026-01-05T12:00:00Z');

function row(id: string, title: string, overrides: Record<string, unknown> = {}) {
    return {
        id, title, slug: `${id}-slug`, employer: 'Acme Clinic', location: 'New York, NY', jobType: 'Full-Time',
        mode: null, displaySalary: null, isFeatured: false, isRemote: false, isHybrid: false,
        // Reached the board an hour ago; posted by its source on January 5.
        createdAt: new Date(Date.now() - 60 * 60 * 1000), originalPostedAt: POSTED,
        city: 'New York', state: 'New York', stateCode: 'NY', categoryTags: [], newGradFriendly: false,
        normalizedMinSalary: null, normalizedMaxSalary: null, salaryIsEstimated: false,
        salaryPeriod: null, isVerifiedEmployer: false, applyLink: 'https://boards.greenhouse.io/acme/jobs/1',
        applyOnPlatform: false, sourceType: 'external', sourceProvider: 'greenhouse', experienceLabel: null,
        employerJobs: null,
        ...overrides,
    };
}

async function renderCompany(): Promise<string> {
    vi.mocked(prisma.company.findUnique).mockResolvedValue({
        id: 'company-1', name: 'Acme Clinic', normalizedName: 'acme-clinic', description: null, website: null, logoUrl: null,
        isVerified: false, claimVerifiedAt: null, recruitmentType: null, jobCount: 3, aliases: [],
        jobs: [
            row('job-1', BREADCRUMB_TITLE),
            row('job-2', DASHED_TITLE),
            row('job-3', 'Psychiatric Nurse Practitioner', {
                sourceType: 'employer', applyOnPlatform: true, applyLink: null,
                employerJobs: { companyLogoUrl: 'https://example.com/logo.png' },
            }),
        ],
    } as never);
    const page = await CompanyPage({ params: Promise.resolve({ slug: 'acme-clinic' }) });
    return renderToStaticMarkup(page as ReactElement);
}

/** The open-positions list: the phone row list's own markup. */
function positionsList(html: string): string {
    const start = html.indexOf('<div class="phone-rows-list"');
    expect(start, 'the positions sit in a phone row list').toBeGreaterThan(-1);
    return html.slice(start);
}

describe('a company page lists its positions as clay job cards', () => {
    it('draws every position as the clay JobCard list row, linking to its job page', async () => {
        const list = positionsList(await renderCompany());
        expect(list.match(/class="jc-card jc-list-card"/g)).toHaveLength(3);
        for (const id of ['job-1', 'job-2', 'job-3']) expect(list).toContain(`<a href="/jobs/${id}-slug"`);
        // The plain grey row it replaces is gone.
        expect(list).not.toContain('class="block rounded-lg p-5');
    });

    it('prints the display title: no feed breadcrumb, no "Job in <state>" tail, no dash', async () => {
        const html = await renderCompany();
        expect(html).toContain('Locums NP/PA, Oncology');
        expect(html).toContain('Nurse Practitioner, Neurosurgery, Rotating, NYP/Columbia University Medical Center');
        expect(html).not.toContain('NP / Oncology / New York');
        expect(html).not.toContain('Job in New York');
        expect(html).not.toContain(' - Neurosurgery');
        expect(html).not.toContain('\u00b7 Neurosurgery');
    });

    it("keeps the card's Featured chip for an employer's own post", async () => {
        const list = positionsList(await renderCompany());
        expect(list.match(/\u2605 Featured/g)).toHaveLength(1);
        const featured = list.indexOf('\u2605 Featured');
        expect(list.lastIndexOf('<a href="/jobs/job-3-slug"', featured)).toBeGreaterThan(list.lastIndexOf('<a href="/jobs/job-2-slug"', featured));
    });

    it('reads the posted label from the posting date, not the day the row reached the board', async () => {
        const list = positionsList(await renderCompany());
        expect(list).toContain('Posted on Jan 5, 2026');
        expect(list).not.toContain('Just posted');
        expect(list).not.toContain('Posted today');
    });

    it('names each position in the ItemList JSON-LD with the title its card prints', async () => {
        const html = await renderCompany();
        const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
            .map((m) => JSON.parse(m[1]) as { '@type'?: string; itemListElement?: Array<{ name: string }> });
        const itemList = blocks.find((block) => block['@type'] === 'ItemList');
        expect(itemList?.itemListElement?.map((item) => item.name)).toEqual([
            'Locums NP/PA, Oncology',
            'Nurse Practitioner, Neurosurgery, Rotating, NYP/Columbia University Medical Center',
            'Psychiatric Nurse Practitioner',
        ]);
    });
});
