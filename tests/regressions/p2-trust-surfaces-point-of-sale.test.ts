/**
 * Regression guards for content audit P2 #16 — employer trust at the point
 * of sale.
 *
 * Before this change an employer could complete the whole wizard, click a
 * button labelled "Looks Good — Post Job", and first learn the price on
 * Stripe's hosted page. The checkout step mentioned no refund posture and
 * carried no social proof, and the /for-employers comparison table asserted
 * things the product does not do ("No Unqualified Applicants") and things
 * about competitors that are simply false (that neither offers a free post).
 *
 * These guards pin:
 *   1. the price is disclosed on /post-job/preview, before checkout, and the
 *      primary button says what clicking it will do;
 *   2. the refund language everywhere matches Terms §8 — since 2026-10-25
 *      "all sales are final" (owner decision), with only a refund the law
 *      requires and a corrected billing error as exceptions — and is never
 *      upgraded to a money-back guarantee or a refund window;
 *   3. checkout carries the policy plus consent-gated social proof that
 *      renders nothing when nothing is approved;
 *   4. /for-employers discloses the pricing terms (launch-promo end date and
 *      the 2027 ladder) from config tokens, never typed-in numbers;
 *   5. the comparison table keeps its honesty guarantees.
 *
 * The typed-price guards are built from lib/config (PRICE_LITERAL below), so
 * they ban whatever the ladder charges today: a list typed into this file
 * banned $199 / $299 / $399 and would have let a hard-coded $249 or $349
 * through after the 2027 re-price.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { brand } from '@/config/brand';
import { config as pricingConfig } from '@/lib/config';
import { employerComparisonRows } from '@/lib/employer-comparison';
import { NP_ELIGIBLE_PROFESSION_CLASSES } from '@/lib/profession-classifier';
import { REFUND_ANSWER } from '@/lib/pricing-copy';
import { COMPARISON_WORDS } from '@/components/employer/marketing/copy';
import { forEmployersCopy } from '@/app/for-employers/for-employers-copy';

/** Both sides of the launch-promo switch (backlog 2.1): /for-employers copy is built per render. */
const DURING_PROMO = new Date('2026-12-31T12:00:00.000Z');
const LADDER_START = new Date(pricingConfig.promoEndsAt);

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

/**
 * Strip block and line comments. The "must NOT contain" assertions below run
 * against this, because the source comments deliberately quote the banned
 * strings when explaining why they were removed — a doc comment naming the
 * claim it deleted must not trip the guard that keeps it deleted.
 */
const code = (src: string) =>
    src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/**
 * The retired Employer plan's monthly price. Config no longer holds it (the
 * plan code went in phase 4 of the 2027 re-price), and no point of sale may
 * print it either.
 */
const RETIRED_PLAN_PRICE = 399;

/**
 * Every dollar figure config prices something at: the two post prices, the
 * two renewal prices and the 5-post pack, plus the retired plan's price. A
 * typed literal of any of them goes stale the day config changes. The pack
 * price is matched as digits and as copy prints it ($1,245).
 */
const CONFIG_PRICES = [...new Set([
    pricingConfig.introPrice,
    pricingConfig.postingPrice,
    pricingConfig.renewalPrice,
    pricingConfig.proRenewalPrice,
    pricingConfig.packPrice,
    RETIRED_PLAN_PRICE,
])];
const PRICE_SPELLINGS = [...new Set(CONFIG_PRICES.flatMap((price) => [String(price), pricingConfig.formatDollars(price).slice(1)]))];
const PRICE_LITERAL = new RegExp(`\\$(?:${PRICE_SPELLINGS.join('|')})(?!\\d|,\\d)`);

/** The refund posture Terms §8 states since 2026-10-25, and the wording it replaced. */
const ALL_SALES_FINAL = /All sales are final/;
const RETIRED_REFUND_POSTURE = /generally non-refundable|within 7 days|7 days of purchase|case\s*by\s*case|case-by-case|sole discretion/i;

describe('P2 #16: the typed-price guard follows config', () => {
    it('catches a typed literal of every price config holds, the new ladder and the pack included', () => {
        for (const price of [pricingConfig.introPrice, pricingConfig.postingPrice, pricingConfig.renewalPrice, pricingConfig.proRenewalPrice, pricingConfig.packPrice]) {
            expect(PRICE_LITERAL.test(`only $${price} today`), String(price)).toBe(true);
            expect(PRICE_LITERAL.test(`only ${pricingConfig.formatDollars(price)}, today`), pricingConfig.formatDollars(price)).toBe(true);
        }
        // A config token in a template is not a literal.
        expect(PRICE_LITERAL.test('only $${config.postingPrice} today')).toBe(false);
        // A larger figure that starts with a price is not one.
        expect(PRICE_LITERAL.test(`$${pricingConfig.postingPrice},000`)).toBe(false);
    });
});

const preview = read('app/post-job/preview/page.tsx');
const checkoutLayout = read('app/post-job/checkout/layout.tsx');
const employers = read('app/for-employers/page.tsx');
const terms = read('app/terms/page.tsx');
const featuredTestimonials = read('components/FeaturedTestimonials.tsx');
// Live review item 8c (WP-5): the comparison table moved to a SHARED module
// consumed by BOTH /for-employers and /pricing, because /pricing carried a
// stale pre-audit fork of it. The table-honesty guards below now read the
// module; the page-level guards still read the pages.
const comparison = read('lib/employer-comparison.ts');
const pricing = read('app/pricing/page.tsx');
// The Berry Editorial redesign (2026-12-16) draws /for-employers in parts: the
// hero and its receipt in ./hero.tsx, the package ledger and its rate cell in
// ./package.tsx, and the comparison table both pages render, over the rows of
// the shared module above, in one shared component.
const employerHero = read('app/for-employers/hero.tsx');
const employerPackage = read('app/for-employers/package.tsx');
const comparisonTable = read('components/employer/marketing/BerryComparisonAndBuy.tsx');

/** WCAG 2.x sRGB relative-luminance contrast, so colour claims are computed. */
const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
function luminance(hex: string): number {
    const n = parseInt(hex.slice(1), 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => channel(v / 255));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
    const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
}

const previewCode = code(preview);
const checkoutLayoutCode = code(checkoutLayout);
const employersCode = code(employers);
const comparisonCode = code(comparison);
const pricingCode = code(pricing);
const employerHeroCode = code(employerHero);
const employerPackageCode = code(employerPackage);
const comparisonTableCode = code(comparisonTable);

describe('P2 #16 — the price is visible before checkout', () => {
    it('derives the paid/free decision from the quota API, not a guess', () => {
        expect(preview).toContain('const quotaKnown = quotaStatus?.eligible === true');
        expect(preview).toContain('const willBePaid = quotaKnown && quotaStatus?.willBeFree === false');
    });

    it('renders the price from the quote, falling back to lib/config, never a hardcoded literal', () => {
        // 2026-09-12 ladder: the amount is the quote's rung (intro vs pro);
        // config.postingPrice is only the fallback for a pre-ladder payload.
        expect(preview).toContain('`$${paidPrice}`');
        expect(preview).toContain(': config.postingPrice;');
        expect(preview).toContain('`$${config.introPrice} today, the intro price for your first post`');
        // No typed-in dollar amount in the preview page's actual markup.
        expect(previewCode).not.toMatch(PRICE_LITERAL);
    });

    it('shows nothing rather than a wrong price while quota status is unknown', () => {
        // priceLabel is null until the API answers — the JSX is gated on it.
        expect(preview).toContain('{priceLabel && (');
        expect(preview).toContain('{priceCaption && (');
    });

    it('labels the primary button with the action it actually performs', () => {
        expect(preview).toContain('const primaryCtaLabel = willBePaid');
        expect(preview).toContain('`Continue to Payment: $${paidPrice}`');
        expect(preview).toContain("'Looks Good, Post Job'");
        expect(preview).toContain('{primaryCtaLabel}');
    });

    it('states the real refund posture next to the price, not a guarantee', () => {
        expect(preview).toMatch(ALL_SALES_FINAL);
        expect(previewCode).not.toMatch(RETIRED_REFUND_POSTURE);
        expect(previewCode).not.toMatch(/money[- ]back guarantee/i);
        expect(previewCode).not.toMatch(/full refund/i);
    });
});

describe('P2 #16 — checkout carries the policy and real social proof', () => {
    it('adds the trust rail as a server layout so the client page is untouched', () => {
        expect(checkoutLayout).not.toContain("'use client'");
        expect(checkoutLayout).toContain('export default function CheckoutLayout');
        expect(checkoutLayout).toContain('{children}');
    });

    it('states that all sales are final, with the two exceptions, and links the governing Terms section', () => {
        expect(checkoutLayout).toMatch(ALL_SALES_FINAL);
        expect(checkoutLayout).toContain('where the law requires it');
        expect(checkoutLayout).toContain('a billing error');
        expect(checkoutLayout).toContain('href="/terms"');
        expect(checkoutLayoutCode).not.toMatch(RETIRED_REFUND_POSTURE);
        expect(checkoutLayoutCode).not.toMatch(/money[- ]back guarantee/i);
    });

    it('keeps that promise consistent with what the Terms actually say', () => {
        // If Terms §8 ever offers a refund window again, this fails and
        // forces the point-of-sale copy to be updated in the same change.
        const refundPolicy = terms.slice(terms.indexOf('id="refund-policy"'), terms.indexOf('id="candidate-data"'));
        expect(refundPolicy).toMatch(ALL_SALES_FINAL);
        expect(refundPolicy).not.toMatch(RETIRED_REFUND_POSTURE);
    });

    it('renders price and package figures from lib/config', () => {
        expect(checkoutLayout).toContain('config.introPrice');
        expect(checkoutLayout).toContain('config.postingPrice');
        expect(checkoutLayout).toContain('config.durationDays');
        expect(checkoutLayout).toContain('config.limits.candidateUnlocksPerPosting');
        expect(checkoutLayoutCode).not.toMatch(PRICE_LITERAL);
    });

    it('pitches no Employer plan beside a per-post checkout (the plan is retired)', () => {
        expect(checkoutLayoutCode).not.toMatch(/Employer plan|\/month/i);
        expect(checkoutLayout).not.toContain('config.planPrice');
        expect(checkoutLayout).not.toContain('config.planSlots');
    });

    it('uses the consent-gated testimonial component for social proof', () => {
        expect(checkoutLayout).toContain("import FeaturedTestimonials from '@/components/FeaturedTestimonials'");
        expect(checkoutLayout).toContain('<FeaturedTestimonials variant="compact" />');
        // No hand-written quote, logo wall, or customer-count claim.
        expect(checkoutLayoutCode).not.toMatch(/&ldquo;|&rdquo;/);
        expect(checkoutLayoutCode).not.toMatch(/\b\d{2,3},?\d*\+\s*(employers|companies|teams)/i);
    });
});

/**
 * The trust rail this package added to checkout renders on the BARE page
 * background: the aside paints nothing, and app/post-job/checkout/page.tsx
 * renders no wrapper background, so both it and the compact testimonial panel
 * inherit the body ground from app/globals.css. That ground was #F5F0EB when
 * this guard was written and is the lighter Berry Editorial cream #FFF8F2
 * since 2026-12-07. The ratios below still use #F5F0EB: it is the darker of
 * the two, so a colour that clears AA there clears it on the body as well.
 *
 * That surface is what makes #6B7280 a failure. It clears AA on white
 * (4.833:1) and fails on #F5F0EB (4.269:1), which is exactly how it survived
 * review — and why the assertion has to name the surface rather than the
 * token. The three trust PAGES were moved to a darker token for this reason
 * and their guard computes it, but its page list did not reach these two
 * files, so the failure shipped inside the same package that fixed it.
 */
describe('P2 #16 — the point-of-sale trust copy clears AA on the surface it lands on', () => {
    const AA_NORMAL_TEXT = 4.5;
    const CHECKOUT_SURFACE = '#F5F0EB';
    const BODY_GROUND = '#FFF8F2';
    const POS_FILES: [string, string][] = [
        ['app/post-job/checkout/layout.tsx', checkoutLayout],
        ['components/FeaturedTestimonials.tsx', featuredTestimonials],
    ];

    it('confirms the surface these two files actually paint text on', () => {
        // If any of these three premises changes, every ratio below is being
        // computed against the wrong background and must be redone.
        expect(read('app/globals.css')).toMatch(/body\s*\{[^}]*background-color:\s*#FFF8F2/i);
        // The bound stays strict only while the body is the lighter ground.
        expect(contrast('#6B7280', BODY_GROUND)).toBeGreaterThan(contrast('#6B7280', CHECKOUT_SURFACE));
        const rail = checkoutLayout.slice(checkoutLayout.indexOf('<aside'), checkoutLayout.indexOf('</h2>'));
        expect(rail).not.toContain('background');
        expect(code(read('app/post-job/checkout/page.tsx'))).not.toContain('#F5F0EB');
    });

    it('uses no muted token that fails AA on that surface', () => {
        // Pin the premise, not just the outcome: this is a failure BECAUSE of
        // where it renders, and it would not be one on a white card.
        expect(contrast('#6B7280', CHECKOUT_SURFACE)).toBeLessThan(AA_NORMAL_TEXT);
        expect(contrast('#6B7280', '#FFFFFF')).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
        for (const [name, src] of POS_FILES) {
            expect(code(src), `${name} still uses #6B7280 for text`).not.toContain("color: '#6B7280'");
        }
    });

    it('declares a MUTED_TEXT token in each that clears AA on both surfaces', () => {
        for (const [name, src] of POS_FILES) {
            const match = src.match(/const MUTED_TEXT = '(#[0-9A-Fa-f]{6})'/);
            expect(match, `${name} declares MUTED_TEXT`).not.toBeNull();
            for (const bg of [CHECKOUT_SURFACE, '#FFFFFF']) {
                expect(
                    contrast(match![1], bg),
                    `${name}: ${match![1]} on ${bg}`,
                ).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
            }
        }
    });

    it('holds every literal text colour in both files to AA on that surface', () => {
        // A ratchet, not a spot check: any hex added to a `color:` in these
        // files must clear the bar. Matches only `color: '#…'`, so the star
        // icons' conditional fill (`color: i <= rating ? …`) is excluded — it
        // is decorative and sits behind an aria-label on the wrapper.
        let checked = 0;
        for (const [name, src] of POS_FILES) {
            for (const [, hex] of code(src).matchAll(/\bcolor: '(#[0-9A-Fa-f]{6})'/g)) {
                expect(
                    contrast(hex, CHECKOUT_SURFACE),
                    `${name}: ${hex} on ${CHECKOUT_SURFACE}`,
                ).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
                checked++;
            }
        }
        expect(checked).toBeGreaterThan(4);
    });
});

describe('P2 #16 — /for-employers discloses the pricing terms', () => {
    it('states the launch-promo end date and the 2027 ladder from config wherever a price is sold', () => {
        // 2026-09-12 pricing change: every post is free through
        // config.promoEndsLabel, then the intro / featured ladder (the
        // Employer plan beside it was retired on 2026-10-24). The old "one
        // free post, shorter duration" disclosure is gone because the
        // concept is: every post now runs config.durationDays.
        // Backlog 2.1: the page prints these from forEmployersCopy(now), so
        // the disclosure is pinned on the builder in both phases: the promo
        // with its end date and the dated ladder while it runs, the plain
        // price list once it has ended.
        const promo = forEmployersCopy(DURING_PROMO);
        const pack = `or buy ${pricingConfig.packPosts} posts for ${pricingConfig.formatDollars(pricingConfig.packPrice)}`;
        expect(promo.headline).toBe(`Free through ${pricingConfig.promoEndsLabel}`);
        expect(promo.receiptStamp).toBe(promo.headline);
        expect(promo.ladder).toBe(
            `From ${pricingConfig.ladderStartsLabel}: your first post is $${pricingConfig.introPrice}, every post after that is $${pricingConfig.postingPrice}, ${pack}.`,
        );
        const ladder = forEmployersCopy(LADDER_START);
        expect(ladder.ladder).toBe(
            `Your first post is $${pricingConfig.introPrice}, every post after that is $${pricingConfig.postingPrice}, ${pack}.`,
        );
        expect(ladder.receiptTotal).toBe(`From $${pricingConfig.introPrice}`);
        // The receipt and the pricing card print that sentence, and the
        // receipt says how long every post runs. Since the 2026-12-16 redesign
        // the page hands both to the parts that draw them: the hero's receipt
        // and the package ledger's rate cell, which states no price of its own.
        expect(employers).toContain('{copy.ladder} Every post runs {config.durationDays} days.');
        expect(employers).toMatch(/<EmployerHero\b[\s\S]*?\bterms=\{<>\{copy\.ladder\} Every post runs \{config\.durationDays\} days\.<\/>\}/);
        expect(employerHero).toContain('{terms}');
        expect(employers).toMatch(/<FullPackageBento[^>]*\bladder=\{copy\.ladder\}/);
        expect(employerPackage).toMatch(/\{ladder\}\s*<\/p>/);
        expect(employerPackage).toContain('ladder: string;');
        for (const src of [employerHeroCode, employerPackageCode]) expect(src).not.toContain('$${');
        const builderCode = code(read('app/for-employers/for-employers-copy.ts'));
        for (const src of [employersCode, builderCode, employerHeroCode, employerPackageCode]) {
            expect(src).not.toContain('One free post per organization');
            expect(src).not.toMatch(/first post (is )?free/i);
            expect(src).not.toMatch(PRICE_LITERAL);
        }
    });

    it('no longer hardcodes the listing duration in the bento headline', () => {
        expect(employersCode).not.toContain('>60-Day Listing<');
        // The ledger's listing cell, in ./package.tsx since the redesign.
        expect(employerPackage).toContain('title={`${config.durationDays}-day listing`}');
        expect(employerPackageCode).not.toMatch(new RegExp(`\\b${pricingConfig.durationDays}-day listing`, 'i'));
    });

    it('drops the unverifiable "double the industry standard" claim', () => {
        expect(employersCode).not.toMatch(/[Dd]ouble the industry standard/);
    });

    it('states the real refund policy in the FAQ (which also feeds the JSON-LD)', () => {
        // The shared all-sales-final answer (lib/pricing-copy.ts), Terms §8 in plain words.
        expect(employers).toContain('a: `${REFUND_ANSWER} Hiring for several roles at once? Email us at ${brand.email.support}.`');
        expect(REFUND_ANSWER).toMatch(ALL_SALES_FINAL);
        expect(employersCode).not.toMatch(RETIRED_REFUND_POSTURE);
    });
});

describe('P2 #16 — the comparison table is honest', () => {
    it('both pages consume the ONE audited module — no local fork can drift', () => {
        for (const [name, src] of [['for-employers', employers], ['pricing', pricing]] as const) {
            expect(src, name).toContain("from '@/lib/employer-comparison'");
            expect(code(src), name).not.toMatch(/const comparisonRows(?::|\s*=\s*\[)/);
        }
    });

    it('drops the unenforceable "No Unqualified Applicants" guarantee', () => {
        for (const src of [employersCode, pricingCode, comparisonCode]) {
            expect(src).not.toContain('No Unqualified Applicants');
        }
    });

    it('claims screened inventory, which we can verify, rather than audience composition', () => {
        for (const src of [employersCode, pricingCode, comparisonCode]) {
            expect(src).not.toContain('100% ${brand.niche.medium} Audience');
        }
        // Live review item 8a: even "-Only Job Inventory" was an absolute the
        // inventory falsified — the row is now a screening commitment.
        expect(comparison).toContain('${brand.niche.medium}-Focused Job Inventory');
        expect(comparison).toContain('Listings are screened and removed when flagged out of scope');
    });

    it('stops asserting that competitors have no free posting option', () => {
        const rows = comparison.slice(comparison.indexOf('const INVENTORY_ROW'));
        // 2026-09-12: the row is the dated launch promo ("Free Posting Through
        // <config.promoEndsLabel>"), not "First Post Free" — and the competitor
        // cells stay 'partial' because both offer limited free listings.
        const freeRow = rows.split('\n').find((l) => l.includes('Free Posting Through ${config.promoEndsLabel}'));
        expect(freeRow).toBeDefined();
        expect(freeRow).toContain("indeed: 'partial'");
        expect(freeRow).toContain("linkedin: 'partial'");
        expect(freeRow).toContain('Every post is free during our launch period; others offer limited free listings');
        expect(comparisonCode).not.toContain('First Post Free');
    });

    it('states the 2027 ladder and the 5-post pack from config tokens in the flat-pricing row', () => {
        const rows = comparison.slice(comparison.indexOf('const INVENTORY_ROW'));
        const flatRow = rows.split('\n').find((l) => l.includes('Flat Per-Post Pricing, No Bidding'));
        expect(flatRow).toBeDefined();
        expect(flatRow).toContain('From ${config.ladderStartsLabel}: $${config.introPrice} first post, $${config.postingPrice} after, or ${config.packPosts} posts for ${config.formatDollars(config.packPrice)}. Others bill per click or per day');
        const durationRow = rows.split('\n').find((l) => l.includes('-Day Listing Duration'));
        expect(durationRow).toContain('Every post runs ${config.durationDays} days. Competitor durations vary by plan');
        expect(comparisonCode).not.toMatch(PRICE_LITERAL);
        // The retired Employer plan is no row and no note any more.
        expect(comparisonCode).not.toMatch(/config\.plan(?:Price|Slots)|\/month|active jobs/);
    });

    it('drops the free-posting row and the ladder date once the promo has ended', () => {
        const during = employerComparisonRows(new Date('2027-01-01T09:59:59.000Z'));
        const after = employerComparisonRows(new Date(pricingConfig.promoEndsAt));
        expect(during.map((r) => r.feature)).toContain(`Free Posting Through ${pricingConfig.promoEndsLabel}`);
        expect(after.map((r) => r.feature).join('\n')).not.toMatch(/Free Posting/);
        expect(after).toHaveLength(during.length - 1);
        const flat = after.find((r) => r.feature === 'Flat Per-Post Pricing, No Bidding');
        expect(flat?.note).toBe(`$${pricingConfig.introPrice} first post, $${pricingConfig.postingPrice} after, or ${pricingConfig.packPosts} posts for ${pricingConfig.formatDollars(pricingConfig.packPrice)}. Others bill per click or per day`);
        expect(JSON.stringify(after)).not.toContain(pricingConfig.promoEndsLabel);
        expect(JSON.stringify(after)).not.toContain(pricingConfig.ladderStartsLabel);
    });

    it('marks competitor paid add-ons as limited rather than absent', () => {
        const rows = comparison.slice(comparison.indexOf('const INVENTORY_ROW'));
        for (const feature of ['Direct Candidate Messaging', 'Candidate Profile Unlocks']) {
            const row = rows.split('\n').find((l) => l.includes(feature));
            expect(row, feature).toBeDefined();
            expect(row, feature).toContain("indeed: 'partial'");
        }
    });

    it('never resurrects the fork\'s unverifiable "Others: 30 days" cell', () => {
        for (const src of [employersCode, pricingCode, comparisonCode]) {
            expect(src).not.toContain("'Others: 30 days'");
        }
    });

    it('dates and qualifies the competitor columns instead of stating them as fact', () => {
        // /for-employers renders the one shared table over this render's
        // audited rows (since the 2026-12-16 redesign), never another row set.
        expect(employers).toContain('const comparisonRows = employerComparisonRows(now);');
        expect(employers).toMatch(/<BerryComparison\b[^>]*\brows=\{comparisonRows\}/);
        expect(comparisonTableCode).not.toContain('COMPETITOR_COMPARISON_ROWS');
        expect(comparisonTableCode).toMatch(/publicly documented standard\s*offerings/);
        expect(comparisonTableCode).toMatch(/check their sites/);
        // And offers a correction route, matching the editorial-policy posture.
        expect(comparisonTableCode).toContain('brand.email.contact');
    });

    it('is screen-reader navigable: scoped headers, a name, and a text alternative in every cell', () => {
        expect(comparisonTableCode).toContain('scope="col"');
        expect(comparisonTableCode).toContain('scope="row"');
        // The table is named by its visible heading (aria-labelledby does the
        // caption's naming)...
        expect(comparisonTableCode).toMatch(/<table\b[^>]*\baria-labelledby=\{headingId\}/);
        // ...and every cell says its value in words beside a decorative icon,
        // for every reader, so a tick or a cross is never the only sign.
        expect(comparisonTableCode).toContain('<Icon size={16} strokeWidth={2.5} aria-hidden="true" />');
        expect(comparisonTableCode).toContain('<span>{COMPARISON_WORDS[word]}</span>');
        expect(Object.values(COMPARISON_WORDS)).toEqual(['Yes', 'Partial', 'No']);
    });
});

/**
 * The comparison-table cells are template literals over config tokens, so the
 * string that ships is not the string in the source. `an ${brand.niche.long}`
 * read fine in the editor and rendered "an Nurse Practitioner" on the primary
 * employer conversion page, directly under the headline row.
 *
 * These guards RENDER the cells with the real brand/config objects and check
 * the output, so a token change (NP → CRNA → PMHNP) that breaks agreement
 * fails here instead of on the live page.
 */
describe('P2 #16 — the comparison table renders as English', () => {
    const rowsBlock = comparisonCode.slice(
        comparisonCode.indexOf('const INVENTORY_ROW'),
    );

    /**
     * Evaluate a source template literal against the real config objects and
     * the shared refund sentence the evergreen FAQ prints (lib/pricing-copy.ts).
     */
    const render = (tpl: string): string =>
        new Function('brand', 'config', 'REFUND_ANSWER', `return \`${tpl}\`;`)(brand, pricingConfig, REFUND_ANSWER) as string;

    const cells: string[] = [
        ...[...rowsBlock.matchAll(/feature: `([^`]*)`/g)].map((m) => render(m[1])),
        ...[...rowsBlock.matchAll(/note: `([^`]*)`/g)].map((m) => render(m[1])),
        ...[...rowsBlock.matchAll(/feature: '([^']*)'/g)].map((m) => m[1]),
        ...[...rowsBlock.matchAll(/note: '([^']*)'/g)].map((m) => m[1]),
    ];

    /**
     * "a" vs "an" is about sound, not spelling. Initialisms take "an" when the
     * letter NAME opens with a vowel sound (an NP, an FNP, an MSN), which is
     * why a naive first-letter test is not enough.
     */
    const VOWEL_SOUND_LETTERS = 'AEFHILMNORSX';
    const startsWithVowelSound = (word: string): boolean =>
        /^[A-Z0-9]{2,}$/.test(word) ? VOWEL_SOUND_LETTERS.includes(word[0]) : /^[aeiou]/i.test(word);

    it('renders every cell (no unresolved template tokens)', () => {
        expect(cells.length).toBeGreaterThan(8);
        for (const cell of cells) {
            expect(cell, cell).not.toContain('${');
            expect(cell, cell).not.toMatch(/\bundefined\b/);
        }
    });

    it('uses the correct indefinite article for whatever the niche tokens are', () => {
        for (const cell of cells) {
            for (const [, article, word] of cell.matchAll(/\b(an?)\s+([A-Za-z][A-Za-z-]*)/g)) {
                const needsAn = startsWithVowelSound(word);
                expect(
                    article === 'an',
                    `"${article} ${word}" in cell: "${cell}"`,
                ).toBe(needsAn);
            }
        }
    });

    it('claims inventory rather than audience everywhere on the page', () => {
        // The table deleted "100% NP Audience" because we can verify what we
        // list, not who reads it. The same unverifiable claim survived in two
        // other places: the hero ("Every candidate here is a nurse
        // practitioner") and the "Who sees my job posting?" FAQ answer ("a
        // 100% NP audience"), which also feeds the FAQPage JSON-LD.
        expect(employersCode).not.toMatch(/Every candidate here is/);
        expect(employersCode).not.toMatch(/100% \$\{brand\.niche\.\w+\} audience/i);
        expect(employersCode).not.toMatch(/100% (NP|PMHNP|CRNA) audience/i);
        // Live review item 8a (WP-5): the inventory claim itself was then
        // falsified at the DB level (out-of-scope listings, items 1a–1d), so
        // the absolute became a screening commitment. The absolute may return
        // only when the WP-1 inventory-invariant test gates it.
        expect(employersCode).not.toMatch(/Every job on this board is/);
        expect(employers).toContain('This board is built exclusively for');
        expect(employers).toContain('Listings are screened and removed when');
        // The hero and the package ledger draw parts of the page since the
        // 2026-12-16 redesign; neither claims an audience or an absolute.
        for (const src of [employerHeroCode, employerPackageCode]) {
            expect(src).not.toMatch(/Every candidate here is|Every job on this board is/);
            expect(src).not.toMatch(/100% \S+ audience/i);
        }
    });

    it('states the board scope the config declares, not a narrower one', () => {
        // Replacing an unverifiable audience claim with a verifiable inventory
        // claim only helps if the inventory claim is true. "Every job on this
        // board is a nurse practitioner role" was not: config/brand.ts scopes
        // the board to every NP specialty PLUS the APRN cohort (CRNA, CNM,
        // CNS) — config/niche/relevance.ts matches those titles and
        // config/niche/credentials.ts offers them as categories. A CRNA or CNM
        // is an APRN, not an NP. The hero has to name both halves, exactly as
        // the comparison-row note and /press already do.
        expect(employersCode).not.toMatch(
            /Every job on this board is a\{' '\}\s*\{brand\.niche\.descriptor\}/,
        );
        expect(employers).toContain('{brand.niche.long} and {brand.niche.adjective} nursing roles');
        // The note it has to agree with lives in the shared module now…
        expect(comparison).toContain(
            'Built exclusively for ${brand.niche.long} and ${brand.niche.adjective} nursing roles',
        );
        // …and both halves render as distinct English, not the same word twice.
        expect(brand.niche.long.toLowerCase()).not.toBe(brand.niche.adjective.toLowerCase());
    });

    it('is held to that scope by the config the claim is measured against', () => {
        // If the APRN cohort is ever dropped from what the board matches and
        // offers, the hero could legitimately narrow again. This fails at that
        // moment and forces the re-check, instead of leaving the broader copy
        // sitting unexamined — the same failure mode that produced the
        // original over-claim.
        //
        // It did on 2026-12-01: nurse anesthetists have a board of their own
        // and left the listings. Re-checked: nurse midwives and clinical nurse
        // specialists stay, so "and advanced practice nursing roles" is still
        // what the board lists, and the hero keeps it.
        const credentials = read('config/niche/credentials.ts');
        const relevance = read('config/niche/relevance.ts');
        for (const cohort of ['(CNM)', '(CNS)']) {
            expect(credentials, `credentials still offers ${cohort}`).toContain(cohort);
        }
        expect(relevance).toContain('certified nurse-midwife');
        expect(relevance).toContain('clinical nurse specialist');
        expect(NP_ELIGIBLE_PROFESSION_CLASSES).toEqual(expect.arrayContaining(['np_eligible', 'aprn_midwife', 'aprn_cns']));
        expect(read('config/brand.ts')).toContain('plus two APRN roles (CNM, CNS)');
    });

    it('holds the FAQ answers to the same rendering standard (they feed JSON-LD)', () => {
        // Backlog 2.1: the pricing answers come from forEmployersCopy(now),
        // checked in both phases; the evergreen answers stay in the page.
        const faqBlock = employersCode.slice(
            employersCode.indexOf('const EVERGREEN_FAQS'),
            employersCode.indexOf('export default async function ForEmployersPage'),
        );
        const evergreen = [...faqBlock.matchAll(/a: `([^`]*)`/g)].map((m) => render(m[1]));
        const pricingAnswers = [DURING_PROMO, LADDER_START].flatMap((now) => forEmployersCopy(now).pricingFaqs.map((f) => f.a));
        expect(evergreen.length).toBeGreaterThan(1);
        expect(pricingAnswers.length).toBeGreaterThan(2);
        const answers = [...evergreen, ...pricingAnswers];
        for (const answer of answers) {
            expect(answer, answer).not.toContain('${');
            for (const [, article, word] of answer.matchAll(/\b(an?)\s+([A-Za-z][A-Za-z-]*)/g)) {
                expect(article === 'an', `"${article} ${word}" in FAQ answer: "${answer}"`).toBe(
                    startsWithVowelSound(word),
                );
            }
        }
    });
});
