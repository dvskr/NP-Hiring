/**
 * /salary-guide/specialty: index hub for the by-specialty salary pages
 * (content audit P1 #7). Lists every configured specialty with its
 * estimated premium range (the cited median times the published premium)
 * and a live posting count, linking down to the detail pages and back up to
 * the national guide.
 *
 * CREDENTIAL TRUTH: the roster covers neighbouring APRN roles (CRNA, CNM)
 * alongside the niche specialties. Their cards must not borrow the
 * all-niche median as their own figure; see `page.isNicheRole` in
 * specialty-config.ts.
 *
 * STYLE: clay (owner decision 2026-09-20), matching the rest of the pSEO
 * family: the CLAY_GROUND page, clay cards, pink eyebrows and Lora
 * headings. Berry Editorial (2026-12-08) gives the page its hero only: the
 * H1 and the median sentence beside the lifted cardiology scene in a wall
 * of palette shapes (specialty-berry.css). Every clay part below it is
 * kept as it is.
 */
import { brand } from '@/config/brand';
import { Metadata } from 'next';
import Image from 'next/image';
import BerryIcon from '@/components/berry/BerryIcon';
import { prisma } from '@/lib/prisma';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import SalaryProvenance, { formatStatVintage } from '@/components/SalaryProvenance';
import { STAT_SOURCES } from '@/lib/stats-sources';
import { withTagFallback } from '@/lib/pseo/category-tagger';
import { canonicalBucketWhere } from '@/lib/canonical-counts';
import { formatCount } from '@/lib/display-text';
import {
    ClayCard,
    ClayHead,
    ClayStyles,
    CLAY_BODY,
    CLAY_GROUND,
    CLAY_INK,
    CLAY_MUTED,
    clayMeta,
} from '@/components/seo/pseo';
import { SALARY_SPECIALTY_PAGES } from './specialty-config';
import { configRange, formatSalary, MIN_LIVE_JOBS } from './specialty-content';
import { BarChart3, Stethoscope } from 'lucide-react';
import '../salary-berry.css';
import './specialty-berry.css';

export const revalidate = 86400; // ISR daily

const median = STAT_SOURCES.npMedianWageBls;

const OG_IMAGE = `${brand.baseUrl}/api/og?title=${encodeURIComponent(`${brand.niche.short} Salary by Specialty`)}&type=page`;

const INDEX_TITLE = `${brand.niche.short} and APRN Salary by Specialty: FNP, CRNA, CNM`;
const INDEX_DESCRIPTION = `Compare ${brand.niche.descriptor} pay across ${SALARY_SPECIALTY_PAGES.length} specialties. National all-${brand.niche.short} median ${median.formatted} (${median.source}), specialty premiums, and live postings with disclosed pay.`;

export const metadata: Metadata = {
    title: INDEX_TITLE,
    description: INDEX_DESCRIPTION,
    alternates: { canonical: `${brand.baseUrl}/salary-guide/specialty` },
    openGraph: {
        title: INDEX_TITLE,
        description: INDEX_DESCRIPTION,
        type: 'website',
        url: `${brand.baseUrl}/salary-guide/specialty`,
        siteName: brand.name,
        images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: `${brand.niche.short} salary by specialty` }],
    },
    twitter: { card: 'summary_large_image', images: [OG_IMAGE] },
};

/**
 * Live postings with disclosed pay per specialty, over the canonical pool
 * so a card can never count an expired or dead-link row (thin-spec-4 B3).
 */
async function getLiveCounts(): Promise<Record<string, number>> {
    const counts = await Promise.all(
        SALARY_SPECIALTY_PAGES.map(async (page) => {
            const count = await prisma.job.count({
                where: canonicalBucketWhere({
                    AND: [
                        { normalizedMinSalary: { not: null } },
                        withTagFallback(page.slug) as Record<string, unknown>,
                    ],
                }),
            });
            return [page.slug, count] as const;
        }),
    );
    return Object.fromEntries(counts);
}

export default async function SalarySpecialtyIndexPage() {
    const liveCounts = await getLiveCounts();

    return (
        <div style={{ backgroundColor: CLAY_GROUND, minHeight: '100vh' }}>
            <style>{`
                .sp-index-band { max-width: 1040px; margin: 0 auto; padding: 0 16px 56px; }
                .sp-index-grid { display: grid; gap: 20px; grid-template-columns: minmax(0, 1fr); }
                @media (min-width: 720px) {
                    .sp-index-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                }
                @media (min-width: 1040px) {
                    .sp-index-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
                }
            `}</style>
            <ClayStyles />
            <BreadcrumbSchema
                items={[
                    { name: 'Home', url: brand.baseUrl },
                    { name: 'Salary Guide', url: `${brand.baseUrl}/salary-guide` },
                    { name: 'Specialties', url: `${brand.baseUrl}/salary-guide/specialty` },
                ]}
            />

            {/* Hero (Berry Editorial): words left; at the right the lifted
                cardiology scene in an apricot circle, a blush round with
                the stethoscope icon, a berry dot and two leaf shapes. No
                eyebrow above the H1. */}
            <section className="spx-hero spx-hero-index">
                <div className="slr-inner spx-hero-grid">
                    <div className="spx-hero-words">
                        <h1 className="slr-h1">
                            {brand.niche.short} Salary by <em>Specialty</em>
                        </h1>
                        <p className="spx-lead">
                            The national median across all {brand.niche.short}s is{' '}
                            <strong>{median.formatted}</strong> per year ({median.source}). The nurse anesthetist and nurse midwife
                            guides cover neighboring APRN roles, which that median does not include, so
                            each cites the BLS median for its own occupation instead.
                        </p>
                        {/* A4: cited-stat provenance for the median every card
                            benchmarks against, source and vintage straight from
                            STAT_SOURCES metadata. Per-card posting counts carry
                            their own basis inline. */}
                        <SalaryProvenance cited={[median]} style={{ marginTop: '18px', fontSize: '13px', color: '#6B4655' }} />
                    </div>
                    <div className="spx-wall">
                        <div className="spx-disc">
                            <Image
                                src="/images/berry/scenes/cardiology.webp"
                                alt="Watercolour of a nurse practitioner talking with an older patient beside a heart monitor and a model heart"
                                fill
                                priority
                                sizes="(max-width: 760px) 62vw, (max-width: 1023px) 320px, 270px"
                            />
                        </div>
                        <span className="spx-round"><BerryIcon name="stethoscope" size={96} /></span>
                        <span className="spx-dot" />
                        <span className="spx-pill" />
                        <span className="spx-leaf" />
                    </div>
                </div>
            </section>

            {/* Specialty cards (clay, as they are) */}
            <section className="sp-index-band spx-after-hero">
                <div className="sp-index-grid">
                    {SALARY_SPECIALTY_PAGES.map((page, i) => {
                        const range = configRange(page);
                        const count = liveCounts[page.slug] ?? 0;
                        const figure = !page.isNicheRole
                            // The all-niche median excludes this role, so the
                            // card cites the role's own occupation median.
                            ? `National ${page.credential} median ${page.occupationWage.formatted} (BLS OEWS, ${formatStatVintage(page.occupationWage.asOf)})`
                            : range && page.premium
                                ? `${formatSalary(range.min)} to ${formatSalary(range.max)}, an editorial estimate of a ${page.premium.minPct} to ${page.premium.maxPct}% premium over the median`
                                : `National median ${median.formatted}, with live board data on the guide`;
                        return (
                            <ClayCard
                                key={page.slug}
                                href={`/salary-guide/specialty/${page.slug}`}
                                chip={page.credential ?? page.label}
                                index={i}
                                icon={Stethoscope}
                                title={page.label}
                                desc={page.blurb}
                                action="Open the guide"
                                headingLevel={2}
                            >
                                <p style={{ fontSize: '13px', color: CLAY_MUTED, margin: '12px 0 0', lineHeight: 1.55 }}>
                                    {figure}
                                </p>
                                {count >= MIN_LIVE_JOBS && (
                                    <p style={{ ...clayMeta, margin: '8px 0 0' }}>
                                        {formatCount(count, 'live posting')} with disclosed pay
                                    </p>
                                )}
                            </ClayCard>
                        );
                    })}
                </div>
            </section>

            {/* Why specialties pay differently: the structure of a premium, folded in
                from the retired highest-paying-specialties post (rank audit
                2026-12-04 B18). No figure here beyond the cited median above. */}
            <section className="sp-index-band" aria-labelledby="sp-why-heading">
                <ClayHead eyebrow="How to read a premium" title="What sets specialty pay" />
                <div style={{ maxWidth: '760px', color: CLAY_BODY, fontSize: '16px', lineHeight: 1.7 }}>
                    <h2 id="sp-why-heading" style={{ fontSize: '1.15rem', fontWeight: 700, color: CLAY_INK, margin: '0 0 10px' }}>
                        Four things create a specialty premium
                    </h2>
                    <ol style={{ margin: '0 0 24px', paddingLeft: '1.25rem' }}>
                        <li><strong>Training scarcity.</strong> The longer and more selective the pipeline, the higher the floor. Nurse anesthesia is the clearest example.</li>
                        <li><strong>Acuity and liability.</strong> Managing unstable patients in anesthesia, intensive care or emergency settings commands more than managing stable ones.</li>
                        <li><strong>Schedule burden.</strong> Nights, weekends, holidays and call carry differentials that compound over a year.</li>
                        <li><strong>Prescriber scarcity.</strong> Where demand for prescribing clinicians outruns supply, compensation follows.</li>
                    </ol>
                    <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: CLAY_INK, margin: '0 0 10px' }}>
                        Why the {brand.niche.short} median leaves out CRNAs
                    </h2>
                    <p style={{ margin: '0 0 24px' }}>
                        The Bureau of Labor Statistics reports nurse anesthetists, nurse midwives and nurse practitioners as three
                        separate occupations, each with its own median wage (
                        <a href="https://www.bls.gov/ooh/healthcare/nurse-anesthetists-nurse-midwives-and-nurse-practitioners.htm" rel="noopener noreferrer">
                            BLS Occupational Outlook Handbook
                        </a>
                        ). The {median.formatted} median above covers nurse practitioners only ({median.source}). A figure that blends
                        CRNA pay into an {brand.niche.short} salary overstates what most {brand.niche.short}s are paid, so compare each
                        role against its own occupation.
                    </p>
                    <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: CLAY_INK, margin: '0 0 10px' }}>
                        How a premium shows up in a posting
                    </h2>
                    <ul style={{ margin: 0, paddingLeft: '1.25rem' }}>
                        <li><strong>Separate differentials.</strong> Hospital postings often list a base rate plus night, weekend or holiday differentials. Ask whether the posted figure includes them.</li>
                        <li><strong>Call pay.</strong> On-call pay may be a flat stipend, an hourly rate or folded into salary, and each produces a different annual total.</li>
                        <li><strong>Hourly against annual.</strong> Per diem, locum and contract rates usually exclude benefits, so compare them with salaried roles only once you know the scheduled hours.</li>
                    </ul>
                </div>
            </section>

            {/* Back to the national guide */}
            <section className="sp-index-band" style={{ paddingBottom: '72px' }}>
                <ClayHead
                    eyebrow="Also on this board"
                    title="Pay by state, not by specialty"
                />
                <ClayCard
                    href="/salary-guide"
                    chip="By state"
                    index={1}
                    icon={BarChart3}
                    title="National salary guide"
                    desc="Every state with a median of its own, the sample each one needs, and the board-wide figures behind the comparison."
                    action="Open the salary guide"
                    headingLevel={2}
                />
            </section>
        </div>
    );
}
