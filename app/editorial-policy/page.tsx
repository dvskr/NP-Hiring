/**
 * /editorial-policy — public editorial + data policy page (content audit
 * P1 #8, E-E-A-T trust cluster).
 *
 * TRUTH RULES this page is built around:
 *   - Every statistic it mentions renders from lib/stats-sources.ts —
 *     the same objects the rest of the site cites. No literal figures
 *     are hardcoded here.
 *   - The review-status section is HONEST: while
 *     brand.editorial.reviewer (config/brand.ts) is null, the page says
 *     clinical review is pending a named credentialed reviewer — it
 *     never invents a person. When a real reviewer is contracted, the
 *     same config drives the named credit here, the blog bylines, and
 *     the Person schema.
 *   - The disclosures under "Where our numbers come from" describe other
 *     surfaces, so each must match what those surfaces print today and may
 *     never promise less than they print. The metro-guide paragraph is a
 *     promise about lib/metro-data.ts, and
 *     tests/regressions/p1-eeat-editorial-trust.test.ts checks it against
 *     the records themselves: if a guide ever quotes a processing time, a
 *     fee, a cost-of-living or population figure, a ranking or a shortage
 *     designation again, that test fails and this paragraph must widen with
 *     it. The same test holds the guides' pay pointers to this paragraph's
 *     account of the pay card, so the two cannot contradict. That card has
 *     three branches: a local median only with enough posted pay from enough
 *     employers; below that, when at least one listing states pay, the cited
 *     national median as a reference; and nothing at all when no listing
 *     states pay (postedPaySentence in components/seo/pseo/PostedPay.tsx
 *     returns null). The paragraph names the national reference only for
 *     the middle branch.
 *   - The license guide paragraph is a promise about lib/license-guide-facts.ts
 *     as lib/blog-license-guides.ts renders it. It branches on
 *     getLicenseGuideStatesWithFacts() and counts guides with
 *     getIndexableLicenseGuideSlugs(), the predicate the guide robots tag
 *     and the sitemap read. It never says every figure shown was checked by
 *     a second reviewer: facts render for unverified entries too, and only
 *     indexing waits for that check. tests/regressions/
 *     editorial-policy-license-facts.test.ts holds each clause to the data.
 */
import { Metadata } from 'next';
import Link from 'next/link';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import BerryIcon from '@/components/berry/BerryIcon';
import TrustHero from '@/components/trust/TrustHero';
import { TRUST_BASE_CSS } from '@/components/trust/trust-styles';
import { brand } from '@/config/brand';
import { STAT_SOURCES, STATS_LAST_REVIEWED } from '@/lib/stats-sources';
import { authorDisplayName } from '@/components/EditorialByline';
import {
    getAllLicenseGuideSlugs,
    getIndexableLicenseGuideSlugs,
    getLicenseGuideStatesWithFacts,
} from '@/lib/blog-license-guides';

export const metadata: Metadata = {
    title: 'Editorial Policy',
    description: `How ${brand.name} produces its content: cited government and professional data sources, deterministic data-driven pages, review status, and our correction policy.`,
    alternates: { canonical: `${brand.baseUrl}/editorial-policy` },
    robots: { index: true, follow: true },
};

/* Berry Editorial (2026-12-08). Each band its own ground and layout:
     hero                     cream      words left, the shape wall right
                                         (flipped), a large document drawing
                                         in a blush arch
     how pages are produced   white      the heading beside a mat; the first
                                         paragraph as a serif lede, the next
                                         two side by side
     where numbers come from  blush      a heading strip, the table on one
                                         wide white card, the notes in two
                                         columns
     review status            leaf tint  the heading and an arch on the left,
                                         the account on the right
     content standards        cream      the four standards as serif lines,
                                         each led by a mark of its own
     corrections              berry      a mat beside the words, cream on berry
     related policies         apricot    three links in a row, the last band,
                                         under the footer
   Static CSS only: no template interpolation in style blocks.

   Contrast: the table's figures are berry on white (6.3:1), its head and
   the hero's date line the muted plum #74505F (6.9:1 on white, 6.5:1 on
   cream); words on blush and leaf tint are #4E3440 (9.2:1 or more); on the
   berry band the words are cream (6.0:1); the links on apricot are berry
   (4.9:1, set at 20px and up). */
const EDITORIAL_CSS = `
.ep-mat { width: clamp(96px, 9vw, 132px); aspect-ratio: 1 / 1; }

/* ── How our pages are produced ── */
.ep-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 24px 48px;
    margin-bottom: clamp(24px, 2.6vw, 40px);
}
.ep-produced { font-size: 16px; line-height: 1.72; color: #4E3440; }
.ep-produced p { margin: 0; }
.ep-produced > p {
    max-width: 34em;
    font-family: var(--font-heading);
    font-size: clamp(21px, 1.9vw, 28px);
    line-height: 1.4;
    letter-spacing: -0.01em;
    color: #3A1626;
}
/* The serif has one weight, so its strong words take the berry instead. */
.ep-produced > p strong { font-weight: 400; color: #B8185F; }
.ep-pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px clamp(32px, 4vw, 72px);
    margin-top: clamp(24px, 2.6vw, 40px);
    padding-top: clamp(20px, 2vw, 28px);
    border-top: 1px solid #EADBD3;
}
.ep-pair strong { color: #3A1626; }

/* ── Where our numbers come from ── */
.ep-strip {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 16px clamp(40px, 6vw, 112px);
    align-items: end;
    margin-bottom: clamp(24px, 2.6vw, 40px);
}
.ep-table-card {
    padding: clamp(18px, 2.2vw, 30px);
    border-radius: 32px;
    background: #FFFFFF;
    box-shadow: 0 24px 60px rgba(126, 15, 64, 0.1);
    overflow-x: auto;
}
.ep-table { width: 100%; border-collapse: collapse; font-size: 15px; line-height: 1.5; }
.ep-table thead tr { text-align: left; border-bottom: 1px solid #EADBD3; }
.ep-table th { padding: 0 12px 12px 0; font-size: 13.5px; font-weight: 700; color: #74505F; }
.ep-table tbody { color: #3A1626; }
.ep-table tbody tr + tr { border-top: 1px solid #EADBD3; }
.ep-table td { padding: 14px 12px 14px 0; vertical-align: top; }
.ep-table td:first-child { font-weight: 600; }
.ep-figure { font-family: var(--font-heading); font-size: 20px; line-height: 1.25; color: #B8185F; white-space: nowrap; }
.ep-asof { white-space: nowrap; }
.ep-notes {
    columns: 2 360px;
    column-gap: clamp(32px, 4vw, 72px);
    column-rule: 1px solid #F0C6D6;
    margin-top: clamp(28px, 3vw, 44px);
    font-size: 15.5px;
    line-height: 1.72;
    color: #4E3440;
}
.ep-notes > p { margin: 0 0 16px; }
.ep-notes strong { color: #3A1626; }

/* ── Review status ── */
.ep-split {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 40px clamp(40px, 6vw, 112px);
}
.ep-split-side { min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 28px; }
.ep-arch { width: clamp(150px, 15vw, 220px); }
.ep-split .tr-prose { font-size: 16.5px; }

/* ── Content standards: serif lines, each led by a mark ── */
.ep-standards { list-style: none; margin: clamp(24px, 2.6vw, 40px) 0 0; padding: 0; max-width: 980px; }
.ep-standards > li {
    position: relative;
    padding: 22px 0 22px 48px;
    border-top: 1px solid #EADBD3;
    font-family: var(--font-heading);
    font-size: clamp(20px, 1.8vw, 26px);
    line-height: 1.38;
    letter-spacing: -0.01em;
    color: #3A1626;
}
.ep-standards > li:last-child { border-bottom: 1px solid #EADBD3; }
.ep-standards > li::before {
    content: '';
    position: absolute;
    left: 0;
    top: 30px;
    width: 22px;
    height: 22px;
    border-radius: 7px;
    background: #23704E;
}
.ep-standards > li:nth-child(4n + 2)::before { background: #B8185F; border-radius: 50%; }
.ep-standards > li:nth-child(4n + 3)::before { background: #3A1626; border-radius: 100% 6px 100% 6px; }
.ep-standards > li:nth-child(4n + 4)::before { background: #B8185F; border-radius: 50% 50% 4px 4px; }

/* ── Corrections ── */
.ep-contact {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 32px clamp(32px, 5vw, 96px);
    align-items: start;
}
.ep-contact-mat { width: clamp(110px, 11vw, 168px); aspect-ratio: 1 / 1; background: #FFF8F2; --bi-wash: #FBE3EC; }
.ep-contact .tr-prose { margin-top: 20px; font-size: 17px; }

/* ── Related policies: three links in a row ── */
.ep-related {
    list-style: none;
    margin: clamp(24px, 2.6vw, 40px) 0 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0 clamp(24px, 3vw, 48px);
}
.ep-related > li {
    padding: 20px 0;
    border-top: 1px solid #F2BC9C;
    font-size: 16px;
    line-height: 1.6;
    color: #4E3440;
}
.ep-related .tr-link { font-family: var(--font-heading); font-size: clamp(20px, 1.7vw, 24px); line-height: 1.3; }

@media (max-width: 900px) {
    .ep-pair, .ep-strip, .ep-split, .ep-related { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 760px) {
    .ep-standards > li { padding-left: 38px; }
    .ep-standards > li::before { width: 18px; height: 18px; top: 28px; }
    .ep-contact { grid-template-columns: minmax(0, 1fr); }
}
`;

export default function EditorialPolicyPage() {
    const reviewer = brand.editorial.reviewer;
    const author = brand.editorial.author;

    // The license guide paragraph describes lib/license-guide-facts.ts as the
    // guides render it, through the same predicates the guide pages and the
    // sitemap read, so neither the branch nor the counts can drift from them.
    const guidesWithFacts = getLicenseGuideStatesWithFacts().length;
    const indexableGuides = getIndexableLicenseGuideSlugs().length;
    const allGuides = getAllLicenseGuideSlugs().length;

    // Every row renders straight from lib/stats-sources.ts — the single
    // source of truth the rest of the site cites. Update protocol lives
    // in that file; this table follows automatically.
    const dataSourceRows = [
        { label: `Median ${brand.niche.short} salary`, stat: STAT_SOURCES.npMedianWageBls },
        { label: `Projected ${brand.niche.short} employment growth`, stat: STAT_SOURCES.blsGrowth2035 },
        { label: 'Primary-care shortage population', stat: STAT_SOURCES.hrsaShortagePopulation },
        { label: 'Full Practice Authority states', stat: STAT_SOURCES.fullPracticeStates },
    ];

    return (
        <div className="tr-page">
            <style>{TRUST_BASE_CSS}</style>
            <style>{EDITORIAL_CSS}</style>
            <BreadcrumbSchema
                items={[
                    { name: 'Home', url: brand.baseUrl },
                    { name: 'Editorial Policy', url: `${brand.baseUrl}/editorial-policy` },
                ]}
            />

            <TrustHero
                id="editorial-policy-heading"
                pulled
                flip
                heading={<>Editorial <em>Policy</em></>}
                art={{ kind: 'icon', icon: <BerryIcon name="document" size={240} /> }}
                arch="blush"
                round={{ ground: 'leaftint', icon: <BerryIcon name="book" size={120} /> }}
                dot="berry"
                petal="apricot"
            >
                <p className="trh-meta">
                    Data sources last verified: {STATS_LAST_REVIEWED}
                </p>
                <p className="trh-lede">
                    {brand.name} (operated by <strong>{brand.legal.entityName}</strong>) is a job board
                    for {brand.niche.descriptor}s.
                </p>
            </TrustHero>

            <section className="tr-band tr-g-white" aria-labelledby="produced-heading">
                <div className="tr-in">
                    <div className="ep-head">
                        <h2 id="produced-heading" className="tr-h2 tr-rise">
                            How our pages are <em>produced</em>
                        </h2>
                        {/* Decorative: left out on a phone (760 pixels and narrower). */}
                        <div className="tr-mat tr-mat--bubble tr-g-apricot ep-mat tr-fade" data-phone-hide="">
                            <BerryIcon name="chart" size={96} />
                        </div>
                    </div>
                    <div className="ep-produced">
                        <p className="tr-rise">
                            Most pages on {brand.name} are <strong>deterministic and data-driven</strong>, not
                            free-written prose. Job counts, salary aggregates, and employer lists on our jobs
                            and location pages are computed from the live listings in our own database and
                            refresh as inventory changes. Salary figures, growth projections, and
                            practice-authority classifications render from one source file, so the same cited
                            value appears everywhere it is quoted.
                        </p>
                        <div className="ep-pair tr-rise">
                            <p>
                                Blog articles are editorial content written and maintained by the {brand.name}{' '}
                                team from the cited sources below. Our <strong>state license guide series</strong>{' '}
                                is generated programmatically, one guide per state, from structured
                                practice-authority, compact-membership, board-directory, and sourced licensing facts
                                data. Each guide states only what that data holds and links out for everything
                                else. The guides carry a generated-content byline.
                            </p>
                            <p>
                                Structured data (schema.org markup) is generated from the same underlying values
                                as the visible copy, so what search engines read always matches what you read.
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            <section className="tr-band tr-g-blush" aria-labelledby="numbers-heading">
                <div className="tr-in">
                    <div className="ep-strip">
                        <h2 id="numbers-heading" className="tr-h2 tr-rise">
                            Where our <em>numbers</em> come from
                        </h2>
                        <p className="tr-lede">
                            The headline statistics we publish (pay, employment growth, shortage
                            population, and practice-authority counts) each trace to a named, verifiable
                            source with an &quot;as of&quot; date:
                        </p>
                    </div>
                    <div className="ep-table-card tr-rise">
                        <table className="phone-stack ep-table">
                            <thead>
                                <tr>
                                    <th>What we cite</th>
                                    <th>Current figure</th>
                                    <th>Source</th>
                                    <th>As of</th>
                                </tr>
                            </thead>
                            <tbody>
                                {dataSourceRows.map((row) => (
                                    <tr key={row.label}>
                                        <td>{row.label}</td>
                                        <td data-label="Current figure" className="ep-figure">{row.stat.formatted}</td>
                                        <td data-label="Source">
                                            <a
                                                href={row.stat.sourceUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="tr-link"
                                            >
                                                {row.stat.source}
                                            </a>
                                        </td>
                                        <td data-label="As of" className="ep-asof">{row.stat.asOf}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="ep-notes">
                        {guidesWithFacts > 0 ? (
                            <p>
                                State practice-authority classifications derive from the AANP State Practice
                                Environment dataset. Our <strong>state license guide series quotes application
                                fees, the continuing education required for renewal, renewal cycles and
                                processing times only in a cited licensing facts section</strong>. We read each
                                figure at its source: the state board of nursing&apos;s or licensing
                                agency&apos;s own publications, or the text of the statute or rule that sets it.
                                The section prints each figure beside a link to that source and the date we
                                checked it. A guide shows a processing time only where the board or its licensing
                                agency publishes one, on its own pages or in its rules. Otherwise the guide leaves
                                that row out rather than estimate it. A guide can appear in search results only
                                once it lists the application fee, renewal cycle and continuing education
                                requirement and a second reviewer has re-read every figure in its licensing facts
                                section at its source. Until then it stays readable but asks search engines not
                                to index it. Today,{' '}
                                {indexableGuides} of our {allGuides} guides meet that bar. Anything a guide does
                                not list is answered with a link to that state&apos;s board of nursing, because
                                boards change the details without notice.
                            </p>
                        ) : (
                            <p>
                                State practice-authority classifications derive from the AANP State Practice
                                Environment dataset. We do <em>not</em> hold verified per-state data for
                                application fees, CE hours, renewal cycles, or board processing times, so our{' '}
                                <strong>state license guide series never quotes them</strong>. Each of those
                                questions is answered with a link to that state&apos;s board of nursing, because
                                boards change the details without notice.
                            </p>
                        )}
                        <p>
                            Our licensure checker quotes none of these figures. For certification-exam and
                            DEA registration fees, license fees and renewal cycles, CE hours, and processing
                            times, it names the body that sets each one instead of quoting a figure, because
                            those figures change. Confirm any number you plan to budget or schedule around
                            with that body before you rely on it.
                        </p>
                        <p>
                            Our metro market pages carry hand-written local guides, and those guides quote
                            no board processing times, fees, cost-of-living or population figures, pay
                            figures, or market rankings. They also do not say which areas hold a federal
                            shortage designation, because loan repayment eligibility depends on the exact
                            practice site: check the street address with HRSA&apos;s Find Shortage Areas by
                            Address tool and the county in HPSA Find, and confirm eligibility with the
                            employer. Their licensing statements, including the hour and year thresholds
                            some states set, restate our per-state practice-authority entries, which were
                            checked against each state&apos;s primary sources, plus two rules read at the
                            source: the Massachusetts law that sets its transition to full practice
                            authority, and the federal regulation on full practice authority at VA
                            facilities. What they say about multistate nursing licenses follows the Nurse
                            Licensure Compact roster that our license guides check against NCSBN, and the
                            compact&apos;s own scope: it covers RN and LPN licenses, never APRN licenses. The
                            figures a metro page does show come from three places. First, live job
                            counts and other listing tallies and, when enough listings from enough
                            employers state pay, a posted-pay median and how it compares with the statewide
                            one, all computed from listings on this board. Second, the cited national median from
                            the table above, shown as a reference point when some local listings state pay
                            but too few for a local median. Third, the practice-authority entries, meaning the
                            AANP classification described above and the licensing thresholds in each
                            state&apos;s entry.
                        </p>
                    </div>
                </div>
            </section>

            <section className="tr-band tr-g-leaftint" aria-labelledby="review-heading">
                <div className="tr-in ep-split">
                    <div className="ep-split-side">
                        <h2 id="review-heading" className="tr-h2 tr-rise">
                            Review <em>status</em>
                        </h2>
                        {/* Decorative: left out on a phone (760 pixels and narrower). */}
                        <div className="tr-mat tr-mat--arch tr-g-white ep-arch tr-fade" data-phone-hide="">
                            <BerryIcon name="heart-pulse" size={120} />
                        </div>
                    </div>
                    <div className="tr-prose tr-rise">
                        {author ? (
                            <p>
                                Our hand-written articles and guides are written by{' '}
                                <strong>{authorDisplayName(author)}</strong>
                                {author.title ? <> ({author.title})</> : null}
                                {author.profileUrl ? (
                                    <>
                                        {' '}(
                                        <a href={author.profileUrl} rel="noopener noreferrer" className="tr-link">
                                            bio
                                        </a>
                                        )
                                    </>
                                ) : null}
                                . Their byline and structured data name the author from the same record.
                            </p>
                        ) : null}
                        {reviewer ? (
                            <p>
                                Clinical review of our hand-written career and licensure content is performed by{' '}
                                <strong>
                                    {reviewer.name}, {reviewer.credentials}
                                </strong>
                                {reviewer.title ? <> ({reviewer.title})</> : null}
                                {reviewer.profileUrl ? (
                                    <>
                                        {' '}(
                                        <a href={reviewer.profileUrl} rel="noopener noreferrer" className="tr-link">
                                            professional profile
                                        </a>
                                        )
                                    </>
                                ) : null}
                                . Reviewed articles carry a visible byline and matching structured data, both
                                generated from the same reviewer record.
                            </p>
                        ) : (
                            <p>
                                Our content is <strong>data-sourced and editorially maintained</strong> by the{' '}
                                {brand.name} team. It has <strong>not yet been clinically reviewed</strong> by a
                                named, credentialed {brand.niche.long}. We are recruiting a credentialed
                                reviewer. Their name and credentials will appear here and on each article they
                                review.
                            </p>
                        )}
                        <p>
                            Our generated state license guides never carry a named author or clinical
                            reviewer, in their byline or their structured data. The byline says the guide is
                            generated from data.
                        </p>
                        <p>
                            Where certification is discussed, we attribute it to the correct certifying body
                            per specialty: AANPCB (operating as NPCB) or ANCC for {brand.niche.short} certification, NBCRNA for
                            nurse anesthetists, and AMCB for certified nurse-midwives.
                        </p>
                    </div>
                </div>
            </section>

            <section className="tr-band tr-g-cream" aria-labelledby="standards-heading">
                <div className="tr-in">
                    <h2 id="standards-heading" className="tr-h2 tr-rise">
                        Content <em>standards</em>
                    </h2>
                    <ul className="ep-standards">
                        <li className="tr-rise">
                            Every headline figure in the table above carries a
                            named source and an &quot;as of&quot; date. Descriptive market context that is
                            an estimate is labelled as the estimate it is.
                        </li>
                        <li className="tr-rise">Every author, reviewer, testimonial, and review comes from a real person.</li>
                        <li className="tr-rise">
                            Our content is career information, not medical, legal, or financial advice.
                            Individual decisions belong with a licensed clinician or qualified professional.
                        </li>
                        <li className="tr-rise">
                            The &quot;updated&quot; date on an article is the date of its last editorial
                            review.
                        </li>
                    </ul>
                </div>
            </section>

            <section className="tr-band tr-g-berry" aria-labelledby="corrections-heading">
                <div className="tr-in ep-contact">
                    {/* Decorative: left out on a phone (760 pixels and narrower). */}
                    <div className="tr-mat ep-contact-mat" data-phone-hide="">
                        <BerryIcon name="inbox" size={120} />
                    </div>
                    <div>
                        <h2 id="corrections-heading" className="tr-h2 tr-rise">
                            <em>Corrections</em>
                        </h2>
                        <div className="tr-prose">
                            <p>
                                If you spot an error (a stale figure, a wrong practice-authority classification, or a
                                broken source link), email{' '}
                                <a href={`mailto:${brand.email.contact}`} className="tr-link">
                                    {brand.email.contact}
                                </a>{' '}
                                with the page URL and what looks wrong. We review correction reports, fix verified
                                errors in the underlying data source (so the fix propagates to every page quoting
                                it), and update the affected page&apos;s modified date. Media and data inquiries:{' '}
                                <a href={`mailto:${brand.email.press}`} className="tr-link">
                                    {brand.email.press}
                                </a>
                                .
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            <section className="tr-band tr-g-apricot tr-last" aria-labelledby="related-heading">
                <div className="tr-in">
                    <h2 id="related-heading" className="tr-h2 tr-rise">
                        Related <em>policies</em>
                    </h2>
                    <ul className="ep-related">
                        <li className="tr-rise">
                            <Link href="/about" className="tr-link">About {brand.name}</Link>: who operates the board.
                        </li>
                        <li className="tr-rise">
                            <Link href="/security" className="tr-link">Security &amp; Trust</Link>: how we protect your data.
                        </li>
                        <li className="tr-rise">
                            <Link href="/privacy" className="tr-link">Privacy Policy</Link> and{' '}
                            <Link href="/terms" className="tr-link">Terms of Service</Link>.
                        </li>
                    </ul>
                </div>
            </section>
        </div>
    );
}
