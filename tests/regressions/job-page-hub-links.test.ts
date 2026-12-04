/**
 * Rank audit 2026-12-04, B2: a job page links the hubs behind its specialty
 * and job type, each only while its target indexes, and its related post
 * follows the job's specialty instead of always being the salary guide.
 */
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { selectJobHubLinks } from '@/lib/pseo/job-hub-links';
import InternalLinks from '@/components/InternalLinks';
import { getRelevantBlogSlugs } from '@/components/RelatedBlogPosts';
import fs from 'node:fs';
import path from 'node:path';
import { SPECIALTY_RELATED_BLOG_SLUG } from '@/config/niche/content-map';

const LIVE = new Set(['family-practice', 'pediatric', 'part-time', 'anesthesia']);

describe('selectJobHubLinks', () => {
    it('links the specialty landing, its salary page and the part-time landing', () => {
        const links = selectJobHubLinks({
            categoryTags: ['outpatient', 'family-practice'],
            jobType: 'Part-Time',
            indexableLandings: LIVE,
            indexableSalarySpecialties: ['family-practice'],
        });
        expect(links.map((l) => l.href)).toEqual(['/jobs/family-practice', '/salary-guide/specialty/family-practice', '/jobs/part-time']);
        expect(links[0].label).toBe('Family nurse practitioner (FNP) jobs');
    });

    it('offers no link whose target does not index', () => {
        const links = selectJobHubLinks({
            categoryTags: ['dermatology'],
            jobType: 'Full-Time',
            indexableLandings: LIVE,
            indexableSalarySpecialties: [],
        });
        expect(links).toEqual([]);
        const noSalary = selectJobHubLinks({ categoryTags: ['pediatric'], jobType: null, indexableLandings: LIVE, indexableSalarySpecialties: [] });
        expect(noSalary.map((l) => l.href)).toEqual(['/jobs/pediatric']);
    });

    it('offers nothing when the landing verdicts could not be read, and skips a role another board lists', () => {
        expect(selectJobHubLinks({ categoryTags: ['family-practice'], jobType: 'Part-Time', indexableLandings: null, indexableSalarySpecialties: ['family-practice'] })).toEqual([]);
        expect(selectJobHubLinks({ categoryTags: ['anesthesia'], jobType: null, indexableLandings: LIVE, indexableSalarySpecialties: ['anesthesia'] })).toEqual([]);
    });

    it('a full-time job gets no part-time link', () => {
        const links = selectJobHubLinks({ categoryTags: [], jobType: 'Full-Time', indexableLandings: LIVE, indexableSalarySpecialties: [] });
        expect(links).toEqual([]);
    });
});

describe('InternalLinks renders the hub links first', () => {
    it('shows the hub links ahead of the state link', () => {
        const html = renderToStaticMarkup(React.createElement(InternalLinks, {
            state: 'Texas',
            hubLinks: [{ href: '/jobs/pediatric', label: 'Pediatric nurse practitioner jobs' }],
        }));
        expect(html.indexOf('href="/jobs/pediatric"')).toBeGreaterThan(-1);
        expect(html.indexOf('href="/jobs/pediatric"')).toBeLessThan(html.indexOf('href="/jobs/state/texas"'));
    });
});

describe('specialty-aware related posts', () => {
    it('a specialty with a mapped post takes the first slot instead of the salary guide', () => {
        expect(getRelevantBlogSlugs({ categoryTags: ['outpatient', 'family-practice'] })[0]).toBe('fnp-certification-aanp-vs-ancc');
        expect(getRelevantBlogSlugs({ categoryTags: ['acute-care'] })[0]).toBe('agacnp-vs-agpcnp');
        expect(getRelevantBlogSlugs({ categoryTags: ['midwifery'] })[0]).toBe('what-is-an-aprn');
        expect(getRelevantBlogSlugs({ categoryTags: ['pediatric'] })[0]).toBe('np-certification-overview');
    });

    it('any other job keeps the salary guide, and never lists a slug twice or more than three', () => {
        expect(getRelevantBlogSlugs({ categoryTags: ['dermatology'] })[0]).toBe('np-salary-guide');
        expect(getRelevantBlogSlugs({})[0]).toBe('np-salary-guide');
        const slugs = getRelevantBlogSlugs({ categoryTags: ['family-practice'], isRemote: true, isNewGrad: true });
        expect(new Set(slugs).size).toBe(slugs.length);
        expect(slugs.length).toBeLessThanOrEqual(3);
    });

    it('every mapped post exists', () => {
        for (const slug of new Set(Object.values(SPECIALTY_RELATED_BLOG_SLUG))) {
            expect(fs.existsSync(path.join(process.cwd(), 'content/blog', `${slug}.mdx`)), slug).toBe(true);
        }
    });
});
