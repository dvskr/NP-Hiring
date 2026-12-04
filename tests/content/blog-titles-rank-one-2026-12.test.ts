/**
 * Blog titles, rank #1 build (2026-12-04): B1 (content part) and B4.
 *
 * B1: four post titles ran past 60 characters, so Google cut them off even
 * before the layout's " | NP Hiring" suffix. Three now fit 60 with the
 * suffix; the controlled substances question fits 60 on its own, and the
 * 2027 DEA rule it used to name lives in its description.
 *
 * B4: five posts are retitled for the phrases searchers type ("fnp-c
 * meaning", "what is an aprn", "nurse practitioner resume", "nurse
 * practitioner cover letter", "nurse practitioner interview questions").
 * The URLs do not change.
 *
 * The cards that name a post (the homepage reading tape and the
 * /for-job-seekers guide list) promise the post's own title, so they are
 * held to it here.
 *
 * Every post is read through the repo's own frontmatter parser, the code
 * that serves it when no blog_posts row exists.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { brand } from '@/config/brand';
import { parseMdxFrontmatter } from '@/lib/blog-mdx-posts';
import { HOMEPAGE_FEATURED_POSTS } from '@/config/niche/content-map';
import { CEU_GUIDE_TITLE } from '@/lib/blog-ceu-guide';
import { readCode } from '../helpers/source';

const BLOG_DIR = path.join(process.cwd(), 'content', 'blog');
/** What a search result shows of a title before it cuts it off. */
const SERP_TITLE_MAX = 60;
const SUFFIX = ` | ${brand.name}`;

interface Post {
    slug: string;
    title: string;
    description: string;
}

const POSTS: readonly Post[] = fs
    .readdirSync(BLOG_DIR)
    .filter((file) => file.endsWith('.mdx'))
    .map((file) => {
        const { data } = parseMdxFrontmatter(fs.readFileSync(path.join(BLOG_DIR, file), 'utf8'));
        return {
            slug: file.replace(/\.mdx$/, ''),
            title: String(data.title ?? ''),
            description: String(data.description ?? ''),
        };
    });

function post(slug: string): Post {
    const found = POSTS.find((candidate) => candidate.slug === slug);
    if (!found) throw new Error(`content/blog/${slug}.mdx is missing`);
    return found;
}

describe('every code-served post title fits a search result on its own', () => {
    it('reads the whole blog directory', () => {
        expect(POSTS.length).toBeGreaterThanOrEqual(25);
    });

    it.each(POSTS)('$slug: a title of 60 characters or fewer', ({ title }) => {
        expect(title.length).toBeGreaterThan(0);
        expect(title.length).toBeLessThanOrEqual(SERP_TITLE_MAX);
    });
});

describe('B1: the four long titles are shortened', () => {
    it.each(['np-ceu-requirements-by-state', 'np-1099-vs-w2', 'np-salary-guide'])(
        '%s fits 60 characters with the brand suffix',
        (slug) => {
            expect(`${post(slug).title}${SUFFIX}`.length).toBeLessThanOrEqual(SERP_TITLE_MAX);
        },
    );

    it('the CE post title is the generator constant, so a regenerated file keeps it', () => {
        expect(post('np-ceu-requirements-by-state').title).toBe(CEU_GUIDE_TITLE);
        expect(CEU_GUIDE_TITLE).toMatch(/CE Requirements by State$/);
    });

    it('the contract and pay posts keep their own intent', () => {
        expect(post('np-1099-vs-w2').title).toMatch(/contract/i);
        expect(post('np-1099-vs-w2').title).not.toMatch(/\bvs\.?\s*W-?2\b/i);
        expect(post('np-salary-guide').title).toMatch(/^What Moves/);
        expect(post('np-salary-guide').title).not.toMatch(/salary guide/i);
    });

    it('the controlled substances post asks its question, and the 2027 rule moves to the description', () => {
        const { title, description } = post('can-nurse-practitioners-prescribe-controlled-substances');
        expect(title).toBe('Can Nurse Practitioners Prescribe Controlled Substances?');
        expect(title).not.toMatch(/\b20\d\d\b/);
        expect(description).toMatch(/January 1, 2027/);
    });
});

describe('B4: retitled posts lead with the phrase searchers type', () => {
    const LEADS: ReadonlyArray<readonly [slug: string, lead: string]> = [
        ['fnp-certification-aanp-vs-ancc', 'FNP-C Meaning'],
        ['what-is-an-aprn', 'What Is an APRN?'],
        ['np-resume-guide', 'Nurse Practitioner Resume'],
        ['np-cover-letter-guide', 'Nurse Practitioner Cover Letter'],
        ['np-interview-questions', 'Nurse Practitioner Interview Questions'],
    ];

    it.each(LEADS)('%s leads with "%s"', (slug, lead) => {
        expect(post(slug).title.startsWith(lead)).toBe(true);
    });

    it('the FNP post keeps both comparisons in its title, and its quick answer defines FNP-C first', () => {
        const { title } = post('fnp-certification-aanp-vs-ancc');
        expect(title).toContain('FNP-C vs FNP-BC');
        expect(title).toContain('AANP vs ANCC');
        const raw = fs.readFileSync(path.join(BLOG_DIR, 'fnp-certification-aanp-vs-ancc.mdx'), 'utf8');
        expect(raw).toMatch(/^\*\*Quick answer:\*\* FNP-C is /m);
    });
});

describe('cards that name a post carry its own title', () => {
    it('the homepage reading tape', () => {
        const blogCards = HOMEPAGE_FEATURED_POSTS.filter((card) => card.href.startsWith('/blog/'));
        expect(blogCards.length).toBeGreaterThan(0);
        for (const card of blogCards) {
            expect(card.title, card.href).toBe(post(card.href.slice('/blog/'.length)).title);
        }
    });

    it('the /for-job-seekers guide lists', () => {
        const pairs = [...readCode('app/for-job-seekers/page.tsx').matchAll(/\{\s*slug:\s*'([^']+)',\s*title:\s*'([^']+)'/g)];
        expect(pairs.length).toBeGreaterThanOrEqual(5);
        for (const [, slug, title] of pairs) {
            expect(title, slug).toBe(post(slug).title);
        }
    });
});
