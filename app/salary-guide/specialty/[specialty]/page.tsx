/**
 * /salary-guide/specialty/[specialty]: by-specialty salary pages
 * (content audit P1 #7: salary queries by specialty dwarf state queries;
 * only the [state] axis existed).
 *
 * Content contract:
 *   - Config-derived content (premium band times the cited BLS median,
 *     certification, settings, FAQ) ALWAYS renders, so a specialty with
 *     zero salary-bearing inventory still serves a substantive page and
 *     needs no notFound() soft-404 gate like the [state] pages do.
 *   - CREDENTIAL TRUTH: every group noun comes from specialtyNoun or
 *     specialtyNounPlural and every mention of the cited median comes from
 *     medianSentenceParts, never `page.label + brand.niche.short`. Nurse
 *     anesthetists and nurse midwives are APRNs, not the niche role, and
 *     this template must not say otherwise in visible copy or in JSON-LD.
 *   - Live sections (board median, top-paying states, experience bands)
 *     are GATED MEDIANS (review P9 #2c/#2d): computed over the one salary
 *     pool (live postings, non-estimated, confidence of 0.8 or more, annual
 *     cadence, both bounds) in the page's role scope (NP, or the page's own
 *     APRN role for anesthesia and midwifery), through the one engine: each
 *     employer counted once, a median at BENCHMARK_MIN_EMPLOYERS or more
 *     employers. Below the tier the section is omitted, never a mean and
 *     never fabricated.
 *   - FAQPage JSON-LD and the visible accordion render from ONE array
 *     (B48), escaped with the repo's \u003c pattern.
 *
 * THIN-CONTENT PROGRAM (thin-spec-4 3B): SPEC-P1 where roles are open,
 * SPEC-P2 practice rules where those roles are, SPEC-P3 employers, SPEC-P4
 * work arrangement and experience, SPEC-P5 related guides, each rendered
 * only when its own facts clear their floor. The uncited premium table is
 * NOT extended into any new copy.
 *
 * INDEX RULE (indexing audit CQ-09, plan FB-2): the page indexes only when
 * it publishes pay it can back, a gated posted median (benchmark gate plus
 * the CQ-15 employer-share cap) or, for CRNA and CNM, the role's own cited
 * BLS OEWS median. Everything else renders `noindex, follow`. The verdict
 * comes from lib/salary-guide-specialty.ts, the module the sitemap reads,
 * and the title claims only the sections that render.
 *
 * STYLE: clay (owner decision 2026-09-20), matching the rest of the pSEO
 * family: the CLAY_GROUND page, clay cards, pink eyebrows and Lora band
 * headings. Berry Editorial (2026-12-08) gives the page its hero only: the
 * H1 and the summary sentence beside an arch that holds the specialty's
 * own lifted scene, or its icon where it has none (specialty-berry.css).
 * Every clay part below it is kept as it is.
 */
import { brand } from '@/config/brand';
import { Metadata } from 'next';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';
import { prisma } from '@/lib/prisma';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import SalaryProvenance from '@/components/SalaryProvenance';
import { keepCodesWhole } from '@/components/keep-codes';
import CategoryFAQAccordion from '@/components/CategoryFAQAccordion';
import { type CategoryTag } from '@/lib/pseo/category-tagger';
import { STATE_ELIGIBLE_CATEGORY_SLUGS } from '@/lib/pseo/taxonomy-registry';
import { stateToSlug } from '@/lib/pseo/setting-state-config';
import { canonicalBucketWhere } from '@/lib/canonical-counts';
import { formatCount, truncateOnWord } from '@/lib/display-text';
import { DESCRIPTION_MAX } from '@/lib/pseo/category-metadata';
import { getListingFactsDirect, MIX_MIN_POSTINGS_HUB, type ListingFacts } from '@/lib/pseo/listing-facts';
import {
    buildLandingStatesSentence,
    buildSpecialtyAuthoritySentence,
    buildSpecialtyCtaLine,
    buildSpecialtyDescription,
    formatK,
} from '@/lib/pseo/listing-narrative';
import {
    isSettingStateIndexable,
    MIN_JOBS_FOR_LINK_LIST_ROW,
    pseoStatsFreshnessThreshold,
    shouldRenderCategoryLanding,
} from '@/lib/pseo/render-gate';
import {
    ClayCard,
    ClayHead,
    ClayStyles,
    ClayTable,
    EmployerRoster,
    LocationSpread,
    RoleSetup,
    CLAY_BODY,
    CLAY_GROUND,
    CLAY_INK,
    CLAY_MUTED,
    clayButton,
    clayCard,
    clayChip,
    clayCta,
    clayDesc,
    clayEyebrow,
    clayFill,
    clayLink,
    clayStat,
    clayTile,
    FAQ_SCHEMA_MIN_ENTRIES,
    type LocationSpreadPlace,
} from '@/components/seo/pseo';
import {
    getRelatedSpecialtyPages,
    getSpecialtySalaryPage,
    SALARY_SPECIALTY_SLUGS,
    SpecialtySalaryPage,
} from '../specialty-config';
import {
    buildOccupationWageDescription,
    buildSpecialtyFaqs,
    buildSpecialtyHeadline,
    buildSpecialtyTitle,
    citedMedian,
    configRange,
    specialtyHeadingRole,
    formatSalary,
    hasReportedRange,
    medianSentence,
    medianSentenceParts,
    MIN_TOP_STATES,
    specialtyIndexBasis,
    specialtyNoun,
    specialtyNounPlural,
    type SpecialtyTitleClaims,
} from '../specialty-content';
// P9 #2c/#2d: every live figure runs the one salary pool
// (fetchSalaryAnalyticsRows in the page's role scope) through the one
// engine, the same pipeline as the salary-guide hub and state pages. The
// loaders and the index verdict live in one module, which the sitemap
// reads too.
import { BENCHMARK_MIN_EMPLOYERS } from '@/components/tools/benchmark-model';
import {
    getSalarySpecialtyIndexBasis,
    getSpecialtyExperienceBands,
    getSpecialtyLiveStats,
    getSpecialtyTopPayingStates,
    specialtyTagWhere,
} from '@/lib/salary-guide-specialty';
import {
    Award,
    ArrowRight,
    BarChart3,
    Briefcase,
    Building2,
    Layers,
    MapPin,
    ShieldCheck,
    Stethoscope,
    TrendingUp,
} from 'lucide-react';
import '../../salary-berry.css';
import '../specialty-berry.css';

export const revalidate = 86400; // ISR daily, mirrors /salary-guide/[state]

// OG card via the board's own /api/og edge route (P0 OG-sweep pattern).
const specialtyOgImage = (page: SpecialtySalaryPage): string =>
    `${brand.baseUrl}/api/og?title=${encodeURIComponent(`${page.shortTitle} Salary Guide`)}&type=page`;

// ─── Hero picture ───────────────────────────────────────────────────────────
// The arch holds the specialty's own lifted scene where the site has one,
// and otherwise a large icon of the site's family on the arch's mat. Each
// path is written out whole: tests/regressions/berry-pictures.test.ts reads
// the pictures a page can ask for from its source.
const SPECIALTY_SCENES: Partial<Record<string, { src: string; alt: string }>> = {
    emergency: {
        src: '/images/berry/scenes/emergency.webp',
        alt: 'Watercolour of a nurse practitioner in navy scrubs holding a clipboard beside a curtained bay and a heart monitor',
    },
    dermatology: {
        src: '/images/berry/scenes/dermatology.webp',
        alt: "Watercolour of a nurse practitioner looking at a patient's forearm through a handheld lens under a bright lamp",
    },
    anesthesia: {
        src: '/images/berry/scenes/anesthesia.webp',
        alt: 'Watercolour of a clinician in a surgical cap and scrubs smiling beside a monitor cart in an operating room',
    },
    midwifery: {
        src: '/images/berry/scenes/midwifery.webp',
        alt: 'Watercolour of a clinician in rose scrubs talking with a pregnant patient beside a rocking chair and ferns',
    },
    'women-health': {
        src: '/images/berry/scenes/women-health.webp',
        alt: 'Watercolour of a nurse practitioner in a white coat talking with a patient across a small table among plants',
    },
    'adult-gerontology': {
        src: '/images/berry/scenes/geriatric.webp',
        alt: 'Watercolour of a nurse practitioner holding the hand of an older woman in an armchair in a homely sitting room',
    },
};
const SPECIALTY_ICONS: Partial<Record<string, BerryIconName>> = {
    'family-practice': 'people',
    pediatric: 'stethoscope',
    'acute-care': 'heart-pulse',
    hospitalist: 'hospital',
};
const DEFAULT_SPECIALTY_ICON: BerryIconName = 'practitioner';

// ─── Data fetching (live DB aggregation over Job.categoryTags) ──────────────
// The gated loaders (posted median, top-paying states, experience bands)
// and the index verdict live in lib/salary-guide-specialty.ts, so the page
// and the sitemap read one pool and one gate. The two helpers below are
// COUNTS and stats rows, not pay figures.

/**
 * SPEC-P4 experience COUNTS over the canonical pool. Counts rather than
 * medians, so the section still renders for a specialty whose experience
 * buckets do not clear the publishing gate.
 */
interface ExperienceCounts { threeYears: number; fiveYears: number }

async function getExperienceCounts(slug: CategoryTag): Promise<ExperienceCounts> {
    try {
        const [threeYears, fiveYears] = await Promise.all([
            prisma.job.count({ where: canonicalBucketWhere({ AND: [specialtyTagWhere(slug), { minYearsExperience: { gte: 3 } }] }) }),
            prisma.job.count({ where: canonicalBucketWhere({ AND: [specialtyTagWhere(slug), { minYearsExperience: { gte: 5 } }] }) }),
        ]);
        return { threeYears, fiveYears };
    } catch (error) {
        console.error(`[salary-specialty] experience counts failed for "${slug}":`, error);
        return { threeYears: 0, fiveYears: 0 };
    }
}

/**
 * Fresh category-by-state stats rows for this specialty, with the index
 * verdict the aggregate-pseo cron wrote. RAW because `indexable` postdates
 * the generated Prisma client (same reason as app/admin/seo-health/page.tsx);
 * the variables are bound parameters of a tagged template.
 */
interface CategoryStateStatsRow { locationSlug: string; totalJobs: number; indexable: boolean }

async function getCategoryStateRows(slug: string): Promise<CategoryStateStatsRow[]> {
    try {
        return await prisma.$queryRaw<CategoryStateStatsRow[]>`
            SELECT "locationSlug", "totalJobs", "indexable"
            FROM "PseoStats"
            WHERE "type" = 'setting-state'
              AND "categorySlug" = ${slug}
              AND "totalJobs" >= ${MIN_JOBS_FOR_LINK_LIST_ROW}
              AND "updatedAt" >= ${pseoStatsFreshnessThreshold()}`;
    } catch (error) {
        console.error(`[salary-specialty] category-state rows failed for "${slug}":`, error);
        return [];
    }
}

/** Canonical listing facts for the specialty pool (SPEC-P1 to P4). */
function loadFacts(slug: CategoryTag): Promise<ListingFacts> {
    return getListingFactsDirect(`salary-specialty:${slug}`, specialtyTagWhere(slug));
}

// ─── Static params + metadata ───────────────────────────────────────────────

export async function generateStaticParams() {
    return SALARY_SPECIALTY_SLUGS.map((slug) => ({ specialty: slug }));
}

interface PageProps {
    params: Promise<{ specialty: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { specialty } = await params;
    const page = getSpecialtySalaryPage(specialty);
    if (!page) return { title: 'Specialty Not Found' };

    // getListingFacts and the salary loaders are cache()d, so the page
    // handler reuses these reads rather than running a second query.
    const [facts, indexBasis, topStates] = await Promise.all([
        loadFacts(page.slug),
        getSalarySpecialtyIndexBasis(page.slug),
        getSpecialtyTopPayingStates(page.slug),
    ]);
    // CQ-09: the title claims top states only when the page renders them,
    // and the page indexes only on pay it can back (the verdict the sitemap
    // reads, from lib/salary-guide-specialty.ts).
    const claims: SpecialtyTitleClaims = {
        hasPay: indexBasis !== null,
        hasTopStates: topStates.length >= MIN_TOP_STATES,
    };
    const title = buildSpecialtyTitle(page, claims);
    // SPEC-meta: the live count and the gated board median, with the
    // all-niche BLS median attached only to niche roles; a non-niche role
    // leads with its own cited occupation median.
    const description = truncateOnWord(
        buildOccupationWageDescription(page, { total: facts.total, posted: facts.benchmark })
            ?? buildSpecialtyDescription({
                role: page.role,
                total: facts.total,
                benchmark: facts.benchmark,
                isNicheRole: page.isNicheRole,
            }),
        DESCRIPTION_MAX,
    );
    const ogImage = specialtyOgImage(page);
    const url = `${brand.baseUrl}/salary-guide/specialty/${page.slug}`;

    return {
        title,
        description,
        robots: { index: indexBasis !== null, follow: true },
        alternates: { canonical: url },
        openGraph: {
            title,
            description,
            type: 'website',
            url,
            siteName: brand.name,
            images: [{ url: ogImage, width: 1200, height: 630, alt: `${page.shortTitle} salary guide` }],
        },
        twitter: { card: 'summary_large_image', title, description, images: [ogImage] },
    };
}

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Escape angle brackets so JSON-LD can't break out of its <script> tag. */
function sanitizeJson(obj: object): string {
    return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

interface BandProps {
    eyebrow: string;
    title: ReactNode;
    lede?: string;
    children: ReactNode;
}

/** One section band: eyebrow, Lora heading and the band's clay cards. */
function Band({ eyebrow, title, lede, children }: BandProps) {
    return (
        <section className="sp-band">
            <ClayHead eyebrow={eyebrow} title={title} lede={lede} />
            {children}
        </section>
    );
}

// ─── Page ───────────────────────────────────────────────────────────────────

export default async function SpecialtySalaryGuidePage({ params }: PageProps) {
    const { specialty } = await params;
    const page = getSpecialtySalaryPage(specialty);
    if (!page) notFound();

    const [live, topStates, experienceBands, facts, experienceCounts, categoryStateRows] = await Promise.all([
        getSpecialtyLiveStats(page.slug),
        getSpecialtyTopPayingStates(page.slug),
        getSpecialtyExperienceBands(page.slug),
        loadFacts(page.slug),
        getExperienceCounts(page.slug),
        getCategoryStateRows(page.slug),
    ]);

    // P9 #2d: a figure renders ONLY when the benchmark publishing gate
    // passed (BENCHMARK_MIN_EMPLOYERS or more employers over the page's
    // salary pool, each employer counted once). Below
    // it: omit, never fabricate.
    const hasLive = live.gatePassed && live.medianSalary > 0;
    const hasTopStates = topStates.length >= MIN_TOP_STATES;
    const range = configRange(page);
    // The cited national median this page leads with: the all-niche BLS
    // median on a niche page, the role's own occupation median otherwise.
    const cited = citedMedian(page);
    const claims: SpecialtyTitleClaims = { hasPay: specialtyIndexBasis(page, live) !== null, hasTopStates };
    const pageUrl = `${brand.baseUrl}/salary-guide/specialty/${page.slug}`;
    const stateEligible = STATE_ELIGIBLE_CATEGORY_SLUGS.includes(page.slug);
    // The category landing answers 404 at no job (TECH-06), so the two links to
    // it follow the same count.
    const landingRenders = shouldRenderCategoryLanding(facts.total);
    // Shared with the Article description and the FAQ so the visible
    // sentence and the structured data can never disagree about whose
    // median this is.
    const { lead: medianLead, tail: medianTail } = medianSentenceParts(page);
    const nounPlural = specialtyNounPlural(page);
    const noun = specialtyNoun(page);
    const heroScene = SPECIALTY_SCENES[page.slug];
    const heroIcon = SPECIALTY_ICONS[page.slug] ?? DEFAULT_SPECIALTY_ICON;

    // ── SPEC-P1: where roles are open ───────────────────────────────────
    // A state links its category spoke only when that page indexes, and
    // otherwise its state hub, which renders at one or more jobs.
    const indexableStates = new Set(
        categoryStateRows.filter((row) => isSettingStateIndexable(row.indexable)).map((row) => row.locationSlug),
    );
    const places: LocationSpreadPlace[] = facts.states.slice(0, 8).map((state) => {
        const slug = stateToSlug(state.name);
        const spoke = stateEligible && indexableStates.has(slug);
        return {
            name: state.name,
            count: state.count,
            link: {
                href: spoke ? `/jobs/${page.slug}/${slug}` : `/jobs/state/${slug}`,
                renders: state.count >= 1,
            },
        };
    });
    // The same builder LocationSpread renders, so the section and the FAQ
    // entry that repeats it can never disagree.
    const statesSentence = facts.total >= MIN_JOBS_FOR_LINK_LIST_ROW
        ? buildLandingStatesSentence(facts.states)
        : null;

    // ── SPEC-P2: practice rules where those roles are ───────────────────
    const authoritySentence = buildSpecialtyAuthoritySentence({ label: noun, states: facts.states });

    // ── SPEC-P4: the work-mode mix only when it clears the hub floor ────
    const workMode = facts.workMode.total >= MIX_MIN_POSTINGS_HUB ? facts.workMode : null;

    // ── SPEC-P5: sibling guides (editorial relation, no figures) ────────
    const related = getRelatedSpecialtyPages(page.slug);

    // ONE array feeds the FAQPage JSON-LD and the visible accordion. The
    // last two entries repeat only sentences that rendered above.
    const faqs = buildSpecialtyFaqs(page, live, topStates, { statesSentence, workMode });
    const ctaLine = buildSpecialtyCtaLine({ label: noun, total: facts.total });

    // Article description: the shared median sentence, then only what the
    // page renders (the labelled estimate, the gated posted median).
    const articleDescription = [
        `${page.role} salary guide.`,
        medianSentence(page),
        range && page.premium
            ? `${brand.name} estimates ${page.label.toLowerCase()} pay at ${formatSalary(range.min)} to ${formatSalary(range.max)}, an editorial estimate rather than survey data.`
            : null,
        hasLive
            ? `The median posted pay across ${formatCount(live.employers, 'employer')} that disclose pay on ${brand.name} is ${formatSalary(live.medianSalary)}.`
            : null,
    ].filter((part): part is string => part !== null).join(' ');

    // Live stat cards, only when the aggregate clears the gate.
    const statCards = [
        {
            icon: BarChart3,
            // A non-niche APRN page leads with its own occupation median,
            // never the all-niche figure that excludes the role.
            label: page.isNicheRole
                ? `All-${brand.niche.short} median (BLS)`
                : `${page.credential} median (BLS)`,
            value: cited.formatted,
            sub: cited.source,
        },
        ...(range && page.premium
            ? [{
                icon: TrendingUp,
                label: `Estimated ${page.label} range`,
                value: `${formatSalary(range.min)} to ${formatSalary(range.max)}`,
                sub: `Editorial estimate: the BLS median plus ${page.premium.minPct} to ${page.premium.maxPct}%`,
            }]
            : []),
        ...(hasLive
            ? [{
                icon: Award,
                label: `Median on ${brand.name}`,
                value: formatSalary(live.medianSalary),
                sub: `Median across ${formatCount(live.employers, 'employer')} that disclose pay, each counted once`,
            }]
            : []),
        ...(hasLive && hasReportedRange(live)
            ? [{
                icon: Briefcase,
                label: 'Reported range',
                value: `${formatSalary(live.minSalary)} to ${formatSalary(live.maxSalary)}`,
                sub: 'Lowest to highest disclosed figure in the same postings',
            }]
            : []),
    ];

    return (
        <div style={{ backgroundColor: CLAY_GROUND, minHeight: '100vh' }}>
            {/* Band layout. Deliberately a static block: a template
                interpolation inside a style block deadlocks the route
                compile under Turbopack, so every value here is literal. */}
            <style>{`
                .sp-band { max-width: 980px; margin: 0 auto; padding: 0 16px 56px; }
                .sp-grid { display: grid; gap: 20px; grid-template-columns: minmax(0, 1fr); }
                /* One to four cards fill their row (a fixed four left two
                   or three cards beside empty columns); a lone card keeps a
                   card's width. Four sit two by two below 861px, and a phone
                   keeps two columns (app/phone-layout.css widens an odd last
                   card there). */
                .sp-stats { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); }
                .sp-stats > :only-child { max-width: 300px; }
                .sp-cta-actions { display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; }
                @media (min-width: 720px) {
                    .sp-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                }
                @media (max-width: 860px) {
                    .sp-stats:has(> :nth-child(4)) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                }
                @media (max-width: 760px) {
                    .sp-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                    .sp-stats > :only-child { max-width: none; }
                }
            `}</style>
            <ClayStyles />
            <BreadcrumbSchema
                items={[
                    { name: 'Home', url: brand.baseUrl },
                    { name: 'Salary Guide', url: `${brand.baseUrl}/salary-guide` },
                    { name: 'Specialties', url: `${brand.baseUrl}/salary-guide/specialty` },
                    { name: page.label, url: pageUrl },
                ]}
            />
            {/* FAQPage, from the same faqs array as the accordion below */}
            {faqs.length >= FAQ_SCHEMA_MIN_ENTRIES && (
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: sanitizeJson({
                        '@context': 'https://schema.org',
                        '@type': 'FAQPage',
                        mainEntity: faqs.map((faq) => ({
                            '@type': 'Question',
                            name: faq.q,
                            acceptedAnswer: { '@type': 'Answer', text: faq.a },
                        })),
                    }) }}
                />
            )}
            {/* Article. Dates deliberately omitted: live sections regenerate
                daily and there is no editorial publish date, so stamping a
                modified date of now would fabricate freshness (B54
                principle, same as the salary-guide state pages). Mirrors the
                visible hero: the premium range is labelled an editorial
                estimate (it is the median times a published premium, not an
                observation), a non-niche APRN page cites its own occupation
                median, and the headline names only sections that render. */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: sanitizeJson({
                    '@context': 'https://schema.org',
                    '@type': 'Article',
                    headline: buildSpecialtyHeadline(page, claims),
                    description: articleDescription,
                    author: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name, url: brand.baseUrl },
                    publisher: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name, logo: { '@type': 'ImageObject', url: `${brand.baseUrl}/logo.png` } },
                    mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl },
                    image: specialtyOgImage(page),
                    url: pageUrl,
                }) }}
            />
            {/* Speakable: the salary summary plus every FAQ answer */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: sanitizeJson({
                    '@context': 'https://schema.org',
                    '@type': 'WebPage',
                    name: `${page.shortTitle} Salary Guide`,
                    speakable: {
                        '@type': 'SpeakableSpecification',
                        cssSelector: ['#specialty-salary-summary', '.faq-answer'],
                    },
                    url: pageUrl,
                }) }}
            />

            {/* Hero (Berry Editorial): words left; at the right an arch on a
                leaf tint mat with the specialty's own scene (or its icon),
                a blush round with the salary icon, a berry dot and a leaf.
                No eyebrow above the H1. */}
            <section className="spx-hero">
                <div className="slr-inner spx-hero-grid">
                    <div className="spx-hero-words">
                        <h1 className="slr-h1 spx-h1-role">
                            {specialtyHeadingRole(page)} Salary
                        </h1>

                        <p id="specialty-salary-summary" data-speakable="true" className="spx-lead">
                            {page.blurb} {medianLead}
                            <strong>{cited.formatted}</strong>
                            {medianTail}
                            {range && page.premium && (
                                <>
                                    {' '}
                                    This guide estimates {page.label.toLowerCase()} pay at{' '}
                                    <strong>{formatSalary(range.min)} to {formatSalary(range.max)}</strong>
                                    {`, an editorial premium of ${page.premium.minPct} to ${page.premium.maxPct}% over that median rather than survey data`}.
                                </>
                            )}
                        </p>
                    </div>
                    <div className="spx-wall">
                        <div className="spx-arch">
                            {heroScene ? (
                                // A square scene covering the tall arch is drawn as
                                // wide as the wall is tall, so it asks for the
                                // wall's width (specialty-berry.css), not the arch's.
                                <Image
                                    src={heroScene.src}
                                    alt={heroScene.alt}
                                    fill
                                    priority
                                    sizes="(max-width: 440px) calc(100vw - 32px), (max-width: 760px) 400px, (max-width: 1023px) 480px, 400px"
                                />
                            ) : (
                                <BerryIcon name={heroIcon} size={120} />
                            )}
                        </div>
                        <span className="spx-round"><BerryIcon name="salary-benchmark" size={96} /></span>
                        <span className="spx-dot" />
                        <span className="spx-leaf" />
                    </div>
                </div>
            </section>

            {/* Headline figures (clay, as they are) */}
            <section className="sp-band spx-after-hero">
                <div className="sp-stats">
                    {statCards.map(({ icon: Ic, label, value, sub }) => (
                        <div key={label} style={{ ...clayStat, padding: '18px 16px', textAlign: 'left' }}>
                            <Ic size={18} style={{ color: '#BE185D', marginBottom: '8px' }} />
                            <p style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: CLAY_MUTED, margin: '0 0 6px' }}>
                                {label}
                            </p>
                            <p style={{ fontSize: '20px', fontWeight: 800, color: CLAY_INK, margin: '0 0 4px', lineHeight: 1.15 }}>
                                {value}
                            </p>
                            <p style={{ fontSize: '12px', color: CLAY_MUTED, margin: 0, lineHeight: 1.45 }}>{keepCodesWhole(sub)}</p>
                        </div>
                    ))}
                </div>
                {/* A4 (teardown parity): provenance under the stat cards.
                    Cited vintage from STAT_SOURCES metadata, and the live
                    snapshot basis only when it clears the SAME benchmark
                    publishing gate the cards use (omit, never fabricate). No
                    review date: live sections regenerate daily and this page
                    has no editorial review literal (B54; its Article schema
                    omits dates too). */}
                <SalaryProvenance
                    cited={[cited]}
                    live={hasLive ? { count: live.employers, minimum: BENCHMARK_MIN_EMPLOYERS, noun: 'employers that disclose pay in live postings' } : undefined}
                    style={{ margin: '16px 0 0' }}
                />
            </section>

            {/* SPEC-P1 where these roles are open */}
            {statesSentence && places.length > 0 && (
                <Band eyebrow="Openings" title={`Where ${nounPlural} are hiring`}>
                    <LocationSpread
                        variant={{ kind: 'landing' }}
                        places={places}
                        title={`States with open ${noun} roles`}
                        chip="States"
                        icon={MapPin}
                        index={1}
                        headingLevel={3}
                    />
                </Band>
            )}

            {/* SPEC-P2 practice rules where those roles are */}
            {authoritySentence && (
                <Band eyebrow="Practice rules" title={`Practice authority where ${nounPlural} are hiring`}>
                    <ClayCard
                        chip="AANP classification"
                        index={2}
                        icon={ShieldCheck}
                        title="Scope of practice across those states"
                        desc={authoritySentence}
                        headingLevel={3}
                    >
                        <p style={{ ...clayDesc, margin: '16px 0 0', fontSize: '13px' }}>
                            <Link href="/scope-of-practice" style={clayLink}>
                                Compare scope of practice state by state
                            </Link>
                        </p>
                    </ClayCard>
                </Band>
            )}

            {/* SPEC-P3 employers, and SPEC-P4 how the roles are set up */}
            {(facts.distinctEmployers >= 1 || facts.total >= MIX_MIN_POSTINGS_HUB) && (
                <Band eyebrow="Listing mix" title={`Who is hiring ${nounPlural}, and how`}>
                    <div className="sp-grid">
                        <EmployerRoster
                            variant={{ kind: 'scoped', label: noun, scope: 'nationwide' }}
                            facts={facts}
                            title={`Employers hiring ${nounPlural}`}
                            chip="Employers"
                            icon={Building2}
                            index={0}
                            headingLevel={3}
                        />
                        <RoleSetup
                            slug={page.slug}
                            facts={facts}
                            min={MIX_MIN_POSTINGS_HUB}
                            title="How these roles are set up"
                            chip="Role setup"
                            icon={Layers}
                            index={2}
                            headingLevel={3}
                        />
                        {(experienceCounts.threeYears > 0 || experienceCounts.fiveYears > 0 || facts.newGradFriendly > 0) && (
                            <ClayCard
                                chip="Experience"
                                index={3}
                                icon={Award}
                                title="Experience these postings ask for"
                                desc={`Counts over the ${formatCount(facts.total, `current ${noun} listing`)}. The buckets overlap, because a role asking for five years also counts toward three.`}
                                headingLevel={3}
                            >
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '16px' }}>
                                    {[
                                        facts.newGradFriendly > 0 ? { key: 'new-grad', value: facts.newGradFriendly, label: 'open to new graduates' } : null,
                                        experienceCounts.threeYears > 0 ? { key: 'three', value: experienceCounts.threeYears, label: 'ask for 3 years or more' } : null,
                                        experienceCounts.fiveYears > 0 ? { key: 'five', value: experienceCounts.fiveYears, label: 'ask for 5 years or more' } : null,
                                    ].filter((stat): stat is { key: string; value: number; label: string } => stat !== null)
                                        .map((stat) => (
                                            <span key={stat.key} style={clayTile}>
                                                <strong style={{ fontSize: '16px', color: CLAY_INK }}>{stat.value.toLocaleString('en-US')}</strong>
                                                <span style={{ fontSize: '12px', color: CLAY_MUTED }}>{stat.label}</span>
                                            </span>
                                        ))}
                                </div>
                            </ClayCard>
                        )}
                    </div>
                </Band>
            )}

            {/* Top-paying states (live, gated) */}
            {hasTopStates && (
                <Band
                    eyebrow="Pay by state"
                    title={<>Top-Paying States for {nounPlural}</>}
                    lede={`Median posted pay across the employers that disclose non-estimated annual pay in active postings on ${brand.name}, each employer counted once, published only for states where at least ${BENCHMARK_MIN_EMPLOYERS} employers do.`}
                >
                    <ClayTable
                        caption={`Ranked by each state's median over ${brand.name} postings that disclose annual pay, not by posting volume.`}
                        columns={['State', { label: 'Posted median', numeric: true }, { label: 'Employers', numeric: true }, 'Open roles']}
                        rows={topStates.map((s) => [
                            <Link key="guide" href={`/salary-guide/${s.slug}`} style={clayLink}>{s.state}</Link>,
                            formatK(s.medianSalary),
                            s.employers.toLocaleString('en-US'),
                            <Link
                                key="jobs"
                                href={stateEligible ? `/jobs/${page.slug}/${s.slug}` : `/jobs/state/${s.slug}`}
                                style={clayLink}
                            >
                                Browse {s.stateCode}
                            </Link>,
                        ])}
                    />
                </Band>
            )}

            {/* Pay by experience requirement (live, gated) */}
            {experienceBands.length > 0 && (
                <Band
                    eyebrow="Pay by experience"
                    title="What experience changes about the pay"
                    lede={`Medians across live ${page.label.toLowerCase()} postings with disclosed salary on this board, grouped by the experience each posting asks for and published only when at least ${BENCHMARK_MIN_EMPLOYERS} employers in a bucket disclose pay, each counted once. Buckets overlap.`}
                >
                    <ClayTable
                        caption={`Medians per experience bucket over ${brand.name} postings that disclose annual pay.`}
                        columns={['Bucket', { label: 'Posted median', numeric: true }, { label: 'Employers', numeric: true }]}
                        rows={experienceBands.map((band) => [
                            band.label,
                            formatK(band.medianSalary),
                            band.employers.toLocaleString('en-US'),
                        ])}
                    />
                </Band>
            )}

            {/* Certification and settings (config-derived, always renders) */}
            <Band eyebrow="Credentials" title={<>Certification & Where {nounPlural} Work</>}>
                <ClayCard
                    chip="Certification"
                    index={1}
                    icon={Award}
                    title={`What ${nounPlural} need`}
                    desc={`${page.certification}. State licensure requirements vary, so check your state board of nursing for specifics.`}
                    headingLevel={3}
                >
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '16px' }}>
                        {page.settings.map((setting) => (
                            <span key={setting} style={{ ...clayChip, background: clayFill(2) }}>{setting}</span>
                        ))}
                    </div>
                </ClayCard>
            </Band>

            {/* SPEC-P5 related guides (editorial relation, no figures) */}
            {related.length > 0 && (
                <Band
                    eyebrow="Related guides"
                    title={`Guides readers compare with ${page.label}`}
                >
                    <div className="sp-grid">
                        {related.map((sibling, i) => (
                            <ClayCard
                                key={sibling.slug}
                                href={`/salary-guide/specialty/${sibling.slug}`}
                                chip={sibling.credential ?? sibling.label}
                                index={i}
                                icon={Stethoscope}
                                title={`${sibling.label} salary guide`}
                                desc={sibling.blurb}
                                action="Open the guide"
                                headingLevel={3}
                            />
                        ))}
                    </div>
                </Band>
            )}

            {/* Cross-links */}
            <section className="sp-band">
                <div className="sp-grid">
                    {landingRenders && (
                        <ClayCard
                            href={`/jobs/${page.slug}`}
                            chip="Browse"
                            index={1}
                            icon={Briefcase}
                            title={`Browse ${page.label} jobs`}
                            desc={ctaLine ?? `Every current ${noun} listing on ${brand.name}, with filters for state, setting and schedule.`}
                            action="Open the listings"
                            headingLevel={3}
                        />
                    )}
                    <ClayCard
                        href="/salary-guide/specialty"
                        chip="Compare"
                        index={2}
                        icon={Stethoscope}
                        title="All specialty guides"
                        desc={`Pay, premiums and live openings across ${SALARY_SPECIALTY_SLUGS.length} specialties.`}
                        action="Open the index"
                        headingLevel={3}
                    />
                    <ClayCard
                        href="/salary-guide"
                        chip="By state"
                        index={3}
                        icon={BarChart3}
                        title="Pay across every state"
                        desc="The board-wide medians, every state with a median of its own, and the sample each one needs."
                        action="Open the salary guide"
                        headingLevel={3}
                    />
                </div>
            </section>

            {/* FAQ, rendered from the SAME faqs array as the FAQPage JSON-LD */}
            {faqs.length > 0 && (
                <Band eyebrow="Questions" title={`${page.role} salary: FAQ`}>
                    <CategoryFAQAccordion
                        faqs={faqs.map((faq) => ({ question: faq.q, answer: faq.a }))}
                    />
                </Band>
            )}

            {/* Data sources */}
            <section className="sp-band">
                <div style={{ ...clayCard, padding: '20px 24px' }}>
                    <p style={{ fontSize: '12px', color: CLAY_MUTED, margin: 0, lineHeight: 1.7 }}>
                        <strong>Data sources:</strong> {keepCodesWhole(cited.source)}
                        {hasLive && (
                            <>, plus the advertised pay of {formatCount(live.employers, 'employer')} in active {page.label.toLowerCase()} postings on {brand.name}</>
                        )}
                        {page.premium && <>, plus the specialty premium published in the {brand.name} salary guide, applied to that median as an editorial estimate</>}
                        .
                    </p>
                </div>
            </section>

            {/* One alert CTA per page */}
            <section className="sp-band" style={{ paddingBottom: '72px' }}>
                <div style={{ ...clayCta, textAlign: 'center', padding: '40px 24px' }}>
                    <p style={{ ...clayEyebrow, marginBottom: '10px' }}>Job alerts</p>
                    <h2 className="font-lora" style={{ fontSize: 'clamp(22px, 3vw, 30px)', fontWeight: 700, color: CLAY_INK, margin: '0 0 10px' }}>
                        Find {specialtyNoun(page)} Jobs
                    </h2>
                    {ctaLine && (
                        <p style={{ fontSize: '15px', color: CLAY_BODY, margin: '0 auto 24px', maxWidth: '520px', lineHeight: 1.6 }}>
                            {ctaLine}
                        </p>
                    )}
                    <div className="sp-cta-actions">
                        {landingRenders && (
                            <Link href={`/jobs/${page.slug}`} style={clayButton}>
                                Browse {page.credential ?? page.label} jobs <ArrowRight size={16} />
                            </Link>
                        )}
                        <Link
                            href="/job-alerts"
                            style={{ ...clayCard, ...clayButton, background: '#FFFFFF', color: CLAY_INK }}
                        >
                            Create a job alert
                        </Link>
                    </div>
                </div>
            </section>
        </div>
    );
}
