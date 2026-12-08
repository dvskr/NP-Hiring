/**
 * HomepageFAQ — server component (audit F11).
 *
 * The homepage previously emitted a 12-question FAQPage JSON-LD block with
 * NO visible FAQ content — invisible structured data is classed as spammy
 * by Google's policy — and the hidden answers carried fabricated stats
 * (an inflated FPA state count contradicting the AANP-verified figure in
 * lib/stats-sources.ts, plus invented per-state opening counts that
 * contradicted the visible TopStatesSection on the same page).
 *
 * This component mirrors the CategoryFAQ server-component pattern
 * (components/CategoryFAQ.tsx): ONE array builds BOTH the JSON-LD schema
 * and the visible FAQ section, so the two can never diverge. The
 * full-practice-authority figure derives from STAT_SOURCES.fullPracticeStates
 * and the state-demand answer is built from live per-state job counts (the
 * same groupBy the visible TopStatesSection runs at render time). If the
 * counts are unavailable, that question is OMITTED rather than falling back
 * to hardcoded numbers.
 *
 * Rendered as native <details>/<summary> so every answer is present in the
 * SSR HTML — full parity between schema and visible text, zero client JS.
 *
 * Berry Editorial (2026-12-07): a leaf-tint band. On the left the heading,
 * with a watercolour in an apricot speech-bubble shape at the foot of the
 * column. On the right the questions, set large on hairline rules, each
 * with a round plus mark that turns into a berry minus; an open question
 * lifts onto a white card. The first question is served open on a wide
 * screen; it carries data-phone-fold, so on a phone
 * components/PhoneFold.tsx closes it after load and every question starts
 * closed there, as before.
 */
import Image from 'next/image';

import { prisma } from '@/lib/prisma';
import { brand } from '@/config/brand';
import { STAT_SOURCES } from '@/lib/stats-sources';
import { formatStatVintage } from '@/components/SalaryProvenance';
import type { FAQItem } from '@/lib/pseo/category-faq-data';

export interface StateJobCount {
    state: string;
    count: number;
}

/** Top-N states quoted in the state-demand FAQ answer. */
const TOP_STATES_LIMIT = 5;

/**
 * Below this many states with live counts, the state-demand question is
 * omitted entirely — never backfilled with invented numbers.
 */
const MIN_STATES_FOR_DEMAND_FAQ = 3;

/**
 * Live per-state published-job counts for the state-demand answer — the same
 * aggregate the visible TopStatesSection runs, so the FAQ can never contradict
 * the numbers rendered elsewhere on the page. Returns [] on failure so the
 * dependent question drops out instead of shipping stale/fabricated counts.
 */
export async function getTopStatesByJobCount(): Promise<StateJobCount[]> {
    try {
        const rows = await prisma.job.groupBy({
            by: ['state'],
            // Not a free copy of a live paid post (lib/paid-post-twins.ts).
            where: { isPublished: true, shadowedByJobId: null, state: { not: null } },
            _count: { state: true },
            orderBy: { _count: { state: 'desc' } },
            take: TOP_STATES_LIMIT,
        });
        return (rows ?? [])
            .filter((row) => row.state && row.state.length > 0)
            .map((row) => ({ state: row.state!, count: row._count.state }));
    } catch (error) {
        console.error('HomepageFAQ: failed to load per-state job counts:', error);
        return [];
    }
}

/**
 * The single source of truth for the homepage FAQ. Every cited figure comes
 * from STAT_SOURCES (lib/stats-sources.ts) or from the live `topStates`
 * counts — never hardcode a stat in this array.
 *
 * Practice-authority answers are tier-level only: they may say what AANP's
 * classification means and that states inside a tier differ, never read a
 * per-state rule off the tier. The old answers ("prescribe independently",
 * "can practice and prescribe without physician oversight", "can practice
 * independently there") contradicted the verified rows in
 * lib/state-practice-authority.ts for the Full Practice transition states
 * (CO, CT, MA, MD, ME, MN, NE, NV, NY, SD, VT) and for the routes out of an
 * agreement in several Reduced and Restricted states.
 *
 * Pay answers quote one figure, STAT_SOURCES.npMedianWageBls, and call it the
 * median it is. The array used to carry hand-typed pay bands (new graduate,
 * experienced, remote, private practice owner, and a physician comparison),
 * a patients-per-day range and an NHSC award amount, none with a source.
 * They were cut rather than restated: each answer now says what moves the
 * number and where the current figure is published. Do not add a pay band
 * here unless it comes from lib/stats-sources.ts with its citation.
 *
 * No answer states an unsourced frequency, ranking or trend ("often",
 * "many", "most in-demand", "increasingly"). "Most reduced and restricted
 * practice states" is sourced: tests/regressions/generic-tier-copy-truth
 * counts the arrangement in the verified details. The state loan repayment
 * sentence restates HRSA's NHSC State Loan Repayment Program as described in
 * its FY2026 funding notice (HRSA-26-015) and the program's nhsc.hrsa.gov
 * pages, checked 2026-09-27: cost-sharing grants to states and territories,
 * which run their own programs for clinicians in HPSAs, with eligible
 * disciplines (nurse practitioners among them) set state by state. It
 * names no award amount, because each state sets its own.
 */
export function buildHomepageFaqs(topStates: readonly StateJobCount[]): FAQItem[] {
    const fpa = STAT_SOURCES.fullPracticeStates;
    const salary = STAT_SOURCES.npMedianWageBls;

    const demandFaq: FAQItem[] =
        topStates.length >= MIN_STATES_FOR_DEMAND_FAQ
            ? [
                {
                    question: `Which states have the most ${brand.niche.short} job openings?`,
                    answer: `Based on live listings on ${brand.name}, the states with the most open ${brand.niche.short} positions right now are ${topStates
                        .map((s) => `${s.state} (${s.count} ${s.count === 1 ? 'opening' : 'openings'})`)
                        .join(', ')}. Counts change daily as new roles are posted.`,
                },
            ]
            : [];

    return [
        {
            question: `What is an ${brand.niche.short}?`,
            answer: `An ${brand.niche.short} (${brand.niche.long}) is an advanced practice registered nurse (APRN) who assesses, diagnoses, and treats patients, prescribes medications including controlled substances, and manages care across the lifespan. They hold a master's or doctoral degree in nursing and are nationally board certified in a population focus such as family, adult-gerontology, pediatrics, or women's health.`,
        },
        {
            question: `How much do ${brand.niche.short}s make?`,
            answer: `The median annual wage for ${brand.niche.short}s is ${salary.formatted} (${salary.source}). Pay moves with state, practice setting, specialty and employment structure, so treat the national median as a starting point rather than a benchmark for one offer. For a specific role, the salary on the posting is the best evidence, and the ${brand.name} salary guide publishes a state median from live postings once enough employers disclose pay.`,
        },
        {
            question: `What is the ${brand.niche.short} job outlook?`,
            answer: `The ${brand.niche.short} job outlook is strong: ${STAT_SOURCES.blsGrowth2035.source} projects ${STAT_SOURCES.blsGrowth2035.formatted} employment growth for nurse practitioners through 2035, which is much faster than average. ${STAT_SOURCES.hrsaShortagePopulation.formatted} Americans live in federally designated primary care Health Professional Shortage Areas (${STAT_SOURCES.hrsaShortagePopulation.source}, ${formatStatVintage(STAT_SOURCES.hrsaShortagePopulation.asOf)}), a designation that marks a shortage of primary care providers.`,
        },
        {
            question: `How long does it take to become an ${brand.niche.short}?`,
            answer: `Becoming an ${brand.niche.short} takes a BSN and an active RN license, then an accredited MSN or DNP program with ${brand.niche.short} specialization, then a national ${brand.niche.short} certification exam (ANCC or AANPCB). Some programs ask for RN experience before admission, and BSN-to-DNP programs combine the graduate steps into one program. Total time depends on the degree you choose and on full-time or part-time study, so compare each program's published length.`,
        },
        {
            question: `Can ${brand.niche.short}s prescribe medication?`,
            answer: `Yes, ${brand.niche.short}s can prescribe medications including controlled substances in all 50 states, but each state sets the conditions. The ${fpa.source} classifies ${fpa.formatted} as having full practice authority (${fpa.asOf}), where state law lets ${brand.niche.short}s prescribe medications and controlled substances under the exclusive licensure authority of the state board of nursing, although several of those states limit prescribing or require a transition period for newer ${brand.niche.short}s. In most reduced and restricted practice states, prescribing depends on a collaborative agreement, supervision or delegation, and some of those states offer a route out of it after a set amount of experience. The medications ${brand.niche.short}s prescribe follow their specialty, from antibiotics and antihypertensives to insulin, ADHD medications, and controlled pain medications.`,
        },
        {
            question: `What is the difference between an ${brand.niche.short} and a physician?`,
            answer: `${brand.niche.short}s hold a master's or doctoral degree in nursing, while physicians complete medical school plus a residency. Both can diagnose conditions and prescribe medications. Whether an ${brand.niche.short} needs a collaborating or supervising clinician depends on the state, and some states require one for newly licensed ${brand.niche.short}s even where experienced ${brand.niche.short}s practice independently. The median annual wage for ${brand.niche.short}s is ${salary.formatted} (${salary.source}), and because a graduate ${brand.niche.short} program is shorter than medical school plus residency, ${brand.niche.short}s can begin practicing sooner.`,
        },
        {
            question: `What does a ${brand.niche.descriptor} do on a typical workday?`,
            answer: `An ${brand.niche.short} workday can include seeing patients for scheduled evaluations and follow-ups, diagnosing and treating acute and chronic conditions, prescribing and adjusting medications, ordering and reviewing labs and imaging, collaborating with interdisciplinary teams, and documenting in EHR systems. Inpatient roles add rounding on hospitalized patients. Patient volume depends on the setting and the employer's scheduling template, so ask how many patients a day a role expects before you accept it.`,
        },
        {
            question: `Are there remote ${brand.niche.short} jobs?`,
            answer: `Yes. Remote ${brand.niche.short} roles include telehealth patient care, medication management via video, utilization review, and clinical documentation. For patient care, you need an APRN license in each state where your patients are located, so the states you are licensed in decide which remote clinical roles you can take.`,
        },
        {
            question: `Can ${brand.niche.short}s own a private practice?`,
            answer: `What a practice of your own requires depends on your state's rules, and the practice tier alone does not settle it. The ${fpa.source} classifies ${fpa.formatted} as having Full Practice Authority (${fpa.asOf}), where state law lets ${brand.niche.short}s evaluate patients, diagnose, order and interpret diagnostic tests, and initiate and manage treatments, including prescribing, under the exclusive licensure authority of the state board of nursing, but several of those states first require a transition period of collaborative or supervised practice. Most reduced and restricted practice states require a collaborative agreement, supervision or delegation involving a physician or another health provider, and several of them offer a route out of it after a set amount of experience. Check your state's entry in the Full Practice Authority guide before you plan a practice. An owner's income depends on patient volume, payer mix and overhead rather than a set salary, and the owner also carries business operations and insurance credentialing.`,
        },
        ...demandFaq,
        {
            question: `Which ${brand.niche.short} specializations are employers hiring for?`,
            answer: `Employers post ${brand.niche.short} roles in family, adult-gerontology and pediatric primary care, women's health, acute care (AGACNP), emergency care (ENP), geriatrics and long-term care, correctional health, aesthetics and dermatology, and telehealth chronic-care management. Which of these is in demand depends on the region and the setting, so filter current ${brand.name} listings by specialty and state rather than relying on a national ranking. A second certification, such as an acute-care credential alongside an FNP, widens the roles you can apply for.`,
        },
        {
            question: `Are ${brand.niche.short}s eligible for loan forgiveness or incentive programs?`,
            answer: `Yes, ${brand.niche.short}s working in designated Health Professional Shortage Areas (HPSAs) may qualify for HRSA's National Health Service Corps (NHSC) loan repayment, which publishes its current award amounts and service terms at nhsc.hrsa.gov. VA ${brand.niche.short}s may qualify for the Education Debt Reduction Program (EDRP). Through the NHSC State Loan Repayment Program, HRSA also funds loan repayment programs that participating states and territories run for clinicians in HPSAs, and ${brand.niche.short}s are among the disciplines those programs can accept. Each state sets its own eligible disciplines, sites and terms, so check your state's program through its primary care office or HRSA's State Loan Repayment Program contacts page on nhsc.hrsa.gov.`,
        },
    ];
}

/* Static CSS only: no template interpolation in style blocks.

   Contrast. On leaf tint #DCEFE3: a question is ink #3A1626 (13.2:1), its
   hover #9C134F (6.7:1), the heading's coloured word leaf #23704E (5.0:1).
   An open question sits on white, where its answer is #4E3440 (11.1:1).
   The plus mark is berry on white, and white on berry once open (6.3:1).

   The FAQ is the home page's last band. As on the artboard, the plum footer
   (components/Footer.tsx) rises 48px over it so its rounded top corners sit
   on leaf tint, not cream: the page sets --site-footer-pull while this band
   is on it, and the band carries the same 48px as extra bottom padding, so
   the footer never covers a question. Every other page leaves the pull
   unset. */
const FAQ_CSS = `
:root:has(.hp-faq-wrap) { --site-footer-pull: -48px; }
.hp-faq-wrap {
    background: #DCEFE3;
    padding: var(--be-band-pad-y) var(--be-band-gutter) calc(var(--be-band-pad-y) + 48px);
}
.hp-faq-inner {
    max-width: var(--be-band-max);
    margin: 0 auto;
    display: grid;
    grid-template-columns: minmax(0, 0.72fr) minmax(0, 1.28fr);
    gap: 40px clamp(40px, 6vw, 104px);
}
/* The heading on top, its picture at the foot of the column, beside the
   last questions. */
.hp-faq-side {
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: space-between;
    gap: clamp(26px, 2.8vw, 40px);
}
.hp-faq-h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(38px, 4.3vw, 66px);
    line-height: 1.02;
    letter-spacing: -0.02em;
    color: #3A1626;
    text-wrap: balance;
}
.hp-faq-h2 em { font-style: normal; color: #23704E; }
/* A speech bubble: a circle with one corner left nearly square. */
.hp-faq-pic {
    position: relative;
    width: min(100%, 340px);
    aspect-ratio: 1 / 1;
    border-radius: 50% 50% 50% 12%;
    overflow: hidden;
    background: #FFDCC6;
}
.hp-faq-pic img {
    object-fit: contain;
    box-sizing: border-box;
    padding: 9%;
}
.hp-faq-list {
    min-width: 0;
    align-self: start;
    border-bottom: 1px solid #B7D6C2;
}
.hp-faq-list:has(.hp-faq-item:last-child[open]) { border-bottom-color: transparent; }
.hp-faq-item { border-top: 1px solid #B7D6C2; }
/* An open question lifts onto a white card. The card reaches past the rules
   on both sides, so its words stay in line with the closed questions. The
   reach is the band's side gutter less 24px, from 12px to 26px: a fixed 26px
   ran the card to the screen's edge at 768, where the gutter is 27px, and to
   within 10px of it at 1024 (the same rule as /contact's questions). */
.hp-faq-item[open] {
    --hp-faq-reach: clamp(12px, calc(var(--be-band-gutter) - 24px), 26px);
    margin: 10px calc(-1 * var(--hp-faq-reach));
    padding: 4px var(--hp-faq-reach) 0;
    border-top-color: transparent;
    border-radius: 30px;
    background: #FFFFFF;
    box-shadow: 0 18px 40px rgba(35, 112, 78, 0.13);
}
.hp-faq-item:first-child[open] { margin-top: 0; }
.hp-faq-item[open] + .hp-faq-item { border-top-color: transparent; }
.hp-faq-item summary {
    cursor: pointer;
    list-style: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    min-height: 74px;
    box-sizing: border-box;
    padding: 14px 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(19px, 1.6vw, 24px);
    line-height: 1.24;
    color: #3A1626;
    border-radius: 18px;
    transition: color 0.18s ease;
}
.hp-faq-item summary::-webkit-details-marker { display: none; }
.hp-faq-item summary::marker { content: ''; }
.hp-faq-item summary:hover { color: #9C134F; }
.hp-faq-item summary:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; box-shadow: none; }
.hp-faq-mark {
    flex: 0 0 auto;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: #FFFFFF;
    color: #B8185F;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background-color 0.2s ease, color 0.2s ease;
}
.hp-faq-mark-v {
    transition: transform 0.25s ease;
    transform-box: fill-box;
    transform-origin: center;
}
.hp-faq-item summary:hover .hp-faq-mark,
.hp-faq-item[open] .hp-faq-mark { background: #B8185F; color: #FFFFFF; }
.hp-faq-item[open] .hp-faq-mark-v { transform: rotate(90deg); }
.hp-faq-answer {
    margin: 0;
    padding: 0 68px 28px 0;
    max-width: 68ch;
    font-size: 16px;
    line-height: 1.68;
    color: #4E3440;
}
/* The answer settles in once, as its question opens. */
.hp-faq-item[open] .hp-faq-answer { animation: hp-faq-answer-in 0.3s ease both; }
@keyframes hp-faq-answer-in {
    from { opacity: 0; transform: translateY(-6px); }
}
/* One column: the heading and its picture side by side on top. */
@media (max-width: 1023px) {
    .hp-faq-inner { grid-template-columns: minmax(0, 1fr); }
    .hp-faq-side { flex-direction: row; align-items: center; }
    .hp-faq-pic { flex: 0 0 auto; width: clamp(150px, 24vw, 220px); }
}
@media (max-width: 760px) {
    .hp-faq-pic { display: none; }
    .hp-faq-item summary { min-height: 62px; gap: 14px; padding: 12px 0; font-size: 18px; }
    .hp-faq-mark { width: 38px; height: 38px; }
    .hp-faq-item[open] { margin: 8px -12px; padding: 2px 12px 0; border-radius: 24px; }
    .hp-faq-answer { padding: 0 0 22px; font-size: 15.5px; }
}
@media (prefers-reduced-motion: reduce) {
    .hp-faq-item summary, .hp-faq-mark, .hp-faq-mark-v { transition: none; }
    .hp-faq-item[open] .hp-faq-answer { animation: none; }
}
@media print {
    .hp-faq-item[open] .hp-faq-answer { animation: none; }
}
`;

export default async function HomepageFAQ() {
    const topStates = await getTopStatesByJobCount();
    const faqs = buildHomepageFaqs(topStates);

    const faqSchema = {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqs.map((faq) => ({
            '@type': 'Question',
            name: faq.question,
            acceptedAnswer: {
                '@type': 'Answer',
                text: faq.answer,
            },
        })),
    };

    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
            />
            <section className="hp-faq-wrap" aria-labelledby="home-faq-heading">
                <style>{FAQ_CSS}</style>
                <div className="hp-faq-inner">
                    <div className="hp-faq-side">
                        <h2 id="home-faq-heading" className="hp-faq-h2">
                            {brand.niche.long} Career & Job <em>FAQs</em>
                        </h2>
                        <div className="hp-faq-pic">
                            <Image
                                src="/images/berry/scenes/outpatient.webp"
                                alt=""
                                fill
                                sizes="(max-width: 760px) 1px, (max-width: 1023px) 220px, 340px"
                            />
                        </div>
                    </div>

                    <div className="hp-faq-list">
                        {faqs.map((faq) => (
                            <details key={faq.question} className="hp-faq-item" open={faq === faqs[0]} data-phone-fold="">
                                <summary>
                                    {faq.question}
                                    <span aria-hidden="true" className="hp-faq-mark">
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round">
                                            <path d="M5 12h14" />
                                            <path className="hp-faq-mark-v" d="M12 5v14" />
                                        </svg>
                                    </span>
                                </summary>
                                <p className="hp-faq-answer">{faq.answer}</p>
                            </details>
                        ))}
                    </div>
                </div>
            </section>
        </>
    );
}
