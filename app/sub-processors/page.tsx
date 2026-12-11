import { Metadata } from 'next';
import Link from 'next/link';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import { ArrowUpRight } from 'lucide-react';
import BerryIcon from '@/components/berry/BerryIcon';
import { IndexLabel, LegalEnd, LegalHero } from '@/components/legal/LegalKit';
import { brand } from '@/config/brand';

export const metadata: Metadata = {
    title: 'Sub-processors',
    description: `List of sub-processors used by ${brand.name} to operate the service, including the data shared, processing location, and DPA status. Updated as vendors change.`,
    alternates: { canonical: `${brand.baseUrl}/sub-processors` },
    robots: { index: true, follow: true },
};

interface SubProcessor {
    name: string;
    purpose: string;
    dataShared: string;
    location: string;
    transferMechanism: string;
    dpa: string;
    privacyUrl: string;
}

export const SUB_PROCESSORS: SubProcessor[] = [
    {
        name: 'Vercel, Inc.',
        purpose: 'Application hosting, edge functions, and performance telemetry (Speed Insights)',
        dataShared: 'IP address, request metadata, and performance vitals (only after consent)',
        location: 'United States',
        transferMechanism: 'Standard Contractual Clauses (SCCs)',
        dpa: 'https://vercel.com/legal/dpa',
        privacyUrl: 'https://vercel.com/legal/privacy-policy',
    },
    {
        name: 'Supabase, Inc.',
        purpose: 'Database, authentication, and file storage (resumes and profile assets)',
        dataShared: 'Account credentials, profile data, application data, and uploaded files',
        location: 'United States (us-east-1)',
        transferMechanism: 'Standard Contractual Clauses (SCCs)',
        dpa: 'https://supabase.com/dpa',
        privacyUrl: 'https://supabase.com/privacy',
    },
    {
        name: 'Stripe Payments Europe, Ltd.',
        purpose: 'Payment processing for employer job postings (hosted Checkout)',
        dataShared: 'Billing email, billing country, payment metadata. Card data is captured directly by Stripe and never touches our servers.',
        location: 'European Union & United States',
        transferMechanism: 'Standard Contractual Clauses (SCCs)',
        dpa: 'https://stripe.com/legal/dpa',
        privacyUrl: 'https://stripe.com/privacy',
    },
    {
        name: 'Resend, Inc.',
        purpose: 'Transactional email (account, application, alert) and marketing email (job alerts)',
        dataShared: 'Recipient email address, message content, and delivery metadata',
        location: 'United States',
        transferMechanism: 'Standard Contractual Clauses (SCCs)',
        dpa: 'https://resend.com/legal/dpa',
        privacyUrl: 'https://resend.com/legal/privacy-policy',
    },
    {
        name: 'Google LLC (Google Analytics 4)',
        purpose: 'Aggregate usage analytics to understand how visitors use the site',
        // components/GoogleAnalytics.tsx renders the tag for every visitor with
        // Consent Mode defaults; lib/analytics-server.ts reports purchases. The
        // tag sends no anonymize_ip flag (lib/analytics.ts), so the IP sentence
        // is Google's own statement about GA4, not a setting of ours.
        dataShared:
            'Page views and site events (such as searches, saved jobs and apply clicks), with browser and device data; Google states that Google Analytics 4 does not log or store IP addresses. The tag loads on every page: while analytics is allowed it uses Google Analytics cookies, and otherwise (before a choice where the cookie banner is shown, or after a decline, including one recorded because of a GPC or DNT signal) it uses no cookies and sends only cookieless pings (Consent Mode v2). Our server can also report completed purchases, with no name or email address. Google Signals and ad personalization stay off.',
        location: 'United States & global Google infrastructure',
        transferMechanism: 'Standard Contractual Clauses (SCCs)',
        dpa: 'https://business.safety.google/processorterms/',
        privacyUrl: 'https://policies.google.com/privacy',
    },
    {
        name: 'Functional Software, Inc. (Sentry)',
        purpose: 'Application error monitoring (wired at build time; client initialization currently disabled)',
        dataShared: 'Stack traces, request URL, and anonymized user identifier (when active)',
        location: 'United States',
        transferMechanism: 'Standard Contractual Clauses (SCCs)',
        dpa: 'https://sentry.io/legal/dpa/',
        privacyUrl: 'https://sentry.io/privacy/',
    },
    {
        name: 'OpenAI, L.L.C.',
        purpose: 'AI résumé parsing (profile auto-fill from an uploaded résumé) and candidate/job embedding generation for semantic search and personalized recommendations',
        dataShared: 'Résumé text (name, contact details, work history, education, licenses, and NPI/DEA numbers); candidate profile synopsis (headline, bio, specialties, certifications, licensed states, and years of experience). Processed in flight and not used to train OpenAI models under the API data-usage policy.',
        location: 'United States',
        transferMechanism: 'Standard Contractual Clauses (SCCs)',
        dpa: 'https://openai.com/policies/data-processing-addendum',
        privacyUrl: 'https://openai.com/policies/privacy-policy',
    },
    {
        name: 'Upstash, Inc. (Redis)',
        purpose: 'Serverless Redis for HTTP rate limiting, AI response caching (to avoid duplicate LLM calls), and ingest-pipeline cross-chunk job-presence aggregation',
        dataShared: 'IP address (rate-limit keys); pseudonymous user/tenant identifiers (AI rate-limit keys); cached AI response content, which may include structured candidate data extracted from résumés (TTL-bounded and keyed by a hash of the inputs)',
        location: 'United States',
        transferMechanism: 'Standard Contractual Clauses (SCCs)',
        dpa: 'https://upstash.com/trust/dpa.pdf',
        privacyUrl: 'https://upstash.com/trust/privacy.pdf',
    },
    {
        name: 'Inngest, Inc.',
        purpose: 'Durable background job execution: embedding-refresh jobs (on profile or job update), daily recommendation generation, job-health recovery probes, payment reconciliation against Stripe, resumable admin email broadcasts, and scheduled maintenance (AI evaluation snapshots, job description enrichment, telemetry retention and cron monitoring)',
        dataShared: 'Event payloads and the step results stored with each run include pseudonymous user identifiers (UUIDs), job identifiers, apply-link URLs and job description text, broadcast identifiers, and Stripe checkout session identifiers. Candidate embedding and recommendation steps can also return the professional profile fields used for job matching (headline, years of experience, certifications, license states, specialties and skills) and profile embeddings.',
        location: 'United States',
        transferMechanism: 'Standard Contractual Clauses (SCCs)',
        dpa: 'https://www.inngest.com/legal/dpa',
        privacyUrl: 'https://www.inngest.com/privacy',
    },
];

/** A vendor's anchor, from its name: "Vercel, Inc." is #vercel-inc. */
function vendorId(name: string): string {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/**
 * The "On this page" index (each vendor is listed under the first entry).
 * Each id is the id of the heading it jumps to (pinned in
 * tests/regressions/legal-pages-design.test.ts), and each title is that
 * heading, word for word.
 */
const SUB_PROCESSOR_SECTIONS: ReadonlyArray<{ id: string; title: string }> = [
    { id: 'active-sub-processors', title: 'Active sub-processors' },
    { id: 'cross-border-transfers', title: 'Cross-border transfers' },
    { id: 'questions-or-dpa-requests', title: 'Questions or DPA requests' },
];

export default function SubProcessorsPage() {
    return (
        <>
            <BreadcrumbSchema items={[
                { name: 'Home', url: brand.baseUrl },
                { name: 'Sub-processors', url: `${brand.baseUrl}/sub-processors` },
            ]} />
            <LegalHero icon={<BerryIcon name="handshake" size={72} />} mat="sun" shape="circle">
                <h1 className="lg-h1">
                    Sub-<em>processors</em>
                </h1>
                <p className="lg-date">Last updated: 2026-12-12</p>
            </LegalHero>

            <div className="lg-read">
                <div className="lg-read-inner">
                    {/* Table of contents: beside the column on a wide screen, above it on a narrow one; every vendor has its own entry */}
                    <nav aria-labelledby="sub-processors-toc-heading" className="lg-index lg-index--nested">
                        <h2 id="sub-processors-toc-heading" className="lg-index-title">On this page</h2>
                        <ol className="lg-index-list">
                            {SUB_PROCESSOR_SECTIONS.map((s) => (
                                <li key={s.id}>
                                    <a href={`#${s.id}`} className="lg-index-link"><IndexLabel title={s.title} /></a>
                                    {s.id === 'active-sub-processors' ? (
                                        <ul className="lg-index-sub">
                                            {SUB_PROCESSORS.map((sp) => (
                                                <li key={sp.name}>
                                                    <a href={`#${vendorId(sp.name)}`} className="lg-index-link"><IndexLabel title={sp.name} /></a>
                                                </li>
                                            ))}
                                        </ul>
                                    ) : null}
                                </li>
                            ))}
                        </ol>
                    </nav>

                    <article className="lg-prose">
                        <p>
                            {brand.name} is operated by <strong>{brand.legal.entityName}</strong> ({brand.legal.address}). To operate the service,
                            {' '}{brand.legal.entityName} engages a small set of third-party service providers (&quot;sub-processors&quot;).
                            Each sub-processor receives only the data necessary for its specific function and is bound by a Data
                            Processing Agreement that mirrors the protections in our{' '}
                            <Link href="/privacy">Privacy Policy</Link>.
                        </p>
                        <p>
                            We notify customers of material changes to this list at least 30 days before they take effect, via
                            a banner on this page and (for active employer accounts) an email to the billing contact.
                        </p>

                        <h2 id="active-sub-processors">Active sub-processors</h2>

                        {/* One ruled entry per vendor: its facts in two columns, then its two documents */}
                        <div className="lg-vendors">
                            {SUB_PROCESSORS.map((sp) => (
                                <section key={sp.name} id={vendorId(sp.name)} className="lg-vendor">
                                    <h3 className="lg-vendor-name">{sp.name}</h3>
                                    <dl className="lg-facts">
                                        <div>
                                            <dt>Purpose</dt>
                                            <dd>{sp.purpose}</dd>
                                        </div>
                                        <div>
                                            <dt>Data shared</dt>
                                            <dd>{sp.dataShared}</dd>
                                        </div>
                                        <div>
                                            <dt>Processing location</dt>
                                            <dd>{sp.location}</dd>
                                        </div>
                                        <div>
                                            <dt>Transfer mechanism</dt>
                                            <dd>{sp.transferMechanism}</dd>
                                        </div>
                                    </dl>
                                    <div className="lg-pills">
                                        <a href={sp.dpa} target="_blank" rel="noopener noreferrer" className="lg-pill">
                                            DPA
                                            <span className="lg-pill-go" aria-hidden="true"><ArrowUpRight size={16} strokeWidth={2.2} /></span>
                                        </a>
                                        <a href={sp.privacyUrl} target="_blank" rel="noopener noreferrer" className="lg-pill">
                                            Privacy policy
                                            <span className="lg-pill-go" aria-hidden="true"><ArrowUpRight size={16} strokeWidth={2.2} /></span>
                                        </a>
                                    </div>
                                </section>
                            ))}
                        </div>

                        <h2 id="cross-border-transfers">Cross-border transfers</h2>
                        <p>
                            Several of our sub-processors are based in the United States. Where personal data of residents of
                            the European Economic Area, the United Kingdom, or Switzerland is transferred outside its country
                            of origin, the transfer is governed by the European Commission&apos;s Standard Contractual Clauses
                            (SCCs) included in each sub-processor&apos;s DPA, supplemented by additional safeguards (encryption
                            in transit and at rest, and access controls).
                        </p>
                    </article>
                </div>
            </div>

            {/* Questions and DPA requests, on their own ground */}
            <LegalEnd ground="blush" icon={<BerryIcon name="message" size={56} />} titleId="questions-or-dpa-requests" title={<>Questions or DPA <em>requests</em></>}>
                <p>
                    If you are an employer customer and need a counter-signed Data Processing Addendum, or if you have
                    any questions about this list, contact{' '}
                    <a href={`mailto:${brand.email.privacy}`}>
                        {brand.email.privacy}
                    </a>.
                </p>
            </LegalEnd>
        </>
    );
}
