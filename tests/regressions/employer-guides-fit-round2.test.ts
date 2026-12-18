/**
 * Fix round 2 (2026-12-08) on /faq, /for-employers, the employer resources
 * pages and three /resources guides:
 *
 *   1. E-N1, GD-N1: none of these pages ends on cream, so the footer's round
 *      top corners showed cream notches against the last band. Each page lets
 *      the footer rise 48px over its last band and pads that band by the same
 *      48px, through a class only that last band carries.
 *   2. E-N2: the /for-employers package chip left its "·" hanging at the end
 *      of the first line on a phone. The "·" now sits in the gap before the
 *      second phrase and is clipped when that phrase starts a new line.
 *   3. GD-N2, R-N4: hero figures broke inside ("27 +" / "DC", "6 to 12" /
 *      "mo", "(+" / "DC)"). A range may break before "to" and nowhere else.
 *   4. GD-N3: the how-to-hire salary drawing sat alone at the left of an
 *      empty band at 768; it stays beside the words.
 *   5. GD-N4: the outpatient template shelf ended in an empty band of blush
 *      beside the two stacked shelves; its rows share the shelf's height.
 *   6. GD-N5: the 1099 worked table squeezed its Line Item column at 1024 and
 *      768 while one "None (...)" cell held the W2 column wide.
 */
import * as vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { readCode } from '../helpers/source';

interface CssRule {
    readonly selectors: readonly string[];
    readonly body: string;
    readonly within: readonly string[];
}

/** Flat rules with the at-rules around each one (comments already blanked). */
function cssRules(css: string): CssRule[] {
    const rules: CssRule[] = [];
    const stack: string[] = [];
    let start = 0;
    for (let i = 0; i < css.length; i += 1) {
        if (css[i] === '}') {
            stack.pop();
            start = i + 1;
            continue;
        }
        if (css[i] !== '{') continue;
        const prelude = css.slice(start, i).replace(/\s+/g, ' ').trim();
        const close = css.indexOf('}', i);
        const nextOpen = css.indexOf('{', i + 1);
        if (nextOpen !== -1 && nextOpen < close) {
            stack.push(prelude);
            start = i + 1;
            continue;
        }
        rules.push({ selectors: prelude.split(',').map((s) => s.trim()), body: css.slice(i + 1, close), within: [...stack] });
        i = close;
        start = close + 1;
    }
    return rules;
}

const ruleFor = (rules: readonly CssRule[], selector: string): CssRule | undefined =>
    rules.find((r) => r.selectors.includes(selector));

/** The CSS a page keeps in a `const NAME = \`...\`;` beside READ_CSS. */
const pageCss = (src: string, name: string): string =>
    new RegExp(`const ${name} = \`([\\s\\S]*?)\`;`).exec(src)?.[1] ?? '';

/** The last <section ...> opening tag in a page's source. */
const lastSectionTag = (src: string): string => [...src.matchAll(/<section\b[^>]*>/g)].at(-1)?.[0] ?? '';

const PULL = /--site-footer-pull:\s*-48px;/;
const PAD = /padding-bottom:\s*calc\(var\(--be-band-pad-y\) \+ 48px\);/;

describe("each page's last band meets the footer", () => {
    it('/faq: the berry questions band', () => {
        const rules = cssRules(readCode('app/faq/faq.css'));
        expect(ruleFor(rules, ':root:has(.fq-ask)')?.body).toMatch(PULL);
        expect(ruleFor(rules, '.fq-band.fq-ask')?.body).toMatch(PAD);
        expect(lastSectionTag(readCode('app/faq/page.tsx'))).toContain('fq-ask');
    });

    it('/for-employers: the plum closing band, the last part the page renders', () => {
        // Since the Berry Editorial redesign (2026-12-16) the page ends on its
        // plum closing band; the footer is plum too, so cream notches showed
        // between them until the footer rose over the band.
        const rules = cssRules(readCode('app/for-employers/page-parts.css'));
        expect(ruleFor(rules, ':root:has(.fe-last)')).toMatchObject({ within: [] });
        expect(ruleFor(rules, ':root:has(.fe-last)')?.body).toMatch(PULL);
        // The band's foot is its own padding plus the same 48px.
        const system = cssRules(readCode('components/employer/marketing/berry-editorial.css'));
        const bandPad = /padding:\s*(clamp\([^)]*\))\s+0;/.exec(ruleFor(system, '.np-ed-closing-plum')?.body ?? '')?.[1];
        expect(bandPad, 'the closing band pads by a clamp').toBeDefined();
        expect(ruleFor(rules, '.fe-last > .np-ed-closing-plum')?.body).toContain(`padding-bottom: calc(${bandPad} + 48px);`);
        const page = readCode('app/for-employers/page.tsx');
        const render = page.slice(page.indexOf('export default async function ForEmployersPage'));
        const body = render.slice(0, render.search(/\r?\n\}/));
        const parts = body.match(/<[A-Z][A-Za-z]+/g) ?? [];
        expect(parts.at(-1)).toBe('<BerryClosingPost');
        // Only that band carries the class.
        expect(page.match(/\bfe-last\b/g)).toHaveLength(1);
        expect(body).toMatch(/<div className="fe-last">\s*<BerryClosingPost\b/);
        expect(page).toContain("import './page-parts.css';");
    });

    it('the employer resources pages: rs-last on the last band only', () => {
        const rules = cssRules(readCode('app/for-employers/resources/resources.css'));
        expect(ruleFor(rules, ':root:has(.rs-last)')).toMatchObject({ within: [] });
        expect(ruleFor(rules, ':root:has(.rs-last)')?.body).toMatch(PULL);
        expect(ruleFor(rules, '.rs-band.rs-last')?.body).toMatch(PAD);
        for (const page of [
            'app/for-employers/resources/page.tsx',
            'app/for-employers/resources/how-to-hire/page.tsx',
            'app/for-employers/resources/job-description-guide/page.tsx',
            'app/for-employers/resources/job-description-templates/page.tsx',
            'app/for-employers/resources/job-description-templates/[id]/page.tsx',
        ]) {
            const src = readCode(page);
            expect(src.match(/\brs-last\b/g), page).toHaveLength(1);
            expect(lastSectionTag(src), page).toMatch(/className="rs-band rs-band--[a-z]+ rs-last"/);
        }
    });

    it('every reading page (READ_CSS): the band that closes .rl-page, on screen', () => {
        const kit = readCode('app/resources/read-kit.tsx');
        expect(kit).toMatch(/export function RelatedBand[\s\S]*?return \(\s*<section className="rl-band /);
        expect(kit).toMatch(/export function BerryCta[\s\S]*?return \(\s*<section className="rl-band /);
        // One rule in the kit for every reading page; print keeps the kit's
        // compact bands, so it is for the screen only.
        const rules = cssRules(pageCss(readCode('app/resources/read-kit-css.ts'), 'READ_CSS'));
        const pull = ruleFor(rules, ':root:has(.rl-page > .rl-band:last-child)');
        const pad = ruleFor(rules, '.rl-page > .rl-band:last-child');
        expect(pull?.within).toEqual(['@media screen']);
        expect(pull?.body).toMatch(PULL);
        expect(pad?.within).toEqual(['@media screen']);
        expect(pad?.body).toMatch(PAD);
        // A BerryCta takes no element children, so nothing may open after its
        // name; a RelatedBand's children close with it.
        for (const { page, last, end } of [
            { page: 'app/resources/page.tsx', last: '<BerryCta', end: '' },
            { page: 'app/resources/what-is-a-nurse-practitioner/guide-view.tsx', last: '<BerryCta', end: '' },
            { page: 'app/resources/1099-vs-w2/page.tsx', last: '<RelatedBand', end: '</RelatedBand>' },
            { page: 'app/resources/fpa-guide/page.tsx', last: '<BerryCta', end: '' },
            { page: 'app/resources/private-practice-guide/page.tsx', last: '<RelatedBand', end: '</RelatedBand>' },
        ]) {
            const src = readCode(page);
            expect(src, page).toContain('<style>{READ_CSS}</style>');
            expect(src, page).toContain('className="rl-page"');
            // No page keeps a copy of the kit's rule.
            expect(src, page).not.toContain('--site-footer-pull');
            // Nothing opens after the closing band but the page's own end.
            const tail = src.slice(src.lastIndexOf(last));
            const after = end ? tail.slice(tail.indexOf(end)) : tail.slice(last.length);
            expect(after.match(/<[A-Za-z]/g), page).toBeNull();
        }
    });
});

describe('the /for-employers package chip (the package eyebrow since the 2026-12-16 redesign)', () => {
    const page = readCode('app/for-employers/page.tsx');
    // The package ledger, which draws the eyebrow, and the rules it loads.
    const bento = readCode('app/for-employers/package.tsx');
    const rules = cssRules(readCode('app/for-employers/package-chip.css'));

    it('sets the "·" in its own span before the second phrase, which stays whole', () => {
        expect(page).toMatch(/<FullPackageBento[^>]*\beyebrow=\{copy\.bentoEyebrow\}/);
        expect(bento).toContain('<PackageChip text={eyebrow} />');
        expect(bento).toMatch(
            /<span className="fe-chip__next">\s*<span className="fe-chip__dot"> · <\/span>\s*\{text\.slice\(at \+ 3\)\.replace\(\/ \/g, '\\u00A0'\)\}/,
        );
        // The old chip glued the "·" to the first phrase with a no-break space.
        expect(bento).not.toContain("\\u00A0· ");
        expect(bento).toContain("import './package-chip.css';");
    });

    it('clips the "·" where the second phrase starts a new line', () => {
        const box = ruleFor(rules, '.fe-chip__in')?.body ?? '';
        expect(box).toMatch(/flex-wrap:\s*wrap;/);
        expect(box).toMatch(/overflow:\s*hidden;/);
        expect(box).toMatch(/column-gap:\s*0\.85em;/);
        expect(ruleFor(rules, '.fe-chip__next')?.body).toMatch(/position:\s*relative;/);
        const dot = ruleFor(rules, '.fe-chip__dot')?.body ?? '';
        expect(dot).toMatch(/position:\s*absolute;/);
        expect(dot).toMatch(/right:\s*100%;/);
        expect(dot).toMatch(/width:\s*0\.85em;/);
    });
});

describe('hero figures break only before "to"', () => {
    const pp = readCode('app/resources/private-practice-guide/page.tsx');
    const source = /function figureText\(text: string\): string \{[\s\S]*?\r?\n\}/.exec(pp)?.[0] ?? '';
    const figureText = vm.runInNewContext(`(${source.replace(/: string/g, '').replace(/^function figureText/, 'function')})`) as (
        text: string,
    ) => string;

    it('keeps each half of a range whole and a count with "+ DC" whole', () => {
        expect(figureText('$177K to $225K')).toBe('$177K to\u00A0$225K');
        expect(figureText('6 to 12 mo')).toBe('6 to\u00A012\u00A0mo');
        expect(figureText('27 + DC')).toBe('27\u00A0+\u00A0DC');
    });

    it('renders all three private practice figures through it', () => {
        expect(pp.match(/className="rl-fig-v"/g)).toHaveLength(3);
        expect(pp.match(/className="rl-fig-v">\{figureText\(/g)).toHaveLength(3);
        expect(pp).toContain('<ul className="rl-figs pp-figs">');
        const rules = cssRules(pageCss(pp, 'PP_CSS'));
        // On a phone the pay range takes the first row; the other two share the second.
        const first = ruleFor(rules, '.pp-figs li:first-child');
        expect(first?.within).toEqual(['@media (max-width: 760px)']);
        expect(first?.body).toMatch(/grid-column:\s*1 \/ -1;/);
    });

    it('keeps "(+ DC)" whole in the FPA hero label', () => {
        expect(readCode('app/resources/fpa-guide/page.tsx')).toContain('Full Practice states (+&nbsp;DC)');
    });
});

describe('tablet layouts', () => {
    it('how-to-hire: the salary drawing stays beside the words below 1024px, never alone at the left', () => {
        const rules = cssRules(readCode('app/for-employers/resources/how-to-hire/how-to-hire.css'));
        const salary = rules.filter((r) => r.selectors.includes('.hh-salary'));
        expect(salary.find((r) => r.within.join() === '@media (max-width: 1023px)')?.body).toMatch(
            /grid-template-columns:\s*minmax\(0, 1fr\) clamp\(/,
        );
        expect(salary.find((r) => r.within.join() === '@media (max-width: 760px)')?.body).toMatch(
            /grid-template-columns:\s*minmax\(0, 1fr\);/,
        );
        const mats = rules.filter((r) => r.selectors.includes('.hh-salary__mat'));
        expect(mats.length).toBeGreaterThan(0);
        expect(mats.some((r) => /justify-self:\s*start/.test(r.body))).toBe(false);
    });

    it('templates: the outpatient shelf shares its height among its rows from 1024px', () => {
        const rules = cssRules(readCode('app/for-employers/resources/job-description-templates/templates.css'));
        const list = ruleFor(rules, '.tl-shelf--outpatient .tl-shelf__list');
        expect(list?.within).toEqual(['@media (min-width: 1024px)']);
        expect(list?.body).toMatch(/flex:\s*1 1 auto;/);
        expect(list?.body).toMatch(/grid-auto-rows:\s*1fr;/);
        const shelf = rules.find((r) => r.selectors.includes('.tl-shelf--outpatient') && r.within.length === 1);
        expect(shelf?.body).toMatch(/flex-direction:\s*column;/);
    });

    it('1099 vs W2: the worked table gives its Line Item column room from 761px to 1199px', () => {
        const src = readCode('app/resources/1099-vs-w2/page.tsx');
        expect(src).toContain('<table className="phone-split rl-table vs-worked">');
        // Every figure cell that holds words rather than a dollar figure may wrap.
        const wordCells = [...src.matchAll(/<td className="(is-num[^"]*)">([A-Za-z][^<{]*)<\/td>/g)];
        expect(wordCells.map((m) => m[2])).toEqual([
            'None (not available to employees)',
            'Employer-paid',
            'None (you are the employer)',
        ]);
        expect(wordCells.every((m) => m[1].split(' ').includes('vs-words'))).toBe(true);
        const rules = cssRules(pageCss(src, 'VS_CSS'));
        const range = ['@media (min-width: 761px) and (max-width: 1199px)'];
        expect(ruleFor(rules, '.rl-table.vs-worked .vs-words')).toMatchObject({ within: range });
        expect(ruleFor(rules, '.rl-table.vs-worked .vs-words')?.body).toMatch(/white-space:\s*normal;/);
        expect(ruleFor(rules, '.vs-worked thead th:first-child')).toMatchObject({ within: range });
        expect(ruleFor(rules, '.vs-worked thead th:first-child')?.body).toMatch(/width:\s*320px;/);
    });
});
