/**
 * Niche content map — the per-niche lists of AUTHORED blog slugs that
 * CODE links to (as opposed to links written inside authored copy).
 * This file is DATA ONLY; the selection and rendering logic stays in
 * the consuming components.
 *
 * ── NP HIRING CONTENT STATUS (2026-07-30, P1 #2/#3 · P2 · P3 #5) ─────
 * The launch content batch is authored:
 *   - Six evergreen NP posts live as .mdx in content/blog/ and are
 *     wired into every slug list below.
 *   - P2 added five application-funnel pillars as .mdx in the same
 *     directory (np-interview-questions, np-resume-guide,
 *     np-cover-letter-guide, np-salary-negotiation-guide, and the
 *     code-generated np-ceu-requirements-by-state — see
 *     lib/blog-ceu-guide.ts), wired into the sidebar slots below.
 *   - P3 #5 closed the content worklist with two regulated-adjacent
 *     guides in the same mechanism: np-malpractice-insurance-guide and
 *     np-credentialing-checklist. Both are MECHANICS-ONLY by design (no
 *     premiums, no carrier names, no invented processing times or
 *     per-state requirements) and both are pinned to that contract by
 *     tests/regressions/p3-guides-round-2-malpractice-credentialing.test.ts.
 *   - P4 added the education wedge: how-to-evaluate-np-programs and
 *     np-preceptor-guide. Both are DELIBERATELY the decision-guide slice
 *     of a bigger idea the repo has no data for — there is no Program
 *     model, no accreditation dataset, and no per-state preceptor rules
 *     anywhere in this codebase, so neither page names a school, a
 *     program, an hour count, a fee, or a jurisdiction's requirements.
 *     They teach the verification procedure and link the accreditors,
 *     boards, and certifying bodies instead. Pinned to that contract by
 *     tests/regressions/p4-content-wedges-preceptor-schools.test.ts.
 *     A future program DIRECTORY drops in behind them; it does not
 *     replace them, and it must not ship before the dataset exists.
 *   - P5 (A3) added the four-post certification guide series in the same
 *     .mdx mechanism: np-certification-overview (the track→body
 *     router), fnp-certification-aanp-vs-ancc, pmhnp-certification-guide,
 *     and agacnp-vs-agpcnp. All four are MECHANICS-ONLY (no fees, hour
 *     counts, question counts, pass rates, or renewal-cycle lengths —
 *     those live in each certifying body's handbook, which the posts link
 *     instead) and their body↔credential pairings are pinned by
 *     tests/regressions/p5-cert-guides-series.test.ts.
 *   - The 51-post licensure series is generated deterministically from
 *     lib/blog-license-guides.ts and served by lib/blog.ts as a code
 *     fallback (DB rows, synced via `npx tsx scripts/sync-blog-to-db.ts
 *     --license-guides`, take precedence). Because all 51 render from
 *     code, LICENSE_GUIDE_SERIES_PUBLISHED is now true — the gate can
 *     never 404 a subset of states.
 * The consumers still handle empty gracefully (RelatedBlogPosts /
 * HomepageBlogSection return null on empty lists) for future forks.
 *
 * ── SERVING: NO SYNC BEFORE DEPLOY (backlog 2.2, 2026-10-01) ─────────
 * Every slug below resolves without a blog_posts row (production held
 * none on 2026-10-01). lib/blog.ts serves the content/blog .mdx posts
 * (lib/blog-mdx-posts.ts) and the license series from code whenever the
 * table has no row for a slug, and the surfaces that list posts apply
 * the same rule (/blog, related posts, the sitemap, /resources,
 * /for-programs, the licensure checker's guide links). Deploying a new
 * post or a new slug here needs no database step.
 * scripts/sync-blog-to-db.ts is OPTIONAL. It copies the files into
 * blog_posts as published rows, which is only needed for what lives in
 * the table: to bring a post under /admin/blog (it lists and edits rows,
 * never the files), and to give PATCH /api/blog a row to attach an image
 * or a YouTube video to (it updates a row by slug, a post served from its
 * file carries neither, and the video sitemap lists only rows with a
 * video). A row outranks the file: a published row is the editorial
 * version, and an unpublished row takes the post down everywhere. That
 * makes a synced .mdx row a snapshot: later edits to the file stay hidden
 * until `--update` re-syncs it. (A license-guide row synced before the
 * series review date is superseded by the generator anyway:
 * isSupersededLicenseGuideRow in lib/blog.ts.)
 *
 * ── WHAT EACH MAP FEEDS ───────────────────────────────────────────────
 *   RELATED_BLOG_SLUGS       getRelevantBlogSlugs() in
 *                            components/RelatedBlogPosts.tsx — the
 *                            "Career Resources" sidebar on job detail
 *                            pages (app/jobs/[slug]/page.tsx). Slugs
 *                            are resolved through getPostBySlug(), so
 *                            a missing post silently drops out of the
 *                            sidebar rather than 404ing.
 *   HOMEPAGE_FEATURED_POSTS  components/HomepageBlogSection.tsx — the
 *                            "From the blog" section on the homepage.
 *                            These render as direct <Link> hrefs, so a
 *                            missing post is a live sitewide internal
 *                            404. Keep EMPTY until posts exist.
 *
 * ── FOR FORKS ─────────────────────────────────────────────────────────
 * Every slug listed here MUST exist as a post in content/blog/ or the
 * links 404. When re-niching the board, replace every slug below (and
 * the homepage titles/descriptions/categories) with your own authored
 * posts. Consider a future drift test that asserts each slug in this
 * file resolves to a real post in content/blog/.
 */

/**
 * Slug groups for the job-page "Career Resources" sidebar, keyed by the
 * job attribute that makes them relevant. Selection order and the
 * 3-post cap live in getRelevantBlogSlugs() in
 * components/RelatedBlogPosts.tsx.
 *
 * NP HIRING: populated with the six-post seed batch in content/blog/
 * (P1 #3), extended with the application-funnel pillars in P2
 * (interview / resume / cover letter / negotiation / CE). Slugs resolve
 * through getPostBySlug(), which serves the files from code (see SERVING
 * above), so a slug with no post behind it (a typo, a removed file, or a
 * post an editor unpublished) silently drops out of the sidebar rather
 * than 404ing.
 *
 * ORDER MATTERS MORE THAN LENGTH HERE. getRelevantBlogSlugs()
 * (components/RelatedBlogPosts.tsx) caps the sidebar at 3 and always
 * spends one slot on `always`, so on a plain job page only the FIRST TWO
 * entries of generalFallback can render. They are ordered for a reader
 * who is looking at a specific posting right now — interview prep and
 * resume, not specialty comparison — with the rest of the list kept as
 * the complete inventory the fork-preflight check and the P2 wiring test
 * validate.
 */
export const RELATED_BLOG_SLUGS: {
    /** Always included on every job page. */
    always: string[];
    /** Added when the job is remote or telehealth. */
    remoteOrTelehealth: string[];
    /** Added when the job targets new graduates. */
    newGrad: string[];
    /** General career guides used to fill up to 3 posts. */
    generalFallback: string[];
} = {
    always: ['np-salary-guide'],
    // The APRN Compact guide follows the remote guide (2026-10-06): a
    // multi-state telehealth role turns on whether one APRN license can
    // cover several states, and that post carries the dated compact status.
    // With `always` taking slot one, a remote or telehealth job page shows
    // salary, the remote guide and this guide.
    remoteOrTelehealth: ['remote-telehealth-np-jobs-guide', 'aprn-compact-states'],
    // New grads fill all three slots deterministically (salary → first
    // job → resume): the resume guide is the highest-leverage asset for a
    // candidate whose experience section is rotations, so it is wired
    // here rather than left to the generalFallback tail.
    newGrad: ['new-grad-np-first-job', 'np-resume-guide'],
    generalFallback: [
        'np-interview-questions',
        'np-resume-guide',
        'np-salary-negotiation-guide',
        'np-cover-letter-guide',
        'np-ceu-requirements-by-state',
        'highest-paying-np-specialties',
        'fnp-vs-pmhnp-vs-agacnp',
        // P5 certification guide series (A3): the track→body router plus the
        // three deep-dives (FNP two-body choice, the PMHNP two-body choice,
        // adult-gero acute/primary split). Wired MID-LIST directly after the
        // specialty comparison they extend — the head is pinned by the P2
        // suite, the tail by the P3 suite, and the P4 wedges must also stay
        // mid-list, so this block slots between the comparison cluster and
        // np-1099-vs-w2. Certification-body truth (AANPCB/ANCC for FNP,
        // AGPCNP, and — since AANPCB launched PMHNP-C in 2024 — PMHNP too;
        // ANCC/AACN for AGACNP; PNCB/NCC/NBCRNA/AMCB for the rest) is
        // pinned by tests/regressions/p5-cert-guides-series.test.ts
        // against the same credentials map lib/pseo/category-city-template.tsx
        // uses, so the sidebar and the pSEO FAQ can never disagree about who
        // certifies a track.
        'np-certification-overview',
        'fnp-certification-aanp-vs-ancc',
        'pmhnp-certification-guide',
        'agacnp-vs-agpcnp',
        'np-1099-vs-w2',
        // P4 education wedge (brief #3 + #4): choosing/verifying a program,
        // and the preceptor + clinical-placement mechanics. Wired MID-LIST,
        // not at either end: the head is pinned by the P2 suite (interview
        // prep + resume must stay first) and the tail is pinned by the P3
        // suite, so this is the only position that adds them without
        // rewriting another package's contract. They sit below the
        // application-funnel pillars because a reader on a job posting is
        // already past the program decision.
        'how-to-evaluate-np-programs',
        'np-preceptor-guide',
        // P3 #5 remainder. Deliberately at the TAIL: the sidebar caps at 3
        // and spends one slot on `always`, so these never displace interview
        // prep or the resume guide on a plain job page. They are wired here
        // (rather than left unlinked) so fork-preflight and the P2 wiring
        // test cover them, and so the sidebar can reach them once a reader
        // is deeper in the funnel — credentialing and coverage are
        // post-offer questions, not first-click ones.
        'np-credentialing-checklist',
        'np-malpractice-insurance-guide',
    ],
};

/**
 * The post that takes the `always` slot when the job's specialty has one
 * that targets a searched phrase (rank audit 2026-12-04 B2); keyed by the
 * specialty or APRN category tag. Kept apart from RELATED_BLOG_SLUGS, whose
 * values are all slug lists the wiring suites walk.
 */
export const SPECIALTY_RELATED_BLOG_SLUG: Readonly<Record<string, string>> = {
    'family-practice': 'fnp-certification-aanp-vs-ancc',
    'acute-care': 'agacnp-vs-agpcnp',
    'adult-gerontology': 'agacnp-vs-agpcnp',
    midwifery: 'what-is-an-aprn',
    'clinical-nurse-specialist': 'what-is-an-aprn',
    pediatric: 'np-certification-overview',
    'women-health': 'np-certification-overview',
};

/**
 * Slug prefix of the state-licensure blog series ('np-license-alabama'
 * … 'np-license-wyoming', 50 states + DC).
 *
 * NP HIRING: the series is AUTHORED — all 51 posts generate
 * deterministically from lib/blog-license-guides.ts (practice authority,
 * NLC membership, board links, cited salary stats) and are served by
 * lib/blog.ts, with DB rows as editorial overrides. CODE derives links
 * and lookups from this prefix in four places:
 *   - lib/pseo/category-city-template.tsx (a link on EVERY category×city page)
 *   - app/salary-guide/[state]/page.tsx (related-guide link)
 *   - app/blog/[slug]/page.tsx (license-post detection for related content)
 *   - app/resources/page.tsx (series listing)
 * The blog-side consumers (detection/listing) are lookup-only and simply
 * match nothing while the series is empty.
 * Keep the value free of regex metacharacters (it is compiled into a RegExp).
 */
export const LICENSE_GUIDE_SLUG_PREFIX = 'np-license-';

/**
 * Master gate for every CODE-rendered link into the license-guide
 * series. While false, the licensure links on category×city pSEO pages
 * and salary-guide state pages are NOT rendered (they would otherwise
 * be internal 404s at pSEO scale — the category×city template alone
 * links from ~100K+ pages).
 *
 * TRUE since 2026-07-29 (P1 #2): all 51 posts render deterministically
 * from lib/blog-license-guides.ts via the getPostBySlug() fallback in
 * lib/blog.ts, so partial publication is structurally impossible — the
 * all-or-nothing property is enforced by
 * tests/regressions/p1-content-library-license-guides.test.ts (one
 * guide per STATE_PRACTICE_AUTHORITY jurisdiction, and this flag may
 * only be true while that holds).
 *
 * The same suite also gates the DATA these pages assert: the number of
 * jurisdictions classified 'full' in lib/state-practice-authority.ts
 * must equal the figure the series publishes on its own pages
 * (STAT_SOURCES.fullPracticeStates, "27 states + DC"). Flipping this
 * flag while those disagree ships a self-contradiction — a state's guide
 * telling readers a collaborative agreement is required while the same
 * page's FPA count says otherwise — so the flag and the classification
 * set move together.
 */
export const LICENSE_GUIDE_SERIES_PUBLISHED = true;

/** Build the license-guide slug for a state slug (e.g. 'california'). */
export function licenseGuideSlug(stateSlug: string): string {
    return `${LICENSE_GUIDE_SLUG_PREFIX}${stateSlug}`;
}

/** Regex matching a license-guide slug, capturing the state slug. */
export const LICENSE_GUIDE_SLUG_REGEX = new RegExp(`^${LICENSE_GUIDE_SLUG_PREFIX}(.+)$`);

/** One row of the homepage "From the blog" section. */
export interface FeaturedBlogPost {
    category: string;
    title: string;
    description: string;
    href: string;
}

/**
 * Posts featured on the homepage, rendered in order by
 * components/HomepageBlogSection.tsx. hrefs must point at published
 * posts in content/blog/.
 *
 * NP HIRING: populated with the six-post seed batch (P1 #3). These are
 * direct <Link> hrefs, so each must name a file in content/blog/ (served
 * from code, no sync needed: see SERVING above). A slug with no file, or
 * one an editor unpublishes in blog_posts, is a live internal 404.
 */
export const HOMEPAGE_FEATURED_POSTS: FeaturedBlogPost[] = [
    // CQ-13: /salary-guide is the primary page for NP pay figures, so this
    // card names the post for its own intent (what moves pay), with the
    // post's own title.
    {
        category: 'Salary',
        title: 'What Moves Nurse Practitioner Pay: Five Factors Behind an Offer',
        description: 'How state, setting, specialty, employment structure and practice authority move NP pay, and how to spot each one in a posting.',
        href: '/blog/np-salary-guide',
    },
    // 2026-10-06: the post now says the Nurse Licensure Compact covers RN
    // and LPN/VN licenses only, so a card that sold "the Nurse Licensure
    // Compact" as a remote-NP lever misdescribed it. The card carries the
    // post's own title and its three subjects: a license per patient state,
    // the dated Medicare and DEA telehealth rules, and pay.
    {
        category: 'Remote Work',
        title: 'Remote and Telehealth NP Jobs: Licensure, Rules and Pay',
        description: 'Why you need an APRN license in each state where patients are, the Medicare and DEA telehealth rules as of October 2026, and how virtual roles pay.',
        href: '/blog/remote-telehealth-np-jobs-guide',
    },
    {
        category: 'New Grad',
        title: 'How to Land Your First NP Job as a New Grad',
        description: 'Where new-grad-friendly jobs are, what they pay, and how to evaluate onboarding support.',
        href: '/blog/new-grad-np-first-job',
    },
    {
        category: 'Salary',
        title: 'The Highest-Paying NP Specialties, Compared',
        description: 'CRNA, acute care, emergency, and behavioral health, with the reasons behind every premium.',
        href: '/blog/highest-paying-np-specialties',
    },
    {
        category: 'Career Paths',
        title: 'FNP vs PMHNP vs AGACNP: Choosing Your NP Specialty',
        description: 'Patient populations, settings, certification paths, and pay for three common NP tracks.',
        href: '/blog/fnp-vs-pmhnp-vs-agacnp',
    },
    // CQ-13: /resources/1099-vs-w2 is the primary comparison page, so this
    // card names the post for its own intent (the contract terms), with the
    // post's own title.
    {
        category: 'Contracts',
        title: 'Negotiating a 1099 NP Contract: The Terms to Check Before You Sign',
        description: 'Pay structure, guaranteed volume, malpractice tail, payment terms, termination and restrictive covenants.',
        href: '/blog/np-1099-vs-w2',
    },
];
