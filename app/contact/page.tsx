import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import BerryIcon from '@/components/berry/BerryIcon';
import TrustHero from '@/components/trust/TrustHero';
import { TRUST_BASE_CSS } from '@/components/trust/trust-styles';
import { brand } from '@/config/brand';
import ContactForm from './ContactForm';
import ContactFAQ from './ContactFAQ';

// Single source of truth for FAQ content. Both the FAQPage JSON-LD and the
// visible accordion consume this list — they cannot diverge. Since B4 the
// accordion is a SERVER component (app/contact/ContactFAQ.tsx), so every
// answer below is in the served HTML that backs the schema; before that the
// schema named questions whose answers only existed after a click.
//
// CLAIM RULES for anything added here. Each answer states only what the repo
// can back, and names no cadence, price or turnaround that a config change
// could silently falsify:
//   - ingest cadence: config/cron-schedule.ts schedules ingestion waves every
//     day, so the answer says "every day" and agrees with the "updated daily"
//     wording on the salary surfaces. The old answer said "twice daily", which
//     reads as a contradiction of that wording and pins a wave count a cron
//     edit can silently falsify. No source count either: the source list is a
//     per-board decision in the same config.
//   - employer posting: what a posting includes and costs lives on /pricing
//     (lib/config.ts). The old answer sold "Featured listings ... for enhanced
//     visibility" as an upsell; there is no separate featured product
//     (config.isFeaturedTier is unconditional), so it linked to a thing that
//     does not exist.
//   - alerts: lib/job-alerts-service.ts sends a daily OR weekly digest and the
//     form at /job-alerts offers both, so the answer cannot promise "daily".
//   - deletion: app/api/auth/delete-account/route.ts closes the account on the
//     spot and purges after PURGE_GRACE_DAYS. The answer says "a grace period"
//     rather than the number, because that constant is private to the route
//     and copy may not restate a figure it cannot import. The old "within 24
//     hours" was a turnaround nothing in the repo enforces.
//   - disappearing listings: expiry, the repeated-dead-link gate
//     (lib/active-job-filter.ts) and the distinct-reporter auto-unpublish in
//     app/api/jobs/report/route.ts are each real code paths.
const FAQ_ITEMS = [
    // 2026-11-07: "We never charge job seekers" became untrue in 2027, when
    // the career guides at /guides are sold. True in both phases now.
    { q: `Is ${brand.name} free for job seekers?`, a: 'Yes. Browsing jobs, setting up alerts, and applying are free. Our career guides are optional.' },
    // P0 #5 still applies here: no hardcoded company or posting count
    // (config/niche/copy.ts RULE: evergreen claims only; live counters come
    // from lib/site-stats.ts).
    { q: 'How often are jobs updated?', a: 'New listings are added every day from employer career pages and the applicant tracking systems those employers use, from USAJOBS for federal roles, and from Adzuna. Every listing shows the date it was posted.' },
    { q: 'How do I post a job as an employer?', a: 'Create an employer account, then post from the Post a Job page. Our pricing page lists what a posting costs and everything it includes, and you can renew or archive it later from the employer dashboard.' },
    { q: 'Can I get job alerts by email?', a: 'Yes. Sign up for free, set your filters for location, job type and salary range, then choose a daily or a weekly digest. We email the matching jobs on whichever schedule you pick, and every message can unsubscribe you.' },
    { q: 'How do I delete my account?', a: `Go to Settings, open Account and choose Delete Account. Your account closes immediately, and your records are erased after a grace period, so you can still reverse a deletion made by mistake. You can also email ${brand.email.support} and we will do it for you.` },
    { q: 'Why did a job listing disappear?', a: 'A listing comes down when it expires, when the employer\'s own apply link has been dead on several consecutive checks, or when enough separate readers report it as invalid. Check the employer\'s site for its latest openings.' },
];

export const metadata: Metadata = {
    // `absolute` opts out of the layout title template so the brand suffix
    // is not added twice.
    title: { absolute: `Contact ${brand.name}: Support, Employer, and Partnership Inquiries` },
    description: `Reach the ${brand.name} team for job-seeker support, employer questions, partnerships, or feedback. We respond within 24 to 48 hours.`,
    alternates: { canonical: `${brand.baseUrl}/contact` },
    openGraph: {
        title: `Contact ${brand.name}`,
        // C.5 claim sweep: the previous copy called this "the #1 NP job board",
        // a ranking claim with no source behind it.
        description: `Get in touch with the ${brand.name} team for support, employer, and partnership inquiries.`,
        type: 'website',
        url: `${brand.baseUrl}/contact`,
        siteName: brand.name,
    },
    twitter: { card: 'summary_large_image', title: `Contact ${brand.name}`, description: 'Get in touch with the team for support, employer, and partnership inquiries.' },
};

/* Berry Editorial (2026-12-08). Three bands under the hero, each on its own
   ground with its own layout:
     hero          cream     words left, the shape wall right (TrustHero),
                             the telehealth scene in a blush arch
     quick answers leaf tint the heading and an apricot speech bubble on the
                             left, the questions on hairlines on the right
     the form      blush     the form on a white card, beside an apricot
                             contact tile and the quick links on hairlines
   The last band runs under the footer's rounded corners (trust-styles.ts,
   .tr-last), as the home page's last band does.

   Static CSS only: no template interpolation in style blocks.

   Contrast: on apricot #FFDCC6 the tile's labels are ink #3A1626 (12.3:1),
   its words #4E3440 (8.6:1) and its email link berry #B8185F (4.9:1). The
   row links are ink on blush (13.1:1), #9C134F on hover (6.6:1). */
const CONTACT_CSS = `
/* An address's #name lands below the fixed header, 100 pixels tall. */
.ct-anchor { scroll-margin-top: 112px; }

/* ── Quick answers ── */
.ct-faq-grid {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 40px clamp(40px, 6vw, 112px);
}
.ct-faq-side {
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 32px;
}
.ct-faq-bubble {
    width: clamp(160px, 16vw, 240px);
    aspect-ratio: 1 / 1;
    margin-top: auto;
}

/* ── The form, the contact tile and the quick links ── */
.ct-form-grid {
    display: grid;
    grid-template-columns: minmax(0, 7fr) minmax(0, 4fr);
    gap: 48px clamp(28px, 3.6vw, 64px);
    align-items: start;
}
.ct-aside {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: clamp(32px, 3vw, 48px);
}
.ct-info {
    border-radius: 32px;
    padding: clamp(26px, 2.4vw, 36px);
}
.ct-info-list {
    list-style: none;
    margin: 22px 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 20px;
}
.ct-info-row {
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 16px;
}
.ct-info-row > svg { flex: 0 0 auto; }
.ct-info-label {
    margin: 0 0 3px;
    font-size: 14px;
    font-weight: 700;
    line-height: 1.4;
    color: #3A1626;
}
.ct-info-text {
    margin: 0;
    font-size: 15.5px;
    line-height: 1.5;
    color: #4E3440;
}
.ct-info-link { font-size: 15.5px; overflow-wrap: anywhere; }
.ct-links .tr-rows { margin-top: 14px; }

@media (max-width: 1023px) {
    .ct-form-grid { grid-template-columns: minmax(0, 1fr); }
    .ct-aside {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        align-items: start;
    }
}
@media (max-width: 900px) {
    .ct-faq-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 760px) {
    .ct-aside { grid-template-columns: minmax(0, 1fr); }
}
`;

export default function ContactPage() {
    const contactPageSchema = {
        '@context': 'https://schema.org',
        '@type': 'ContactPage',
        '@id': `${brand.baseUrl}/contact#contactpage`,
        url: `${brand.baseUrl}/contact`,
        name: `Contact ${brand.name}`,
        description: `Reach the ${brand.name} team for support, employer, and partnership inquiries.`,
        mainEntity: {
            '@type': 'Organization',
            '@id': `${brand.baseUrl}/#organization`,
            name: brand.name,
            url: brand.baseUrl,
            contactPoint: {
                '@type': 'ContactPoint',
                contactType: 'customer support',
                email: brand.email.support,
                availableLanguage: 'English',
                areaServed: 'US',
            },
        },
    };

    const faqSchema = {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: FAQ_ITEMS.map((item) => ({
            '@type': 'Question',
            name: item.q,
            acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
    };

    return (
        <div className="tr-page">
            <style>{TRUST_BASE_CSS}</style>
            <style>{CONTACT_CSS}</style>
            <BreadcrumbSchema items={[
                { name: 'Home', url: brand.baseUrl },
                { name: 'Contact', url: `${brand.baseUrl}/contact` },
            ]} />

            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(contactPageSchema) }}
            />
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
            />

            {/* Hero. The lede is the first sentence of this page's own
                description above, so it states nothing new. */}
            <TrustHero
                id="contact-heading"
                heading={<>We&apos;d love to <em>hear from you</em></>}
                art={{
                    kind: 'scene',
                    src: '/images/berry/scenes/telehealth.webp',
                    alt: 'Watercolour of a clinician at a desk on a video visit with a patient, beside a sunny window',
                    focus: 'right',
                }}
                arch="blush"
                round={{ ground: 'apricot', icon: <BerryIcon name="mail" size={120} /> }}
                dot="leaf"
                petal="berry"
            >
                <p className="trh-lede">
                    Reach the {brand.name} team for job-seeker support, employer questions, partnerships, or feedback.
                </p>
                <div className="trh-actions">
                    <a href="#contact-form" className="tr-btn">
                        Send us a message
                        <span className="tr-btn__arrow tr-btn__arrow--down" aria-hidden="true"><ArrowDown size={18} strokeWidth={2.4} /></span>
                    </a>
                    <a href="#quick-answers" className="tr-btn-quiet">Quick answers</a>
                </div>
            </TrustHero>

            {/* Quick answers */}
            <section id="quick-answers" className="tr-band tr-g-leaftint ct-anchor" aria-labelledby="quick-answers-heading">
                <div className="tr-in ct-faq-grid">
                    <div className="ct-faq-side">
                        <h2 id="quick-answers-heading" className="tr-h2 tr-rise">
                            Quick <em>Answers</em>
                        </h2>
                        {/* Decorative: left out on a phone (760 pixels and narrower). */}
                        <div className="tr-mat tr-mat--bubble tr-g-apricot ct-faq-bubble tr-fade" data-phone-hide="">
                            <BerryIcon name="question" size={120} />
                        </div>
                    </div>
                    <ContactFAQ items={FAQ_ITEMS} />
                </div>
            </section>

            {/* The form (interactive, a client child), the contact tile and
                the quick links (static, server-rendered) */}
            <section id="contact-form" className="tr-band tr-g-blush tr-last ct-anchor" aria-labelledby="contact-form-heading">
                <div className="tr-in ct-form-grid">
                    <ContactForm />

                    <div className="ct-aside">
                        <div className="ct-info tr-g-apricot tr-rise">
                            <h3 className="tr-h3">Contact Info</h3>
                            <ul className="ct-info-list">
                                <li className="ct-info-row">
                                    <BerryIcon name="mail" size={56} />
                                    <div>
                                        <p className="ct-info-label">Email</p>
                                        <a href={`mailto:${brand.email.support}`} className="tr-link ct-info-link">{brand.email.support}</a>
                                    </div>
                                </li>
                                <li className="ct-info-row">
                                    <BerryIcon name="clock" size={56} />
                                    <div>
                                        <p className="ct-info-label">Response Time</p>
                                        <p className="ct-info-text">We respond within 24 to 48 hours</p>
                                    </div>
                                </li>
                            </ul>
                        </div>

                        <div className="ct-links tr-rise">
                            <h3 className="tr-h3">Quick Links</h3>
                            <ul className="tr-rows">
                                {[
                                    { label: 'FAQ', href: '/faq' },
                                    // The two answers above name the posting flow and its
                                    // price; an accordion answer is plain text, so the
                                    // links a reader needs live here.
                                    { label: 'Post a Job', href: '/post-job' },
                                    { label: 'Pricing', href: '/pricing' },
                                    { label: `About ${brand.niche.short} Jobs`, href: '/about' },
                                    { label: 'Terms of Service', href: '/terms' },
                                    { label: 'Privacy Policy', href: '/privacy' },
                                ].map(link => (
                                    <li key={link.href}>
                                        <Link href={link.href} className="tr-row">
                                            {link.label}
                                            <span className="tr-go" aria-hidden="true"><ArrowUpRight size={18} strokeWidth={2.2} /></span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}
