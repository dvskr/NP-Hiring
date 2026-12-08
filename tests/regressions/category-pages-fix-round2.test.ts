/**
 * Category pages, fix round 2 (2026-12-08 night, fx-cat):
 *
 *   CAT1   the By Location band (CategoryLocationsExplore) heads itself like
 *          the pages' other bands: berry eyebrow, plum ink title, labels and
 *          place names. C3-N7: a short list keeps its pill width (auto-fill).
 *   C1-N2  no step number in the monospace face.
 *   C1-N4  a hyphenated word in a heading or FAQ question never breaks at
 *          its hyphen ("part- / time", "multi- / state").
 *   C1-N5  band titles are blocks whose lines balance; a listings count never
 *          sits alone on a line ("Positions (n)" joined by a no-break space).
 *   C2-N3  no hero swatch circle is blue, blue-grey or grey-sage: blush.
 *   C2-N5  a More Ways icon sits in the clay well painted its own sampled
 *          ground, so its baked ground never shows as a square; a card
 *          without its own picture, in a grid with pictures, takes the
 *          registry's nav tile or glyph (categoryNavIcon).
 *   C2-N6  the 404's search hint is the muted plum, and whole at 1024.
 *   C3-N9  "Entry-Level" is hyphenated where it is a modifier.
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { prisma } from '@/lib/prisma';
import { readCode } from '../helpers/source';
import CategoryLocationsExplore from '@/components/seo/CategoryLocationsExplore';
import CategoryFAQAccordion from '@/components/CategoryFAQAccordion';
import { ALL_CATEGORY_SLUGS } from '@/lib/pseo/taxonomy-registry';

vi.mock('@/lib/prisma', () => ({
    prisma: { pseoStats: { findMany: vi.fn() } },
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = prisma as any;

const CATEGORY_PAGES = ['1099', 'community-health', 'contract', 'correctional', 'entry-level', 'full-time', 'geriatric',
    'hospital', 'inpatient', 'lgbtq', 'locum-tenens', 'mid-career', 'new-grad', 'outpatient', 'part-time', 'per-diem',
    'private-practice', 'remote', 'senior', 'telehealth', 'travel', 'va', 'veterans'];
const page = (slug: string): string => readCode(`app/jobs/${slug}/page.tsx`);

type El = React.ReactElement<{ style?: React.CSSProperties; children?: React.ReactNode }>;

/** Every element in a tree built by one component, without rendering its children's components. */
function elements(node: React.ReactNode, out: El[] = []): El[] {
    if (Array.isArray(node)) node.forEach((child) => elements(child, out));
    else if (React.isValidElement(node)) {
        out.push(node as El);
        elements((node as El).props.children, out);
    }
    return out;
}

describe('CAT1, C3-N7: the By Location band', () => {
    it('is berry and plum ink, balances its title, and keeps pills at their width', async () => {
        db.pseoStats.findMany.mockImplementation(async ({ where }: { where: { type: string } }) =>
            where.type === 'setting-state' ? [{ locationSlug: 'texas', totalJobs: 4 }] : [{ locationSlug: 'austin-tx', totalJobs: 5 }]);
        const tree = await CategoryLocationsExplore({ categorySlug: 'part-time', categoryLabel: 'Part-Time' });
        const all = elements(tree);
        const of = (type: string) => all.filter((el) => el.type === type);

        expect(of('p')[0].props.style?.color).toBe('var(--be-berry)');
        const title = of('h2')[0].props.style;
        expect(title?.color).toBe('var(--be-ink)');
        expect(title?.textWrap).toBe('balance');
        for (const label of of('h3')) expect(label.props.style?.color).toBe('var(--be-ink)');
        const names = of('span').filter((el) => el.props.style?.fontSize === '14px');
        expect(names).toHaveLength(2);
        for (const name of names) expect(name.props.style?.color).toBe('var(--be-ink)');
        const grids = of('div').map((el) => el.props.style?.gridTemplateColumns).filter(Boolean);
        expect(grids).toEqual(['repeat(auto-fill, minmax(180px, 1fr))', 'repeat(auto-fill, minmax(220px, 1fr))']);

        const html = renderToStaticMarkup(of('h2')[0]);
        expect(html).toContain('<span style="white-space:nowrap">Part-Time</span>');
    });
});

describe('the 23 category pages', () => {
    it('C1-N4, C1-N5: band titles balance and keep hyphenated words whole; the count stays with "Positions"', () => {
        for (const slug of CATEGORY_PAGES) {
            const src = page(slug);
            expect(src, slug).toContain("<span style={{ color: 'var(--be-ink)', display: 'block', textWrap: 'balance' }}>{keepHyphenatedWordsWhole(title)}</span>");
            expect(src, slug).toMatch(/ Positions&nbsp;\(\{facts\.total\}\)/);
            expect(src, slug).not.toMatch(/ Positions \(\{facts\.total\}\)/);
            // Every centred section head balances its lines.
            const centred = src.match(/<h2 className="font-lora" style=\{\{[^}]*textAlign: 'center'[^}]*\}\}>/g) ?? [];
            expect(centred.length, slug).toBeGreaterThan(0);
            for (const head of centred) expect(head, slug).toContain("textWrap: 'balance'");
        }
    });

    it('C1-N2: no step number is set in the monospace face', () => {
        for (const slug of CATEGORY_PAGES) expect(page(slug), slug).not.toContain("fontFamily: 'var(--font-mono)'");
    });

    it('C2-N3: the swatch circle on the blue, blue-grey and grey-sage heroes is blush', () => {
        for (const slug of ['contract', 'correctional', 'entry-level', 'full-time', 'hospital', 'inpatient', 'locum-tenens', 'new-grad', 'travel', 'va']) {
            expect(page(slug), slug).toMatch(/<CategoryHero\s[^>]*?bgColor="#E8AFAB"/);
        }
    });

    it('C2-N5: More Ways icons sit in the clay well painted their sampled ground', () => {
        let withIcons = 0;
        for (const slug of CATEGORY_PAGES) {
            const src = page(slug);
            expect(src, slug).not.toContain('<Image src={c.icon} alt=""');
            if (src.includes('ART_GROUND[c.icon]')) {
                withIcons++;
                expect(src, slug).toContain("<IconWell icon={{ src: c.icon, bg: ART_GROUND[c.icon] ?? '#FFFFFF' }} size=\"lg\"");
            }
        }
        expect(withIcons).toBe(19);
    });

    it('C2-N5: a More Ways grid that mixes pictured cards with bare ones gives the bare ones the registry icon', () => {
        // LGBTQ+ (12-08): Community Health and Pediatric had no icon beside
        // four cards with one, so their words sat high in an emptier card.
        let mixed = 0;
        for (const slug of CATEGORY_PAGES) {
            const src = page(slug);
            const cards = src.match(/\{ href: '\/[^']*', label: '[^']*', sub: '[^']*'[^}]*\}/g) ?? [];
            const bare = cards.filter((card) => !/\bicon: '/.test(card));
            if (bare.length === 0 || bare.length === cards.length) continue;
            mixed++;
            expect(src, slug).toMatch(/<IconWell icon=\{categoryNavIcon\(slug\)\} size="lg"/);
            for (const card of bare) {
                const target = card.match(/href: '\/jobs\/([^']+)'/)?.[1] ?? '';
                expect(ALL_CATEGORY_SLUGS.includes(target), `${slug}: ${card}`).toBe(true);
            }
        }
        expect(mixed).toBe(1);
    });

    it('C3-N9: "Entry-Level" is hyphenated as a modifier in the page\'s visible text', () => {
        const src = page('entry-level');
        const textNodes = src.match(/>[^<>{}]+</g) ?? [];
        expect(textNodes.filter((t) => /Entry Level/.test(t))).toEqual([]);
        expect(src).toContain('{keepHyphenatedWordsWhole(`Entry-Level ${brand.niche.short} Questions`)}');
    });
});

describe('C1-N4: the shared FAQ accordion keeps a hyphenated word whole', () => {
    it('renders "multi-state" in a span that does not break', () => {
        const html = renderToStaticMarkup(React.createElement(CategoryFAQAccordion, {
            faqs: [{ question: 'Do remote NP jobs require multi-state licensure?', answer: 'Often, yes.' }],
        }));
        expect(html).toContain('<span>Do remote NP jobs require <span style="white-space:nowrap">multi-state</span> licensure?</span>');
        expect(html).toContain('<p class="faq-answer">Often, yes.</p>');
    });
});

describe('C2-N6: the 404 search hint', () => {
    const tsx = readCode('app/not-found.tsx');
    const css = readCode('app/not-found.css').replace(/\r\n/g, '\n');

    it('carries be-input, so the site-wide placeholder rule leaves it the muted plum', () => {
        expect(tsx).toContain('className="nb-404__input be-input"');
        expect(css).toMatch(/\.nb-404 \.nb-404__input::placeholder \{\s*color: #7A5664;/);
    });

    it('gives the field its whole hint between 1024 and 1199 pixels', () => {
        const at = css.indexOf('@media (min-width: 1024px) and (max-width: 1199px)');
        expect(at).toBeGreaterThan(-1);
        const block = css.slice(at, css.indexOf('@media', at + 1));
        expect(block).toMatch(/\.nb-404__go \{\s*padding: 0 18px;/);
        expect(block).toMatch(/\.nb-404__bar \{\s*gap: 6px;\s*padding-left: 16px;/);
    });
});
