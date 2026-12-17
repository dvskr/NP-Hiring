/**
 * /blog/[slug], the reading page in its editorial layout.
 *
 * The post page takes its design from app/editorial.css (the admin preview
 * uses that file on its own): a two-column hero, then the contents rail, the
 * article and the tools rail in one row, Read Next as three cards, and the
 * jobs links. app/blog/[slug]/post.css loads after it, scoped to .bp-post,
 * and holds only the fixes that layout needs and what a narrow screen needs.
 *
 * These checks hold what a later edit could quietly undo: the scoping, the
 * layout and every block a reader gets, a post that prints as the article,
 * the tools and the newsletter card under the article where their rail has
 * no room, the lead picture left out on a phone and the video button kept,
 * a contents list that scrolls inside its rail, codes kept whole, a web
 * address that breaks only between its parts, every section in "In this
 * article", and the page's paper under the footer's corners.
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
const EDITORIAL = 'app/editorial.css';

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

/** The declarations of the first rule whose selector is exactly `selector`. */
function ruleBody(css: string, selector: string): string {
    const at = css.indexOf(`${selector} {`);
    expect(at, selector).toBeGreaterThan(-1);
    return css.slice(at + selector.length, css.indexOf('}', at));
}

/** The text of the first at-rule block that opens with `prelude`. */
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

describe('/blog/[slug], the reading page', () => {
    const page = readCode(PAGE);
    const css = readCode(CSS);
    const editorial = readCode(EDITORIAL);

    it('loads post.css after editorial.css and scopes every rule to the post page', () => {
        const editorialAt = page.indexOf("import '@/app/editorial.css';");
        expect(editorialAt).toBeGreaterThan(-1);
        expect(page.indexOf("import './post.css';")).toBeGreaterThan(editorialAt);
        expect(page).toContain('<div className="ed-page bp-post">');

        const selectors = selectorsOf(css);
        expect(selectors.length).toBeGreaterThan(20);
        // A rule may also start at the document that holds the post page
        // (:root:has(.bp-post), or a part of it): the print rule that leaves
        // the site header and footer out reaches them that way, and so does
        // the pull that sets the footer over the page's foot.
        for (const selector of selectors) expect(selector, selector).toMatch(/^(?:(?:\.ed-page)?\.bp-post|:root:has\(\.bp-post)(?![\w-])/);
    });

    it('takes its design from editorial.css: post.css sets no colour token, ground, typeface or motion of its own', () => {
        // The one custom property it sets is the footer's pull.
        const tokens = [...css.matchAll(/[{;]\s*(--[\w-]+)\s*:/g)].map((m) => m[1]);
        expect(tokens).toEqual(['--site-footer-pull']);
        expect(css).not.toMatch(/\bbackground(?:-color)?\s*:/);
        expect(css).not.toMatch(/\bfont-family\s*:/);
        expect(css).not.toMatch(/\b(?:animation|transition)(?:-[\w-]+)?\s*:|@keyframes/);

        // The hero's two columns and the article row's three are editorial.css's.
        expect(ruleBody(editorial, '.ed-hero-grid')).toMatch(/grid-template-columns: minmax\(0, 1fr\) \d+px;/);
        expect(ruleBody(editorial, '.ed-layout')).toMatch(/grid-template-columns: \d+px minmax\(0, 1fr\) \d+px;/);
    });

    it('lays the page out as the hero, then the contents rail, the article and the tools rail in one row, then Read Next and the jobs links', () => {
        const parts = [
            '<header className="ed-hero">',
            '<div className="ed-hero-grid">',
            '<div className="ed-hero-main">',
            '<div className={`ed-hero-side',
            '<div className="ed-layout">',
            '<aside className="ed-col-left">',
            '<div className="ed-col-center">',
            '<aside className="ed-col-right">',
            '<section className="ed-read-next">',
            '<div className="ed-jobs-cta"',
        ];
        let last = -1;
        for (const part of parts) {
            const at = page.indexOf(part);
            expect(at, part).toBeGreaterThan(last);
            last = at;
        }
        // No band wraps a section, and no class of the page's own beyond
        // the scope and the two marks on the hero's side.
        const own = new Set([...page.matchAll(/\bbp-[\w-]+/g)].map((m) => m[0]));
        expect([...own].sort()).toEqual(['bp-hero-side--pic', 'bp-hero-side--video', 'bp-post']);
    });

    it('keeps every block a reader gets, in the order they read it', () => {
        const blocks = [
            '<nav className="ed-breadcrumb">',
            '<h1 className="ed-title">{post.title}</h1>',
            '<p className="ed-deck">{post.meta_description}</p>',
            '<div className="ed-hero-meta">',
            '<EditorialByline variant="hero" generated={Boolean(licenseSlugMatch)} />',
            '<div className="ed-hero-photo-caption">',
            '<VideoLightbox videoUrl={post.video_url} title={post.title} />',
            '<EditorialTOC headings={headings} readTime={readTime} wordCount={wordCount} />',
            '<article>',
            '{guideMention && <GuideMention mention={guideMention} />}',
            '<PracticeOwnerCta />',
            '<EmployerGuideNext links={guideLinks} />',
            '<EditorialShare title={post.title} url={currentUrl} />',
            '<div className="ed-author">',
            '<EditorialByline generated={Boolean(licenseSlugMatch)} />',
            '<Link href="/editorial-policy" className="ed-author-link">',
            'aria-label="Editorial disclaimer"',
            '<EditorialToolbar',
            '<LicenseGuideBands',
            '<h2 className="ed-read-next-title">Read <em>Next</em></h2>',
            '<Link href="/blog" className="ed-read-next-all">All Articles &rarr;</Link>',
            '{jobsCta.intro}</p>',
            '{jobsCta.links.map((l) => (',
        ];
        let last = -1;
        for (const block of blocks) {
            const at = page.indexOf(block);
            expect(at, block).toBeGreaterThan(last);
            last = at;
        }
        // The structured data: the post, its questions, its steps, its
        // video and its breadcrumb trail.
        for (const data of ['toJsonLd(jsonLd)', 'toJsonLd(faqSchema)', 'toJsonLd(howTo)', 'toJsonLd(videoSchema)', "'@type': 'BreadcrumbList'"]) {
            expect(page, data).toContain(data);
        }
    });

    it('prints the article alone, from the top of the sheet: the site header before the page and the footer after it are left out', () => {
        const print = css.slice(css.lastIndexOf('@media print'));
        expect(print).toContain(':root:has(.bp-post) :has(~ #main-content),');
        expect(print).toContain(':root:has(.bp-post) #main-content ~ * {');
        expect(print).toContain('display: none !important;');
        // The pull-up under the header is undone with the header left out.
        expect(blockOf(css, '@media print')).toContain('.ed-page.bp-post { margin-top: 0;');
        // The lead picture and the video button are left out on a sheet of
        // any width, as the rails are.
        expect(blockOf(css, '@media print')).toContain('.bp-post .ed-hero-side { display: none !important; }');
    });

    it('keeps its narrow-screen rules to screens, so a printed post still leaves the rails out', () => {
        const queries = [...css.matchAll(/@media ([^{]+)\{/g)].map((m) => m[1].trim());
        expect(queries.filter((q) => q.includes('max-width'))).toEqual([
            'screen and (max-width: 1200px)',
            'screen and (max-width: 900px)',
            'screen and (max-width: 760px)',
        ]);
        const print = blockOf(editorial, '@media print');
        for (const part of ['.ed-col-left,', '.ed-col-right,', 'display: none !important;']) expect(print, part).toContain(part);
    });

    it('shows the tools, the display choices and the newsletter card under the article where their rail has no room', () => {
        // editorial.css leaves the rail out at 1200 pixels and narrower;
        // post.css stands it under the article, in the article's column.
        expect(blockOf(editorial, '@media (max-width: 1200px)')).toMatch(/\.ed-col-right \{\s*display: none !important;/);
        const mid = blockOf(css, '@media screen and (max-width: 1200px)');
        expect(mid).toContain('.bp-post .ed-col-right { display: block !important; grid-column: 2;');
        expect(mid).toContain('.bp-post .ed-right-sticky { position: static; }');
        // Each tool is large enough for a finger there.
        expect(mid).toMatch(/\.bp-post \.ed-tool-btn \{[^}]*min-height: 44px;/);
        expect(mid).toContain('.bp-post :is(.ed-font-toggle, .ed-size-toggle) button { min-height: 44px; }');
        // One column at 900 pixels and narrower: the rail takes that column.
        expect(blockOf(css, '@media screen and (max-width: 900px)')).toContain('.bp-post .ed-col-right { grid-column: 1;');

        // All of them are in the one toolbar the rail holds.
        expect(page).toMatch(/<aside className="ed-col-right">[\s{}]*<EditorialToolbar/);
        const toolbar = readCode('components/blog/EditorialToolbar.tsx');
        for (const part of ['className="ed-floating-tools"', 'className="ed-font-toggle"', 'className="ed-size-toggle"', 'className="ed-sidebar-newsletter"']) {
            expect(toolbar, part).toContain(part);
        }
    });

    it('keeps the signup form\'s status lines readable on the newsletter card', () => {
        expect(ruleBody(css, '.bp-post .ed-sidebar-newsletter .ed-newsletter-form > p')).toContain('color: var(--accent) !important;');
        expect(ruleBody(css, '.bp-post .ed-sidebar-newsletter form p')).toMatch(/color: #[0-9A-F]{6} !important;/);
    });

    it('leaves the lead picture out on a phone and sends it the smallest copy, and shows it under the words from there to 900 pixels', () => {
        const frameAt = page.indexOf('className={`ed-hero-photo$');
        expect(frameAt).toBeGreaterThan(-1);
        const frame = page.slice(frameAt, page.indexOf('className="ed-hero-photo-caption"', frameAt));
        expect(frame, 'the picture frame carries data-phone-hide').toContain('data-phone-hide=""');
        expect(frame).toMatch(/\bpriority\b/);
        expect(frame).toContain('sizes="(max-width: 760px) 1px, (max-width: 900px) 100vw, ');

        // editorial.css leaves the hero's whole side out at 900 pixels and
        // narrower; a side that holds a picture or a video is shown again.
        expect(editorial).toMatch(/@media \(max-width: 900px\) \{\s*\.ed-hero-side \{\s*display: none;/);
        expect(page).toMatch(/<div className=\{`ed-hero-side\$\{post\.image_url \? ' bp-hero-side--pic' : ''\}\$\{post\.video_url \? ' bp-hero-side--video' : ''\}`\}>/);
        const narrow = blockOf(css, '@media screen and (max-width: 900px)');
        expect(narrow).toContain('.bp-post :is(.bp-hero-side--pic, .bp-hero-side--video) { display: block; }');
        // The striped stand-in of a post without a picture stays out.
        expect(narrow).toContain('.bp-post .ed-hero-photo:not(.ed-hero-photo--has-image) { display: none; }');
    });

    it('keeps the video button at every width: over the picture\'s corner, or under the words where there is no picture', () => {
        // The button follows the picture's frame, so hiding the frame never hides it.
        const captionAt = page.indexOf('className="ed-hero-photo-caption"');
        const buttonAt = page.indexOf('<VideoLightbox');
        expect(buttonAt).toBeGreaterThan(captionAt);
        expect(page.slice(captionAt, buttonAt).match(/<\/div>/g)?.length).toBe(2);
        // The side is the button's box.
        expect(ruleBody(css, '.bp-post .ed-hero-side')).toContain('position: relative;');
        expect(ruleBody(editorial, '.ed-video-play-btn')).toContain('position: absolute;');
        expect(blockOf(css, '@media screen and (max-width: 900px)')).toContain('.bp-post .ed-hero-side:not(.bp-hero-side--pic) .ed-video-play-btn { position: static;');
        const phone = blockOf(css, '@media screen and (max-width: 760px)');
        expect(phone).toContain('.bp-post .ed-hero-side .ed-video-play-btn { position: static;');
        // On a phone a side without a video holds nothing, and is left out.
        expect(phone).toContain('.bp-post .ed-hero-side:not(.bp-hero-side--video) { display: none; }');
    });

    it('marks the section in view in the contents list with the edge editorial.css draws', () => {
        expect(ruleBody(editorial, '.ed-toc-active')).toContain('border-left-color: var(--accent) !important;');
        expect(css).not.toContain('ed-toc-active');
        // A row starts inside the scrolling list, which would cut an edge drawn over its rule.
        expect(ruleBody(css, '.bp-post .ed-toc-item')).toContain('margin-left: 0;');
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
        const ring = ruleBody(css, '.bp-post .ed-toc-item:focus-visible');
        expect(ring).toMatch(/outline: \d+px solid /);
        expect(ring).toMatch(/outline-offset: -\d+px;/);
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

    it('sets a section heading that holds a code as one block of words', () => {
        // editorial.css lays a heading out as a row, which stood each code
        // the renderer keeps whole (a span inside the heading) apart from
        // the words around it.
        expect(ruleBody(editorial, '.editorial-prose h2')).toContain('display: flex;');
        expect(ruleBody(css, '.bp-post .editorial-prose h2')).toContain('display: block;');
    });

    it('draws Read Next as three cards, each cover a lazy picture that fills its frame', () => {
        const from = page.indexOf('<section className="ed-read-next">');
        const next = page.slice(from, page.indexOf('</section>', from));
        expect(next).toContain('<div className="ed-read-next-grid">');
        expect(next).toContain('{relatedPosts.slice(0, 3).map((relPost, idx) => {');
        expect(next).toMatch(/<Image\s+src=\{relPost\.image_url\}\s+alt=""\s+fill\s+loading="lazy"/);
        expect(next).toContain("style={{ objectFit: 'cover', objectPosition: 'center' }}");
        expect(next).toContain('<h3 className="ed-next-card-title">{relPost.title}</h3>');
        // The frame's stripes come off a card that has a picture.
        expect(next).toContain('ed-next-card-img--has-image');
        expect(ruleBody(css, '.bp-post .ed-next-card-img--has-image::after')).toContain('display: none;');
    });

    it('ends with the jobs links: the intro line, then every link, the first one filled', () => {
        const jobs = page.slice(page.indexOf('<div className="ed-jobs-cta"'));
        expect(jobs).toContain('{jobsCta.intro}</p>');
        expect(jobs).toContain('{jobsCta.links.map((l) => (');
        expect(jobs).toContain('<Link key={l.href} href={l.href} className="ed-jobs-cta-link" style={l.primary ? CTA_PRIMARY_STYLE : CTA_SECONDARY_STYLE}>');
    });

    it('runs the page\'s paper under the footer\'s rounded corners at every width', () => {
        // The footer rises by the pull (components/Footer.tsx) and the page
        // pads its foot by the same, both outside any width query.
        expect(readCode('components/Footer.tsx')).toContain("marginTop: 'var(--site-footer-pull, 0px)',");
        const pullAt = css.indexOf(':root:has(.bp-post) {');
        expect(pullAt).toBeGreaterThan(-1);
        expect(depthAt(css, pullAt)).toBe(0);
        const pull = /--site-footer-pull: -(\d+)px;/.exec(ruleBody(css, ':root:has(.bp-post)'))?.[1];
        expect(pull).toBe('48');
        const padAt = css.indexOf('.ed-page.bp-post { padding-bottom: ');
        expect(padAt).toBeGreaterThan(-1);
        expect(depthAt(css, padAt)).toBe(0);
        expect(css.slice(padAt).startsWith(`.ed-page.bp-post { padding-bottom: ${pull}px; }`)).toBe(true);
    });

    it('gives a license guide\'s sources a set share of its facts table above a phone', () => {
        // The facts table is told apart by its own column, which the
        // generator writes and labelBlogTableCells copies onto each cell.
        expect(readCode('lib/blog-license-guides.ts')).toContain('| Topic | What the source states | Source | Checked |');
        const wide = blockOf(css, '@media (min-width: 761px)');
        expect(wide).toContain('.bp-post .editorial-prose table:has(td[data-label="What the source states"]) td[data-label="Source"] { width: 30%; }');
        expect(wide).toContain('.bp-post .editorial-prose table:has(td[data-label="What the source states"]) :is(th, td) { padding-inline: 12px; }');
    });

    it('sets the "In this article" entries close, as a contents list, with no margin left under the last', () => {
        expect(ruleBody(css, '.bp-post .ed-kt-list')).toContain('margin: 0;');
        const item = ruleBody(css, '.bp-post .ed-kt-list li');
        expect(item).toContain('margin: 0;');
        expect(item).toContain('line-height: 1.5;');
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
