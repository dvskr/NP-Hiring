/**
 * The embed widget and the /for-programs live preview that frames it
 * (2026-12-08, A1 to A3). Rendered where it can be (the route's HTML) and
 * read where it cannot (there is no browser here):
 *   1. in a phone-width frame (500px and narrower) every part of a card
 *      takes the card's width, so a long employer name ellipsizes inside
 *      the card instead of widening the body past its clipped edge, and
 *      the header row keeps inside the wrap's 12px padding;
 *   2. from 880px down a card's actions take a line of their own, so the
 *      title gets the row's full width instead of about 20 characters;
 *   3. the widget posts its height, and only its height, to the page that
 *      frames it; the preview fits that height, trusting only a message
 *      from its own frame on its own origin; the snippet's estimate is the
 *      rule the route documents;
 *   4. the builder's selects take the width of their longest option.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import { prisma } from '@/lib/prisma';
import { readCode } from '../helpers/source';

const BUILDER = 'components/ProgramEmbedBuilder.tsx';
const ROUTE = 'app/widget/route.ts';

async function widgetHtml(): Promise<string> {
    vi.mocked(prisma.job.findMany).mockResolvedValueOnce([] as never);
    const { GET } = await import('@/app/widget/route');
    const res = await GET(new NextRequest('https://example.test/widget?state=CA&program=Your%20Program'));
    expect(res.status).toBe(200);
    return res.text();
}

/** Declarations of `selector` inside every @media block whose query matches, last one winning. */
function declsUnder(css: string, query: RegExp, selector: string): Map<string, string> {
    const decls = new Map<string, string>();
    for (const media of css.matchAll(/@media([^{]*)\{/g)) {
        if (!query.test(media[1])) continue;
        const start = (media.index ?? 0) + media[0].length;
        let depth = 1;
        let at = start;
        for (; at < css.length && depth > 0; at += 1) {
            if (css[at] === '{') depth += 1;
            else if (css[at] === '}') depth -= 1;
        }
        for (const rule of css.slice(start, at - 1).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
            if (!rule[1].split(',').map((s) => s.trim()).includes(selector)) continue;
            for (const part of rule[2].split(';')) {
                const colon = part.indexOf(':');
                if (colon > 0) decls.set(part.slice(0, colon).trim(), part.slice(colon + 1).replace(/\s+/g, ' ').trim());
            }
        }
    }
    return decls;
}

describe('the embed widget fits its frame', () => {
    it('stacks a card on a phone-width frame with every part at the card width', async () => {
        const html = await widgetHtml();
        const css = /<style>([\s\S]*?)<\/style>/.exec(html)?.[1] ?? '';
        const phone = /max-width: 500px/;
        expect(declsUnder(css, phone, '.pd-row').get('flex-direction')).toBe('column');
        expect(declsUnder(css, phone, '.pd-row').get('align-items')).toBe('stretch');
        expect(declsUnder(css, phone, '.pd-avatar-wrap').get('align-self')).toBe('flex-start');
        expect(declsUnder(css, phone, '.pd-actions').get('padding-left')).toBe('0');
        // The wrap pads 12px here; the header row's -14px pull would run past it.
        expect(declsUnder(css, phone, '.pd-wrap').get('padding')).toBe('16px 12px 24px');
        expect(declsUnder(css, phone, '.pd-header-top').get('margin')).toBe('0');
    });

    it('gives a card its actions on a line of their own from 880px down', async () => {
        const css = /<style>([\s\S]*?)<\/style>/.exec(await widgetHtml())?.[1] ?? '';
        const medium = /max-width: 880px/;
        expect(declsUnder(css, medium, '.pd-row').get('flex-wrap')).toBe('wrap');
        expect(declsUnder(css, medium, '.pd-actions').get('flex')).toBe('1 1 100%');
        // Lined up with the title: the avatar's 48px and the row's 16px gap.
        expect(declsUnder(css, medium, '.pd-actions').get('padding-left')).toBe('64px');
    });

    it('posts its height, and nothing else, to the page that frames it', async () => {
        const html = await widgetHtml();
        const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';
        expect(script).toContain('if (window.parent === window) return;');
        const posts = script.match(/postMessage\([^)]*\)/g) ?? [];
        expect(posts).toEqual(["postMessage({ type: 'pd-widget:height', height: height }, '*')"]);
        expect(script).toContain('Math.ceil(document.body.getBoundingClientRect().height)');
        expect(script).toContain('new ResizeObserver(report).observe(document.body)');
    });
});

describe('the /for-programs embed builder', () => {
    const builder = readCode(BUILDER);

    it('fits the preview to the height the widget reports, from its own frame and origin only', () => {
        expect(builder).toContain("const HEIGHT_MESSAGE = 'pd-widget:height'");
        expect(builder).toContain('event.source !== frame.contentWindow || event.origin !== window.location.origin');
        expect(builder).toMatch(/typeof height !== 'number' \|\| !Number\.isFinite\(height\)/);
        // A report is kept with the address it came for.
        expect(builder).toContain('setReported({ src: previewSrc, height })');
        expect(builder).toContain("const previewHeight = reported?.src === previewSrc ? reported.height : iframeHeight");
        expect(builder).toMatch(/ref=\{previewRef\}\s*src=\{previewSrc\}/);
        expect(builder).toContain('height: `${previewHeight}px`');
    });

    it('gives the snippet the height rule the widget route documents', () => {
        // The rule lives in the route's header comment, so read it raw.
        const source = fs.readFileSync(path.join(__dirname, '../../', ROUTE), 'utf8');
        const doc = source.slice(0, source.indexOf('const STATE_PATTERN'));
        const rule = /(\d+)px of chrome \+ (\d+)px per row/.exec(doc);
        expect(rule).not.toBeNull();
        const [base, perRow] = [Number(rule![1]), Number(rule![2])];
        expect(builder).toContain(`const HEIGHT_BASE = ${base}`);
        expect(builder).toContain(`const HEIGHT_PER_ROW = ${perRow}`);
        // The example snippet shows the default six rows.
        expect(doc).toContain(`height="${base + 6 * perRow}"`);
        expect(builder).toContain('height="${iframeHeight}"');
    });

    it('sizes the two selects to their longest option, the name field to the rest', () => {
        expect(builder).toContain("gridTemplateColumns: 'auto minmax(0, 1fr) auto'");
    });
});
