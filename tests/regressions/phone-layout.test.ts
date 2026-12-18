/**
 * The phone layout the owner asked for, after the phone restructure: on a
 * phone no bento collage, no cramped text, no cards running off the screen,
 * no card that leaves a blank strip and no pictures a page does not need.
 *   - app/phone-layout.css is loaded by the root layout after globals.css,
 *     and changes nothing on a screen wider than 760 pixels
 *   - every bento grid and every explore grid a page draws is one the phone
 *     layout knows, so a new template cannot bring the collage back, and a
 *     decorative picture cell is left out with the card that framed it
 *   - no stylesheet matches a style attribute by its text with a space after
 *     the colon: React writes "grid-template-columns:2fr 1fr", so such a
 *     selector never matches (that is how the contact page's form sat
 *     squeezed beside its cards on a phone, with the cards off the screen)
 *   - the category hero stacks its numbers over its description, a job card's
 *     button labels never break in two, and the PDF form's button sits under
 *     its field
 *   - the question cards near the foot of the job type pages are folds,
 *     served open, which a phone closes to their questions
 *   - an address that names a place inside a fold opens the fold on a phone,
 *     and on a wide screen a fold's plain heading takes no Tab
 *   - a company page shows its first ten positions on a phone, then Show all
 *   - the guides comparison table says it scrolls sideways on a phone, and
 *     keeps the guide names in view while it does
 *   - the install banner sits above the bottom bar, opaque, and stays off the
 *     pages whose own bar holds that strip
 *   - the post-a-job and edit forms: benefits side by side, the add button of
 *     a screening question inside its card, the steps across their card; the
 *     post preview gives the job back the room its frames took
 *   - the signed-in pages: a row's status and buttons stand under its words,
 *     and an employer's job filter stops at the screen's edge
 */
import fs from 'node:fs';
import path from 'node:path';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { readCode, sourceFilesUnder } from '../helpers/source';

vi.mock('next/link', () => ({
    default: ({ href, children, prefetch, ...rest }: { href: string; children?: unknown; prefetch?: boolean }) => {
        // A real <a> takes no prefetch attribute.
        void prefetch;
        return createElement('a', { href, ...rest }, children as never);
    },
}));
// The company page draws its positions with the clay JobCard, a client
// component: its router, image, list hooks and analytics are stood in for
// here, as tests/unit/apply-gate-surfaces.test.ts does for the card alone.
vi.mock('next/navigation', async (importOriginal) => ({
    ...(await importOriginal<typeof import('next/navigation')>()),
    useSearchParams: () => new URLSearchParams(),
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
}));
vi.mock('next/image', () => ({
    default: ({ alt }: { alt?: string }) => createElement('img', { alt: alt ?? '' }),
}));
vi.mock('@/lib/hooks/useAppliedJobs', () => ({
    default: () => ({ isApplied: () => false, markApplied: vi.fn(), getAppliedDate: () => null }),
}));
vi.mock('@/lib/hooks/useSavedJobs', () => ({
    default: () => ({ isSaved: () => false, saveJob: vi.fn(), removeJob: vi.fn() }),
}));
vi.mock('@/lib/hooks/useViewedJobs', () => ({
    useViewedJobs: () => ({ isViewed: () => false, markAsViewed: vi.fn(), isHydrated: true }),
}));
vi.mock('@/app/companies/[slug]/live-companies', () => ({
    loadLiveCompanies: async () => [{ name: 'Acme Clinic', normalizedName: 'acme-clinic', jobCount: 23 }],
    loadLiveCompaniesAfterMiss: async () => [],
}));
vi.mock('@/app/companies/[slug]/similar-employers', () => ({
    similarEmployerCandidates: async () => [],
    selectSimilarEmployers: () => [],
}));

import { prisma } from '@/lib/prisma';
import { fragmentTarget, startPhoneFolds, type FoldPage, type FoldWindow } from '@/components/PhoneFold';
import { holdsBottomStrip } from '@/components/PWAInstallBanner';
import ResourceDownloadGate from '@/components/ResourceDownloadGate';
import NearbyStatesTable from '@/components/seo/pseo/NearbyStatesTable';
import CompanyPage from '@/app/companies/[slug]/page';
import GuidesStorePage from '@/app/guides/page';

const ROOT = path.resolve(__dirname, '../../');
const PHONE_CSS = 'app/phone-layout.css';
const css = readCode(PHONE_CSS);

/** The prelude (selector or at-rule) of every top-level block in a stylesheet. */
function topLevelPreludes(src: string): string[] {
    const out: string[] = [];
    let depth = 0;
    let buf = '';
    for (const ch of src) {
        if (ch === '{') {
            if (depth === 0) out.push(buf.trim());
            depth += 1;
            buf = '';
        } else if (ch === '}') {
            depth -= 1;
            buf = '';
        } else if (depth === 0) {
            buf += ch;
        }
    }
    return out;
}

/** Every rule inside the stylesheet's blocks, as selector text and body. */
function innerRules(src: string): { selector: string; body: string }[] {
    const out: { selector: string; body: string }[] = [];
    const re = /([^{}]+)\{([^{}]*)\}/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(src)) !== null) out.push({ selector: m[1].trim(), body: m[2] });
    return out;
}

/** Every .ts and .tsx file under app/, components/ and lib/, its comments blanked. Read once: there are about a thousand. */
const CODE: readonly (readonly [string, string])[] = sourceFilesUnder(['app', 'components', 'lib']).map((file) => [file, readCode(file)] as const);

/** Every class name a .tsx file puts in a className string. */
const CLASS_NAMES: ReadonlySet<string> = new Set(
    CODE.filter(([file]) => file.endsWith('.tsx')).flatMap(([, code]) =>
        [...code.matchAll(/className="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/).filter(Boolean)),
    ),
);

/** Every .css file under the given repo-relative roots. */
function cssFilesUnder(roots: readonly string[]): string[] {
    const out: string[] = [];
    const walk = (dir: string) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(full);
            else if (entry.name.endsWith('.css')) out.push(path.relative(ROOT, full).replace(/\\/g, '/'));
        }
    };
    for (const root of roots) walk(path.join(ROOT, root));
    return out;
}

/** The text of the first phone block (760 pixels and narrower) at or after `marker`. */
function phoneBlockAfter(src: string, marker: string): string {
    const at = src.indexOf(marker);
    expect(at, `the source holds ${marker}`).toBeGreaterThan(-1);
    const start = src.indexOf('@media (max-width: 760px)', at);
    expect(start, `a phone block follows ${marker}`).toBeGreaterThan(-1);
    let depth = 0;
    for (let i = src.indexOf('{', start); i < src.length; i += 1) {
        if (src[i] === '{') depth += 1;
        if (src[i] === '}') {
            depth -= 1;
            if (depth === 0) return src.slice(start, i + 1);
        }
    }
    throw new Error(`the phone block after ${marker} never closes`);
}

describe('the phone layout stylesheet', () => {
    it('is loaded by the root layout, after globals.css', () => {
        // Read raw: blankComments takes the "/blog/*" in a line comment near the
        // top of the layout for the start of a block comment and blanks the
        // imports. An import line at the start of a line is never a comment.
        const layout = fs.readFileSync(path.join(ROOT, 'app/layout.tsx'), 'utf8');
        const globals = layout.search(/^import "\.\/globals\.css";/m);
        const phone = layout.search(/^import "\.\/phone-layout\.css";/m);
        expect(globals).toBeGreaterThan(-1);
        expect(phone).toBeGreaterThan(globals);
    });

    it('changes nothing on a screen wider than 760 pixels', () => {
        const preludes = topLevelPreludes(css);
        expect(preludes.length).toBeGreaterThan(0);
        for (const prelude of preludes) expect(prelude).toBe('@media (max-width: 760px)');
    });

    it('turns every bento grid in the code into one column with no pictures', () => {
        const grids = [...CLASS_NAMES].filter((name) => /^([a-z]+-)?bento-grid$|^(seeker|sal|pseo-clay)-bento$/.test(name));
        // 2026-12-17: the owner took the bento grids off the job type, metro, city and category by city pages, so
        // five of the eight grid classes went with them. Three are left in a className string: bento-grid,
        // seeker-bento and sal-bento. The rules are found by seeker-bento now (cat-bento-grid no longer exists).
        expect(grids.length).toBeGreaterThanOrEqual(3);
        const rules = innerRules(css);
        // The grid itself, not its tiles ("... > *", whose own columns are one too).
        const oneColumn = rules.find((r) => /grid-template-columns:\s*minmax\(0, 1fr\) !important/.test(r.body) && /^body :is\([^)]*\.seeker-bento\b[^)]*\)$/.test(r.selector));
        const noPictures = rules.find((r) => /display:\s*none !important/.test(r.body) && /\)\s*img$/.test(r.selector) && r.selector.includes('.seeker-bento'));
        expect(oneColumn, 'a one-column rule for the bento grids').toBeDefined();
        expect(noPictures, 'a rule hiding the pictures inside the bento grids').toBeDefined();
        for (const grid of grids) {
            expect(oneColumn!.selector, `${grid} is one column on a phone`).toMatch(new RegExp(`\\.${grid}\\b`));
            expect(noPictures!.selector, `${grid} drops its pictures on a phone`).toMatch(new RegExp(`\\.${grid}\\b`));
        }
    });

    it('draws every explore grid two to a row, without pictures, a last odd tile across the row', () => {
        const grids = [...CLASS_NAMES].filter((name) => /^[a-z]+-explore-grid$/.test(name));
        expect(grids.length).toBeGreaterThanOrEqual(4);
        const rules = innerRules(css).filter((r) => r.selector.includes('.cat-explore-grid'));
        const twoColumns = rules.find((r) => /grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\) !important/.test(r.body));
        const noPictures = rules.find((r) => /display:\s*none !important/.test(r.body) && /\)\s*img$/.test(r.selector));
        const lastOdd = rules.find((r) => /:last-child:nth-child\(odd\)$/.test(r.selector) && /grid-column:\s*1 \/ -1 !important/.test(r.body));
        expect(twoColumns, 'a two-column rule for the explore grids').toBeDefined();
        expect(noPictures, 'a rule hiding the pictures inside the explore grids').toBeDefined();
        expect(lastOdd, 'a rule giving a last odd tile the whole row').toBeDefined();
        for (const grid of grids) {
            for (const rule of [twoColumns!, noPictures!, lastOdd!]) expect(rule.selector, grid).toMatch(new RegExp(`\\.${grid}\\b`));
        }
    });

    it('leaves a decorative picture cell out, with the card that only framed it, each in a rule of its own', () => {
        expect(readCode('components/ImmersiveImage.tsx')).toContain('data-immersive=""');
        const rules = innerRules(css);
        const cell = rules.find((r) => r.selector.split('{').pop()!.trim() === '[data-immersive]');
        expect(cell?.body, 'the cell').toMatch(/display:\s*none !important/);
        const frame = rules.find((r) => /:has\(> \[data-immersive\]:only-child\)$/.test(r.selector));
        expect(frame?.body, 'the frame').toMatch(/display:\s*none !important/);
        // A browser that does not know :has() drops the whole block's rule, so the cell's rule stands alone.
        expect(cell!.selector).not.toContain(':has(');
    });

    it('names only classes the code still draws, so a rename cannot leave a rule behind', () => {
        const named = [...new Set([...css.matchAll(/\.([a-z][a-z0-9-]*)/g)].map((m) => m[1]))].filter((name) => /[a-z]-[a-z]/.test(name));
        expect(named.length).toBeGreaterThanOrEqual(30);
        // A class a page builds inside an expression still stands between quotes or spaces.
        const drawn = (name: string) =>
            CLASS_NAMES.has(name) || CODE.some(([file, code]) => file.endsWith('.tsx') && new RegExp(`['"\`\\s]${name}['"\`\\s]`).test(code));
        expect(named.filter((name) => !drawn(name))).toEqual([]);
    });

    it('stacks a table of sentences into rows, each cell after its column name', () => {
        const rules = innerRules(css);
        expect(rules.find((r) => r.selector === '.phone-stack thead')?.body).toMatch(/display:\s*none/);
        expect(rules.find((r) => r.selector === '.phone-stack td[data-label]::before')?.body).toMatch(/content:\s*attr\(data-label\)/);
        const pages = CODE.filter(([, code]) => /<table className="phone-stack[ "]/.test(code));
        expect(pages.map(([file]) => file)).toEqual(
            expect.arrayContaining([
                'app/ai-apps/page.tsx',
                'app/compare/comparison-shared.tsx',
                'app/editorial-policy/page.tsx',
                'app/press/page.tsx',
                'app/reports/state-of-np-hiring-2026/page.tsx',
                'app/security/page.tsx',
            ]),
        );
        for (const [file, code] of pages) {
            // Each label is the text of a column heading of the same file, written in its <th> or in the list the headings come from.
            const headings = code.replace(/>\s+/g, '>').replace(/\s+</g, '<');
            // (A label built in an expression, "{isLong ? undefined : columns[index]}", is covered where its component is drawn.)
            const labels = [...code.matchAll(/data-label=(?:"([^"]+)"|(\{[\w.]+\}))/g)].map((m) => m[1] ?? m[2]);
            // The security table has one column beside the row's name, which needs no label.
            if (file !== 'app/security/page.tsx') expect(code, file).toContain('data-label=');
            for (const label of labels) expect(headings.includes(`>${label}</th>`) || code.includes(`'${label}'`), `${file}: ${label}`).toBe(true);
        }
    });

    it('fits a table of figures in its box, or sets its two columns under the row name', () => {
        const rules = innerRules(css);
        const fit = rules.find((r) => r.selector === '.phone-fit :is(th, td)');
        expect(rules.find((r) => r.selector.split('{').pop()!.trim() === '.phone-fit')?.body).toMatch(/min-width:\s*0 !important/);
        expect(fit?.body).toMatch(/white-space:\s*normal !important/);
        expect(rules.find((r) => r.selector === '.phone-split tr')?.body).toMatch(/grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
        expect(rules.find((r) => r.selector === '.phone-split tr > :first-child')?.body).toMatch(/grid-column:\s*1 \/ -1/);
        // A split cell's words wrap, as a stacked cell's do: on one line they ran over the cell beside it.
        expect(rules.find((r) => r.selector === '.phone-stack :is(th, td)')?.body).toMatch(/white-space:\s*normal !important/);
        expect(rules.find((r) => r.selector === '.phone-split :is(th, td)')?.body).toMatch(/white-space:\s*normal !important/);
        expect(rules.find((r) => r.selector.startsWith('.scope-table tbody td:last-child'))?.body).toMatch(/flex-basis:\s*100%/);
        for (const [file, cls] of [
            ['app/salary-guide/page.tsx', 'phone-fit phone-fit-flush'],
            ['app/salary-guide/advertised-pay-section.tsx', 'phone-fit phone-fit-flush'],
            ['app/reports/np-pay/page.tsx', 'phone-fit'],
            ['app/resources/1099-vs-w2/page.tsx', 'phone-split'],
            ['components/ScopeOfPracticeExplorer.tsx', 'scope-table'],
        ] as const) {
            expect(CODE.find(([f]) => f === file)?.[1], file).toMatch(new RegExp(`<table className="${cls}[ "]`));
        }
    });

    it('keeps every table off the page: it fits a phone, or sits in a box that scrolls', () => {
        const boxed = /overflowX: 'auto'|overflow-x-auto|overflowY: 'auto'|guide-excerpt-table|guide-figure-table|stk-table-wrap|lg-table-wrap|-compare-table/;
        const loose: string[] = [];
        let seen = 0;
        for (const [file, code] of CODE) {
            if (!file.endsWith('.tsx') || file.startsWith('app/admin/') || file.startsWith('components/admin/')) continue;
            for (const m of code.matchAll(/<table\b[^>]*>/g)) {
                seen += 1;
                const fits = /phone-(?:stack|split|fit)|scope-table/.test(m[0]);
                if (!fits && !boxed.test(code.slice(Math.max(0, m.index! - 420), m.index))) loose.push(`${file}: ${m[0].slice(0, 80)}`);
            }
        }
        expect(seen).toBeGreaterThanOrEqual(30);
        expect(loose).toEqual([]);
    });

    it('stacks the nearby states tables and fits the other clay tables', () => {
        const row = (stateName: string) => ({
            env: { stateName, authorityLabel: 'Full Practice', nlcStatus: 'member', licenseGuideSlug: 'sample' },
            jobs: 4, medianK: null, link: null, guide: null,
        });
        const rows = [row('New Mexico'), row('Oklahoma')] as never;
        const hub = renderToStaticMarkup(createElement(NearbyStatesTable, { rows, variant: 'hub' }));
        expect(hub).toContain('<table class="phone-stack"');
        expect(hub).toContain('<td data-label="AANP classification"');
        const license = renderToStaticMarkup(createElement(NearbyStatesTable, { rows, variant: 'license' }));
        expect(license).toContain('<table class="phone-fit"');
        expect(license).not.toContain('data-label');
    });

    it('puts the icon of every report and policy section beside its heading, the words below it full width', () => {
        const rules = innerRules(css);
        expect(rules.find((r) => r.selector === '.icon-section')?.body).toMatch(/grid-template-columns:\s*auto minmax\(0, 1fr\)/);
        expect(rules.find((r) => r.selector === '.icon-section > div:last-child')?.body).toMatch(/display:\s*contents/);
        expect(rules.find((r) => r.selector === '.icon-section > div:last-child > :not(h2)')?.body).toMatch(/grid-column:\s*1 \/ -1/);
        // Every page that draws such a section (an icon tile, then the heading and words, side by side) carries the class.
        const drawn = CODE.filter(([, code]) => /<section[^>]*style=\{\{ display: 'flex', gap: '14px', marginTop: /.test(code));
        expect(drawn.length).toBeGreaterThanOrEqual(5);
        for (const [file, code] of drawn) expect(code, file).toMatch(/<section (?:id=\{id\} )?className="icon-section" style=/);
    });

    it('gives the words of a policy, report or form page card back the width its side padding took', () => {
        expect(innerRules(css).find((r) => r.selector === '.page-card')?.body).toMatch(/padding:\s*28px 20px 32px !important/);
        const cards = CODE.filter(([, code]) => /<article[^>]*style=\{\{ \.\.\.clayCard, maxWidth: '\d+px', margin: '0 auto', padding: '4[48]px (?:36|40)px'/.test(code));
        // 3 since 2026-12-08: the seven legal pages (components/legal/LegalKit.tsx,
        // pinned in tests/regressions/legal-pages-design.test.ts) and /press and
        // /editorial-policy (tests/regressions/trust-pages-design.test.ts) left the
        // card; their columns sit in the band box. /job-alerts/confirmed draws the
        // letter pinned below. The three reports keep the card.
        expect(cards.length).toBeGreaterThanOrEqual(3);
        for (const [file, code] of cards) expect(code, file).toContain('<article className="page-card" style=');
        // /job-alerts/confirmed now draws the alert pages' letter (Berry
        // Editorial, 2026-12-08) in place of its clay card; the card keeps the class.
        expect(readCode('app/job-alerts/confirmed/page.tsx')).toMatch(/<Letter\b[\s\S]*?\sclassName="page-card"\s*>/);
    });

    it('stacks the employer and program hero, the widget builder and the state hub links', () => {
        for (const name of ['emp-hero-grid', 'pd-builder-grid', 'hub-explore-more']) {
            const rule = innerRules(css).find((r) => r.selector.includes(`.${name}`));
            expect(rule?.body, name).toMatch(/grid-template-columns:\s*minmax\(0, 1fr\) !important/);
            expect(CLASS_NAMES.has(name), `${name} is drawn somewhere`).toBe(true);
        }
    });
});

describe('style attribute selectors', () => {
    it('never look for a space after a colon, which React never writes', () => {
        const offenders: string[] = [];
        const sheets = cssFilesUnder(['app', 'components']).map((file) => [file, readCode(file)] as const);
        for (const [file, code] of [...CODE, ...sheets]) {
            const lines = code.split('\n');
            lines.forEach((line, i) => {
                if (/\[style\*="[^"]*:\s[^"]*"\]/.test(line)) offenders.push(`${file}:${i + 1}`);
            });
        }
        expect(offenders).toEqual([]);
    });
});

describe('the category hero, the job card and the PDF form on a phone', () => {
    it('runs the hero description the full width under the headline and gives each button its own row', () => {
        const hero = readCode('components/CategoryHero.tsx');
        const phone = phoneBlockAfter(hero, '.cath5-deck {');
        expect(phone).toMatch(/\.cath5-copy \{ flex-basis: 100%; \}/);
        expect(phone).toMatch(/\.cath5-deck \{ max-width: none;/);
        expect(phone).toMatch(/\.cath5-ctas \{ flex-direction: column;/);
        expect(phone).toMatch(/\.cath5-ctas > a \{[^}]*white-space: nowrap;/);
        // At every width the description comes first under the H1, then the
        // buttons, then the numbers (2026-12-09: the numbers no longer sit
        // beside the description).
        const order = ['<h1 className=', '<p className="cath5-deck">', '<div className="cath5-ctas">', '<div className="cath5-stats">']
            .map((tag) => hero.indexOf(tag));
        expect(order.every((at) => at > -1), 'every part renders').toBe(true);
        expect([...order].sort((a, b) => a - b)).toEqual(order);
    });

    it('never breaks a job card button label in two: the buttons wrap under the date', () => {
        const card = readCode('components/JobCard.tsx');
        expect(card).toContain('<div className="jc-foot" style={{');
        expect(card).toContain('<div className="jc-foot-actions" style={{');
        const rules = innerRules(css);
        const foot = rules.find((r) => r.selector === '.jc-foot');
        const labels = rules.find((r) => r.selector.startsWith('.jc-foot :is('));
        expect(foot?.body).toMatch(/flex-wrap: wrap;/);
        expect(labels?.body).toMatch(/white-space: nowrap;/);
        for (const button of ['jc-cta', 'jc-apply-btn', 'jc-easy-apply-btn']) {
            expect(labels!.selector, button).toContain(`.${button}`);
            expect(card, button).toContain(`className="${button}"`);
        }
    });

    it('puts the PDF form button under the field on a phone, and lets the field shrink', () => {
        const html = renderToStaticMarkup(createElement(ResourceDownloadGate, { resourceUrl: '/downloads/example.pdf', resourceTitle: 'Salary Guide PDF' }));
        expect(html).toMatch(/<form class="flex flex-col sm:flex-row gap-2">/);
        expect(html).toMatch(/<input type="email"[^>]*class="min-w-0 /);
        expect(html).toMatch(/<button type="submit"[^>]*class="[^"]*\bwhitespace-nowrap\b/);
    });
});

describe('the calculators on a phone', () => {
    it('shrink every column to the screen, and stand a pair of fields and a row of figures one to a row', () => {
        const phone = phoneBlockAfter(readCode('components/tools/tool-theme.ts'), '.tool-two-col { grid-template-columns: 1fr !important; }');
        expect(phone).toMatch(/\.tool-two-col, \.tool-pair, \.tool-stat-row \{ grid-template-columns: minmax\(0, 1fr\) !important; \}/);
        const users = CODE.filter(([file, code]) => file.startsWith('components/tools/') && /className="(?:tool-pair|tool-stat-row)"/.test(code));
        expect(users.length).toBeGreaterThanOrEqual(6);
        for (const [file, code] of users) {
            // The rule travels in the shared styles, which the tool draws itself or through its sliders.
            expect(code, file).toMatch(/<ToolStyles \/>|<SliderNumberField\b/);
            // No grid of fields or figures is left out: each two or three column grid carries a class the phone rules know.
            const bare = [...code.matchAll(/<div style=\{\{ display: 'grid', gridTemplateColumns: '(?:1fr 1fr|1\.6fr 1fr|1\.3fr 0\.9fr|repeat\(3, 1fr\))'[^}]*\}\}>\s*<(?:div>|SliderNumberField\b)/g)];
            expect(bare.map((m) => m[0]), file).toEqual([]);
        }
    });
});

/** The site stylesheet with its comments blanked, split at its first phone block after `marker`. */
function globalsAround(marker: string): { wide: string; phone: string } {
    const src = readCode('app/globals.css');
    const at = src.indexOf(marker);
    expect(at, `app/globals.css has ${marker}`).toBeGreaterThan(-1);
    const phoneAt = src.indexOf('@media (max-width: 760px)', at);
    return { wide: src.slice(at, phoneAt), phone: src.slice(phoneAt) };
}

describe('the question cards on the job type pages', () => {
    it('are folds served open, which a phone closes to their questions', () => {
        const pages: string[] = [];
        for (const [file, code] of CODE) {
            if (!file.startsWith('app/jobs/') || !file.endsWith('/page.tsx')) continue;
            // Every question a page writes as a heading (kept whole at its
            // hyphens, 2026-12-08 night, C1-N4)...
            const questions = code.match(/<h3\b[^>]*>\{keepHyphenatedWordsWhole\(faq\.(?:q|question)\)\}<\/h3>/g) ?? [];
            // ...and none printed raw, where "part-time" could break at its hyphen...
            expect(code, file).not.toMatch(/<h3\b[^>]*>\{faq\.(?:q|question)\}<\/h3>/);
            if (questions.length === 0) continue;
            pages.push(file);
            // ...is the summary of a fold served open, followed by its answer.
            const folds = code.match(
                /<details key=\{idx\} open data-phone-fold="" className="cat-bento-card cat-faq-card"[^>]*>\s*<summary className="cat-faq-q">\s*<h3\b[^>]*>\{keepHyphenatedWordsWhole\(faq\.(?:q|question)\)\}<\/h3>\s*<\/summary>\s*<p\b[^>]*>\{faq\.(?:a|answer)\}<\/p>\s*<\/details>/g,
            ) ?? [];
            expect(folds.length, file).toBe(questions.length);
        }
        expect(pages.length).toBeGreaterThanOrEqual(17);
    });

    it('keep the question a plain heading on a wide screen; on a phone it is the tap target', () => {
        const { wide, phone } = globalsAround('.cat-faq-q {');
        expect(wide).toMatch(/\.cat-faq-q \{[^}]*list-style: none;[^}]*pointer-events: none;[^}]*\}/);
        expect(wide).toMatch(/\.cat-faq-q::-webkit-details-marker \{\s*display: none;/);
        expect(phone).toMatch(/\.cat-faq-q \{[^}]*min-height: 44px;[^}]*pointer-events: auto;[^}]*\}/);
        expect(phone).toMatch(/\.cat-faq-card\[open\] > \.cat-faq-q::after \{\s*transform: translateY\(2px\) rotate\(-135deg\);/);
    });
});

describe('the folds, on a small page', () => {
    /** A <details data-phone-fold>: its attributes, its heading's, and whether the heading is plain on a wide screen. */
    function fold(open: boolean, plainWhenWide: boolean) {
        const attributes = new Set<string>(open ? ['open'] : []);
        const heading = {
            tabindex: null as string | null,
            plainWhenWide,
            setAttribute: (name: string, value: string) => {
                if (name === 'tabindex') heading.tabindex = value;
            },
            removeAttribute: (name: string) => {
                if (name === 'tabindex') heading.tabindex = null;
            },
        };
        return {
            attributes,
            heading,
            isOpen: () => attributes.has('open'),
            hasAttribute: (name: string) => attributes.has(name),
            setAttribute: (name: string) => {
                attributes.add(name);
            },
            removeAttribute: (name: string) => {
                attributes.delete(name);
            },
        };
    }
    type Fold = ReturnType<typeof fold>;

    function pageWith(folds: readonly Fold[], places: Readonly<Record<string, Fold | null>>) {
        const scrolledTo: string[] = [];
        const page = {
            querySelectorAll: (selector: string) => {
                if (selector === 'details[data-phone-fold][open]') return folds.filter((f) => f.isOpen());
                if (selector === 'details[data-phone-fold][data-phone-folded]') return folds.filter((f) => f.attributes.has('data-phone-folded'));
                if (selector === 'details[data-phone-fold] > summary') return folds.map((f) => f.heading);
                throw new Error(`unexpected selector ${selector}`);
            },
            getElementById: (id: string) =>
                id in places ? { closest: () => places[id], scrollIntoView: () => scrolledTo.push(id) } : null,
        };
        return { page: page as unknown as FoldPage, scrolledTo };
    }

    function screen(isPhone: boolean, hash = '') {
        const listeners = { change: new Set<(e: { matches: boolean }) => void>(), hashchange: new Set<() => void>() };
        const phone = {
            matches: isPhone,
            addEventListener: (_: string, fn: (e: { matches: boolean }) => void) => listeners.change.add(fn),
            removeEventListener: (_: string, fn: (e: { matches: boolean }) => void) => listeners.change.delete(fn),
        };
        const win = {
            location: { hash },
            matchMedia: (query: string) => {
                expect(query).toBe('(max-width: 760px)');
                return phone;
            },
            getComputedStyle: (heading: { plainWhenWide: boolean }) => ({ pointerEvents: heading.plainWhenWide && !phone.matches ? 'none' : 'auto' }),
            addEventListener: (type: string, fn: () => void) => {
                if (type === 'hashchange') listeners.hashchange.add(fn);
            },
            removeEventListener: (type: string, fn: () => void) => {
                if (type === 'hashchange') listeners.hashchange.delete(fn);
            },
        };
        return {
            win: win as unknown as FoldWindow,
            resize: (toPhone: boolean) => {
                phone.matches = toPhone;
                listeners.change.forEach((fn) => fn({ matches: toPhone }));
            },
            goTo: (name: string) => {
                win.location.hash = name;
                listeners.hashchange.forEach((fn) => fn());
            },
            listening: () => listeners.change.size + listeners.hashchange.size,
        };
    }

    it('a phone closes every fold and opens the one the address names, back in view', () => {
        const first = fold(true, true);
        const second = fold(true, true);
        const { page, scrolledTo } = pageWith([first, second], { 'first-place': first });
        startPhoneFolds(screen(true, '#first-place').win, page);
        expect([first.isOpen(), second.isOpen()]).toEqual([true, false]);
        expect(scrolledTo).toEqual(['first-place']);
    });

    it('a phone opens the fold each new #name points into, and leaves the rest of the page alone', () => {
        const first = fold(true, true);
        const second = fold(true, true);
        const { page, scrolledTo } = pageWith([first, second], { 'first-place': first, 'second-place': second, method: null });
        const phone = screen(true);
        startPhoneFolds(phone.win, page);
        expect([first.isOpen(), second.isOpen()]).toEqual([false, false]);
        phone.goTo('#second-place');
        expect([first.isOpen(), second.isOpen()]).toEqual([false, true]);
        phone.goTo('#method');
        phone.goTo('#nowhere');
        phone.goTo('#second-place');
        expect([first.isOpen(), second.isOpen()]).toEqual([false, true]);
        expect(scrolledTo).toEqual(['second-place']);
    });

    it('a wide screen closes and opens nothing, and only a plain heading leaves the Tab order', () => {
        const footer = fold(true, true);
        const accordionOpen = fold(true, false);
        const accordionClosed = fold(false, false);
        const folds = [footer, accordionOpen, accordionClosed];
        const { page, scrolledTo } = pageWith(folds, { answer: accordionClosed });
        const wide = screen(false, '#answer');
        startPhoneFolds(wide.win, page);
        wide.goTo('#answer');
        expect(folds.map((f) => f.isOpen())).toEqual([true, true, false]);
        expect(folds.map((f) => f.heading.tabindex)).toEqual(['-1', null, null]);
        expect(scrolledTo).toEqual([]);
    });

    it('a screen that grows wide opens what was closed and drops the plain heading from the Tab order; narrow again, both return', () => {
        const footer = fold(true, true);
        const turned = screen(true);
        startPhoneFolds(turned.win, pageWith([footer], {}).page);
        expect([footer.isOpen(), footer.heading.tabindex]).toEqual([false, null]);
        turned.resize(false);
        expect([footer.isOpen(), footer.heading.tabindex]).toEqual([true, '-1']);
        turned.resize(true);
        expect([footer.isOpen(), footer.heading.tabindex]).toEqual([false, null]);
    });

    it('stops listening when the page goes', () => {
        const first = fold(true, true);
        const phone = screen(true);
        const stop = startPhoneFolds(phone.win, pageWith([first], { 'first-place': first }).page);
        expect(phone.listening()).toBe(2);
        stop();
        expect(phone.listening()).toBe(0);
        phone.goTo('#first-place');
        expect(first.isOpen()).toBe(false);
    });

    it('does nothing in a browser that cannot say how wide the screen is', () => {
        const footer = fold(true, true);
        const stop = startPhoneFolds({ location: { hash: '' } } as unknown as FoldWindow, pageWith([footer], {}).page);
        expect(footer.isOpen()).toBe(true);
        expect(stop).not.toThrow();
    });

    it('finds the place a #name points at, decoded, and nothing for a bare, foreign or broken one', () => {
        const asked: string[] = [];
        const root = {
            getElementById: (id: string) => {
                asked.push(id);
                return null;
            },
        };
        fragmentTarget(root, '#new-york');
        fragmentTarget(root, '#caf%C3%A9');
        expect(fragmentTarget(root, '#')).toBeNull();
        expect(fragmentTarget(root, '')).toBeNull();
        expect(fragmentTarget(root, '/jobs#new-york')).toBeNull();
        expect(fragmentTarget(root, '#100%')).toBeNull();
        expect(asked).toEqual(['new-york', 'café']);
    });
});

describe('a company page on a phone', () => {
    const job = (i: number) => ({
        id: `job-${i}`, title: `Nurse Practitioner ${i}`, slug: `nurse-practitioner-${i}`, employer: 'Acme Clinic', location: 'Austin, TX', jobType: 'Full-Time',
        mode: null, displaySalary: null, isFeatured: false, isRemote: false, isHybrid: false, createdAt: new Date('2026-11-01T00:00:00Z'),
        originalPostedAt: null, city: 'Austin', state: 'Texas', stateCode: 'TX', categoryTags: [], newGradFriendly: false,
        normalizedMinSalary: null, normalizedMaxSalary: null, salaryIsEstimated: false,
    });
    async function renderCompany(jobCount: number): Promise<string> {
        vi.mocked(prisma.company.findUnique).mockResolvedValue({
            id: 'company-1', name: 'Acme Clinic', normalizedName: 'acme-clinic', description: null, website: null, logoUrl: null,
            isVerified: false, claimVerifiedAt: null, recruitmentType: null, jobCount, aliases: [],
            jobs: Array.from({ length: jobCount }, (_, i) => job(i)),
        } as never);
        const page = await CompanyPage({ params: Promise.resolve({ slug: 'acme-clinic' }) });
        return renderToStaticMarkup(page as ReactElement);
    }

    it('shows its first ten positions, then Show all; every position stays in the page', async () => {
        const html = await renderCompany(23);
        const list = /<div class="phone-rows"><div class="phone-rows-list"[^>]*>([\s\S]*)<\/div><button[^>]*class="phone-rows-more"[^>]*>Show all 23 positions<\/button><\/div>/.exec(html);
        expect(list, 'the positions sit in a phone row list with its button').not.toBeNull();
        // One clay job card per position, each the list's own child row.
        expect(list![1].match(/<a href="\/jobs\/nurse-practitioner-\d+"/g)).toHaveLength(23);
        expect(list![1].match(/class="jc-card jc-list-card"/g)).toHaveLength(23);
    });

    it('shows no button when the list is ten or shorter', async () => {
        const html = await renderCompany(10);
        expect(html).toContain('class="phone-rows-list"');
        expect(html).not.toContain('Show all');
    });

    it('the site stylesheet cuts a list after its tenth row on a phone, as it cuts a table', () => {
        const { phone } = globalsAround('.phone-rows-more {');
        expect(phone).toMatch(/\.phone-rows:not\(\[data-phone-rows-all\]\) \.phone-rows-list > :nth-child\(n \+ 11\)/);
    });
});

describe('the guides comparison table on a phone', () => {
    it('says above the table that it scrolls sideways, and keeps the guide names in view', () => {
        const html = renderToStaticMarkup(createElement(GuidesStorePage));
        const hint = html.indexOf('<p class="gd-compare-hint">Swipe the table sideways to see every bundle');
        const table = html.indexOf('<div class="stk-table-wrap gd-compare"');
        expect(hint).toBeGreaterThan(-1);
        expect(table).toBeGreaterThan(hint);
        // Its cells keep words for screen readers, which are absolute: the box must be what they are placed in, or they widen the page.
        expect(/<div class="stk-table-wrap gd-compare" style="([^"]*)"/.exec(html)?.[1] ?? '').toContain('position:relative');
        const rules = /\.gd-compare-hint \{ display: none; \}\s*@media \(max-width: 635px\) \{([\s\S]*?)\n {2}\}/.exec(html)?.[1] ?? '';
        expect(rules).toMatch(/\.gd-compare-hint \{ display: flex;/);
        expect(rules).toMatch(/\.gd-compare \.stk-table tr > th:first-child \{ position: sticky; left: 0;/);
    });
});

describe('the post-a-job and edit forms on a phone', () => {
    const FORMS = ['app/post-job/page.tsx', 'app/jobs/edit/[token]/page.tsx'] as const;

    it.each(FORMS)('%s sets the benefits side by side and spreads its steps across their card', (file) => {
        const page = readCode(file);
        expect(page).toMatch(/<div className="benefit-pills" style=\{\{ display: 'grid'/);
        expect(page).toContain('className="step-item"');
        expect(page).toContain('<div className="step-line" style={{');
        const phone = phoneBlockAfter(page, 'step-btn { padding: 8px !important; }');
        expect(phone).toMatch(/\.step-line \{ min-width: 4px !important;/);
        expect(phone).toMatch(/\.step-item:last-of-type \{ flex: 0 0 auto !important; \}/);
        const pills = innerRules(css).find((r) => r.selector === '.benefit-pills');
        expect(pills?.body).toMatch(/display: flex !important;/);
        expect(pills?.body).toMatch(/flex-wrap: wrap;/);
    });

    it('keeps the add button of a new screening question inside its card: the question has a row to itself', () => {
        expect(readCode('components/ScreeningQuestionsBuilder.tsx')).toContain('className="question-add flex gap-2"');
        const rules = innerRules(css);
        expect(rules.find((r) => r.selector === '.question-add')?.body).toMatch(/flex-wrap: wrap;/);
        const field = rules.find((r) => r.selector === '.question-add > input')?.body ?? '';
        expect(field).toMatch(/flex: 1 1 100%;/);
        expect(field).toMatch(/min-width: 0;/);
    });

    it('gives the next button the rest of its row', () => {
        expect(phoneBlockAfter(readCode(FORMS[0]), '.wizard-next-btn:hover')).toMatch(/\.wizard-next-btn \{ flex: 1 1 auto; justify-content: center; \}/);
    });

    it('gives the previewed job the room its frames took, and keeps the bar\'s labels on one line', () => {
        const page = readCode('app/post-job/preview/page.tsx');
        expect(page.match(/<div className="preview-section" style=\{\{ \.\.\.cardBase/g)).toHaveLength(2);
        expect(page.match(/<div className="preview-frame" style=\{\{/g)).toHaveLength(2);
        const phone = phoneBlockAfter(page, '.preview-page { padding-bottom: 140px; }');
        expect(phone).toMatch(/\.preview-section \{ padding: 16px 8px !important; \}/);
        expect(phone).toMatch(/\.preview-frame \{ padding: 4px !important; \}/);
        expect(phone).toMatch(/\.preview-btn, \.preview-btn-primary \{[^}]*white-space: nowrap;/);
    });
});

describe('the signed-in pages on a phone', () => {
    it('My Applications: the status and the buttons stand under the words', () => {
        const page = readCode('app/my-applications/page.tsx');
        for (const cls of ['app-row', 'app-main', 'app-employer', 'app-side']) expect(page, cls).toContain(`className="${cls}"`);
        const phone = phoneBlockAfter(page, '.app-title:hover');
        expect(phone).toMatch(/\.app-row \{ flex-wrap: wrap; \}/);
        expect(phone).toMatch(/\.app-main \{ flex: 1 1 calc\(100% - 60px\) !important; \}/);
        expect(phone).toMatch(/\.app-side \{ flex: 1 1 100%; flex-direction: row !important;/);
    });

    it('the dashboard: a job row\'s words take its width, its status and date stand under them', () => {
        const page = readCode('components/dashboard/DashboardContent.tsx');
        expect(page.match(/className="mini-job"/g)).toHaveLength(2);
        for (const cls of ['mini-job-icon', 'mini-job-text', 'mini-job-title', 'mini-job-dot', 'mini-job-side']) expect(page, cls).toContain(`className="${cls}"`);
        const phone = phoneBlockAfter(page, '.dash-view-all:hover');
        expect(phone).toMatch(/\.mini-job \{ flex-wrap: wrap;/);
        expect(phone).toMatch(/\.mini-job-text \{ flex: 1 1 100% !important; \}/);
        expect(phone).toMatch(/\.mini-job-side \{ width: 100%; flex-direction: row !important;/);
    });

    it.each(['Licenses', 'Certifications', 'Education', 'WorkExperience', 'References'])('settings, %s: a row\'s buttons stand under its words', (name) => {
        expect(readCode(`components/settings/${name}Section.tsx`)).toContain('<div className="row-actions" style={{');
        const rules = innerRules(css);
        expect(rules.find((r) => r.selector === '.row-actions')?.body).toMatch(/flex-wrap: wrap;/);
        expect(rules.find((r) => r.selector === '.row-actions > :first-child')?.body).toMatch(/flex: 1 1 100% !important;/);
    });

    it('an employer\'s applicants: the words take the card, and the job filter stops at the screen\'s edge', () => {
        const tab = readCode('components/employer/ApplicantsTab.tsx');
        for (const cls of ['appl-filters', 'appl-who', 'appl-notes', 'appl-side']) expect(tab, cls).toContain(`className="${cls}"`);
        const phone = phoneBlockAfter(tab, '.app-card:hover');
        expect(phone).toMatch(/\.appl-filters > select \{ min-width: 0; max-width: 100%; \}/);
        expect(phone).toMatch(/\.appl-who \{ flex: 1 1 100% !important; \}/);
        expect(phone).toMatch(/\.appl-side \{ flex: 1 1 100%;/);
        expect(phone).toMatch(/\.appl-notes > input \{ flex: 1 1 100% !important; min-width: 0; \}/);
    });

    it('an employer\'s job analytics: a job\'s name over its figures, then its next step and its actions a line each', () => {
        const page = readCode('app/employer/analytics/EmployerAnalyticsClient.tsx');
        expect(page).toContain('<table className="phone-split phone-split-4" style={{');
        // The name, the three figures the rule sets in a row, then the next
        // step and the actions the redesign (2026-12-17) added after them.
        const heads = page.slice(page.indexOf('<thead>'), page.indexOf('</thead>'));
        expect([...heads.matchAll(/<th\b[^>]*>([^<]*)<\/th>/g)].map((m) => m[1])).toEqual(['Job', 'Views', 'Clicks', 'CTR', 'Next step', 'Actions']);
        const rules = innerRules(css);
        expect(rules.find((r) => r.selector === '.phone-split-4 tr')?.body).toMatch(/grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);/);
        // A sentence and two links do not fit a quarter of a phone: each takes
        // a line of its own under the figures, and their heads stay off.
        expect(rules.find((r) => r.selector === '.phone-split-4 tr > :nth-child(n+5)')?.body).toMatch(/grid-column: 1 \/ -1;/);
        expect(rules.find((r) => r.selector === '.phone-split-4 thead tr > :nth-child(n+5)')?.body).toMatch(/display: none;/);
    });

    it('the talent pool\'s credits row wraps, its button label whole; the plan tile shows its words', () => {
        expect(readCode('components/employer/CandidateSearchClient.tsx')).toContain('<div className="phone-wrap" style={{');
        expect(readCode('app/employer/analytics/EmployerAnalyticsClient.tsx')).toContain('<div className="phone-wrap" style={{');
        expect(readCode('components/employer/UsageWidget.tsx')).toContain('<div className="usage-tiles" style={{');
        const rules = innerRules(css);
        expect(rules.find((r) => r.selector === '.phone-wrap')?.body).toMatch(/flex-wrap: wrap;/);
        expect(rules.find((r) => r.selector === '.phone-wrap > button')?.body).toMatch(/white-space: nowrap;/);
        expect(rules.find((r) => r.selector === '.usage-tiles p')?.body).toMatch(/white-space: normal !important;/);
    });
});

describe('a grid that fills its box', () => {
    it('never asks for a column wider than a 320 pixel screen leaves it', () => {
        const offenders: string[] = [];
        for (const [file, code] of CODE) {
            // The admin panel has its own phone layout and test (tests/regressions/admin-phone.test.ts).
            if (/^(app|components)\/admin\//.test(file)) continue;
            for (const m of code.matchAll(/repeat\(auto-fi(?:t|ll), ?minmax\((\d+)px/g)) {
                if (Number(m[1]) > 280) offenders.push(`${file}: ${m[0]}`);
            }
        }
        expect(offenders).toEqual([]);
    });
});

describe('the install banner on a phone', () => {
    const banner = readCode('components/PWAInstallBanner.tsx');

    it('sits above the bottom bar at its measured height, opaque, below the cookie banner and the push prompt', () => {
        expect(banner).toContain('`calc(var(${BOTTOM_NAV_HEIGHT_VAR}, ${BOTTOM_NAV_FALLBACK_HEIGHT}) + 8px)`');
        expect(banner).not.toMatch(/\btop-0\b|backdropFilter/);
        expect(banner).toContain("backgroundColor: '#FFFFFF'");
        // The overlay order: consent 9990, the push prompt 9988, this 9985.
        expect(banner).toContain('z-[9985]');
        expect(readCode('components/CookieConsent.tsx')).toContain('z-[9990]');
        expect(readCode('components/PushNotificationPrompt.tsx')).toContain('zIndex: 9988');
        expect(banner).toContain("useOverlaySlot('pwa', show && !holdsBottomStrip(pathname))");
    });

    it.each([
        ['/jobs/nurse-practitioner-acme-clinic-00000000-0000-4000-8000-000000000001', true],
        ['/jobs/edit/some-token', true],
        ['/post-job/preview', true],
        ['/messages', true],
        ['/messages/thread', true],
        ['/', false],
        ['/jobs', false],
        ['/jobs/remote', false],
        ['/jobs/state/texas', false],
        ['/post-job', false],
        ['/messages-help', false],
        [null, false],
    ])('%s holds the strip above the bottom bar: %s', (pathname, expected) => {
        expect(holdsBottomStrip(pathname)).toBe(expected);
    });
});
