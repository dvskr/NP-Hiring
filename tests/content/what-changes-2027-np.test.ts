/**
 * 2027 refresh, round B (tmp/2027-refresh/build/BRIEF-BUILD.md, "Task type 2",
 * 2026-12-15): the dated article "What Changes for Nurse Practitioners in 2027".
 *
 * The brief's shape, pinned here so a later edit keeps it:
 *   - a quick answer of two sentences;
 *   - one table (date, what changes, who it affects, source), sorted by date,
 *     every row dated in 2027 and sourced at an https page;
 *   - one short section per change, each linking a deeper page of ours;
 *   - "What did not change", then three to five FAQs of two or three
 *     sentences, then Sources last, each with the date it was read;
 *   - 900 to 1,500 words before the sources.
 * Also pinned: the only dollar figures are the IRS tax year 2027 figures read
 * for it (Rev. Proc. 2026-35 and IR-2026-133), the code fallback serves it with
 * its FAQ and cover, and the posts it summarizes link to it in place.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { LICENSE_GUIDE_SLUG_REGEX } from '@/config/niche/content-map';
import { mdxFileToBlogPost, parseMdxFrontmatter } from '@/lib/blog-mdx-posts';

const ROOT = process.cwd();
const BLOG_DIR = path.join(ROOT, 'content', 'blog');
const APP_DIR = path.join(ROOT, 'app');
const SLUG = 'what-changes-for-nurse-practitioners-in-2027';
const FILE = `${SLUG}.mdx`;
const raw = fs.readFileSync(path.join(BLOG_DIR, FILE), 'utf8');
const { data, content } = parseMdxFrontmatter(raw);
const body = content.replace(/\r\n/g, '\n');

const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTH_DAY = new RegExp(`\\b(${MONTHS.join('|')}) (\\d{1,2})\\b`);

/** Link targets and code spans removed, so URLs cannot trip a prose rule. */
const stripLinks = (text: string) => text.replace(/`[^`]*`/g, ' ').replace(/\]\([^)]*\)/g, ']');
const sentences = (text: string) =>
    stripLinks(text).trim().split(/(?<=[.?!])\s+(?=[A-Z])/).filter(Boolean);

/** H2 sections in order: [heading, text up to the next H2]. */
const SECTIONS: Array<[string, string]> = body
    .split(/^(?=## )/m)
    .filter((s) => s.startsWith('## '))
    .map((s) => {
        const [heading, ...rest] = s.split('\n');
        return [heading.replace(/^## /, '').trim(), rest.join('\n')];
    });
const section = (name: string) => SECTIONS.find(([h]) => h === name)?.[1] ?? '';

describe('2027 article: frontmatter', () => {
    it('has a searched title of 60 characters or fewer, its own slug and a 110 to 170 character description', () => {
        expect(data.title).toBe('What Changes for Nurse Practitioners in 2027');
        expect(String(data.title).length).toBeLessThanOrEqual(60);
        expect(data.slug).toBe(SLUG);
        const d = String(data.description).length;
        expect(d).toBeGreaterThanOrEqual(110);
        expect(d).toBeLessThanOrEqual(170);
        expect(data.category).toBe('industry_awareness');
    });

    it('is dated and reviewed on its publication day, which is not in the future', () => {
        expect(data.date).toBe('2026-12-15');
        expect(data.reviewed).toBe('2026-12-15');
        expect(new Date('2026-12-15T00:00:00Z').getTime()).toBeLessThanOrEqual(Date.now());
    });
});

describe('2027 article: answer first', () => {
    it('opens with a quick answer of two sentences that names the DEA dates', () => {
        const first = body.split('\n').find((l) => l.trim()) ?? '';
        expect(first).toMatch(/^\*\*Quick answer:\*\*\s+\S/);
        const answer = first.replace(/^\*\*Quick answer:\*\*/, '');
        expect(sentences(answer)).toHaveLength(2);
        expect(answer).toContain('January 1');
        expect(answer).toContain('August 15, 2027');
    });
});

describe('2027 article: the dated table', () => {
    const glance = section('2027 changes for NPs at a glance');
    const lines = glance.split('\n').filter((l) => l.startsWith('|'));
    const rows = lines.slice(2).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));

    it('has one table with the four columns the brief names', () => {
        expect(lines[0]).toBe('| Date | What changes | Who it affects | Source |');
        expect(SECTIONS.filter(([, text]) => /^\| Date \|/m.test(text))).toHaveLength(1);
        expect(rows.length).toBeGreaterThanOrEqual(6);
    });

    it('dates every row in 2027, sorts the rows by date and sources each at https', () => {
        let previous = -1;
        for (const [date, change, who, source] of rows) {
            expect(date, change).toMatch(/2027/);
            const m = date.match(MONTH_DAY);
            expect(m, date).not.toBeNull();
            const key = MONTHS.indexOf(m![1]) * 100 + Number(m![2]);
            expect(key, `${date} is out of order`).toBeGreaterThanOrEqual(previous);
            previous = key;
            expect(who.length, change).toBeGreaterThan(0);
            expect(source, change).toMatch(/\]\(https:\/\/[^)\s]+\)/);
        }
    });

    it('covers the DEA bridge, ANCC renewal, Washington and Medicare dates', () => {
        const dates = rows.map(([date]) => date);
        for (const date of ['January 1, 2027', 'February 1, 2027', 'June 30, 2027', 'August 15, 2027', 'December 31, 2027']) {
            expect(dates).toContain(date);
        }
    });
});

describe('2027 article: sections, FAQ and sources', () => {
    const headings = SECTIONS.map(([h]) => h);
    const changeSections = SECTIONS.slice(1, headings.indexOf('What did not change'));

    it('puts the change sections between the table and What did not change, then the FAQ, then Sources last', () => {
        expect(headings[0]).toBe('2027 changes for NPs at a glance');
        expect(changeSections.length).toBeGreaterThanOrEqual(5);
        expect(headings.slice(-3)).toEqual(['What did not change', 'Frequently asked questions', 'Sources']);
    });

    it('links a deeper page of ours from every change section', () => {
        for (const [heading, text] of changeSections) {
            expect(text, heading).toMatch(/\]\(\/[a-z]/);
        }
    });

    it('asks three to five real questions, each answered in two or three sentences', () => {
        const faq = section('Frequently asked questions');
        const entries = faq.split(/^### /m).slice(1);
        expect(entries.length).toBeGreaterThanOrEqual(3);
        expect(entries.length).toBeLessThanOrEqual(5);
        for (const entry of entries) {
            const [question, ...answer] = entry.split('\n');
            expect(question.trim()).toMatch(/\?$/);
            const count = sentences(answer.join(' ')).length;
            expect(count, question).toBeGreaterThanOrEqual(2);
            expect(count, question).toBeLessThanOrEqual(3);
        }
    });

    it('gives every source an https link and the date it was read', () => {
        const items = section('Sources').split('\n').filter((l) => l.startsWith('- '));
        expect(items.length).toBeGreaterThanOrEqual(8);
        for (const item of items) {
            expect(item).toMatch(/\]\(https:\/\/[^)\s]+\)/);
            expect(item, item.slice(0, 80)).toMatch(new RegExp(`\\bread\\b[^)]*\\b(${MONTHS.join('|')}) \\d{1,2}, \\d{4}`));
        }
    });

    it('runs 900 to 1,500 words before the sources', () => {
        const words = stripLinks(body.split(/^## Sources\s*$/m)[0]).split(/\s+/).filter(Boolean).length;
        expect(words).toBeGreaterThanOrEqual(900);
        expect(words).toBeLessThanOrEqual(1500);
    });
});

describe('2027 article: figures and house style', () => {
    const text = stripLinks(`${data.title}\n${data.description}\n${body}`);

    it('prints only the IRS tax year 2027 figures read for it, and no percentages', () => {
        const dollars = [...new Set(text.match(/\$\d[\d,]*/g) ?? [])].sort();
        expect(dollars).toEqual(['$16,600', '$33,200', '$5,400']);
        expect(text).not.toMatch(/\d\s?%/);
    });

    it('uses no em or en dash and no spaced hyphen as punctuation', () => {
        expect(raw).not.toMatch(/[–—]/);
        for (const line of body.split('\n')) {
            const prose = stripLinks(line).replace(/^[-*]\s+/, '').replace(/\|\s*:?-{3,}:?\s*/g, '|');
            if (/^-{3,}$/.test(prose.trim())) continue;
            expect(prose, line.slice(0, 80)).not.toMatch(/\S\s-\s\S/);
        }
    });

    it('names no person and keeps the general information note', () => {
        expect(body).not.toMatch(/reviewed by|written by/i);
        expect(body).toMatch(/general information, not legal or tax advice/);
    });
});

describe('2027 article: links and serving', () => {
    function appRouteExists(pathname: string): boolean {
        let dir = APP_DIR;
        for (const segment of pathname.split('/').filter(Boolean)) {
            if (fs.existsSync(path.join(dir, segment))) {
                dir = path.join(dir, segment);
                continue;
            }
            const dynamic = fs.readdirSync(dir, { withFileTypes: true }).find((e) => e.isDirectory() && /^\[.+\]$/.test(e.name));
            if (!dynamic) return false;
            dir = path.join(dir, dynamic.name);
        }
        return ['page.tsx', 'page.ts'].some((f) => fs.existsSync(path.join(dir, f)));
    }

    it('sends every internal link to a real page', () => {
        const hrefs = [...new Set([...body.matchAll(/\]\((\/[^)\s#?]*)\)/g)].map((m) => m[1]))];
        expect(hrefs.length).toBeGreaterThanOrEqual(10);
        for (const href of hrefs) {
            const blog = href.match(/^\/blog\/([^/]+)$/);
            const ok = blog
                ? fs.existsSync(path.join(BLOG_DIR, `${blog[1]}.mdx`)) || LICENSE_GUIDE_SLUG_REGEX.test(blog[1])
                : appRouteExists(href);
            expect(ok, href).toBe(true);
        }
    });

    it('is served from the file with its FAQ and its own cover', () => {
        const post = mdxFileToBlogPost(FILE, raw);
        expect(post?.slug).toBe(SLUG);
        expect(post?.faq_json?.length).toBe(section('Frequently asked questions').split(/^### /m).length - 1);
        expect(post?.image_url).toBe('/images/categories/bento/telehealth-multistate.webp');
    });

    it('is linked in place from each post it summarizes, once', () => {
        const summarized = [
            'can-nurse-practitioners-prescribe-controlled-substances',
            'remote-telehealth-np-jobs-guide',
            'fnp-certification-aanp-vs-ancc',
            'nurse-practitioner-noncompete-laws',
            'np-student-loan-limits-professional-degree',
            'aprn-compact-states',
            'np-fellowship-residency-programs',
        ];
        for (const slug of summarized) {
            const post = fs.readFileSync(path.join(BLOG_DIR, `${slug}.mdx`), 'utf8');
            const sources = post.split(/^## Sources\s*$/m)[0];
            expect(sources.split(`](/blog/${SLUG})`).length - 1, slug).toBe(1);
        }
    });

    it('is summarized in both llms files', () => {
        for (const file of ['public/llms.txt', 'public/llms-full.txt']) {
            const line = fs.readFileSync(path.join(ROOT, file), 'utf8').split(/\r?\n/).find((l) => l.startsWith(`- /blog/${SLUG}: `));
            expect(line, file).toBeTruthy();
            expect(line).toContain('August 15');
        }
    });
});
