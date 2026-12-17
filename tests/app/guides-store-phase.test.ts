/**
 * The guides store follows guidePhase() (lib/guides/phase.ts), read from the
 * deployment's Stripe settings, never from the promo clock (owner decision
 * 2026-11-26).
 *
 * Free phase (the Stripe key or the webhook secret missing, as in NP
 * Production today): every product is free to claim. Each price block reads
 * "Free" beside its struck catalog price, with no end date; the action is the
 * claim form; no Buy button renders, because none could work; the Product
 * JSON-LD offers price 0.
 *
 * Paid phase (both set): each block reads the catalog price, the action is
 * checkout (with the add-on checkbox where it applies), the copy says all
 * sales are final, nothing offers a free claim, and the JSON-LD carries the
 * catalog price.
 *
 * In both phases the psych editions (the sister board's guides, sold here)
 * follow the same phase as this board's own, the sister board is credited
 * once on /guides, and every dollar amount comes from the catalog. The phase
 * is set through the environment the pages read, as in production.
 *
 * This board's own six guides render a preview page (lib/guides/previews)
 * whose figures quote the guide; the dollar check reads its price blocks
 * with that copy set aside, and tests/app/guide-preview-page.test.ts pins the
 * preview pages themselves, in both phases.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { brand } from '@/config/brand';
import { config } from '@/lib/config';
import {
    ADD_ON,
    BUNDLES,
    BUNDLE_ORDER,
    GUIDES,
    OWN_GUIDE_SLUGS,
    PSYCH_BUNDLE_ORDER,
    allProducts,
    formatPrice,
    savingsCents,
    separatePriceCents,
    type Product,
} from '@/lib/guides/catalog';
import { isSelfCanonical } from '@/lib/guides/canonical';
import { guidePriceCopy, type GuidePhase } from '@/lib/guides/phase';
import { GUIDE_PREVIEWS } from '@/lib/guides/previews';
import GuideAction, { addOnOffer } from '@/components/guides/GuideAction';
import GuidePrice from '@/components/guides/GuidePrice';
import * as storePage from '@/app/guides/page';
import * as productPage from '@/app/guides/[slug]/page';
import { guidesStipendNote } from '@/app/guides/guides-copy';
import { guidePurchaseEmailContent } from '@/lib/guides/email';

const AFTER_PROMO = new Date(Date.parse(config.promoEndsAt) + 60 * 60 * 1000);
const PHASES: readonly GuidePhase[] = ['free', 'paid'];

const ROOT = process.cwd();
const read = (rel: string): string => fs.readFileSync(path.join(ROOT, rel), 'utf8');

/** Put this deployment in `phase` through the two Stripe values the pages read. */
function setPhase(phase: GuidePhase): void {
    vi.stubEnv('STRIPE_SECRET_KEY', phase === 'paid' ? 'sk_test_x' : '');
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', phase === 'paid' ? 'whsec_x' : '');
}

afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
});

/** What a visitor reads: the text, without scripts, styles or tags. */
const textOf = (html: string): string =>
    html
        .replace(/<script[\s\S]*?<\/script>/g, ' ')
        .replace(/<style[\s\S]*?<\/style>/g, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&#x27;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/\s+/g, ' ')
        .trim();

/** Every JSON-LD block in rendered markup, parsed. */
const jsonLdBlocks = (html: string): Array<Record<string, unknown>> =>
    [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]) as Record<string, unknown>);

const renderStore = (): string => renderToStaticMarkup(storePage.default() as ReactElement);

async function renderProduct(slug: string): Promise<string> {
    const element = await productPage.default({ params: Promise.resolve({ slug }) });
    return renderToStaticMarkup(element as ReactElement);
}

/** Every "$N" amount in a text. */
const dollarAmounts = (text: string): string[] => [...text.matchAll(/\$\d+(?:\.\d{2})?/g)].map((m) => m[0]);

/**
 * A preview page's markup without the copy that quotes its guide
 * (components/guides/GuidePreviewPage.tsx): the intro under the H1 and the
 * excerpt, contents, figures, audience and FAQ bands. What is left is the
 * page's own chrome and its price blocks. A page without a preview is
 * returned whole.
 */
const withoutPreviewCopy = (html: string): string =>
    html
        .replace(/<p class="gd-intro">[\s\S]*?<\/p>/, ' ')
        .replace(/<section\b[^>]*aria-labelledby="guide-(?:excerpt|contents|figures|audience|faq)-heading"[^>]*>[\s\S]*?<\/section>/g, ' ');

/** Every bundle in the store: this board's own, then the psych editions' library. */
const ALL_BUNDLES = [...BUNDLE_ORDER, ...PSYCH_BUNDLE_ORDER];

/** Catalog prices, plus the two figures guidePriceCopy derives from them for a bundle: its guides bought one at a time, and what it saves. */
const CATALOG_PRICES = new Set([
    ...allProducts().map((product: Product) => formatPrice(product.priceCents)),
    ...ALL_BUNDLES.flatMap((slug) => [formatPrice(separatePriceCents(BUNDLES[slug])), formatPrice(savingsCents(BUNDLES[slug]))]),
]);

/** Words that offer a guide at no cost. */
const FREE_OFFER = /Free for a limited time|Get them free|Get it free|free to claim|claimed at no cost|\bFree\b/;

describe('the price block and the action follow the phase', () => {
    it('free: "Free", the struck catalog price, no end date, and the claim form with no Buy button', () => {
        const product = GUIDES['interview-prep-pack'];
        const copy = guidePriceCopy(product, 'free');
        const price = renderToStaticMarkup(createElement(GuidePrice, { copy }));
        expect(price).toContain('>Free<');
        expect(price).toContain(`>${formatPrice(product.priceCents)}<`);
        expect(price).toContain(`Free for a limited time, then ${formatPrice(product.priceCents)}`);
        expect(price).not.toContain(config.promoEndsLabel);

        const action = renderToStaticMarkup(createElement(GuideAction, { product, copy }));
        expect(action).toContain('type="email"');
        expect(action).toContain('Get it free');
        expect(action).not.toContain('Buy for');
    });

    it('paid: the catalog price only, and checkout with the add-on', () => {
        const product = GUIDES['interview-prep-pack'];
        const copy = guidePriceCopy(product, 'paid');
        expect(textOf(renderToStaticMarkup(createElement(GuidePrice, { copy })))).toBe(formatPrice(product.priceCents));

        const action = renderToStaticMarkup(createElement(GuideAction, { product, copy, addOn: addOnOffer(product) }));
        expect(action).toContain(`Buy for ${formatPrice(product.priceCents)}`);
        expect(action).toContain(`Add the <strong>${GUIDES[ADD_ON.guide].title}</strong> for ${formatPrice(ADD_ON.priceCents)}`);
        expect(action).not.toContain('type="email"');
        expect(action).not.toMatch(/\bfree\b/i);
    });

    it('names the struck price for a screen reader when a row of cards leaves the note out', () => {
        const bundle = BUNDLES['career-bundle'];
        const free = renderToStaticMarkup(createElement(GuidePrice, { copy: guidePriceCopy(bundle, 'free'), withNote: false }));
        expect(textOf(free)).toBe(`Free Regular price: ${formatPrice(bundle.priceCents)}`);
        const paid = renderToStaticMarkup(createElement(GuidePrice, { copy: guidePriceCopy(bundle, 'paid'), withNote: false }));
        expect(textOf(paid)).toBe(`${formatPrice(bundle.priceCents)} Bought one at a time: ${formatPrice(separatePriceCents(bundle))}`);
    });

    it('takes the add-on total from guidePriceCopy, and offers no add-on with a product that has the report', () => {
        const product = GUIDES['telehealth-playbook'];
        expect(addOnOffer(product)?.ctaWithAddOn).toBe(`Buy for ${formatPrice(product.priceCents + ADD_ON.priceCents)}`);
        expect(addOnOffer(GUIDES['compensation-report'])).toBeNull();
        expect(addOnOffer(BUNDLES['career-bundle'])).toBeNull();
    });

    it('the claim form and the buy button post a product slug to their routes, never an amount', () => {
        const claim = read('components/guides/ClaimForm.tsx');
        expect(claim).toContain("fetch('/api/guides/claim'");
        const buy = read('components/guides/BuyButton.tsx');
        expect(buy).toContain("fetch('/api/guides/checkout'");
        expect(claim.match(/JSON\.stringify\(\{[^}]*\}\)/g)).toEqual(['JSON.stringify({ product, email: address, newsletter })']);
        expect(buy.match(/JSON\.stringify\(\{[^}]*\}\)/g)).toEqual(['JSON.stringify({ product, addOn: addOnChosen })']);
    });
});

describe('/guides', () => {
    it('re-renders hourly, so it follows the settings the claim route and checkout read', () => {
        expect(storePage.revalidate).toBe(3600);
    });

    it('free: every product can be claimed, no Buy button, and no end date anywhere', () => {
        setPhase('free');
        const html = renderStore();
        const text = textOf(html);
        expect(text).toContain(guidePriceCopy(BUNDLES['complete-library'], 'free').note);
        expect(text).toContain(guidePriceCopy(BUNDLES['career-bundle'], 'free').note);
        expect(text).toContain(guidePriceCopy(BUNDLES['psych-library'], 'free').note);
        // A claim form for every bundle: this board's three and the psych library.
        expect(html.match(/type="email"/g)?.length).toBe(ALL_BUNDLES.length);
        expect(text).toContain('Get them free');
        expect(text).not.toContain('Buy for');
        expect(text).not.toContain('One-time purchase');
        expect(text).not.toContain('All sales are final');
        expect(text).not.toContain(config.promoEndsLabel);
    });

    it('free: still so after the posting promo ends, while checkout is not set up', () => {
        setPhase('free');
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(AFTER_PROMO);
        const text = textOf(renderStore());
        expect(text).toContain('Get them free');
        expect(text).not.toContain('Buy for');
    });

    it('paid: catalog prices, checkout on every bundle, all sales final, and no free offer, even while the posting promo runs', () => {
        setPhase('paid');
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date('2026-11-26T12:00:00.000Z'));
        const html = renderStore();
        const text = textOf(html);
        for (const slug of ALL_BUNDLES) {
            expect(text).toContain(`Buy for ${formatPrice(BUNDLES[slug].priceCents)}`);
        }
        expect(html).not.toContain('type="email"');
        expect(text).not.toMatch(FREE_OFFER);
        expect(text).toContain('One-time purchase');
        expect(text).toContain('Secure checkout by Stripe');
        expect(text).toContain('All sales are final');
    });

    it.each(PHASES)('%s: every dollar amount on the page is a catalog price', (phase) => {
        setPhase(phase);
        const amounts = dollarAmounts(textOf(renderStore()));
        expect(amounts.length).toBeGreaterThan(0);
        expect(amounts.filter((amount) => !CATALOG_PRICES.has(amount))).toEqual([]);
    });

    it.each(PHASES)('%s: links every product page, lists the self canonical ones in its ItemList JSON-LD, and credits the sister board once', (phase) => {
        setPhase(phase);
        const html = renderStore();
        for (const product of allProducts()) expect(html, product.slug).toContain(`href="/guides/${product.slug}"`);
        const list = jsonLdBlocks(html).find((block) => block['@type'] === 'ItemList') as { itemListElement: Array<{ url: string }> };
        const listed = allProducts().filter(isSelfCanonical);
        expect(listed.map((product) => product.edition)).not.toContain('psych');
        expect(list.itemListElement.map((item) => item.url)).toEqual(listed.map((product) => `${brand.baseUrl}/guides/${product.slug}`));
        expect(html.match(/data-sister-board/g)).toHaveLength(1);
    });

    /** The comparison table's markup, and one row of it by its row heading. */
    const compareTable = (html: string): string => /<table class="stk-table"[\s\S]*?<\/table>/.exec(html)?.[0] ?? '';
    const tableRow = (table: string, heading: string): string =>
        (table.match(/<tr[\s\S]*?<\/tr>/g) ?? []).find((row) => row.includes(`<th scope="row">${heading}</th>`)) ?? '';

    it('paid: the table marks the library as best value with its saving from the catalog, and each bundle\'s price says what it saves', () => {
        setPhase('paid');
        const table = compareTable(renderStore());
        const library = BUNDLES['complete-library'];
        const percent = Math.floor((savingsCents(library) / separatePriceCents(library)) * 100);
        expect(percent).toBeGreaterThan(0);
        // One chip, in the library's column heading, on the tinted column.
        expect(table.match(/gd-best-chip/g)).toHaveLength(1);
        expect(table).toContain(`<th scope="col" class="gd-cell-center gd-col-best">${library.title}<span class="stk-chip gd-best-chip">Best value: save ${percent}%</span></th>`);
        // The tint runs down the one column: a cell per guide row, the price row and the action row.
        expect(table.match(/<td class="gd-cell-center gd-col-best"/g)).toHaveLength(OWN_GUIDE_SLUGS.length + 2);
        const prices = textOf(tableRow(table, 'Bundle price'));
        for (const slug of BUNDLE_ORDER) {
            expect(prices, slug).toContain(`${formatPrice(BUNDLES[slug].priceCents)} ${formatPrice(separatePriceCents(BUNDLES[slug]))} Save ${formatPrice(savingsCents(BUNDLES[slug]))}`);
        }
    });

    it('paid: the table ends in a row with each bundle\'s Buy button, the library\'s the filled one', () => {
        setPhase('paid');
        const table = compareTable(renderStore());
        const actions = tableRow(table, 'Get a bundle');
        expect(actions).not.toBe('');
        expect(table.indexOf('>Get a bundle<')).toBeGreaterThan(table.indexOf('>Bundle price<'));
        expect(actions.match(/<button /g)).toHaveLength(BUNDLE_ORDER.length);
        expect(textOf(actions)).toBe(`Get a bundle ${BUNDLE_ORDER.map((slug) => `Buy for ${formatPrice(BUNDLES[slug].priceCents)}`).join(' ')}`);
        expect(actions.match(/class="gd-btn"/g)).toHaveLength(1);
        expect(actions.match(/class="gd-btn gd-btn-light"/g)).toHaveLength(BUNDLE_ORDER.length - 1);
        expect(actions).toMatch(/<td class="gd-cell-center gd-col-best"><div class="gd-action"><button type="button" class="gd-btn">/);
        expect(actions).not.toContain('type="email"');
    });

    it('free: the table\'s last row links each bundle\'s page with the free label, with no Buy button, no form and no saving', () => {
        setPhase('free');
        const table = compareTable(renderStore());
        const actions = tableRow(table, 'Get a bundle');
        expect(actions).not.toContain('<button');
        expect(actions).not.toContain('<form');
        expect(actions).not.toContain('type="email"');
        for (const slug of BUNDLE_ORDER) expect(actions, slug).toContain(`href="/guides/${slug}"`);
        expect(textOf(actions)).toBe(`Get a bundle ${BUNDLE_ORDER.map(() => 'Get them free').join(' ')}`);
        // Nothing is sold in this phase, so the chip names no saving and the price row adds none.
        expect(table).toContain('<span class="stk-chip gd-best-chip">Best value</span>');
        expect(textOf(table)).not.toMatch(/\bSave\b|save \d/);
        expect(textOf(table)).not.toContain('Buy for');
    });

    it('states the phase in its metadata', async () => {
        setPhase('free');
        const free = await storePage.generateMetadata();
        expect(free.description).toContain('Free to claim for a limited time.');
        expect(free.description).not.toContain(config.promoEndsLabel);
        setPhase('paid');
        const paid = await storePage.generateMetadata();
        expect(paid.description).toContain('All sales are final.');
        expect(paid.description).not.toMatch(/\bfree\b/i);
        expect(paid.alternates?.canonical).toMatch(/\/guides$/);
    });
});

describe('the stipend note near the buy buttons', () => {
    const NOTE = guidesStipendNote('paid') ?? '';

    it('says only what a buyer gets: the order email lists the guides, and it promises no credit, receipt or price', () => {
        expect(guidesStipendNote('free')).toBeNull();
        expect(NOTE).toBe('Using a CME or professional development stipend? Your order email lists each guide you bought. The guides carry no CME credit, so check what your employer covers.');
        // The paid order email backs the one promise: it lists each guide's title, and prints no amount.
        const email = guidePurchaseEmailContent({ source: 'stripe', productSlug: 'career-bundle', guideSlugs: [...BUNDLES['career-bundle'].guides], accessToken: 'token' });
        for (const slug of BUNDLES['career-bundle'].guides) expect(email.html, slug).toContain(GUIDES[slug].title);
        expect(textOf(email.html)).not.toMatch(/\$\d/);
        expect(NOTE).not.toMatch(/receipt|invoice|itemi[sz]ed|accredit|contact hours|\$/i);
        expect(NOTE.match(/CME credit/g)).toHaveLength(1);
        expect(NOTE).toContain('no CME credit');
    });

    it('paid: /guides prints it under the library\'s button and under the comparison table', () => {
        setPhase('paid');
        const html = renderStore();
        expect(html.split(NOTE).length - 1).toBe(2);
        const hero = html.slice(html.indexOf('id="library-heading"'), html.indexOf('id="bundles-heading"'));
        expect(hero.indexOf(NOTE)).toBeGreaterThan(hero.indexOf(`Buy for ${formatPrice(BUNDLES['complete-library'].priceCents)}`));
        expect(html).toContain(`</table></div><p class="gd-fine gd-compare-note">${NOTE}</p>`);
    });

    it('paid: every guide and bundle page prints it after its fine print', async () => {
        setPhase('paid');
        for (const product of allProducts()) {
            const html = await renderProduct(product.slug);
            expect(html, product.slug).toContain(`All sales are final.</p><p class="gd-fine">${NOTE}</p>`);
        }
    });

    it('free: nothing is paid, so no page prints it', async () => {
        setPhase('free');
        // A guide's own preview may speak of a stipend as a benefit to negotiate; the note is what must be absent.
        const opening = NOTE.slice(0, NOTE.indexOf('?') + 1);
        expect(opening).toBe('Using a CME or professional development stipend?');
        expect(renderStore()).not.toContain(opening);
        for (const product of allProducts()) expect(await renderProduct(product.slug), product.slug).not.toContain(opening);
    });
});

describe('/guides/[slug]', () => {
    it('builds one static page per product, re-renders hourly, and 404s anything else', () => {
        expect(productPage.revalidate).toBe(3600);
        expect(productPage.dynamicParams).toBe(false);
        expect(productPage.generateStaticParams()).toEqual(allProducts().map((product) => ({ slug: product.slug })));
    });

    it('free: the claim form, no add-on, no Buy button, no checkout copy', async () => {
        setPhase('free');
        const product = GUIDES['interview-prep-pack'];
        const html = await renderProduct(product.slug);
        const text = textOf(html);
        expect(text).toContain(guidePriceCopy(product, 'free').note);
        expect(text).toContain('Get it free');
        expect(html).toContain('type="email"');
        expect(text).not.toContain('Add the');
        expect(text).not.toContain('Buy for');
        expect(text).not.toContain('All sales are final');
    });

    it('paid: checkout, the add-on checkbox where it applies, and all sales final', async () => {
        setPhase('paid');
        const guide = GUIDES['interview-prep-pack'];
        const page = textOf(await renderProduct(guide.slug));
        expect(page).toContain(`Buy for ${formatPrice(guide.priceCents)}`);
        expect(page).toContain(`Add the ${GUIDES[ADD_ON.guide].title} for ${formatPrice(ADD_ON.priceCents)}`);
        expect(page).toContain('All sales are final');
        expect(page).toContain('Pay once, keep it');
        expect(page).not.toMatch(FREE_OFFER);

        const report = textOf(await renderProduct('compensation-report'));
        expect(report).toContain(`Buy for ${formatPrice(GUIDES['compensation-report'].priceCents)}`);
        expect(report).not.toContain('Add the');

        const bundle = textOf(await renderProduct('career-bundle'));
        expect(bundle).toContain(`Buy for ${formatPrice(BUNDLES['career-bundle'].priceCents)}`);
        expect(bundle).toContain(`Save ${formatPrice(savingsCents(BUNDLES['career-bundle']))}`);
        expect(bundle).not.toContain('Add the');
    });

    it.each(PHASES)('%s: the Product JSON-LD offers what the page offers', async (phase) => {
        setPhase(phase);
        for (const product of allProducts()) {
            const data = jsonLdBlocks(await renderProduct(product.slug)).find((block) => block['@type'] === 'Product') as {
                name: string;
                sku: string;
                url: string;
                offers: { '@type': string; price: string; priceCurrency: string; availability: string };
            };
            expect(data, product.slug).toBeDefined();
            expect(data.name).toBe(product.title);
            expect(data.sku).toBe(product.slug);
            expect(data.url).toBe(`${brand.baseUrl}/guides/${product.slug}`);
            expect(data.offers).toMatchObject({ '@type': 'Offer', priceCurrency: 'USD', availability: 'https://schema.org/InStock' });
            // Free to claim, or the price the page prints and the checkout charges.
            expect(data.offers.price, `${phase} ${product.slug}`).toBe(phase === 'free' ? '0.00' : (product.priceCents / 100).toFixed(2));
        }
    });

    it('lists every chapter of a guide, the guides of a bundle, and the bundles that hold a guide', async () => {
        // This board's own guides list the full contents of their preview
        // (lib/guides/previews); a guide without preview copy, such as a psych
        // edition, lists the catalog's chapters.
        const guide = textOf(await renderProduct('launch-your-practice'));
        for (const entry of GUIDE_PREVIEWS['launch-your-practice'].toc) expect(guide).toContain(entry.title);
        expect(guide).toContain(BUNDLES['practice-owner-bundle'].title);
        expect(guide).toContain(BUNDLES['complete-library'].title);
        expect(guide).not.toContain(BUNDLES['career-bundle'].title);

        const edition = textOf(await renderProduct('psych-launch-your-practice'));
        for (const chapter of GUIDES['psych-launch-your-practice'].contents) expect(edition).toContain(chapter);

        const bundle = await renderProduct('practice-owner-bundle');
        for (const slug of BUNDLES['practice-owner-bundle'].guides) expect(bundle).toContain(`href="/guides/${slug}"`);
    });

    it.each(PHASES)('%s: every dollar amount is a catalog price, or the add-on and its total', async (phase) => {
        setPhase(phase);
        const allowed = new Set([
            ...CATALOG_PRICES,
            formatPrice(ADD_ON.priceCents),
            ...allProducts().map((product) => formatPrice(product.priceCents + ADD_ON.priceCents)),
        ]);
        for (const product of allProducts()) {
            // A preview page's intro, excerpt, contents, figures, audience and
            // FAQ quote the guide's own figures (wages, fees); none of them is
            // a price, and tests/app/guide-preview-page.test.ts holds that copy
            // to no catalog price. Every other dollar amount is a price block.
            const amounts = dollarAmounts(textOf(withoutPreviewCopy(await renderProduct(product.slug))));
            expect(amounts.filter((amount) => !allowed.has(amount)), product.slug).toEqual([]);
        }
    });

    it('a preview page still prints its price blocks with the catalog price', async () => {
        setPhase('paid');
        const page = textOf(withoutPreviewCopy(await renderProduct('compensation-report')));
        expect(dollarAmounts(page)).toContain(formatPrice(GUIDES['compensation-report'].priceCents));
    });

    it('states the phase in its metadata and never a price on the share card', async () => {
        setPhase('free');
        const free = await productPage.generateMetadata({ params: Promise.resolve({ slug: 'career-bundle' }) });
        expect(free.description).toContain('Free to claim for a limited time.');
        setPhase('paid');
        const paid = await productPage.generateMetadata({ params: Promise.resolve({ slug: 'career-bundle' }) });
        expect(paid.description).toContain('All sales are final.');
        const images = JSON.stringify(paid.openGraph?.images ?? []);
        expect(decodeURIComponent(images)).not.toMatch(/\$\d|\bfree\b/i);
        expect(await productPage.generateMetadata({ params: Promise.resolve({ slug: 'nope' }) })).toEqual({});
    });

    it('a preview page carries its own description in both phases, with no phase sentence', async () => {
        for (const phase of PHASES) {
            setPhase(phase);
            const metadata = await productPage.generateMetadata({ params: Promise.resolve({ slug: 'negotiate-like-an-np' }) });
            expect(metadata.description).toBe(GUIDE_PREVIEWS['negotiate-like-an-np'].seo.description);
            expect(String(metadata.description)).not.toMatch(/Free to claim|All sales are final|\$\d/);
        }
    });
});

describe('guides copy: no dashes, in either phase', () => {
    const DASHES = /[–—]/;
    const SPACED_HYPHEN = /(?:^|\s)-(?:\s|$)/;

    it.each(PHASES)('%s: the store and every product page', async (phase) => {
        setPhase(phase);
        const pages = [textOf(renderStore()), ...(await Promise.all(allProducts().map(async (product) => textOf(await renderProduct(product.slug)))))];
        for (const text of pages) {
            expect(text.match(DASHES)?.[0], text.slice(0, 80)).toBeUndefined();
            expect(SPACED_HYPHEN.test(text), text.slice(0, 80)).toBe(false);
        }
    });

    it('no source file of the store or its components carries a dash', () => {
        const files = [
            'app/guides/page.tsx',
            'app/guides/guides-copy.ts',
            'app/guides/[slug]/page.tsx',
            'app/guides/success/page.tsx',
            'app/guides/success/layout.tsx',
            'app/guides/library/page.tsx',
            'app/guides/library/[token]/route.ts',
            'components/guides/BuyButton.tsx',
            'components/guides/ClaimForm.tsx',
            'components/guides/GuideAction.tsx',
            'components/guides/GuideCover.tsx',
            'components/guides/GuidePrice.tsx',
            'components/guides/GuidePromo.tsx',
            'components/guides/GuideSchema.tsx',
            'components/guides/PsychEditionsShelf.tsx',
            'components/guides/PsychGuidesCard.tsx',
            'components/guides/styles.ts',
            'components/guides/GuidePreviewPage.tsx',
            'components/guides/GuideExcerpt.tsx',
            'components/guides/GuideFaq.tsx',
            'components/guides/GuideKeyFigures.tsx',
            'components/guides/GuideMention.tsx',
            'components/guides/GuideToc.tsx',
            'components/guides/LinkedText.tsx',
            'components/guides/ProductBlocks.tsx',
            'components/guides/preview-styles.ts',
            'config/psych-editions.ts',
            'lib/guides/blog-guide.ts',
            'lib/guides/canonical.ts',
            'lib/guides/catalog.ts',
            'lib/guides/excerpt.ts',
            'lib/guides/job-guide.ts',
            'lib/guides/og.ts',
            'lib/guides/phase.ts',
            'lib/guides/schema.ts',
            ...fs.readdirSync(path.join(ROOT, 'lib/guides/previews')).map((file) => `lib/guides/previews/${file}`),
        ];
        const found = files.filter((file) => DASHES.test(read(file)));
        expect(found).toEqual([]);
    });
});
