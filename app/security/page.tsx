import { Metadata } from 'next';
import Link from 'next/link';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import BerryIcon from '@/components/berry/BerryIcon';
import { IndexLabel, LegalEnd, LegalHero } from '@/components/legal/LegalKit';
import { brand } from '@/config/brand';

export const metadata: Metadata = {
    title: 'Security & Trust',
    description: `How ${brand.name} protects your data: encryption, sub-processors, consent, soft-delete, virus scanning, incident response, and compliance posture.`,
    alternates: { canonical: `${brand.baseUrl}/security` },
    robots: { index: true, follow: true },
};

interface PracticeProps {
    /** The anchor the "On this page" index jumps to. */
    id: string;
    icon: React.ReactNode;
    title: string;
    children: React.ReactNode;
}

/**
 * One practice: its icon on a leaf tile beside the heading. On a phone the
 * icon sits beside the heading and the words below take the whole width
 * (.icon-section in app/phone-layout.css), which is why the heading and the
 * words stay together in the last child.
 */
function Practice({ id, icon, title, children }: PracticeProps) {
    return (
        <section id={id} className="icon-section" style={{ display: 'flex', gap: '14px', marginTop: '44px' }}>
            <div className="lg-tile lg-tile--leaf-tint">{icon}</div>
            <div className="lg-sec-text">
                <h2 className="lg-sec-title">{title}</h2>
                <div>{children}</div>
            </div>
        </section>
    );
}

/**
 * The "On this page" index. Each id is the id of the section or heading it
 * jumps to (pinned in tests/regressions/legal-pages-design.test.ts), and each
 * title is that heading, word for word.
 */
const SECURITY_SECTIONS: ReadonlyArray<{ id: string; title: string }> = [
    { id: 'encryption-everywhere', title: 'Encryption everywhere' },
    { id: 'resume-and-file-safety', title: 'Resume & file safety' },
    { id: 'privacy-by-default', title: 'Privacy by default' },
    { id: 'authentication-and-access', title: 'Authentication & access' },
    { id: 'incident-response', title: 'Incident response' },
    { id: 'compliance-posture', title: 'Compliance posture' },
    { id: 'documents-we-publish', title: 'Documents we publish' },
    { id: 'reporting-a-vulnerability', title: 'Reporting a vulnerability' },
];

export default function SecurityPage() {
    return (
        <>
            <BreadcrumbSchema
                items={[
                    { name: 'Home', url: brand.baseUrl },
                    { name: 'Security', url: `${brand.baseUrl}/security` },
                ]}
            />
            <LegalHero icon={<BerryIcon name="shield" size={72} />} mat="white" shape="arch">
                <h1 className="lg-h1">
                    Security & <em>Trust</em>
                </h1>
                <p className="lg-date">
                    Last updated: 2026-12-12
                </p>
                <p className="lg-summary">
                    {brand.name} (operated by <strong>{brand.legal.entityName}</strong>) handles personal information
                    that matters: resumes, contact details, and sometimes credentialing identifiers.
                </p>
            </LegalHero>

            <div className="lg-read">
                <div className="lg-read-inner">
                    {/* Table of contents: beside the column on a wide screen, above it on a narrow one */}
                    <nav aria-labelledby="security-toc-heading" className="lg-index">
                        <h2 id="security-toc-heading" className="lg-index-title">On this page</h2>
                        <ol className="lg-index-list">
                            {SECURITY_SECTIONS.map((s) => (
                                <li key={s.id}>
                                    <a href={`#${s.id}`} className="lg-index-link"><IndexLabel title={s.title} /></a>
                                </li>
                            ))}
                        </ol>
                    </nav>

                    <article className="lg-prose">
                        <Practice id="encryption-everywhere" icon={<BerryIcon name="lock" size={48} />} title="Encryption everywhere">
                            All traffic is served over TLS 1.3 with HSTS enabled (<code>includeSubDomains; preload</code>).
                            Data at rest is encrypted by default in Supabase Postgres and Supabase Storage.
                            Resume files are stored in a private bucket and are accessed only through signed URLs that
                            expire after one hour, so a leaked link cannot be replayed days later.
                        </Practice>

                        <Practice id="resume-and-file-safety" icon={<BerryIcon name="resume" size={48} />} title="Resume & file safety">
                            Resume uploads are virus-scanned before they are written to storage. The scan
                            rejects executables, scripts, macro-laden Office files, password-protected
                            archives, and XML external-entity payloads. In the rare case that the scanning
                            service itself is unreachable, we accept the upload and log the gap rather
                            than block legitimate users. Aggregate counters track scanner availability so
                            that we know quickly if it stays offline.
                        </Practice>

                        {/* Mirrors components/GoogleAnalytics.tsx, components/CookieConsent.tsx and the
                            region list in middleware.ts; tests/pages/ga-consent-copy.test.ts checks
                            the behaviour this describes. */}
                        <Practice id="privacy-by-default" icon={<BerryIcon name="eye" size={48} />} title="Privacy by default">
                            <p>
                                Marketing cookies are <strong>off</strong> for every visitor until they allow
                                them. Analytics depends on the region. Visitors from the EEA, UK, Switzerland,
                                Canada, Brazil, and Australia, and visitors whose country we cannot tell, see an
                                opt-in banner and start with analytics off; visitors in implied-consent regions,
                                including the US, start with analytics on and keep one-click control through the
                                &quot;Cookie Settings&quot; link in the footer and the{' '}
                                <Link href="/do-not-sell">Do Not Sell or Share</Link>{' '}
                                page. Vercel Speed Insights runs only while analytics is allowed.
                            </p>
                            <p>
                                The Google Analytics tag loads on every page. While analytics is off, it
                                sets and reads no analytics cookies and sends Google only cookieless pings
                                for page views and site events. Google Signals and ad personalization are
                                turned off.
                            </p>
                            <p>
                                We honor the Global Privacy Control (Sec-GPC) and Do Not Track (DNT) browser
                                signals as an opt-out: no banner appears, analytics and marketing are recorded
                                as declined on every page you load, and Google Analytics then sends only the
                                cookieless pings described above.
                            </p>
                        </Practice>

                        <Practice id="authentication-and-access" icon={<BerryIcon name="key" size={48} />} title="Authentication & access">
                            <p>
                                Authentication is handled by Supabase Auth. Session cookies are HttpOnly,
                                Secure, and SameSite=Lax. Password resets are rate-limited to 3 requests per
                                hour per IP and respond identically whether or not the email is registered,
                                so attackers cannot enumerate accounts.
                            </p>
                            <p>
                                Account deletion is a soft delete with a 30-day grace window, so accidental
                                deletions are reversible. After the grace period, a daily cron job hard-purges
                                the record and the matching Supabase Auth identity. Inactive accounts that
                                have not logged in for 23 months receive a warning email and are then
                                soft-deleted. The total dormancy lifecycle to hard deletion is approximately 25 months.
                            </p>
                        </Practice>

                        <Practice id="incident-response" icon={<BerryIcon name="bell" size={48} />} title="Incident response">
                            <p>
                                Every sensitive action (account deletion, data export, role change, DSAR
                                receipt, soft-delete purge) is recorded in an append-only audit log. We
                                operate a written incident-response runbook with a 72-hour notification
                                commitment that aligns with GDPR Art. 33: privacy regulators are notified,
                                affected users receive a plain-language email, and a post-incident review is
                                published within 30 days.
                            </p>
                            <p>
                                If you notice something suspicious, email{' '}
                                <a href={`mailto:${brand.email.security}`}>
                                    {brand.email.security}
                                </a>
                                . We acknowledge reports within one business day.
                            </p>
                        </Practice>

                        <h2 id="compliance-posture">Compliance posture</h2>
                        <div className="lg-table-wrap">
                            <table className="phone-stack lg-table">
                                <thead>
                                    <tr>
                                        <th>Framework</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td>GDPR / UK GDPR</td>
                                        <td>
                                            Aligned. A DPIA is on file. See the <Link href="/privacy">Privacy Policy</Link>, §11 to §16.
                                        </td>
                                    </tr>
                                    <tr>
                                        <td>CCPA / CPRA</td>
                                        <td>
                                            Aligned. <Link href="/do-not-sell">Opt-out endpoint</Link>{' '}
                                            provided and GPC honored.
                                        </td>
                                    </tr>
                                    <tr>
                                        <td>PCI-DSS</td>
                                        <td>
                                            SAQ-A. Card data is captured by Stripe Checkout and is never stored on our infrastructure.
                                        </td>
                                    </tr>
                                    <tr>
                                        <td>SOC 2</td>
                                        <td>
                                            In progress. A Type 1 attestation is planned when our first enterprise customer requires it. Most controls are already in place.
                                        </td>
                                    </tr>
                                    <tr>
                                        <td>HIPAA</td>
                                        <td>
                                            Not applicable. We do not process Protected Health Information. Job seekers may voluntarily disclose health-related items in resumes. That content is not parsed for clinical data.
                                        </td>
                                    </tr>
                                    <tr>
                                        <td>CASL / PIPEDA / LGPD</td>
                                        <td>
                                            Strict opt-in for marketing email. Double opt-in on job alerts. Sub-processors disclosed.
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        <h2 id="documents-we-publish">Documents we publish</h2>
                        <ul className="lg-ruled">
                            <li>
                                <Link href="/privacy">Privacy Policy</Link>: what we collect, why we collect it, and how long we retain it.
                            </li>
                            <li>
                                <Link href="/sub-processors">Sub-processors</Link>: every vendor, with DPA and privacy policy links.
                            </li>
                            <li>
                                <Link href="/data-request">Data Request</Link>: file access, deletion, or correction requests.
                            </li>
                            <li>
                                <Link href="/do-not-sell">Do Not Sell or Share</Link>: the CCPA / CPRA one-click opt-out.
                            </li>
                            <li>
                                <Link href="/terms">Terms of Service</Link>.
                            </li>
                        </ul>
                        <p>
                            Internal documents we will share with enterprise prospects on request: the incident-response
                            runbook, the DPIA, and the 25-gap compliance audit with closure evidence.
                        </p>
                    </article>
                </div>
            </div>

            {/* How to report a vulnerability, on its own ground. Every public
                address is support@ (config/brand.ts), so the band names it once,
                in its first sentence; a list that gave it again for privacy
                questions and for security reports printed one address three times. */}
            <LegalEnd ground="leaf-tint" icon={<BerryIcon name="bug" size={56} />} titleId="reporting-a-vulnerability" title={<>Reporting a <em>vulnerability</em></>}>
                <p>
                    If you believe you have found a security vulnerability, please email{' '}
                    <a href={`mailto:${brand.email.security}`}>
                        {brand.email.security}
                    </a>{' '}
                    with reproduction steps and any affected URLs. We commit to the following:
                </p>
                <ul>
                    <li>Acknowledge receipt within one business day.</li>
                    <li>Provide a triage update within five business days.</li>
                    <li>Not pursue legal action against good-faith researchers who follow these guidelines.</li>
                    <li>Credit you publicly (if you wish) once the issue is resolved.</li>
                </ul>
                <p>
                    Please do not exfiltrate data, run automated denial-of-service tests, or test against
                    accounts that are not yours. We do not currently run a paid bug bounty program.
                    We acknowledge contributions in writing.
                </p>
            </LegalEnd>
        </>
    );
}
