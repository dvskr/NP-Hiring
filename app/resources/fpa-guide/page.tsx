import { brand } from '@/config/brand';
import { Metadata } from 'next';
import Link from 'next/link';
import { Shield, MapPin, CheckCircle, AlertTriangle, XCircle } from 'lucide-react';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import GuidePromo from '@/components/guides/GuidePromo';
import { getStatesByAuthority, type PracticeAuthority } from '@/lib/state-practice-authority';
import { STAT_SOURCES } from '@/lib/stats-sources';
// P6 #10: this guide carried Article JSON-LD + a review stamp but no
// E-E-A-T byline. Visible byline and schema both derive from
// brand.editorial.reviewer (config/brand.ts) so they can never disagree —
// same wiring as app/blog/[slug]/page.tsx.
import EditorialByline, { editorialSchemaFields } from '@/components/EditorialByline';

// Bump on each editorial review pass — Article.dateModified should reflect
// real freshness, not be permanently frozen at the original publish date.
// Update at least quarterly; sooner if NLC membership or state authority
// classifications change.
// 2026-11-07: the day of the page's last copy change (the guides store card,
// after the 2026-10-13 plain copy pass), which is also the page's sitemap
// lastmod (PAGE_CONTENT_DATES in app/api/sitemaps/lastmod.ts). The visible
// "Last Updated" line and Article.dateModified print this day, so the page
// and the sitemap agree (rank audit 2026-12-04 B19); keep the two in step.
const PUBLISHED_AT = '2026-03-19';
const LAST_REVIEWED = '2026-11-07';

/* ─────────────────────────────────────────────────────────────────────────
 * INDEXING AUDIT CQ-13 (2026-09-28): ONE PAGE PER INTENT
 * ─────────────────────────────────────────────────────────────────────────
 * This guide and /scope-of-practice both printed every state's
 * classification and rule (41 to 46% of their text was shared), so two URLs
 * competed for one "practice authority by state" query. /scope-of-practice
 * is now the one state-by-state reference: the sortable explorer and a
 * section per state. This page answers the other question, what full
 * practice authority means and what it changes about how an NP works and
 * gets paid, and sends every "what is the rule in my state" reader to the
 * explorer (SCOPE_EXPLORER_PATH) instead of repeating the state table.
 * Tier counts stay in the hero because they come from the same dataset.
 */
const SCOPE_EXPLORER_PATH = '/scope-of-practice';

/* ─────────────────────────────────────────────────────────────────────────
 * P2 #22 — UNSOURCED CLAIMS REMOVED FROM THIS PAGE
 * ─────────────────────────────────────────────────────────────────────────
 * Four claims were asserted as fact with nothing behind them:
 *   1. A double-digit percentage salary premium for full-practice states —
 *      rendered as a hero stat card, an FAQ answer, AND the meta
 *      description. No survey, dataset, or citation anywhere in the repo
 *      supports it.
 *   2. A multiple claiming full-practice states have several times more
 *      private practice owners — same problem.
 *   3. A claim that full-practice states have more openings per capita —
 *      same problem.
 *   4. An NLC member count that contradicted the repo's own compact
 *      dataset, which then yielded 38 member states.
 * Claims 1-3 are gone; the salary section now explains the MECHANISMS
 * practice authority actually controls (all readable off
 * lib/state-practice-authority.ts) and links to live per-state pay data
 * rather than inventing a premium.
 *
 * CLAIM 4 — SECOND PASS. The first fix replaced the typed "41 states" with
 * a count DERIVED from LICENSE_GUIDE_NLC_NON_MEMBERS (which yielded 38).
 * That made the claim self-consistent with the licensure series without
 * making it TRUE, and a derived number reads more authoritative than a
 * typed one. Checked against the NLC's own site and the public roster on
 * 2026-07-29: NCSBN published 43 member JURISDICTIONS (41 states plus
 * territories), and the repo's non-member set was wrong in five places: it
 * omitted Alaska (a genuine non-member with only pending legislation) and
 * listed Connecticut, Massachusetts, Rhode Island, and Washington as
 * non-members when all four had joined (Massachusetts by enactment, with
 * implementation still pending).
 *
 * Correcting that set was kept out of this page's edit because it feeds the
 * 51 licensure guides and the state hubs. That change has since landed:
 * on 2026-08-11 the set was corrected and verified against the live NCSBN
 * roster, with Massachusetts moved to LICENSE_GUIDE_NLC_ENACTED_PENDING.
 * Both sets live in lib/blog-license-guides.ts beside
 * NLC_ROSTER_VERIFIED_AT, which records the latest verification, and
 * /scope-of-practice prints each state's status with that date.
 *
 * This page still publishes NO membership count and no membership list, by
 * choice: it explains what the compact does and sends the reader to the
 * live NCSBN map, the same rule /resources/1099-vs-w2 applies to annually
 * indexed IRS figures. A count or list here would only be as current as the
 * last roster check, so it would need the roster re-verified on a fixed
 * cadence and the date printed beside it, and per-state status already has
 * that home on /scope-of-practice (audit CQ-13 above).
 */

/**
 * JSON-LD serializer matching the repo convention (see app/companies/page.tsx
 * and app/for-employers/resources/how-to-hire/page.tsx): angle brackets are
 * escaped so no serialized value can terminate the surrounding script element.
 */
const ldJson = (obj: unknown): string =>
  JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');

/** Live NLC roster — the only place this page will point for membership. */
const NLC_MAP_URL = 'https://www.nursecompact.com/';

const NP = brand.niche.short;

/* ─────────────────────────────────────────────────────────────────────────
 * TIER COPY RULE (2026-09 practice-authority accuracy pass)
 * ─────────────────────────────────────────────────────────────────────────
 * This page used to print each state's verified `details` string from
 * lib/state-practice-authority.ts in a table (now on /scope-of-practice,
 * audit CQ-13). The explainer copy around it used to turn
 * the TIER into a per-state rule ("without physician oversight", "the
 * physician does not need to be on-site", "requires physician supervision",
 * "you need a collaborating or supervising physician in place first"), and
 * every one of those contradicted rows on this same page: the transition
 * states under Full Practice (CO, CT, MA, MD, ME, MN, NE, NV, NY, SD, VT),
 * Alabama's part-time on-site rule, the routes out of the agreement in AR,
 * IL, KY, NJ, WI and WV, and the Restricted rows for CA, FL, MI, OK, SC and VA.
 *
 * Tier copy now says only what AANP's classification means, attributed to
 * AANP, and says plainly that states within a tier differ. The three
 * meanings are close paraphrases of AANP's own definitions
 * (https://www.aanp.org/advocacy/state/state-practice-environment, map
 * marked "Updated: 05/2026", read 2026-09-25). One qualifier is dropped on
 * purpose: AANP calls the reduced and restricted arrangements "career-long",
 * which the verified rows for AR, IL, KY, NJ, WI, WV, CA, FL, OK and VA
 * contradict. Any sentence about ONE state belongs in that state's
 * `details`, never here.
 *
 * The reduced and restricted meanings keep AANP's OPENING clause ("reduces"
 * or "restricts the ability ... to engage in at least one element") and give
 * its mechanisms as examples, the same shape getAanpTierDefinition uses. An
 * earlier wording made the mechanism the placement rule ("restricts ... by
 * requiring supervision"). Read that way, this page's own table contradicted
 * itself: Maine, Massachusetts and Nevada (supervised periods) would be
 * Restricted, and CT, MN, NY, SD and VT (a collaborative transition) would be
 * Reduced, yet AANP lists all eight as Full Practice.
 */
const AANP_TIER_MEANING: Record<PracticeAuthority, string> = {
  full: `state law lets ${NP}s evaluate patients, diagnose, order and interpret diagnostic tests, and initiate and manage treatments, including prescribing medications and controlled substances, under the exclusive licensure authority of the state board of nursing`,
  reduced: `state law reduces the ability of ${NP}s to engage in at least one element of ${NP} practice, for example through a regulated collaborative agreement with another health provider or a limit on the setting of one or more elements of ${NP} practice`,
  restricted: `state law restricts the ability of ${NP}s to engage in at least one element of ${NP} practice, for example through supervision, delegation or team management by another health provider`,
};

/** How states inside each tier differ, as the verified per-state rows show. */
const TIER_VARIATION: Record<PracticeAuthority, string> = {
  // Prescribing is limited for NEWER NPs (Colorado's provisional authority,
  // Nevada's Schedule II protocol, Massachusetts' supervised prescribing),
  // and it is not a condition of independent practice: Colorado's own row
  // says its NPs practice independently while prescribing is provisional.
  full: `Several of these states require a transition period of collaborative or supervised practice before an ${NP} practices independently, and some limit prescribing for newer ${NP}s.`,
  reduced: `What the agreement covers differs by state, and several of these states offer a route out of it after a set amount of experience.`,
  restricted: `The arrangement differs by state, and some of these states offer a route to practice or prescribe without it after a set amount of experience.`,
};

/**
 * The within-tier warning every tier-level passage on this page carries.
 *
 * It names Full Practice states explicitly rather than inlining
 * TIER_VARIATION.full ("Several of these states"): in FAQ 2, which is also the
 * FAQPage JSON-LD answer, this note follows the Restricted clause directly, so
 * "these states" read as the Restricted states and the transition warning for
 * Full Practice states disappeared from both the visible answer and the
 * structured data.
 */
const WITHIN_TIER_NOTE = `States in the same tier do not share one rule. Several Full Practice states require a transition period of collaborative or supervised practice before an ${NP} practices independently, and some limit prescribing for newer ${NP}s. Several Reduced and Restricted states offer a route out of the agreement or supervision, or out of part of it, after a set amount of experience.`;

// P0 OG sweep: edge-generated card via /api/og — the previous Supabase
// page-screenshot 400'd on every share (pattern: app/for-employers/page.tsx).
// Absolute URL because it also feeds Article JSON-LD `image`.
const HERO_IMAGE = `${brand.baseUrl}/api/og?title=${encodeURIComponent(`${brand.niche.short} Full Practice Authority Guide`)}&type=page`;

const PAGE_TITLE = `What Full Practice Authority Means for ${brand.niche.short}s`;
const PAGE_DESCRIPTION = `What full practice authority (FPA) means for ${brand.niche.descriptor}s: AANP's three practice environments, why states in one tier set different rules, and what practice authority changes about prescribing, telehealth, contract work and pay.`;

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: `${PAGE_DESCRIPTION} Each state's own rule is in the scope of practice explorer.`,
  keywords: [`${brand.niche.short} full practice authority`, 'what is full practice authority', `${brand.niche.short} practice environment`, `${brand.niche.short} prescriptive authority`, `${brand.niche.short} transition to practice`, 'reduced and restricted practice'],
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    type: 'article',
    images: [{ url: HERO_IMAGE, width: 1200, height: 630, alt: `${brand.niche.short} Full Practice Authority Guide` }],
  },
  twitter: {
    card: 'summary_large_image',
    title: PAGE_TITLE,
    images: [HERO_IMAGE],
  },
  alternates: { canonical: `${brand.baseUrl}/resources/fpa-guide` },
};

export default function FPAGuidePage() {
  const fullStates = getStatesByAuthority('full');
  const reducedStates = getStatesByAuthority('reduced');
  const restrictedStates = getStatesByAuthority('restricted');

  // D.C. is a jurisdiction in the dataset, not a state, so `fullStates` already
  // counts it. Both places below render "<n> states + DC", which double-counted
  // it. Subtract it so the figure reads 27 states + DC — matching
  // STAT_SOURCES.fullPracticeStates (AANP), the same number /jobs, /faq,
  // /salary-guide and /for-employers cite.
  const fullStateCount = fullStates.filter((s) => s !== 'District of Columbia').length;

  const fpaFaqs = [
    {
      question: `What is Full Practice Authority for ${brand.niche.short}s?`,
      answer: `Full Practice Authority (FPA) is one of the three practice environments AANP uses to classify state law. AANP classifies a state as Full Practice when ${AANP_TIER_MEANING.full}. The classification describes the state's law, not every ${NP} in it. ${TIER_VARIATION.full} Check your state's entry in the ${brand.name} scope of practice explorer before assuming independent practice from your first day.`
    },
    {
      question: "How many states have Full Practice Authority for nurse practitioners?",
      answer: `AANP classifies ${fullStateCount} states plus Washington D.C. as Full Practice (${STAT_SOURCES.fullPracticeStates.source}, ${STAT_SOURCES.fullPracticeStates.asOf}). It classifies ${reducedStates.length} states as Reduced Practice, where ${AANP_TIER_MEANING.reduced}, and ${restrictedStates.length} states as Restricted Practice, where ${AANP_TIER_MEANING.restricted}. ${WITHIN_TIER_NOTE} Classifications change as state legislatures act, so confirm against the AANP State Practice Environment map before relying on one.`
    },
    {
      question: `Does Full Practice Authority affect ${brand.niche.short} pay?`,
      answer: `It changes what you are able to do, which in turn shapes what you can be paid for. A state's practice rules decide whether, and after how much experience, you can practice without a collaborative or supervisory agreement, whether independent contract or telehealth work there means arranging one, and whether a collaborator's fee comes out of your revenue. Those rules differ within each tier, so read your state's entry rather than relying on its classification. Pay itself varies far more by setting, specialty, experience, and local market than by classification alone. For real numbers, use the state pages in our salary guide, which publish a median computed from live postings in that state once enough employers disclose pay.`
    },
    {
      question: `Can ${brand.niche.short}s prescribe controlled substances in all states?`,
      answer: `${brand.niche.short}s can prescribe controlled substances in all 50 states, but each state sets its own conditions, and they do not follow the three tiers neatly. Some Full Practice states limit prescribing for newer ${NP}s, for example through provisional prescriptive authority, a physician-approved protocol for Schedule II drugs, or supervised prescribing. In some Reduced and Restricted states the rules for controlled substances are stricter than for other prescription drugs. Check your state's entry in the ${brand.name} scope of practice explorer. Prescribing controlled substances also requires a DEA registration.`
    },
    {
      question: `What is the Nurse Licensure Compact (NLC) and how does it help ${brand.niche.short}s?`,
      answer: `The NLC lets a registered nurse hold one multistate RN license that is recognized across member states. It covers the RN license underpinning your credential, not the APRN license itself (${brand.niche.short}s still apply for APRN licensure state by state), but it removes the RN endorsement step, which is often the slowest part of adding a state. Most states have joined and Washington D.C. has not. Membership moves as legislatures act, and several jurisdictions sit between enactment and implementation. Check the current roster on the NCSBN compact map at ${NLC_MAP_URL} for each state you plan to cover, and plan extra lead time wherever the compact does not reach.`
    },
  ];

  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--bg-primary)' }}>
      <BreadcrumbSchema items={[
        { name: "Home", url: brand.baseUrl },
        { name: "Resources", url: `${brand.baseUrl}/resources` },
        { name: "Full Practice Authority Guide", url: `${brand.baseUrl}/resources/fpa-guide` }
      ]} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: ldJson({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: fpaFaqs.map((faq) => ({
              '@type': 'Question',
              name: faq.question,
              acceptedAnswer: { '@type': 'Answer', text: faq.answer },
            })),
          }),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: ldJson({
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: PAGE_TITLE,
            description: PAGE_DESCRIPTION,
            datePublished: PUBLISHED_AT,
            dateModified: LAST_REVIEWED,
            image: HERO_IMAGE,
            author: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name },
            publisher: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name, url: brand.baseUrl },
            // {} while brand.editorial.reviewer is null; the real reviewer's
            // Person record when configured. Never a fabricated name.
            ...editorialSchemaFields(),
          }),
        }}
      />

      {/* Hero Section */}
      <section className="bg-gradient-to-r from-pink-700 to-pink-800 text-white py-12 md:py-16">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-white/10 mb-6">
              <Shield className="w-8 h-8" />
            </div>
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold mb-4">
              {PAGE_TITLE}
            </h1>
            <p className="text-sm text-pink-200 text-center mt-2 mb-4">
              {/* Audit P0 #23: render the real review date (same constant the
                  Article schema emits) — never render time, which fabricated
                  freshness and contradicted dateModified. */}
              Last Updated: {new Date(`${LAST_REVIEWED}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })}
            </p>
            <p className="text-lg md:text-xl text-pink-100 mb-6">
              AANP&apos;s three practice environments, and what each one changes about how {brand.niche.descriptor}s work and get paid
            </p>
            <div className="flex flex-wrap justify-center gap-6 md:gap-8 mt-8">
              {/* fullStates includes D.C. as a jurisdiction; the hero used
                  its raw length (28) while the section below read "27 states
                  + DC". Both now render fullStateCount so the page cannot
                  contradict itself or STAT_SOURCES.fullPracticeStates. */}
              <div className="text-center">
                <div className="text-3xl font-bold">{fullStateCount}</div>
                <div className="text-sm text-pink-100">Full Practice states (+ DC)</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold">{reducedStates.length}</div>
                <div className="text-sm text-pink-100">Reduced Practice</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold">{restrictedStates.length}</div>
                <div className="text-sm text-pink-100">Restricted Practice</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="container mx-auto px-4 py-8 md:py-12">
        <div className="max-w-5xl mx-auto">

          {/* P6 #10: visible review-status byline — renders the honest
              editorial-team state while brand.editorial.reviewer is null,
              the named credentialed reviewer once contracted. */}
          <div className="mb-8">
            <EditorialByline variant="hero" />
          </div>

          {/* What is FPA */}
          <div className="mb-8 md:mb-12">
            <div className="rounded-xl p-6 md:p-8" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
              <h2 className="text-2xl font-bold mb-4" style={{ color: 'var(--text-primary)' }}>
                What is Full Practice Authority (FPA)?
              </h2>
              <p className="mb-4" style={{ color: 'var(--text-secondary)' }}>
                Full Practice Authority is one of three practice environments AANP uses to classify state law for {brand.niche.short}s ({brand.niche.descriptor}s).
              </p>
              <p className="mb-4" style={{ color: 'var(--text-secondary)' }}>
                {WITHIN_TIER_NOTE} <strong>Read your state&apos;s entry in the <Link href={SCOPE_EXPLORER_PATH} className="hover:underline" style={{ color: 'var(--color-primary)' }}>scope of practice explorer</Link></strong> before deciding how you can practice there.
              </p>
              {/* Each card: AANP's meaning for the tier, then how states inside
                  it differ. Never a per-state rule (see TIER COPY RULE). */}
              <div className="grid md:grid-cols-3 gap-4 mt-6">
                <div className="p-4 rounded-lg bg-green-50 border border-green-200">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle className="h-5 w-5 text-green-600" />
                    <h3 className="font-semibold text-green-800">Full Practice Authority</h3>
                  </div>
                  <p className="text-sm text-green-700">AANP places a state here when {AANP_TIER_MEANING.full}.</p>
                  <p className="text-sm text-green-700 mt-2">{TIER_VARIATION.full}</p>
                  <p className="text-xs text-green-600 mt-2 font-semibold">{fullStateCount} states + DC</p>
                </div>
                <div className="p-4 rounded-lg bg-yellow-50 border border-yellow-200">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertTriangle className="h-5 w-5 text-yellow-600" />
                    <h3 className="font-semibold text-yellow-800">Reduced Practice</h3>
                  </div>
                  <p className="text-sm text-yellow-700">AANP places a state here when {AANP_TIER_MEANING.reduced}.</p>
                  <p className="text-sm text-yellow-700 mt-2">{TIER_VARIATION.reduced}</p>
                  <p className="text-xs text-yellow-600 mt-2 font-semibold">{reducedStates.length} states</p>
                </div>
                <div className="p-4 rounded-lg bg-orange-50 border border-orange-200">
                  <div className="flex items-center gap-2 mb-2">
                    <XCircle className="h-5 w-5 text-orange-600" />
                    <h3 className="font-semibold text-orange-800">Restricted Practice</h3>
                  </div>
                  <p className="text-sm text-orange-700">AANP places a state here when {AANP_TIER_MEANING.restricted}.</p>
                  <p className="text-sm text-orange-700 mt-2">{TIER_VARIATION.restricted}</p>
                  <p className="text-xs text-orange-600 mt-2 font-semibold">{restrictedStates.length} states</p>
                </div>
              </div>
            </div>
          </div>

          {/* How to read a state's rule (CQ-13). The per-state table lives
              on /scope-of-practice; this section says what to look for in a
              state's entry instead of repeating the 51 rows here. */}
          <div className="mb-8 md:mb-12">
            <div className="rounded-xl p-6 md:p-8" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
              <h2 className="text-2xl font-bold mb-4" style={{ color: 'var(--text-primary)' }}>
                How to Read Your State&apos;s Practice Rule
              </h2>
              <p className="mb-4" style={{ color: 'var(--text-secondary)' }}>
                The tier is a starting point, not the rule. The rule that governs your practice is your state&apos;s own, and the{' '}
                <Link href={SCOPE_EXPLORER_PATH} className="font-medium hover:underline" style={{ color: 'var(--color-primary)' }}>scope of practice explorer</Link>{' '}
                prints it for every state and DC, beside a link to that state&apos;s board of nursing. When you read your state&apos;s entry, look for four things:
              </p>
              <ul className="space-y-3 text-sm mb-5" style={{ color: 'var(--text-secondary)' }}>
                <li className="flex gap-2"><CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0 mt-0.5" aria-hidden="true" /><span><strong>A transition period.</strong> Whether a newly licensed {NP} first practices for a set number of hours or years under a collaborative or supervised arrangement, and how that time has to be documented.</span></li>
                <li className="flex gap-2"><CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0 mt-0.5" aria-hidden="true" /><span><strong>Who may be the other party.</strong> Whether an agreement can be with an experienced {NP} or another advanced practice registered nurse, or only with a physician, and whether that person must hold a license in the same state.</span></li>
                <li className="flex gap-2"><CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0 mt-0.5" aria-hidden="true" /><span><strong>Prescribing conditions.</strong> Whether controlled substances, or particular schedules of them, carry their own protocol, mentorship or delegation.</span></li>
                <li className="flex gap-2"><CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0 mt-0.5" aria-hidden="true" /><span><strong>A route out.</strong> Whether experience, a board application or a license designation removes the agreement, or part of it.</span></li>
              </ul>
              <p className="text-sm mb-5" style={{ color: 'var(--text-secondary)' }}>
                Then confirm the current rule with the state board of nursing before you plan a practice, a contract or a move around it.
              </p>
              <Link href={SCOPE_EXPLORER_PATH} className="inline-block bg-pink-700 text-white px-6 py-3 rounded-lg font-medium hover:bg-pink-800 transition-colors">
                Find your state in the scope of practice explorer
              </Link>
            </div>
          </div>

          {/* Salary Impact */}
          <div className="mb-8 md:mb-12">
            <div className="rounded-xl p-6 md:p-8" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
              <h2 className="text-2xl font-bold mb-4" style={{ color: 'var(--text-primary)' }}>
                What Practice Authority Changes About Your Earning Options
              </h2>
              <p className="mb-4" style={{ color: 'var(--text-secondary)' }}>
                Practice authority is a legal classification, not a pay scale. It decides which ways of earning are open to you in that state. The national median annual wage for {brand.niche.descriptor}s is {STAT_SOURCES.npMedianWageBls.formatted} ({STAT_SOURCES.npMedianWageBls.source}). What changes from state to state is the structure around that number:
              </p>
              <ul className="space-y-3 text-sm mb-5" style={{ color: 'var(--text-secondary)' }}>
                <li className="flex gap-2"><CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0 mt-0.5" aria-hidden="true" /><span><strong>Whether you need an agreement to practice on your own.</strong> That turns on your state&apos;s own rules, not only its tier. Many Full Practice states allow independent practice once you are licensed, but several first require a transition period of collaborative or supervised practice. Most Reduced and Restricted states require a collaborative agreement, supervision or delegation involving a physician or another health provider, and several of them offer a route out of it after a set amount of experience.</span></li>
                <li className="flex gap-2"><CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0 mt-0.5" aria-hidden="true" /><span><strong>Whether a collaboration fee comes out of your revenue.</strong> Where an agreement is required, the collaborator is typically compensated for it, an ongoing cost against your income that a colleague practicing without an agreement does not carry. Fees are negotiated privately and vary widely, so treat any quoted figure with caution.</span></li>
                <li className="flex gap-2"><CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0 mt-0.5" aria-hidden="true" /><span><strong>How easily you can take contract and telehealth work.</strong> Independent 1099 and telehealth arrangements are simplest where no supervisory relationship has to be arranged and maintained in each state you cover.</span></li>
                <li className="flex gap-2"><AlertTriangle className="h-4 w-4 text-yellow-500 flex-shrink-0 mt-0.5" aria-hidden="true" /><span><strong>Check your state&apos;s entry, whatever its tier.</strong> Transition periods, prescribing limits and routes out of an agreement are set state by state, so read your state&apos;s entry in the <Link href={SCOPE_EXPLORER_PATH} className="font-medium hover:underline" style={{ color: 'var(--color-primary)' }}>scope of practice explorer</Link> before planning how you will practice there.</span></li>
              </ul>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                For actual pay rather than classification, the <Link href="/salary-guide" className="font-medium hover:underline" style={{ color: 'var(--color-primary)' }}>{brand.niche.short} salary guide</Link> computes state medians from live postings once enough employers disclose pay. If independent practice is the goal, the <Link href="/resources/private-practice-guide" className="font-medium hover:underline" style={{ color: 'var(--color-primary)' }}>private practice startup guide</Link> covers entity formation, credentialing, and a revenue model, and the <Link href="/resources/1099-vs-w2" className="font-medium hover:underline" style={{ color: 'var(--color-primary)' }}>1099 vs W2 guide</Link> shows what a contract has to pay to beat a salaried package.
              </p>
            </div>
          </div>

          {/* Telehealth & Cross-State Practice */}
          <div className="mb-8 md:mb-12">
            <div className="rounded-xl p-6 md:p-8" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
              <div className="flex items-center gap-3 mb-4">
                <MapPin className="h-6 w-6" style={{ color: 'var(--color-primary)' }} />
                <h2 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  Cross-State Telehealth &amp; Prescriptive Authority
                </h2>
              </div>
              <p className="mb-4" style={{ color: 'var(--text-secondary)' }}>
                For remote and telehealth {brand.niche.short}s, practice authority in the <strong>patient&apos;s state</strong> determines your scope, not your home state. Key considerations:
              </p>
              <ul className="space-y-3 text-sm" style={{ color: 'var(--text-secondary)' }}>
                <li className="flex gap-2"><CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0 mt-0.5" /><span>You must hold an APRN license in each state where your patients are located</span></li>
                <li className="flex gap-2"><CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0 mt-0.5" /><span>DEA registration is required in each state where you prescribe controlled substances</span></li>
                <li className="flex gap-2"><CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0 mt-0.5" /><span>Some telehealth companies handle multi-state licensing and credentialing for you</span></li>
                <li className="flex gap-2"><AlertTriangle className="h-4 w-4 text-yellow-500 flex-shrink-0 mt-0.5" /><span>Where the patient&apos;s state requires a collaborative agreement, supervision or a transition period, that requirement applies to your practice there, and some states require your collaborator to hold a license in that state</span></li>
                <li className="flex gap-2"><AlertTriangle className="h-4 w-4 text-yellow-500 flex-shrink-0 mt-0.5" /><span>Pandemic-era telehealth waivers have mostly expired, so verify current requirements</span></li>
                <li className="flex gap-2"><CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0 mt-0.5" /><span>The Nurse Licensure Compact can remove the RN endorsement step in member states, but not the APRN application. Membership and implementation dates change, so confirm each state against the <a href={NLC_MAP_URL} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline" style={{ color: 'var(--color-primary)' }}>NCSBN compact map</a></span></li>
              </ul>
              <p className="text-sm mt-4" style={{ color: 'var(--text-secondary)' }}>
                Browse <Link href="/jobs/remote" className="font-medium hover:underline" style={{ color: 'var(--color-primary)' }}>remote {brand.niche.short} jobs</Link> or <Link href="/jobs/telehealth" className="font-medium hover:underline" style={{ color: 'var(--color-primary)' }}>telehealth positions</Link> that handle multi-state licensing.
              </p>
            </div>
          </div>

          {/* FAQ Section */}
          <div className="mb-8 md:mb-12">
            <div className="rounded-xl p-6 md:p-8" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
              <h2 className="text-2xl font-bold mb-6" style={{ color: 'var(--text-primary)' }}>Frequently Asked Questions</h2>
              {fpaFaqs.map((faq, idx) => (
                <div key={idx} className="mb-6 last:mb-0">
                  <h3 className="font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>{faq.question}</h3>
                  <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{faq.answer}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Related Resources — P2 #22: the /resources guide cluster now
              cross-links in all directions from every member page. */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            <Link href={SCOPE_EXPLORER_PATH} className="block p-4 rounded-lg hover:shadow-sm transition-all" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
              <h3 className="font-semibold" style={{ color: 'var(--color-primary)' }}>Scope of practice by state</h3>
              <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>Every state&apos;s classification and its own rule, with board of nursing links.</p>
            </Link>
            <Link href="/resources/1099-vs-w2" className="block p-4 rounded-lg hover:shadow-sm transition-all" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
              <h3 className="font-semibold" style={{ color: 'var(--color-primary)' }}>1099 vs W2 guide</h3>
              <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>How self-employment tax works and what a contract must pay to match a salary.</p>
            </Link>
            <Link href="/resources/private-practice-guide" className="block p-4 rounded-lg hover:shadow-sm transition-all" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
              <h3 className="font-semibold" style={{ color: 'var(--color-primary)' }}>Private practice startup guide</h3>
              <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>Entity formation, credentialing, EHR, and a transparent revenue model.</p>
            </Link>
            <Link href="/salary-guide" className="block p-4 rounded-lg hover:shadow-sm transition-all" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
              <h3 className="font-semibold" style={{ color: 'var(--color-primary)' }}>{brand.niche.short} salary guide</h3>
              <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>State-by-state pay computed from live postings.</p>
            </Link>
          </div>

          <GuidePromo
            slug="first-year-playbook"
            heading="Working through transition hours or a collaborative agreement?"
            pitch="Practice authority, transition hours and a five-year plan, with a full chapter on collaborative agreements."
            style={{ marginBottom: '32px' }}
          />

          {/* CTA */}
          <div className="text-center py-8">
            <h2 className="text-2xl font-bold mb-6" style={{ color: 'var(--text-primary)' }}>
              Find {brand.niche.short} Jobs in Your State
            </h2>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/jobs" className="inline-block bg-pink-700 text-white px-8 py-3 rounded-lg font-medium hover:bg-pink-800 transition-colors">Browse All Jobs</Link>
              <Link href="/salary-guide" className="inline-block bg-white px-8 py-3 rounded-lg font-medium border border-pink-200 hover:bg-pink-50 transition-colors" style={{ color: 'var(--color-primary)' }}>View Salary Guide</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
