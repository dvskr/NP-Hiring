import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Check, X } from 'lucide-react';
import { brand } from '@/config/brand';
import Breadcrumbs from '@/components/Breadcrumbs';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';
import { StickerAccordion, StickerHead, StickerStage, StickerStyles } from '@/components/sticker';
import GuideAction from '@/components/guides/GuideAction';
import { GUIDES_EDITORIAL_CSS } from '@/components/guides/editorial-css';
import GuideCover, { COVER_PALETTES, CoverStack } from '@/components/guides/GuideCover';
import GuidePrice from '@/components/guides/GuidePrice';
import GuideSchema from '@/components/guides/GuideSchema';
import GuideTestimonials from '@/components/guides/GuideTestimonials';
import PsychEditionsShelf, { PsychEditionsJump } from '@/components/guides/PsychEditionsShelf';
import { GUIDES_CSS } from '@/components/guides/styles';
import { stickerFill } from '@/lib/design/sticker-css';
import {
    BUNDLES,
    BUNDLE_ORDER,
    GUIDES,
    OWN_GUIDE_SLUGS,
    allProducts,
    formatPrice,
    savingsCents,
    separatePriceCents,
    totalPages,
    type Bundle,
    type BundleSlug,
    type ProductSlug,
} from '@/lib/guides/catalog';
import { guidePhase, guidePriceCopy, type GuidePriceCopy } from '@/lib/guides/phase';
import { GUIDES_STORE_OG_CARD, guideOgImageUrl } from '@/lib/guides/og';
import { storeItemListJsonLd } from '@/lib/guides/schema';
import { guidesFaqs, guidesMetaSentence, guidesStipendNote, guidesStorePills, type GuidesPill } from './guides-copy';

/**
 * /guides: the guides store. The Complete Library leads, with a pointer under
 * the pills to the psych editions; then this board's other bundles, the psych
 * editions' shelf (owner decision 2026-11-26: the sister board's six guides,
 * sold here; below the general bundles since 2026-12-17, so a reader meets
 * this board's own sets first and the hero's pointer still takes a psych
 * edition's reader straight to theirs), its single guides, a comparison
 * table that ends in a row of actions, and the FAQ.
 *
 * Every price block is guidePriceCopy(product, phase) and every action
 * follows the phase (lib/guides/phase.ts#guidePhase, read once per render):
 * the claim form while checkout is not set up, checkout once it is. No Buy
 * button renders in the free phase, where it could not work. The phase comes
 * from this deployment's Stripe settings, never the promo clock; the page
 * still re-renders hourly, so it follows the same settings the claim route
 * and checkout read.
 */
export const revalidate = 3600;

const LIBRARY = BUNDLES['complete-library'];
const PAGE_URL = `${brand.baseUrl}/guides`;

export async function generateMetadata(): Promise<Metadata> {
    const ogImage = guideOgImageUrl(GUIDES_STORE_OG_CARD);
    const title = `${brand.niche.short} Career Guides: Pay Data, Interviews and Negotiation`;
    const summary = `Six PDF guides for ${brand.niche.descriptor}s: pay data, the first year, interviews, negotiation, telehealth and starting a practice.`;
    return {
        title,
        description: `${summary} ${guidesMetaSentence(guidePhase())}`,
        openGraph: {
            title: `${brand.niche.short} Career Guides`,
            description: summary,
            url: PAGE_URL,
            images: [{ url: ogImage, width: 1200, height: 630, alt: `${brand.niche.short} career guides` }],
        },
        twitter: { card: 'summary_large_image', images: [ogImage] },
        alternates: { canonical: PAGE_URL },
    };
}

/* Each fact's drawing in the Berry family. */
const PILL_ICONS: Readonly<Record<GuidesPill['key'], BerryIconName>> = {
    pdf: 'document',
    download: 'lightning',
    account: 'inbox',
    purchase: 'wallet',
    stripe: 'shield',
};

/** The store's facts under the H1, each beside its drawing. */
function Pills({ pills }: { readonly pills: readonly GuidesPill[] }) {
    return (
        <ul className="gx-facts">
            {pills.map((pill) => (
                <li key={pill.key}>
                    <BerryIcon name={PILL_ICONS[pill.key]} size={40} /> {pill.label}
                </li>
            ))}
        </ul>
    );
}

type PriceCopies = Readonly<Record<ProductSlug, GuidePriceCopy>>;

/**
 * The library's offer card, the hero's one picture: its covers drawn at 92px
 * so the stack fits the card at the arch's width (2026-12-09: 120px, in a
 * card half the hero wide).
 */
function LibraryHero({ copy, stipendNote }: { readonly copy: GuidePriceCopy; readonly stipendNote: string | null }) {
    return (
        <article className="gd-hero" aria-labelledby="library-heading">
            <div className="gd-hero-art">
                <div className="gd-stack-lg">
                    <CoverStack guides={LIBRARY.guides} width={92} />
                </div>
            </div>
            <div className="gd-hero-copy">
                {LIBRARY.bestValue && <span className="stk-chip" style={{ background: stickerFill(1) }}>Best value</span>}
                <h2 id="library-heading" className="gd-hero-title font-heading">{LIBRARY.title}</h2>
                <p className="gd-hero-lede">
                    {LIBRARY.subtitle}, {totalPages(LIBRARY)} pages in all, for every {brand.niche.short} from final semester to practice owner.
                </p>
                <GuidePrice copy={copy} size="lg" />
                <GuideAction product={LIBRARY} copy={copy} />
                {stipendNote && <p className="gd-fine">{stipendNote}</p>}
                <Link href={`/guides/${LIBRARY.slug}`} className="stk-link" style={{ alignSelf: 'flex-start' }}>
                    See every chapter in the library <ArrowRight size={14} aria-hidden="true" />
                </Link>
            </div>
        </article>
    );
}

function BundleCard({ bundle, copy, index }: { readonly bundle: Bundle; readonly copy: GuidePriceCopy; readonly index: number }) {
    return (
        <article className="stk-card stk-static" aria-labelledby={`bundle-${bundle.slug}`} style={{ gap: '16px' }}>
            <span className="stk-chip" style={{ background: stickerFill(index) }}>{bundle.guides.length} guides</span>
            <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '4px' }}>
                <CoverStack guides={bundle.guides} width={92} />
            </div>
            <div>
                <h3 id={`bundle-${bundle.slug}`} className="stk-title font-heading" style={{ fontSize: '22px' }}>{bundle.title}</h3>
                <p className="stk-desc" style={{ fontSize: '13.5px', margin: 0 }}>{bundle.summary}</p>
            </div>
            <ul className="gd-checks">
                {bundle.guides.map((slug) => (
                    <li key={slug}>
                        <Check size={15} aria-hidden="true" />
                        {GUIDES[slug].title}
                    </li>
                ))}
            </ul>
            <div style={{ marginTop: 'auto', display: 'grid', gap: '14px' }}>
                <GuidePrice copy={copy} size="md" />
                <GuideAction product={bundle} copy={copy} variant="secondary" />
                <Link href={`/guides/${bundle.slug}`} className="stk-link" style={{ justifySelf: 'center' }}>
                    See what is inside <ArrowRight size={14} aria-hidden="true" />
                </Link>
            </div>
        </article>
    );
}

/** The single guides as a ruled shelf: cover, kind, title, line, price and pages, then the arrow. */
function SingleGuides({ copies }: { readonly copies: PriceCopies }) {
    return (
        <ul className="gx-shelf">
            {OWN_GUIDE_SLUGS.map((slug) => {
                const guide = GUIDES[slug];
                return (
                    <li key={slug}>
                        <Link href={`/guides/${slug}`} className="gx-shelf-row">
                            <div className="gd-cover-wrap"><GuideCover slug={slug} width={76} /></div>
                            <div>
                                <span className="gx-shelf-kind">{COVER_PALETTES[slug].label}</span>
                                <h3 className="gx-shelf-t font-heading">{guide.title}</h3>
                                <p className="gx-shelf-d">{guide.subtitle}</p>
                                <div className="gx-shelf-meta">
                                    <GuidePrice copy={copies[slug]} size="sm" withNote={false} />
                                    <span className="gd-meta">{guide.pages} pages</span>
                                </div>
                            </div>
                            <span className="gx-go" aria-hidden="true"><ArrowUpRight size={18} /></span>
                        </Link>
                    </li>
                );
            })}
        </ul>
    );
}

/**
 * The table's own rules. The best value column is tinted from its heading to
 * its action, the chip under its heading says what it saves, and the last
 * row's actions are drawn a size smaller than the cards', with labels that
 * may wrap, so the row never widens the 600 pixel table.
 *
 * The phone rules are for the screens that table does not fit: its 16 pixel
 * gutters and the frame each side leave it 36 less than the screen. A plain
 * string with no interpolation, as GUIDES_CSS is.
 */
const COMPARE_CSS = `
  .gd-compare .stk-table td.gd-col-best { background: rgba(184,24,95,0.06); }
  .gd-best-chip { display: block; width: fit-content; margin: 8px auto 0; background: #fff; color: var(--be-berry); }
  .gd-compare-save { display: block; margin-top: 4px; font-size: 13px; font-weight: 700; color: var(--be-ink); }
  .gd-compare .gd-compare-actions td { padding: 14px 10px 18px; vertical-align: top; }
  .gd-compare .gd-btn { min-height: 44px; padding: 8px 14px; font-size: 14px; line-height: 1.2; }
  .gd-compare .gd-btn svg { flex-shrink: 0; }
  .gd-compare-note { margin: 14px 0 0; text-align: center; }
  .gd-compare-hint { display: none; }
  @media (max-width: 635px) {
    .gd-compare-hint { display: flex; align-items: center; gap: 6px; margin: 0 0 12px; font-size: 14px; font-weight: 700; color: var(--be-berry); }
    .gd-compare .stk-table tr > th:first-child { position: sticky; left: 0; z-index: 1; width: 136px; min-width: 136px; padding-left: 14px; padding-right: 10px; background: #fff; box-shadow: inset -1px 0 0 rgba(58,22,38,0.14); }
    .gd-compare .stk-table thead tr > th:first-child { background: var(--be-blush); }
  }
`;

function PriceCell({ copy, saving = null }: { readonly copy: GuidePriceCopy; readonly saving?: string | null }) {
    return (
        <>
            {copy.price}
            {copy.listPrice && (
                <>
                    {' '}
                    <span className="gd-price-was" aria-hidden="true">{copy.listPrice}</span>
                </>
            )}
            {saving && <span className="gd-compare-save">Save {saving}</span>}
        </>
    );
}

/** The whole percent a bundle takes off its guides bought one at a time, rounded down so it never overstates. */
function savingsPercent(bundle: Bundle): number {
    const separate = separatePriceCents(bundle);
    return separate > 0 ? Math.floor((savingsCents(bundle) / separate) * 100) : 0;
}

/** A bundle column's cell class: the best value column carries its tint. */
function bundleCell(slug: BundleSlug): string {
    return BUNDLES[slug].bestValue ? 'gd-cell-center gd-col-best' : 'gd-cell-center';
}

/**
 * A bundle's action under its column. Checkout in the paid phase, the same
 * button as its card's. While the guides are free the cell links the
 * bundle's page, where its claim form is: a form per column does not fit the
 * table, and no Buy button renders in a phase where checkout cannot work.
 */
function BundleCellAction({ bundle, copy }: { readonly bundle: Bundle; readonly copy: GuidePriceCopy }) {
    const primary = Boolean(bundle.bestValue);
    if (copy.phase === 'paid') {
        return <GuideAction product={bundle} copy={copy} variant={primary ? 'primary' : 'secondary'} />;
    }
    return (
        <Link href={`/guides/${bundle.slug}`} className={primary ? 'gd-btn' : 'gd-btn gd-btn-light'}>
            {copy.cta}
        </Link>
    );
}

/**
 * Five columns do not fit a phone, so there the table scrolls sideways: a
 * line above it says so, and the guide names stay in view while the bundle
 * columns scroll under them (COMPARE_CSS).
 *
 * The best value bundle's column is tinted and its heading carries a chip;
 * in the paid phase the chip and the price row say what each bundle saves,
 * both worked out from the catalog. The last row holds each bundle's action
 * for the phase (2026-12-17), so a reader who has compared can act there.
 */
function ComparisonTable({ copies, stipendNote }: { readonly copies: PriceCopies; readonly stipendNote: string | null }) {
    return (
        <>
        <style>{COMPARE_CSS}</style>
        <p className="gd-compare-hint">
            Swipe the table sideways to see every bundle <ArrowRight size={15} aria-hidden="true" />
        </p>
        {/* Positioned, so the words the cells keep for screen readers (absolute, .sr-only) are clipped with the
            columns they sit in instead of being placed past the edge of the screen. */}
        <div className="stk-table-wrap gd-compare" style={{ position: 'relative' }}>
            <table className="stk-table" style={{ minWidth: '600px' }}>
                <caption>Which guides each bundle includes</caption>
                <thead>
                    <tr>
                        <th scope="col">Guide</th>
                        <th scope="col" className="gd-cell-center">On its own</th>
                        {BUNDLE_ORDER.map((slug) => {
                            const bundle = BUNDLES[slug];
                            return (
                                <th key={slug} scope="col" className={bundleCell(slug)}>
                                    {bundle.title}
                                    {bundle.bestValue && (
                                        <span className="stk-chip gd-best-chip">
                                            {copies[slug].phase === 'paid' ? `Best value: save ${savingsPercent(bundle)}%` : 'Best value'}
                                        </span>
                                    )}
                                </th>
                            );
                        })}
                    </tr>
                </thead>
                <tbody>
                    {OWN_GUIDE_SLUGS.map((slug) => (
                        <tr key={slug}>
                            <th scope="row">
                                <Link href={`/guides/${slug}`}>{GUIDES[slug].title}</Link>
                            </th>
                            <td className="gd-cell-center"><PriceCell copy={copies[slug]} /></td>
                            {BUNDLE_ORDER.map((bundle) => (
                                <td key={bundle} className={bundleCell(bundle)}>
                                    {BUNDLES[bundle].guides.includes(slug) ? (
                                        <>
                                            <Check size={18} className="gd-table-mark" aria-hidden="true" />
                                            <span className="sr-only">Included</span>
                                        </>
                                    ) : (
                                        <>
                                            {/* A small cross in muted plum: the pale dot it replaced all but vanished on white. */}
                                            <X size={16} className="gd-table-none" aria-hidden="true" />
                                            <span className="sr-only">Not included</span>
                                        </>
                                    )}
                                </td>
                            ))}
                        </tr>
                    ))}
                    <tr>
                        <th scope="row">Bundle price</th>
                        <td className="gd-cell-center" />
                        {BUNDLE_ORDER.map((slug) => (
                            <td key={slug} className={bundleCell(slug)} style={{ fontWeight: 700, color: 'var(--be-berry)' }}>
                                <PriceCell
                                    copy={copies[slug]}
                                    saving={copies[slug].phase === 'paid' ? formatPrice(savingsCents(BUNDLES[slug])) : null}
                                />
                            </td>
                        ))}
                    </tr>
                    <tr className="gd-compare-actions">
                        <th scope="row">Get a bundle</th>
                        <td className="gd-cell-center" />
                        {BUNDLE_ORDER.map((slug) => (
                            <td key={slug} className={bundleCell(slug)}>
                                <BundleCellAction bundle={BUNDLES[slug]} copy={copies[slug]} />
                            </td>
                        ))}
                    </tr>
                </tbody>
            </table>
        </div>
        {stipendNote && <p className="gd-fine gd-compare-note">{stipendNote}</p>}
        </>
    );
}

export default function GuidesStorePage() {
    // One phase read per render: every price block, action, pill and answer switches together.
    const phase = guidePhase();
    const copies = Object.fromEntries(allProducts().map((product) => [product.slug, guidePriceCopy(product, phase)])) as PriceCopies;
    const pills = guidesStorePills(phase);
    const faqs = guidesFaqs(phase);
    const stipendNote = guidesStipendNote(phase);

    return (
        <>
            <StickerStyles />
            <style>{GUIDES_CSS}</style>
            <style>{GUIDES_EDITORIAL_CSS}</style>
            <GuideSchema data={storeItemListJsonLd()} />

            <div className="pseo-crumb-band">
                <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Career Guides' }]} />
            </div>

            {/* The hero: the words and the facts at the left, the library's offer card at the right. */}
            <StickerStage variant="grid" className="gx-hero" aria-labelledby="guides-heading">
                <div className="gx-hero-in">
                    <div className="gx-hero-words">
                        {/* No eyebrow above the page's H1 (owner rule, Berry Editorial). */}
                        <StickerHead
                            title={<>Practical guides for every stage of an {brand.niche.short} <em>career</em></>}
                            id="guides-heading"
                            headingLevel={1}
                            lede={`Six PDF guides for ${brand.niche.descriptor}s in every specialty: pay data, your first year, interviews, negotiation, telehealth rules and a practice launch toolkit.`}
                        />
                        <Pills pills={pills} />
                        <PsychEditionsJump />
                    </div>
                    <LibraryHero copy={copies[LIBRARY.slug]} stipendNote={stipendNote} />
                </div>
            </StickerStage>

            <StickerStage variant="peach" aria-labelledby="bundles-heading">
                <StickerHead eyebrow="Bundles" title={<>Pick the <em>set</em> for where you are</>} id="bundles-heading" />
                <div className="stk-grid stk-cols-2">
                    {BUNDLE_ORDER.filter((slug) => slug !== LIBRARY.slug).map((slug, index) => (
                        <BundleCard key={slug} bundle={BUNDLES[slug]} copy={copies[slug]} index={index} />
                    ))}
                </div>
            </StickerStage>

            {/* Below this board's own bundles (2026-12-17); the hero's pointer still jumps here. */}
            <PsychEditionsShelf copies={copies} />

            <StickerStage variant="mint" aria-labelledby="singles-heading">
                <StickerHead eyebrow="Single guides" title={<>Or pick <em>one</em> guide</>} id="singles-heading" />
                <SingleGuides copies={copies} />
            </StickerStage>

            <StickerStage variant="cream" aria-labelledby="compare-heading">
                <StickerHead eyebrow="Compare" title={<>What each bundle <em>includes</em></>} id="compare-heading" />
                <ComparisonTable copies={copies} stipendNote={stipendNote} />
            </StickerStage>

            {/* Buyers' own words (lib/guides/testimonials.ts). Renders nothing while that list is empty. */}
            <GuideTestimonials />

            <StickerStage variant="blush" aria-labelledby="faq-heading" maxWidth={820}>
                <StickerHead eyebrow="Questions" title={<>Common <em>questions</em></>} id="faq-heading" />
                <StickerAccordion items={faqs.map(({ question, answer }) => ({ question, answer }))} />
            </StickerStage>
        </>
    );
}
