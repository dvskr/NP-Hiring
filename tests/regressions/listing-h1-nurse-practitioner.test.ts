/**
 * Rank audit 2026-12-04, B3: listing H1s name the role as searches phrase
 * it, "Nurse Practitioner Jobs" (or the full role, "Family Nurse
 * Practitioner (FNP) Jobs"), not "NP Jobs": the specialty and job-type
 * landings, the state hubs, the metro and city pages, the category x city
 * pages and the state salary pages.
 *
 *   1. CategoryHero renders the three headline parts as one H1 and sets a
 *      line longer than LONG_HEADLINE_CHARS at the smaller display size, so
 *      "Practitioner" fits the column.
 *   2. Every listing page that renders CategoryHero passes a headline that
 *      names the role in full: brand.niche.long itself, or the template's
 *      role noun, which is pinned here for every slug. The pages render
 *      through server components that need a database, so the props are
 *      read from the comment-blanked source (tests/helpers/source.ts).
 */
import { describe, it, expect, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { brand } from '@/config/brand';
import { readCode, sourceFilesUnder } from '../helpers/source';

vi.mock('next/link', () => ({
    default: ({ href, children, prefetch, ...rest }: { href: string; children?: unknown; prefetch?: boolean }) => {
        void prefetch;
        return createElement('a', { href, ...rest }, children as never);
    },
}));
vi.mock('next/image', () => ({
    default: ({ alt }: { alt?: string }) => createElement('img', { alt: alt ?? '' }),
}));

const { default: CategoryHero, LONG_HEADLINE_CHARS, heroHeadlineClass } = await import('@/components/CategoryHero');
const { NEW_CATEGORY_COPY, landingRole } = await import('@/lib/pseo/category-landing-template');
const { ALL_CATEGORY_CONFIGS } = await import('@/lib/pseo/category-city-template');
const { labelLongNoun } = await import('@/lib/pseo/category-metadata');
const { CATEGORY_AXES } = await import('@/lib/pseo/taxonomy-registry');

const NP_LONG = brand.niche.long;
const APRN = new Set<string>(CATEGORY_AXES.aprn);

/** The H1's text with tags removed and whitespace collapsed. */
function h1Of(html: string): { className: string; text: string } {
    const match = html.match(/<h1 class="([^"]*)">([\s\S]*?)<\/h1>/);
    expect(match, 'one H1').not.toBeNull();
    return {
        className: match![1],
        text: match![2].replace(/<br\/?>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(),
    };
}

function renderHero(headlineLine1: string, headlineLine2: string, headlineSub: string) {
    return renderToStaticMarkup(createElement(CategoryHero, {
        bgColor: '#FDE8D8',
        heroImage: '/images/example.webp',
        heroAlt: 'example',
        badgeText: '12 live roles',
        breadcrumbs: [],
        headlineLine1,
        headlineLine2,
        headlineSub,
        stats: [],
        description: 'Example description.',
        ctaLabel: 'Browse',
        ctaHref: '#listings',
    }));
}

describe('CategoryHero renders the headline as one H1, sized to its longest line', () => {
    it('a full-role headline reads as one phrase and sets at the smaller size', () => {
        const { className, text } = h1Of(renderHero(NP_LONG, 'Jobs', 'in Houston, TX.'));
        expect(text).toBe(`${NP_LONG} Jobs in Houston, TX.`);
        expect(className).toBe('cath5-h1 cath5-h1--long');
    });

    it('a short headline keeps the full headline size', () => {
        expect(h1Of(renderHero('Never Miss', 'a Dream Job', 'Personalized alerts')).className).toBe('cath5-h1');
        expect(heroHeadlineClass('x'.repeat(LONG_HEADLINE_CHARS), 'Jobs')).toBe('cath5-h1');
        expect(heroHeadlineClass('x'.repeat(LONG_HEADLINE_CHARS + 1), 'Jobs')).toBe('cath5-h1 cath5-h1--long');
    });

    it('the smaller size outranks every headline size rule, on a phone too', () => {
        const hero = readCode('components/CategoryHero.tsx');
        const sizeRules = hero.match(/\.cath5-h1 \{[^}]*font-size:[^}]*\}/g) ?? [];
        const longRules = hero.match(/\.cath5-h1\.cath5-h1--long \{[^}]*font-size:[^}]*\}/g) ?? [];
        // The wide headline and the phone block each size both (2026-12-09:
        // the tablet sizes went with the oversized type).
        expect(sizeRules).toHaveLength(2);
        expect(longRules).toHaveLength(sizeRules.length);
    });
});

/** The raw JSX value of a prop: a quoted string, or a brace-balanced expression. */
function propValue(src: string, from: number, prop: string): string | null {
    const at = src.indexOf(`${prop}=`, from);
    if (at < 0) return null;
    const i = at + prop.length + 1;
    if (src[i] === '"') return src.slice(i, src.indexOf('"', i + 1) + 1);
    if (src[i] !== '{') return null;
    let depth = 0;
    for (let j = i; j < src.length; j += 1) {
        if (src[j] === '{') depth += 1;
        if (src[j] === '}') {
            depth -= 1;
            if (depth === 0) return src.slice(i, j + 1);
        }
    }
    return null;
}

/**
 * Pages that render CategoryHero but are not listing pages a search lands
 * on for "{role} jobs": the job alert sign-up, the locations directory, and
 * the setting x state template, which stays noindex while
 * SETTING_STATE_INDEXING_ENABLED is false (owner decision D2).
 */
const NOT_LISTING_HEROES = new Set([
    'app/job-alerts/page.tsx',
    'app/jobs/locations/page.tsx',
    'lib/pseo/setting-state-template.tsx',
]);

/** Headline expressions that carry the full role name, each pinned below. */
const FULL_ROLE_EXPRESSIONS = new Set(['{role}', '{longNoun}']);

describe('every listing hero names the role in full', () => {
    const files = sourceFilesUnder(['app', 'lib/pseo'])
        .filter((file) => file.endsWith('.tsx'))
        .filter((file) => readCode(file).includes('<CategoryHero'));

    it('finds the listing pages (guards the guard)', () => {
        expect(files.length).toBeGreaterThanOrEqual(30);
        for (const page of ['app/jobs/remote/page.tsx', 'app/jobs/state/[state]/page.tsx', 'app/jobs/metro/[slug]/page.tsx', 'app/jobs/city/[slug]/page.tsx', 'lib/pseo/category-landing-template.tsx', 'lib/pseo/category-city-template.tsx']) {
            expect(files, page).toContain(page);
        }
    });

    it('passes brand.niche.long or a full role noun to the H1', () => {
        const offenders: string[] = [];
        for (const file of files.filter((f) => !NOT_LISTING_HEROES.has(f))) {
            const src = readCode(file);
            const at = src.indexOf('<CategoryHero');
            const line1 = propValue(src, at, 'headlineLine1') ?? '';
            const line2 = propValue(src, at, 'headlineLine2') ?? '';
            const names = [line1, line2].some((value) => value.includes('brand.niche.long') || FULL_ROLE_EXPRESSIONS.has(value));
            const short = [line1, line2].some((value) => value === '{brand.niche.short}' || value === '{NP}' || value === '{`${NP} Jobs`}');
            if (!names || short) offenders.push(`${file}: ${line1} / ${line2}`);
        }
        expect(offenders).toEqual([]);
    });

    it('the landing template\'s role and the category x city long noun name the nurse practitioner role, or the APRN role', () => {
        expect(Object.keys(NEW_CATEGORY_COPY).length).toBeGreaterThan(20);
        for (const slug of Object.keys(NEW_CATEGORY_COPY)) {
            if (APRN.has(slug)) expect(landingRole(slug), slug).not.toContain(`${brand.niche.short} `);
            else expect(landingRole(slug), slug).toContain(NP_LONG);
        }
        for (const config of Object.values(ALL_CATEGORY_CONFIGS)) {
            const noun = labelLongNoun(config.slug, config.label);
            if (APRN.has(config.slug)) expect(noun, config.slug).toBe(config.label);
            else expect(noun, config.slug).toBe(`${config.label} ${NP_LONG}`);
        }
    });

    it('the state salary page H1 reads "{Role} Salary in {State}"', () => {
        const page = readCode('app/salary-guide/[state]/page.tsx');
        // Berry Editorial (2026-12-08): the state is the H1's emphasised word,
        // so it sits in an <em>; the heading reads the same.
        expect(page).toMatch(/\{brand\.niche\.long\} Salary in <em>\{stateName\}<\/em>\s*<\/h1>/);
        expect(page).not.toMatch(/\{brand\.niche\.short\} Salary in \{stateName\}/);
    });
});
