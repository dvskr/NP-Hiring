/**
 * Answer-first pass on four editorial pages (SEO, AEO and GEO round 2,
 * 2026-12-03): /blog/agacnp-vs-agpcnp, /blog/np-interview-questions,
 * /blog/np-malpractice-insurance-guide and /tools/specialty-finder.
 *
 * Pinned as invariants over the real files and builders, not one sample:
 *   - the first text a reader meets under the H1 is a 40 to 60 word direct
 *     answer: each post's Quick answer (app/blog/[slug]/page.tsx hoists it
 *     into the callout above the first H2), and the tool's opening, built
 *     from the quiz model so its two counts can never drift from the arrays;
 *   - H2s phrased as the questions people search, each followed directly by
 *     a short answer sentence before any list, table or detail;
 *   - no en dash, em dash or spaced hyphen anywhere in the copy;
 *   - frontmatter the code fallback (lib/blog-mdx-posts.ts) still turns into
 *     a post, with the Quick answer still first in the body.
 *
 * The credential pairs in the adult-gerontology table were checked on the
 * certifying bodies' own sites on 2026-12-03: aanpcert.org lists the
 * "Adult-Gerontology Primary Care Nurse Practitioner (AGNP)" exam from "the
 * American Academy of Nurse Practitioners Certification Board (AANPCB),
 * operating as NPCB"; nursingworld.org lists AGACNP-BC and AGPCNP-BC;
 * aacn.org publishes the ACNPC-AG certification.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { brand } from '@/config/brand';
import { mdxFileToBlogPost, extractMdxFaq } from '@/lib/blog-mdx-posts';
import { markdownToHtml } from '@/lib/blog';
import {
    QUIZ_QUESTIONS,
    QUIZ_QUESTION_COUNT,
    SPECIALTY_PROFILES,
} from '@/components/tools/specialty-quiz-model';
import SpecialtyFinderPage from '@/app/tools/specialty-finder/page';
import {
    LEAD_QUESTIONS,
    SPECIALTY_FINDER_COPY_UPDATED,
    formatCopyDate,
    quizOpening,
    specialtyCoverageRows,
} from '@/app/tools/specialty-finder/specialty-finder-copy';

const ROOT = process.cwd();
const BLOG_DIR = path.join(ROOT, 'content', 'blog');

/** En dash, em dash, or a hyphen standing alone between words. */
const DASH = /[\u2013\u2014]|\S\s-\s\S/;

const AG = 'agacnp-vs-agpcnp';
const INTERVIEW = 'np-interview-questions';
const MALPRACTICE = 'np-malpractice-insurance-guide';
const POSTS = [AG, INTERVIEW, MALPRACTICE] as const;

/** The question H2s each post must carry (the searches its page answers). */
const QUESTION_H2S: Record<(typeof POSTS)[number], readonly string[]> = {
    [AG]: [
        'What does AGACNP-BC mean?',
        'What is AGPCNP-BC?',
        'What do AGNP, AGNP-C and AGNP-BC mean?',
        'Can an AGPCNP work in a hospital?',
        'Can an AGACNP work in primary care?',
        'How do you choose between the acute care and primary care tracks?',
    ],
    [INTERVIEW]: [
        'How are nurse practitioner interviews structured?',
        'What questions should a nurse practitioner ask in an interview?',
        'How do you prepare for a nurse practitioner interview?',
        'Are family nurse practitioner interview questions different?',
    ],
    [MALPRACTICE]: [
        'What are the types of malpractice insurance for nurse practitioners?',
        'What is tail coverage for nurse practitioners?',
        'Do nurse practitioners need their own malpractice insurance?',
        'What does NP malpractice insurance cover?',
        'How much does NP malpractice insurance cost?',
    ],
};

interface Post {
    raw: string;
    fm: Record<string, string>;
    body: string;
}

function readPost(slug: string): Post {
    const raw = fs.readFileSync(path.join(BLOG_DIR, `${slug}.mdx`), 'utf8');
    const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
    const fm: Record<string, string> = {};
    for (const line of (m ? m[1] : '').split(/\r?\n/)) {
        const idx = line.indexOf(':');
        if (idx > 0) fm[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    }
    return { raw, fm, body: m ? m[2] : raw };
}

/** Markdown to the words a reader sees: link text kept, markers dropped. */
function plain(markdown: string): string {
    return markdown
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/\*+/g, '')
        .replace(/`/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

const wordCount = (text: string): number => text.split(/\s+/).filter(Boolean).length;

/** The body of the post's `**Quick answer:**` paragraph, without its label. */
function quickAnswer(body: string): string {
    const m = body.match(/^\*\*Quick answer:\*\*\s*(.+)$/m);
    return m ? plain(m[1]) : '';
}

/** Each H2 with the markdown that follows it up to the next H2. */
function h2Sections(body: string): Array<{ heading: string; content: string }> {
    const parts = body.split(/^## /m).slice(1);
    return parts.map((part) => {
        const newline = part.indexOf('\n');
        return { heading: part.slice(0, newline).trim(), content: part.slice(newline + 1) };
    });
}

/** The first sentence of a paragraph (up to the first . ? or ! that ends a word run). */
function firstSentence(text: string): string {
    const m = text.match(/^.+?[.?!](?=\s|$)/);
    return m ? m[0] : text;
}

/** Lines of a markdown body that carry prose, with list markers removed. */
function proseLines(markdown: string): string[] {
    return markdown.split(/\r?\n/).map((line) => line.replace(/^\s*(?:[-*]|\d+\.)\s+/, ''));
}

// ─── The three posts ─────────────────────────────────────────────────────────

describe.each(POSTS)('%s', (slug) => {
    const post = readPost(slug);

    it('still parses into a post through the code fallback, with valid dates', () => {
        const parsed = mdxFileToBlogPost(`${slug}.mdx`, post.raw);
        expect(parsed, 'lib/blog-mdx-posts.ts dropped the file').not.toBeNull();
        expect(parsed!.slug).toBe(slug);
        expect(parsed!.title).toBe(post.fm.title);
        expect(parsed!.meta_description).toBe(post.fm.description);
        expect(Number.isFinite(Date.parse(post.fm.date)), 'date').toBe(true);
        expect(Number.isFinite(Date.parse(post.fm.reviewed)), 'reviewed').toBe(true);
        expect(parsed!.reviewed_at).toBe(new Date(Date.parse(post.fm.reviewed)).toISOString());
        // The review date can never precede the publish date.
        expect(Date.parse(post.fm.reviewed)).toBeGreaterThanOrEqual(Date.parse(post.fm.date));
    });

    it('opens with a 40 to 60 word Quick answer, first in the body', () => {
        const firstLine = post.body.split(/\r?\n/).find((line) => line.trim() !== '') ?? '';
        expect(firstLine.startsWith('**Quick answer:**'), 'the Quick answer is not the first block').toBe(true);
        const words = wordCount(quickAnswer(post.body));
        expect(words, `${slug}: Quick answer is ${words} words`).toBeGreaterThanOrEqual(40);
        expect(words, `${slug}: Quick answer is ${words} words`).toBeLessThanOrEqual(60);
    });

    it('carries no en dash, em dash or spaced hyphen', () => {
        for (const field of ['title', 'description']) {
            expect(post.fm[field], `${slug}: frontmatter ${field}`).not.toMatch(DASH);
        }
        const offenders = proseLines(post.body).filter((line) => DASH.test(line));
        expect(offenders.map((line) => line.slice(0, 90))).toEqual([]);
    });

    it('phrases its H2s as the questions the page answers', () => {
        const headings = h2Sections(post.body).map((s) => s.heading);
        for (const question of QUESTION_H2S[slug]) {
            expect(headings, `${slug}: missing H2 "${question}"`).toContain(question);
        }
        // Every H2 but the FAQ block (whose H3s are the questions) is a question.
        const statements = headings.filter((h) => h !== 'Frequently asked questions' && !h.endsWith('?'));
        expect(statements, `${slug}: H2s that are not questions`).toEqual([]);
    });

    it('follows each question H2 with a short direct answer sentence first', () => {
        for (const { heading, content } of h2Sections(post.body)) {
            if (heading === 'Frequently asked questions') continue;
            const firstBlock = content.split(/\r?\n/).find((line) => line.trim() !== '') ?? '';
            expect(firstBlock, `${slug}: "${heading}" opens with a list, table or heading, not an answer`)
                .toMatch(/^[A-Z0-9"[]/);
            const sentence = plain(firstSentence(firstBlock));
            const words = wordCount(sentence);
            expect(words, `${slug}: "${heading}" answer sentence is ${words} words: ${sentence}`).toBeLessThanOrEqual(35);
            expect(words, `${slug}: "${heading}" answer sentence is empty`).toBeGreaterThanOrEqual(3);
        }
    });

    it('keeps a visible FAQ the schema reads, every question answered', () => {
        const faq = extractMdxFaq(post.body) ?? [];
        expect(faq.length).toBeGreaterThanOrEqual(3);
        for (const { name, text } of faq) {
            expect(name.endsWith('?'), name).toBe(true);
            expect(text.length, name).toBeGreaterThan(60);
            expect(text, name).not.toMatch(DASH);
        }
    });

    it('renders through the repo converter with every question as an anchored H2', () => {
        const html = markdownToHtml(post.body);
        // Each H2's words, inline tags aside: the converter keeps a credential
        // code such as AGACNP-BC on one line in a no-wrap span.
        const h2s = [...html.matchAll(/<h2 id="[^"]+">([\s\S]*?)<\/h2>/g)].map((m) => m[1].replace(/<[^>]+>/g, ''));
        for (const question of QUESTION_H2S[slug]) {
            expect(h2s).toContain(question);
        }
        expect(html, 'unconverted bold markers').not.toMatch(/\*\*/);
    });
});

/**
 * The two posts that state outside facts end their body with a sources line
 * of links, placed before the FAQ block so the FAQ schema text (extracted
 * from that block to the end of the body) never carries it.
 */
describe.each([AG, MALPRACTICE])('%s: sources line', (slug) => {
    const { body } = readPost(slug);

    it('lists its sources as links before the FAQ, and the FAQ schema never carries them', () => {
        const beforeFaq = body.split(/^## Frequently asked questions/m)[0];
        const line = beforeFaq.split(/\r?\n/).find((l) => /^Sources\b/.test(l));
        expect(line, `${slug}: no sources line before the FAQ`).toBeTruthy();
        expect((line!.match(/\]\(https:\/\//g) ?? []).length).toBeGreaterThanOrEqual(3);
        for (const { text } of extractMdxFaq(body) ?? []) expect(text).not.toMatch(/^Sources\b|\bSources:/);
    });
});

// ─── Adult-gerontology guide ─────────────────────────────────────────────────

describe('agacnp-vs-agpcnp: credentials as the bodies write them (checked 2026-12-03)', () => {
    const { body } = readPost(AG);

    /** Table rows under the certifying-body table header. */
    function tableRows(): string[][] {
        return body
            .split(/\r?\n/)
            .filter((line) => line.startsWith('|') && !/^\|\s*-/.test(line))
            .map((line) => line.split('|').slice(1, -1).map((cell) => plain(cell)))
            .slice(1);
    }

    it('pairs each credential with the body that issues it', () => {
        const pairs = tableRows().map(([, credential, issuer]) => [credential, issuer.split(/[ ,(]/)[0]]);
        expect(pairs).toEqual([
            ['AGACNP-BC', 'ANCC'],
            ['ACNPC-AG', 'AACN'],
            ['AGPCNP-BC', 'ANCC'],
            ['AGNP-C', 'AANPCB'],
        ]);
    });

    it('names AANPCB as it names itself and drops the stale hyphenated credential from the table', () => {
        expect(body).toMatch(/operating as NPCB/);
        expect(tableRows().map((row) => row[1])).not.toContain('A-GNP');
    });

    it('answers the hospital and primary care questions from the Consensus Model, and leaves scope to the boards', () => {
        const sections = h2Sections(body);
        for (const heading of ['Can an AGPCNP work in a hospital?', 'Can an AGACNP work in primary care?']) {
            const section = sections.find((s) => s.heading === heading)?.content ?? '';
            expect(section, heading).toMatch(/Consensus Model/);
            expect(section, heading).toMatch(/patient care needs/);
            expect(section, heading).toMatch(/board of nursing/);
        }
        expect(body).toContain('https://www.ncsbn.org/public-files/Consensus_Model_for_APRN_Regulation_July_2008.pdf');
    });

    it('does not compare pay by track: BLS publishes no figure per track', () => {
        const faq = extractMdxFaq(body) ?? [];
        const pay = faq.find((q) => /paid more/i.test(q.name));
        expect(pay, 'the "who gets paid more" question is not answered').toBeTruthy();
        expect(pay!.text).toMatch(/BLS|Bureau of Labor Statistics/);
        expect(pay!.text).not.toMatch(/\$\s?\d|\d\s?%/);
        expect(body).toContain('](/salary-guide)');
    });
});

// ─── Interview guide ─────────────────────────────────────────────────────────

describe('np-interview-questions: the Quick answer and the table agree with the list', () => {
    const { body } = readPost(INTERVIEW);
    const numbered = [...body.matchAll(/^- \*\*(\d{1,2})\. /gm)].map((m) => Number(m[1]));

    it('the question count the Quick answer promises is the count the post delivers', () => {
        const promised = quickAnswer(body).match(/\b(\d+) questions\b/);
        expect(promised, 'the Quick answer names no question count').toBeTruthy();
        expect(Number(promised![1])).toBe(numbered.length);
        expect(new Set(numbered).size).toBe(numbered.length);
    });

    it('each question-type row covers a run of questions that sit under one H2, and the rows cover them all once', () => {
        const rows = body
            .split(/\r?\n/)
            .filter((line) => /^\|.*\|\s*$/.test(line) && !/^\|\s*-/.test(line))
            .map((line) => line.split('|').slice(1, -1).map((cell) => plain(cell)))
            .slice(1);
        expect(rows.length).toBeGreaterThanOrEqual(4);
        const covered: number[] = [];
        const sections = h2Sections(body);
        for (const [type, range, tests] of rows) {
            const m = range.match(/^(\d+) to (\d+)$/);
            expect(m, `${type}: range "${range}" is not "N to M"`).toBeTruthy();
            const [from, to] = [Number(m![1]), Number(m![2])];
            const home = sections.filter((s) => new RegExp(`^- \\*\\*${from}\\. `, 'm').test(s.content));
            expect(home.length, `${type}: question ${from} sits under no single H2`).toBe(1);
            for (let n = from; n <= to; n += 1) {
                expect(home[0].content, `${type}: question ${n} is not under "${home[0].heading}"`)
                    .toMatch(new RegExp(`^- \\*\\*${n}\\. `, 'm'));
                covered.push(n);
            }
            expect(tests.length, `${type}: says nothing about what it tests`).toBeGreaterThan(10);
        }
        expect(covered.sort((a, b) => a - b)).toEqual(numbered.slice().sort((a, b) => a - b));
    });
});

// ─── Malpractice guide ───────────────────────────────────────────────────────

describe('np-malpractice-insurance-guide: the comparison table and the cost answer', () => {
    const { body } = readPost(MALPRACTICE);

    it('compares occurrence, claims-made and tail in one table', () => {
        const header = body.split(/\r?\n/).find((line) => line.startsWith('|')) ?? '';
        const columns = header.split('|').slice(1, -1).map((cell) => cell.trim());
        expect(columns[1]).toBe('Occurrence');
        expect(columns[2]).toBe('Claims-made');
        expect(columns[3]).toMatch(/^Tail/);
        // One table only: the P3 suite's cell-count check assumes a single header row.
        expect((markdownToHtml(body).match(/<table>/g) ?? []).length).toBe(1);
    });

    it('answers the cost question with what sets the price and the calculator, never a premium', () => {
        const cost = h2Sections(body).find((s) => s.heading === 'How much does NP malpractice insurance cost?');
        expect(cost, 'no cost section').toBeTruthy();
        expect(cost!.content).toContain('](/tools/tail-coverage-calculator)');
        expect(cost!.content).toMatch(/licensed agent/);
        expect(cost!.content).not.toMatch(/\$\s?\d|\d\s?%/);
    });
});

// ─── Specialty finder ────────────────────────────────────────────────────────

/** The text a reader sees: scripts, styles and tags removed, entities decoded. */
function visibleText(html: string): string {
    return html
        .replace(/<script[\s\S]*?<\/script>/g, ' ')
        .replace(/<style[\s\S]*?<\/style>/g, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&#x27;|&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/\s+/g, ' ')
        .trim();
}

function decode(html: string): string {
    return html.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"');
}

describe('/tools/specialty-finder: answer first, counts from the quiz model', () => {
    const html = renderToStaticMarkup(createElement(SpecialtyFinderPage));
    const NP = brand.niche.short;

    it('opens with 40 to 60 words whose two counts are the arrays the quiz runs on', () => {
        const opening = quizOpening();
        const words = wordCount(opening);
        expect(words, opening).toBeGreaterThanOrEqual(40);
        expect(words, opening).toBeLessThanOrEqual(60);
        expect(opening).not.toMatch(DASH);
        expect(opening).toContain(`asks ${QUIZ_QUESTIONS.length} questions`);
        expect(opening).toContain(`ranks ${SPECIALTY_PROFILES.length} ${NP}`);
        expect(QUIZ_QUESTION_COUNT).toBe(QUIZ_QUESTIONS.length);
        // Every number in it is one of the two counts.
        const numbers = (opening.match(/\d+/g) ?? []).map(Number);
        expect(numbers).toEqual([QUIZ_QUESTIONS.length, SPECIALTY_PROFILES.length]);
    });

    it('renders that opening as the first paragraph under the H1', () => {
        const afterH1 = html.slice(html.indexOf('</h1>'));
        const first = afterH1.match(/<p[^>]*>([\s\S]*?)<\/p>/);
        expect(first, 'no paragraph after the H1').toBeTruthy();
        expect(decode(first![1])).toBe(quizOpening());
    });

    it('shows an editorial updated date from a literal, not the clock', () => {
        expect(SPECIALTY_FINDER_COPY_UPDATED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(formatCopyDate(SPECIALTY_FINDER_COPY_UPDATED)).toMatch(/^[A-Z][a-z]+ \d{1,2}, \d{4}$/);
        expect(visibleText(html)).toContain(`Updated ${formatCopyDate(SPECIALTY_FINDER_COPY_UPDATED)}`);
    });

    it('renders each lead question as an H2 followed by its answer', () => {
        const questions = LEAD_QUESTIONS.map((faq) => faq.q);
        expect(questions).toEqual([
            `Which ${brand.niche.descriptor} specialty is right for me?`,
            `How does the ${NP} specialty quiz work?`,
            `Which certification goes with each ${NP} specialty?`,
        ]);
        const decoded = decode(html);
        for (const { q, a } of LEAD_QUESTIONS) {
            const m = decoded.match(new RegExp(`<h2[^>]*>${q.replace(/[?]/g, '\\?')}</h2>\\s*<p[^>]*>([\\s\\S]*?)</p>`));
            expect(m, `"${q}" is not an H2 followed by its answer`).toBeTruthy();
            expect(m![1]).toBe(a);
            expect(wordCount(firstSentence(a)), q).toBeLessThanOrEqual(35);
            expect(a, q).not.toMatch(DASH);
        }
    });

    it('feeds FAQPage JSON-LD from the questions the page shows, the lead ones included', () => {
        const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
            .map((m) => JSON.parse(m[1]));
        const faqPage = blocks.find((b) => b['@type'] === 'FAQPage');
        expect(faqPage, 'no FAQPage JSON-LD').toBeTruthy();
        const schemaQuestions: string[] = faqPage.mainEntity.map((q: { name: string }) => q.name);
        for (const { q } of LEAD_QUESTIONS) expect(schemaQuestions).toContain(q);
        const text = visibleText(html);
        for (const entity of faqPage.mainEntity as Array<{ name: string; acceptedAnswer: { text: string } }>) {
            expect(text, `schema question not on the page: ${entity.name}`).toContain(entity.name);
            expect(text, `schema answer not on the page: ${entity.name}`).toContain(entity.acceptedAnswer.text);
        }
    });

    it('tabulates every specialty the quiz covers, one row each, from the quiz profiles', () => {
        const rows = specialtyCoverageRows();
        expect(rows.map((row) => row.slug)).toEqual(SPECIALTY_PROFILES.map((profile) => profile.slug));
        for (const row of rows) {
            expect(row.patients.length, row.slug).toBeGreaterThan(0);
            expect(row.acuity.length, row.slug).toBeGreaterThan(0);
            expect(row.setting.length, row.slug).toBeGreaterThan(0);
        }
        const table = html.slice(html.indexOf('<table'), html.indexOf('</table>'));
        expect((table.match(/<tr/g) ?? []).length - 1).toBe(SPECIALTY_PROFILES.length);
        for (const row of rows) expect(decode(table)).toContain(`href="${row.jobsPath}"`);
    });

    it('cites the Consensus Model it relies on, in a visible sources line', () => {
        expect(html).toContain('href="https://www.ncsbn.org/public-files/Consensus_Model_for_APRN_Regulation_July_2008.pdf"');
        expect(visibleText(html)).toMatch(/Sources:/);
    });

    /**
     * The route's truth rule: certification requirements and certifying
     * bodies stay on the pages that carry the sourced ones. The answer-first
     * copy routes there; the page itself names no body.
     */
    it('names no certifying body on the page', () => {
        const text = visibleText(html);
        for (const body of ['AANPCB', 'ANCC', 'AACN', 'NBCRNA', 'AMCB', 'PNCB', 'NCC', 'NPCB']) {
            expect(text, `the page names ${body}`).not.toMatch(new RegExp(`\\b${body}\\b`));
        }
    });

    it('carries no en dash, em dash or spaced hyphen in what a reader sees', () => {
        const text = visibleText(html);
        const hit = text.match(/.{0,40}(?:[\u2013\u2014]|\S\s-\s\S).{0,40}/);
        expect(hit?.[0] ?? null).toBeNull();
    });
});
