/**
 * /blog/[slug] in Berry Editorial (2026-12-08).
 *
 * The post page keeps the structure app/editorial.css gives it (the admin
 * preview uses that file on its own) and takes its look from
 * app/blog/[slug]/post.css, loaded after it and scoped to .bp-post. These
 * checks hold the parts of that look a later edit could quietly undo: the
 * scoping, the lead picture left out on a phone, nothing laid over the
 * picture, the contents list without a coloured edge, one berry band, and
 * motion that waits for the visitor's consent.
 */
import { describe, it, expect } from 'vitest';
import { readCode } from '../helpers/source';

const PAGE = 'app/blog/[slug]/page.tsx';
const CSS = 'app/blog/[slug]/post.css';

/** Every style rule's selectors, split on top-level commas; @keyframes steps and at-rule preludes left out. */
function selectorsOf(css: string): string[] {
    const withoutKeyframes = css.replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
    const out: string[] = [];
    for (const m of withoutKeyframes.matchAll(/([^{};]+)\{/g)) {
        const prelude = m[1].trim();
        if (prelude.startsWith('@')) continue;
        let depth = 0;
        let start = 0;
        for (let i = 0; i < prelude.length; i++) {
            if (prelude[i] === '(') depth++;
            else if (prelude[i] === ')') depth--;
            else if (prelude[i] === ',' && depth === 0) {
                out.push(prelude.slice(start, i).trim());
                start = i + 1;
            }
        }
        out.push(prelude.slice(start).trim());
    }
    return out;
}

/** The declarations of the rule whose selector is exactly `selector`. */
function ruleBody(css: string, selector: string): string {
    const at = css.indexOf(`${selector} {`);
    expect(at, selector).toBeGreaterThan(-1);
    return css.slice(at + selector.length, css.indexOf('}', at));
}

/** The text of the at-rule block that opens with `prelude`. */
function blockOf(css: string, prelude: string): string {
    const at = css.indexOf(`${prelude} {`);
    expect(at, prelude).toBeGreaterThan(-1);
    return css.slice(at, css.indexOf('\n}', at));
}

describe('/blog/[slug] in Berry Editorial', () => {
    const page = readCode(PAGE);
    const css = readCode(CSS);

    it('loads post.css after editorial.css and scopes every rule to the post page', () => {
        const editorialAt = page.indexOf("import '@/app/editorial.css';");
        expect(editorialAt).toBeGreaterThan(-1);
        expect(page.indexOf("import './post.css';")).toBeGreaterThan(editorialAt);
        expect(page).toContain('<div className="ed-page bp-post">');

        const selectors = selectorsOf(css);
        expect(selectors.length).toBeGreaterThan(50);
        for (const selector of selectors) expect(selector, selector).toMatch(/^(?:\.ed-page)?\.bp-post(?![\w-])/);
    });

    it('leaves the lead picture out on a phone, sends it the smallest copy, and turns the hero one column at that width', () => {
        const frameAt = page.indexOf('<div className="bp-hero-pic" data-phone-hide="">');
        expect(frameAt, 'the picture frame carries data-phone-hide').toBeGreaterThan(-1);
        const frame = page.slice(frameAt, page.indexOf('className="ed-hero-photo-caption"', frameAt));
        expect(frame).toMatch(/\bpriority\b/);
        expect(frame).toContain('sizes="(max-width: 760px) 1px, ');
        expect(blockOf(css, '@media (max-width: 760px)')).toContain('.bp-post .ed-hero-grid { grid-template-columns: minmax(0, 1fr);');
    });

    it('lays nothing over the lead picture: the caption sits under the arch and the video key after it', () => {
        const captionAt = page.indexOf('className="ed-hero-photo-caption"');
        expect(captionAt).toBeGreaterThan(page.indexOf('className="bp-hero-pic"'));
        expect(page.indexOf('<VideoLightbox')).toBeGreaterThan(captionAt);
        expect(ruleBody(css, '.bp-post .ed-hero-photo-caption')).toContain('position: static;');
        expect(ruleBody(css, '.bp-post .ed-video-play-btn')).toContain('position: static;');
    });

    it('marks the section in view in the contents list with a blush tint, never a coloured edge', () => {
        const active = ruleBody(css, '.bp-post .ed-toc-item.ed-toc-active');
        expect(active).toContain('background: #FBE3EC;');
        expect(active).toContain('border-left-color: transparent !important;');
    });

    it('keeps the article to about 70 characters a line at every text size', () => {
        expect(ruleBody(css, '.bp-post .editorial-prose')).toContain('max-width: 32em;');
    });

    it('has one berry band, the jobs links, after Read Next on blush', () => {
        const bands = [...css.matchAll(/(\.bp-post \.bp-[\w-]+-band) \{ background: (#[0-9A-F]{6}); \}/g)].map((m) => [m[1], m[2]]);
        expect(bands).toEqual([
            ['.bp-post .bp-next-band', '#FBE3EC'],
            ['.bp-post .bp-jobs-band', '#B8185F'],
        ]);
        expect(page.indexOf('className="bp-band bp-jobs-band"')).toBeGreaterThan(page.indexOf('className="bp-band bp-next-band"'));
    });

    it('moves only for a visitor who has not asked for less motion, and prints at rest', () => {
        const calm = blockOf(css, '@media (prefers-reduced-motion: no-preference)');
        const calmAt = css.indexOf(calm);
        for (const m of css.matchAll(/animation:\s*([^;]+);/g)) {
            const at = m.index ?? -1;
            const inside = at >= calmAt && at < calmAt + calm.length;
            expect(inside || m[1].trim() === 'none', m[0]).toBe(true);
        }
        expect(blockOf(css, '@media (prefers-reduced-motion: reduce)')).toContain('transition: none !important;');
        const print = blockOf(css, '@media print');
        expect(print).toContain('.bp-post .bp-jobs-band');
        expect(print).toContain('animation: none;');
    });
});
