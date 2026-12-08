/**
 * /blog/[slug] in Berry Editorial (2026-12-08).
 *
 * The post page keeps the structure app/editorial.css gives it (the admin
 * preview uses that file on its own) and takes its look from
 * app/blog/[slug]/post.css, loaded after it and scoped to .bp-post. These
 * checks hold the parts of that look a later edit could quietly undo: the
 * scoping, the lead picture left out on a phone, nothing laid over the
 * picture, the contents list without a coloured edge, one berry band, and
 * motion that waits for the visitor's consent. The fix round of the same
 * night added: a contents list that scrolls inside its rail, codes kept
 * whole, a web address that breaks only between its parts, every section
 * in "In this article", and the jobs band under the footer's corners.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import EditorialTOC from '@/components/blog/EditorialTOC';
import { markdownToHtml, autoLinkStates, resanitizeBlogHtml, letWebAddressesBreak, extractHeadings, inThisArticleHtml } from '@/lib/blog';
import { labelBlogTableCells } from '@/lib/blog-table-labels';
import { getLicenseGuidePost } from '@/lib/blog-license-guides';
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

/** How many blocks are open at `index`: 0 is a rule that holds at every width. */
function depthAt(css: string, index: number): number {
    const before = css.slice(0, index);
    return (before.match(/\{/g)?.length ?? 0) - (before.match(/\}/g)?.length ?? 0);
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
        // A rule may also start at the document that holds the post page
        // (:root:has(.bp-post), or a part of it): the print rule that leaves
        // the site header and footer out reaches them that way, and so does
        // the pull that sets the footer over the jobs band.
        for (const selector of selectors) expect(selector, selector).toMatch(/^(?:(?:\.ed-page)?\.bp-post|:root:has\(\.bp-post)(?![\w-])/);
    });

    it('prints the article alone: the site header before the page and the footer after it are left out', () => {
        const print = css.slice(css.lastIndexOf('@media print'));
        expect(print).toContain(':root:has(.bp-post) :has(~ #main-content),');
        expect(print).toContain(':root:has(.bp-post) #main-content ~ * {');
        expect(print).toContain('display: none !important;');
    });

    it('leaves the lead picture out on a phone, sends it the smallest copy, and turns the hero one column at that width', () => {
        const frameAt = page.indexOf('<div className="bp-hero-pic" data-phone-hide="">');
        expect(frameAt, 'the picture frame carries data-phone-hide').toBeGreaterThan(-1);
        const frame = page.slice(frameAt, page.indexOf('className="ed-hero-photo-caption"', frameAt));
        expect(frame).toMatch(/\bpriority\b/);
        expect(frame).toContain('sizes="(max-width: 760px) 1px, ');
        // The hero is the site's wrapping row (2026-12-09): on a phone the
        // words take the whole row, so the hero is one column there.
        const row = ruleBody(css, '.bp-post .ed-hero-grid');
        for (const decl of ['display: flex;', 'flex-wrap: wrap;']) expect(row, decl).toContain(decl);
        expect(blockOf(css, '@media (max-width: 760px)')).toContain('.bp-post .ed-hero-main { flex-basis: 100%; }');
    });

    it('lays nothing over the lead picture: the caption sits under the arch and the video key after it', () => {
        const captionAt = page.indexOf('className="ed-hero-photo-caption"');
        expect(captionAt).toBeGreaterThan(page.indexOf('className="bp-hero-pic"'));
        expect(page.indexOf('<VideoLightbox')).toBeGreaterThan(captionAt);
        expect(ruleBody(css, '.bp-post .ed-hero-photo-caption')).toContain('position: static;');
        expect(ruleBody(css, '.bp-post .ed-video-play-btn')).toContain('position: static;');
    });

    it('shows a post with no picture as its icon in the shared arch emblem, with no frame of its own', () => {
        // 2026-12-09: the shared .be-arch-emblem (app/globals.css) centres the
        // drawn icon on two white rings; post.css adds no plate, size or place
        // for it, and the arch keeps its blush ground.
        const hero = page.slice(page.indexOf('<div className="bp-hero-pic"'), page.indexOf('className="ed-hero-photo-caption"'));
        expect(hero).toMatch(/<span className="be-arch-emblem" aria-hidden="true">\s*<BerryIcon name="newspaper" size=\{120\} \/>\s*<\/span>/);
        expect(css).not.toContain('bp-photo-mat');
        expect(ruleBody(css, '.bp-post .ed-hero-photo')).toContain('background: #FBE3EC;');
    });

    it('shows square category art whole in both arches, on its own ground, and leaves a photo cropped', () => {
        // The ground is the sampled one, looked up for the lead picture and
        // for Read Next's first post only (the round covers are square).
        expect(page).toContain("import { ART_GROUND } from '@/lib/pseo/category-art-ground';");
        expect(page).toMatch(/const heroGround = post\.image_url \? ART_GROUND\[post\.image_url\] : undefined;/);
        expect(page).toMatch(/const relGround = idx === 0 && relPost\.image_url \? ART_GROUND\[relPost\.image_url\] : undefined;/);
        // The art wrapper is drawn only for a picture with a ground.
        expect(page).toContain('return ground ? <span className="bp-pic-art">{children}</span> : <>{children}</>;');

        // Each arch takes the ground as its background and wraps its picture.
        const hero = page.slice(page.indexOf('<div className="bp-hero-pic"'), page.indexOf('className="ed-hero-photo-caption"'));
        expect(hero).toContain("style={{ position: 'relative', background: heroGround }}");
        expect(hero).toMatch(/<ArchArt ground=\{heroGround\}>\s*<Image\b/);
        // A photo keeps the cover crop it had.
        expect(hero).toContain("style={heroGround ? undefined : { objectFit: 'cover', objectPosition: 'center' }}");
        const next = page.slice(page.indexOf('<div className="ed-read-next-grid">'), page.indexOf('className="ed-next-card-meta"'));
        expect(next).toContain('<div className="ed-next-card-img" style={relGround ? { background: relGround } : undefined}>');
        expect(next).toMatch(/<ArchArt ground=\{relGround\}>\s*<Image\b/);
        expect(ruleBody(css, '.bp-post .ed-next-card-img img')).toContain('object-fit: cover;');

        // The art: a square of the arch's height, centred, contained, its sides fading.
        const art = ruleBody(css, '.bp-post .bp-pic-art');
        for (const decl of ['top: 0;', 'bottom: 0;', 'left: 50%;', 'aspect-ratio: 1 / 1;', 'transform: translateX(-50%);', ' mask-image: linear-gradient(to right, transparent, #000 8%, #000 92%, transparent);']) {
            expect(art, decl).toContain(decl);
        }
        expect(ruleBody(css, '.bp-post :is(.ed-hero-photo, .ed-next-card-img) .bp-pic-art img')).toContain('object-fit: contain;');
    });

    it('marks the section in view in the contents list with a blush tint, never a coloured edge', () => {
        const active = ruleBody(css, '.bp-post .ed-toc-item.ed-toc-active');
        expect(active).toContain('background: #FBE3EC;');
        expect(active).toContain('border-left-color: transparent !important;');
    });

    it('scrolls only the contents list, so its facts and progress bar stay in sight and its last row comes clear of the fade', () => {
        // The rail keeps its height and fades nothing; the list takes what
        // is left between the label and the facts, and scrolls in it.
        const rail = ruleBody(css, '.bp-post .ed-toc');
        for (const decl of ['display: flex;', 'flex-direction: column;', 'overflow: hidden;']) expect(rail, decl).toContain(decl);
        expect(rail).not.toContain('mask-image');
        expect(ruleBody(css, '.bp-post .ed-toc-label')).toContain('flex: none;');
        expect(ruleBody(css, '.bp-post .ed-toc-footer')).toContain('flex: none;');
        const list = ruleBody(css, '.bp-post .ed-toc-list');
        for (const decl of ['min-height: 0;', 'overflow-y: auto;']) expect(list, decl).toContain(decl);

        // The list's foot fades over as much room as it leaves under its
        // last row, so at the end of the list that row sits above the fade.
        const pad = /padding: (\d+)px 0 (\d+)px;/.exec(list);
        const fades = [...list.matchAll(/mask-image: linear-gradient\(to bottom, transparent, #000 (\d+)px, #000 calc\(100% - (\d+)px\), transparent\);/g)];
        expect(fades).toHaveLength(2);
        for (const fade of fades) {
            expect(fade[1]).toBe(pad?.[1]);
            expect(fade[2]).toBe(pad?.[2]);
        }

        // As the reader reaches a section whose row is out of sight or under
        // a fade, the list (never the page) scrolls that row into its middle,
        // at once for a visitor who asked for less motion.
        const toc = readCode('components/blog/EditorialTOC.tsx');
        expect(toc).toContain(`const LIST_FADE_TOP = ${pad?.[1]};`);
        expect(toc).toContain(`const LIST_FADE_BOTTOM = ${pad?.[2]};`);
        expect(toc).toContain('<ul className="ed-toc-list" ref={listRef}>');
        const follow = toc.slice(toc.indexOf('const list = listRef.current;'), toc.indexOf('}, [activeId]);'));
        expect(follow).toContain('list.scrollTo({');
        expect(follow).toContain("behavior: reduce ? 'auto' : 'smooth',");
        expect(follow).not.toContain('scrollIntoView');
        expect(toc).toContain("window.matchMedia('(prefers-reduced-motion: reduce)')");
        // A ring drawn outside a row would be cut by the scrolling list.
        expect(ruleBody(css, '.bp-post .ed-toc-item:focus-visible')).toContain('outline-offset: -3px;');
    });

    it('keeps a code or a hyphenated word in a contents row on one line', () => {
        // The narrow rail had left "NCLEX-" above "RN" and "FNP-" above "BC".
        const html = renderToStaticMarkup(createElement(EditorialTOC, {
            headings: [
                { id: 'step-2', text: 'Step 2: Pass the NCLEX-RN and get your RN license', level: 2 },
                { id: 'fnp', text: 'What do FNP-C and FNP-BC mean?', level: 3 },
                { id: 'w-2', text: 'Does a W-2 job pay less?', level: 2 },
            ],
            readTime: '7 min',
            wordCount: 1612,
        }));
        for (const code of ['NCLEX-RN', 'FNP-C', 'FNP-BC', 'W-2']) {
            expect(html, code).toContain(`<span style="white-space:nowrap">${code}</span>`);
        }
        expect(html).toContain('<ul class="ed-toc-list"><li><a href="#step-2" data-heading-id="step-2"');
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

    it('runs the jobs band, the page\'s last, under the footer\'s rounded corners at every width', () => {
        // The jobs band is drawn for every post and nothing follows it.
        const jobsBand = '<div className="bp-band bp-jobs-band">';
        const jobsAt = page.indexOf(jobsBand);
        expect(jobsAt).toBeGreaterThan(-1);
        expect(page.slice(jobsAt + jobsBand.length)).not.toContain('className="bp-band');

        // The footer rises by the pull (components/Footer.tsx) and the band
        // pads its foot by the same, both outside any width query.
        expect(readCode('components/Footer.tsx')).toContain("marginTop: 'var(--site-footer-pull, 0px)',");
        const pullAt = css.indexOf(':root:has(.bp-post .bp-jobs-band) {');
        expect(pullAt).toBeGreaterThan(-1);
        expect(depthAt(css, pullAt)).toBe(0);
        const pull = /--site-footer-pull: -(\d+)px;/.exec(ruleBody(css, ':root:has(.bp-post .bp-jobs-band)'))?.[1];
        expect(pull).toBe('48');
        const padAt = css.indexOf('.bp-post .bp-jobs-band { padding-bottom: calc(var(--be-band-pad-y) + ');
        expect(padAt).toBeGreaterThan(-1);
        expect(depthAt(css, padAt)).toBe(0);
        expect(css.slice(padAt).startsWith(`.bp-post .bp-jobs-band { padding-bottom: calc(var(--be-band-pad-y) + ${pull}px); }`)).toBe(true);
        // After the shared band padding, so the foot keeps the extra room.
        expect(padAt).toBeGreaterThan(css.indexOf('.bp-post .bp-band { padding:'));
    });

    it('gives a license guide\'s sources a set share of its facts table above a phone, and names a stacked cell in ink', () => {
        // The facts table is told apart by its own column, which the
        // generator writes and labelBlogTableCells copies onto each cell.
        expect(readCode('lib/blog-license-guides.ts')).toContain('| Topic | What the source states | Source | Checked |');
        const wide = blockOf(css, '@media (min-width: 761px)');
        expect(wide).toContain('.bp-post .editorial-prose table:has(td[data-label="What the source states"]) td[data-label="Source"] { width: 30%; }');
        expect(wide).toContain('.bp-post .editorial-prose table:has(td[data-label="What the source states"]) :is(th, td) { padding-inline: 12px; }');
        expect(blockOf(css, '@media (max-width: 760px)')).toContain('.bp-post .editorial-prose .phone-stack td[data-label]::before { color: #3A1626; }');
    });

    it('sets the "In this article" entries close, as a contents list, with no margin left under the last', () => {
        expect(ruleBody(css, '.bp-post .ed-kt-list')).toContain('margin: 0;');
        const item = ruleBody(css, '.bp-post .ed-kt-list li');
        expect(item).toContain('margin: 0;');
        expect(item).toContain('line-height: 1.5;');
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

describe('the article renderer, as the post page shows it', () => {
    it('keeps a numbered list one list when the post has Windows line endings, so the step cards count up', () => {
        const html = markdownToHtml('Steps:\r\n\r\n1. Earn a BSN\r\n2. Pass the boards\r\n3. Apply\r\n');
        expect(html.match(/<ol>/g)).toHaveLength(1);
        expect(html.match(/<li>/g)).toHaveLength(3);
        expect(html).not.toContain('\r');
    });

    it('marks a bare web address, lets it break only between its parts, and leaves a written link as it was', () => {
        const html = markdownToHtml('Apply online (https://example.org/portal/), or read [the guide](https://example.org/guide).');
        expect(html).toContain('<a href="https://example.org/portal/" class="ed-url" target="_blank" rel="noopener noreferrer">https://example.org/portal/</a>');
        expect(html).toContain('<a href="https://example.org/guide">the guide</a>');

        // A break after "//", "/" and each ".", in the words only (the href
        // is whole), none after the closing slash, none in a written link.
        const broken = letWebAddressesBreak(html);
        expect(broken).toContain('<a href="https://example.org/portal/" class="ed-url" target="_blank" rel="noopener noreferrer">https://<wbr>example.<wbr>org/<wbr>portal/</a>),');
        expect(broken).toContain('<a href="https://example.org/guide">the guide</a>');
        expect(letWebAddressesBreak(markdownToHtml('Renew at https://www.mass.gov/how-to/renew-your-nursing-license today.')))
            .toContain('>https://<wbr>www.<wbr>mass.<wbr>gov/<wbr>how-to/<wbr>renew-your-nursing-license</a> today.');

        // "anywhere" had split a word of the host name; a part breaks inside
        // itself only when it is wider than its line.
        const css = readCode(CSS);
        expect(ruleBody(css, '.bp-post .editorial-prose a.ed-url')).toContain('overflow-wrap: break-word;');
        expect(css).not.toMatch(/overflow-wrap:\s*anywhere/);

        // The page lets addresses break last: after the auto linkers and the
        // second sanitize, whose guards look for the </a> after a name.
        const page = readCode(PAGE);
        const breakAt = page.indexOf('contentHtml = letWebAddressesBreak(contentHtml);');
        expect(breakAt).toBeGreaterThan(-1);
        for (const before of ['contentHtml = autoLinkStates(contentHtml);', 'contentHtml = resanitizeBlogHtml(contentHtml);', 'contentHtml = labelBlogTableCells(contentHtml);']) {
            expect(page.indexOf(before), before).toBeGreaterThan(-1);
            expect(page.indexOf(before), before).toBeLessThan(breakAt);
        }
    });

    it('keeps a credential code on one line in the text, never inside a tag', () => {
        const html = markdownToHtml('## FNP-BC or FNP-C\n\nThe ANCC awards the [FNP-BC](https://example.org/FNP-BC) and NCLEX-RN comes first.');
        expect(html).toContain('<span class="whitespace-nowrap">FNP-BC</span> or <span class="whitespace-nowrap">FNP-C</span></h2>');
        expect(html).toContain('href="https://example.org/FNP-BC"');
        expect(html).toContain('<span class="whitespace-nowrap">NCLEX-RN</span>');
        expect(html).toMatch(/<h2 id="fnp-bc-or-fnp-c">/);
    });

    it('keeps a code joined by "to" whole too, and lets an ordinary hyphenated word break as words do', () => {
        const html = markdownToHtml('| Path | Time |\n|---|---|\n| An RN-to-MSN bridge, or RN-to-BSN and then an MSN | RN-to-BSN 1 to 2 years |\n\nA BSN-to-DNP path, part-time or direct-entry, post-baccalaureate, DNP-prepared.');
        expect(html.match(/<span class="whitespace-nowrap">RN-to-BSN<\/span>/g)).toHaveLength(2);
        expect(html).toContain('An <span class="whitespace-nowrap">RN-to-MSN</span> bridge');
        expect(html).toContain('A <span class="whitespace-nowrap">BSN-to-DNP</span> path');
        for (const word of ['part-time', 'direct-entry', 'post-baccalaureate', 'DNP-prepared']) {
            expect(html, word).toContain(word);
            expect(html, word).not.toContain(`>${word}</span>`);
        }
        expect(html).not.toContain('<span class="whitespace-nowrap">DNP</span>');
    });

    it('lists every section in "In this article", in order, its codes whole and its words sanitized', () => {
        const sections = Array.from({ length: 11 }, (_, i) => ({ level: 2, text: `Section ${i + 1}`, id: `section-${i + 1}` }));
        const box = inThisArticleHtml([
            ...sections.slice(0, 6),
            { level: 3, text: 'A question under the sixth', id: 'a-question' },
            ...sections.slice(6),
            { level: 2, text: 'What an RN-to-BSN adds to an FNP-BC offer', id: 'what-an-rn-to-bsn-adds' },
            { level: 2, text: 'Pay <script>alert(1)</script>and <b onclick="steal()">benefits</b>', id: 'pay' },
        ]);
        expect(box.startsWith('<div class="ed-key-takeaways"><div class="ed-kt-header"><span class="ed-kt-label">In this article</span></div><ul class="ed-kt-list">')).toBe(true);
        const links = [...box.matchAll(/<li><a href="#([\w-]+)">/g)].map((m) => m[1]);
        expect(links).toEqual([...sections.map((s) => s.id), 'what-an-rn-to-bsn-adds', 'pay']);
        expect(box).toContain('<a href="#what-an-rn-to-bsn-adds">What an <span class="whitespace-nowrap">RN-to-BSN</span> adds to an <span class="whitespace-nowrap">FNP-BC</span> offer</a>');
        for (const unsafe of ['<script', 'alert(1)', 'onclick', 'steal()']) expect(box, unsafe).not.toContain(unsafe);

        // The page builds the box from every heading, not the first five.
        expect(readCode(PAGE)).toContain('const ktHtml = inThisArticleHtml(headings);');
    });
});

describe('a license guide\'s facts table, as the post page renders it (Massachusetts)', () => {
    const post = getLicenseGuidePost('massachusetts');
    const html = letWebAddressesBreak(labelBlogTableCells(resanitizeBlogHtml(autoLinkStates(markdownToHtml(post?.content ?? '')))));

    it('breaks the portal address only after "//" and ".", so the bracket and comma stay with it', () => {
        expect(post).not.toBeNull();
        expect(html).toContain('href="https://healthprofessionlicensing.mass.gov/"');
        expect(html).toContain('>https://<wbr>healthprofessionlicensing.<wbr>mass.<wbr>gov/</a>), used by');
        expect(html).not.toMatch(/healthprofession<wbr>|licensing<wbr>\.|gov\/<wbr><\/a>/);
    });

    it('names the cells the facts table rule in post.css looks for', () => {
        expect(html).toMatch(/<td[^>]* data-label="What the source states">Online through the Health Professions Licensing Portal \(/);
        expect(html).toMatch(/<td[^>]* data-label="Source"><a href="https:\/\/www\.mass\.gov\/how-to\/apply-for-aprn-authorization">/);
    });

    it('lists every section of the guide in "In this article"', () => {
        const headings = extractHeadings(post?.content ?? '');
        const sections = headings.filter((h) => h.level === 2);
        expect(sections.length).toBeGreaterThan(5);
        expect(inThisArticleHtml(headings).match(/<li>/g)).toHaveLength(sections.length);
    });
});
