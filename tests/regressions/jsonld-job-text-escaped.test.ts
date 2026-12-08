/**
 * Every JSON-LD block that carries job text escapes "<".
 *
 * A JSON-LD block is raw HTML (dangerouslySetInnerHTML inside a script tag),
 * and JSON.stringify leaves "<" alone, so a job title containing "</script>"
 * would close the block and the rest of the title would run as markup. Job
 * titles and employer names come from employers and outside feeds, and
 * displayJobTitle does not strip angle brackets. The repo's escape chain
 * (".replace(/</g, '\\u003c').replace(/>/g, '\\u003e')", inline or through a
 * local ldJson/jsonLd helper) turns them into JSON escapes that read the same.
 * Only "<" can close the tag, so "<" is what this test requires (the city hub
 * escapes "<" alone, which is enough).
 *
 * Found 2026-12-08: the openings on the home page and /for-job-seekers
 * (components/FeaturedJobsSection.tsx), the metro and state hubs and
 * /jobs/community-health wrote job titles through a bare JSON.stringify.
 */
import { describe, expect, it } from 'vitest';
import { readCode, sourceFilesUnder } from '../helpers/source';

const JOB_TEXT = /displayJobTitle\(|\bjob\.title\b|\bj\.title\b|\.employer\b|\bjob\.description\b/;
const ESCAPE_LT = /\.replace\(\/<\/g, '\\\\u003c'\)/;

interface Block {
    readonly file: string;
    readonly line: number;
    readonly expr: string;
    readonly code: string;
}

/** Each `dangerouslySetInnerHTML={{ ... }}` that sits on a JSON-LD script tag. */
function jsonLdBlocks(file: string): Block[] {
    const code = readCode(file);
    const blocks: Block[] = [];
    const open = /dangerouslySetInnerHTML=\{\{/g;
    for (let m = open.exec(code); m; m = open.exec(code)) {
        if (!code.slice(Math.max(0, m.index - 300), m.index).includes('application/ld+json')) continue;
        const rest = code.slice(m.index + m[0].length);
        const close = /\}\}\s*\/?>/.exec(rest);
        blocks.push({
            file,
            line: code.slice(0, m.index).split('\n').length,
            expr: close ? rest.slice(0, close.index) : rest.slice(0, 2000),
            code,
        });
    }
    return blocks;
}

/** True when the block escapes inline, or hands its object to a helper defined in the same file that does. */
function escapes({ expr, code }: Block): boolean {
    if (ESCAPE_LT.test(expr)) return true;
    const helper = /^\s*__html:\s*(\w+)\(/.exec(expr)?.[1];
    if (!helper) return false;
    const at = Math.max(code.indexOf(`const ${helper} =`), code.indexOf(`function ${helper}(`));
    if (at < 0) return false;
    const definition = code.slice(at, at + 300);
    return ESCAPE_LT.test(definition);
}

const BLOCKS = sourceFilesUnder(['app', 'components', 'lib']).flatMap(jsonLdBlocks);
const WITH_JOB_TEXT = BLOCKS.filter((b) => JOB_TEXT.test(b.expr));

describe('JSON-LD blocks that carry job text', () => {
    it('are found (the scan is not vacuous)', () => {
        // 31 on 2026-12-08: the job type pages, the city, metro and state hubs,
        // the pSEO templates, the company page and the home openings.
        expect(WITH_JOB_TEXT.length).toBeGreaterThanOrEqual(25);
        const files = WITH_JOB_TEXT.map((b) => b.file);
        for (const f of [
            'components/FeaturedJobsSection.tsx',
            'app/jobs/metro/[slug]/page.tsx',
            'app/jobs/state/[state]/page.tsx',
            'app/jobs/community-health/page.tsx',
        ]) {
            expect(files, f).toContain(f);
        }
    });

    it('escape "<" so a job title cannot close the script tag', () => {
        const bare = WITH_JOB_TEXT.filter((b) => !escapes(b)).map((b) => `${b.file}:${b.line}`);
        expect(bare, `bare JSON-LD with job text: ${bare.join(', ')}`).toEqual([]);
    });
});

describe('the openings band on /for-job-seekers', () => {
    it('leaves out the home "How it works" steps, which link to the page itself', () => {
        expect(readCode('app/for-job-seekers/page.tsx')).toMatch(/<FeaturedJobsSection showSteps=\{false\} \/>/);
        const section = readCode('components/FeaturedJobsSection.tsx');
        expect(section).toMatch(/FeaturedJobsSection\(\{ showSteps = true \}/);
        expect(section).toContain('<FeaturedJobs jobs={jobs} showSteps={showSteps} />');
        const band = readCode('components/FeaturedJobs.tsx');
        expect(band).toMatch(/\{showSteps && \(\s*<section className="hs-wrap" aria-labelledby="how-it-works-heading">/);
    });

    it('keeps the steps on the home page', () => {
        expect(readCode('app/page.tsx')).toMatch(/<FeaturedJobsSection \/>/);
    });
});
