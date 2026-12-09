/**
 * Brand configuration — single source of truth for the NP Hiring job board.
 *
 * Board #2 of the niche-job-board template (created from the template, with
 * niche decisions ported from the earlier hand-forked dvskr/NP-Hiring repo).
 * Scope: all Nurse Practitioner specialties (FNP, AGNP, PMHNP, PNP, NNP,
 * WHNP, ACNP, AGACNP) plus two APRN roles (CNM, CNS). Nurse anesthetists have
 * a board of their own (lib/profession-classifier.ts).
 *
 * Fork procedure: docs/fork-checklist.md · launch: docs/pilot-fork-runbook.md
 */

/**
 * Named clinical reviewer for E-E-A-T bylines + Person schema
 * (consumed by components/EditorialByline.tsx and /editorial-policy).
 *
 * TRUTH RULE: populate ONLY with a real, contracted, credentialed
 * clinician who has actually reviewed the content. Shipping an invented
 * reviewer on YMYL healthcare pages is a manual-action risk — the whole
 * point of this config is that the visible byline and the schema.org
 * Person derive from the SAME object, so neither can be fabricated
 * independently.
 */
export interface EditorialReviewer {
    /** Full display name, e.g. 'Jane Doe'. */
    name: string;
    /** Post-nominal credentials, e.g. 'DNP, APRN, FNP-BC'. */
    credentials: string;
    /** Optional role label rendered with the byline, e.g. 'Clinical Reviewer'. */
    title?: string;
    /** Public profile URL (personal site / professional profile) for Person.url. */
    profileUrl?: string;
    /** NPI number — emitted as a verifiable Person.identifier when present. */
    npi?: string;
}

/**
 * Named author of the hand-written editorial content: the authored blog
 * posts, the /resources guides, the scope-of-practice hub and the
 * /salary-guide hub (audit CQ-12).
 * Consumed by components/EditorialByline.tsx, which renders the visible
 * "Written by" line and emits the schema.org Person `author` from this same
 * object. The generated license guides never carry it.
 *
 * TRUTH RULE: populate ONLY with the real person who writes and maintains
 * that content, under the name they publish with. Never a pen name, never
 * a team member who did not write it.
 */
export interface EditorialAuthor {
    /** Full display name, e.g. 'Jane Doe'. */
    name: string;
    /** Post-nominal credentials, only if the author holds them, e.g. 'MSN, APRN, FNP-C'. */
    credentials?: string;
    /** Optional role label, e.g. 'Editor'. */
    title?: string;
    /**
     * Short bio page for Person.url: a path on this site (e.g. '/about#editor')
     * or a public professional profile URL.
     */
    profileUrl?: string;
}

export const brand = {
    /** Display name used in copy, OG titles, email subjects. */
    name: 'NP Hiring',

    /**
     * Niche descriptor used across ALL site copy. Every niche-identity
     * string in app/, components/, and lib/ derives from these tokens —
     * page copy must never hardcode the niche name (the niche-copy debt
     * scanner tracks violations). Plurals derive as `${short}s`.
     */
    niche: {
        /** Credential/abbreviation: 'PMHNP', 'NP', 'CRNA'. */
        short: 'NP',
        /** Mid-length label for titles/badges: 'Psychiatric NP', 'Family NP'. */
        medium: 'NP',
        /** Full role name, Title Case. */
        long: 'Nurse Practitioner',
        /** Full role name, lowercase prose form. */
        descriptor: 'nurse practitioner',
        /** Bare adjective used mid-sentence: 'psychiatric roles/care'. */
        adjective: 'advanced practice',
        /** Care-domain noun: 'mental health', 'primary care'. */
        category: 'advanced practice nursing',
    },

    /** Domain + canonical base URL. */
    domain: 'nphiring.com',
    baseUrl: 'https://nphiring.com',

    /**
     * Legal entity that operates the brand.
     * NP Hiring operates as a brand / DBA under Akari Labs LLC (same legal
     * umbrella as PMHNP Hiring).
     */
    legal: {
        entityName: 'Akari Labs LLC',
        brandDisplayName: 'NP Hiring',
        /**
         * Visible attribution name for everything the public sees — /about,
         * blog post bylines, humans.txt, contact-page copy, etc.
         */
        creatorName: 'Sathish Kumar',
        creatorTitle: 'Creator · AI Data Engineer',
        /**
         * Registered LLC member of record. Legal contexts only — never
         * surface in UI or schema.
         */
        founderName: 'Pavan Kumar Reddy Daggula',
        foundingYear: '2026',
        jurisdiction: 'Wyoming, United States',
        address: '30 North Gould Street, Sheridan, WY 82801, United States',
        addressLine: '30 North Gould Street',
        addressCity: 'Sheridan',
        addressRegion: 'WY',
        addressPostalCode: '82801',
        addressCountry: 'US',
        /** Governing-law state for ToS prose ("laws of the State of X"). */
        governingState: 'Wyoming',
        /** Court venue named in the ToS dispute-resolution clause. */
        venue: 'Sheridan County, Wyoming',
        /** Arbitration locale named in the ToS. */
        arbitrationCity: 'Sheridan, Wyoming',
        /**
         * Stripe statement descriptor shown on card statements. Must also be
         * configured in the Stripe dashboard when payments are enabled.
         */
        stripeDescriptor: 'NPHIRING',
    },

    /**
     * Public addresses. Every one is support@ since 2026-11-22: nphiring.com
     * receives mail through Resend, where an inbox covers one address and
     * only support@ has one (the owner chose to show only support). The keys
     * stay so each page still names the address for its purpose.
     */
    email: {
        privacy: 'support@nphiring.com',
        security: 'support@nphiring.com',
        support: 'support@nphiring.com',
        contact: 'support@nphiring.com',
        /** Partnerships / program-director outreach. */
        hello: 'support@nphiring.com',
        /** Media / data requests (cited by the licensure-checker tool). */
        press: 'support@nphiring.com',
        // From-addresses for outbound mail. Read by lib/email-service.ts and
        // lib/job-alerts-service.ts. Env vars EMAIL_FROM, EMAIL_FROM_MARKETING,
        // and EMAIL_REPLY_TO override these at runtime when set.
        marketingFrom: 'NP Hiring <alerts@nphiring.com>',
        transactionalFrom: 'NP Hiring <noreply@nphiring.com>',
        replyTo: 'support@nphiring.com',
    },

    /**
     * Per-board hosted assets — this board's own Supabase project.
     * Buckets must be created + populated before launch (see
     * docs/pilot-fork-runbook.md §2.9 and the donor repo's LAUNCH_RUNBOOK
     * §3.B.9 asset list).
     */
    assets: {
        /** Origin of the board's Supabase storage; every image URL derives from this. */
        storageBase: 'https://ytpmrlpnpbdylujbtgij.supabase.co',
        /** CDN base for email images (logo, hero, step icons). Env override: EMAIL_ASSETS_URL. */
        emailAssetsBase: 'https://ytpmrlpnpbdylujbtgij.supabase.co/storage/v1/object/public/email-assets',
        /** Lead-magnet PDF for the salary-guide email — served from this app's
         *  own public/downloads (regenerate: scripts/generate-salary-pdf.ts).
         *  Env override: SALARY_GUIDE_URL. */
        salaryGuidePdf: 'https://nphiring.com/downloads/np-salary-guide-2026.pdf',
    },

    /**
     * Editorial / clinical-review configuration (E-E-A-T, P1 #8, audit CQ-12).
     * Read by components/EditorialByline.tsx, app/blog/[slug]/page.tsx
     * (schema wiring), the /resources guides, /scope-of-practice, the
     * /salary-guide hub, and app/editorial-policy/page.tsx.
     *
     * OWNER FILLS THESE TWO FIELDS. Each goes live on the next deploy with
     * no other code change: the visible byline on every hand-written post
     * and guide switches to "Written by {author}" and "Clinically reviewed
     * by {reviewer}", and the Article/BlogPosting JSON-LD switches to a
     * schema.org Person `author` and a Person `reviewedBy`, both built from
     * these same objects. Example shape (NOT real people, do not ship):
     *   author: { name: 'Jane Doe', credentials: 'MSN, APRN, FNP-C', title: 'Editor', profileUrl: '/about#editor' },
     *   reviewer: { name: 'John Roe', credentials: 'DNP, APRN, FNP-BC', title: 'Clinical Reviewer', profileUrl: 'https://example.com/jroe', npi: '0000000000' },
     */
    editorial: {
        /** Public route of the editorial-policy page. */
        policyPath: '/editorial-policy',
        /**
         * DEFAULTS TO NULL. While null, bylines render "Written and
         * maintained by the {brand} editorial team" and article schema
         * keeps the Organization as author. Set this ONLY to the real
         * person who writes the content (see EditorialAuthor).
         */
        author: null as EditorialAuthor | null,
        /**
         * DEFAULTS TO NULL. While null, no byline claims clinical review,
         * and article schema carries no reviewedBy (the honest current
         * state). Set this ONLY when a real credentialed reviewer is
         * contracted and has reviewed the content — never invent a person
         * (see EditorialReviewer).
         */
        reviewer: null as EditorialReviewer | null,
    },

    /**
     * User-Agent token for the board's own SEO maintenance crawler.
     * middleware.ts allowlists this UA past rate limiting, and the
     * historical-deindex cron + audit scripts send it — the two sides
     * must stay in lockstep, so both read this one field.
     */
    indexerUserAgent: 'NPHiringIndexer',

    /**
     * Public social profiles: the footer icons (components/Footer.tsx) and
     * the Organization schema's sameAs (app/layout.tsx), which lists every
     * entry here.
     *
     * Only profiles the board owns belong here. facebook and youtube are the
     * board's own, created by the owner on 2026-11-26, and linkedin since the
     * owner created the company page on 2026-12-09. The x and instagram
     * placeholders on the brand handle pattern were removed on 2026-11-26:
     * a sameAs that names a handle the board does not hold is worse than none.
     * Add each again, here and as a footer icon, once the owner sends the real
     * profile (tests/regressions/brand-social-profiles.test.ts holds the two
     * lists to each other).
     *
     * The Facebook group (facebook.com/groups/nphiringjobs) is a community,
     * not the board's profile, so it never goes in sameAs.
     */
    social: {
        facebook: 'https://www.facebook.com/nphiring',
        youtube: 'https://www.youtube.com/@nphiring',
        linkedin: 'https://www.linkedin.com/company/nphiring',
    },
} as const;

export type Brand = typeof brand;
