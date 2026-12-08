import { brand } from '@/config/brand';
import { Metadata } from 'next';
import Link from 'next/link';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import BerryIcon from '@/components/berry/BerryIcon';
import { IndexLabel, LegalEnd, LegalHero, LegalRowLink } from '@/components/legal/LegalKit';
// Every price, date and duration in §6–§8 is a config token: the Terms
// incorporate /pricing by reference, so the two can never disagree. The
// Employer plan is retired (owner decision, 2026-10-24), so §6–§8 offer no
// plan and read no plan price or slot count.
import { config } from '@/lib/config';

// P0 OG sweep: edge-generated card via /api/og — the previous Supabase
// page-screenshot 400'd on every share (pattern: app/for-employers/page.tsx).
const TERMS_OG_IMAGE = `${brand.baseUrl}/api/og?title=${encodeURIComponent('Terms of Service')}&type=page`;

// Legal identity — every entity/venue/descriptor reference on this page
// must come from brand.legal so a fork can never ship a ToS naming the
// wrong operator, arbitration venue, or card-statement descriptor.
const ENTITY = brand.legal.entityName;
// Short alias used in running prose ("Akari Labs" from "Akari Labs LLC").
const ENTITY_SHORT = ENTITY.replace(/,? (LLC|L\.L\.C\.|Inc\.?|Ltd\.?|Corp\.?)$/i, '');

export const metadata: Metadata = {
  title: 'Terms of Service',
  // No ranking claim ("the #1 job board"): nothing in the repo measures one,
  // and this string ships to search results (same rule as /faq and /about).
  description: `Read the Terms of Service for ${brand.name}, operated by ${ENTITY}. Understand your rights, responsibilities, pricing, refunds, and platform policies for the ${brand.niche.short} job board.`,
  openGraph: {
    images: [{ url: TERMS_OG_IMAGE, width: 1200, height: 630, alt: `${brand.name} terms of service page with user rights, employer responsibilities, and platform policies` }],
  },
  twitter: { card: 'summary_large_image', images: [TERMS_OG_IMAGE] },
  alternates: { canonical: `${brand.baseUrl}/terms` },
};

// The look of every heading, paragraph and list comes from the legal
// reading style (components/legal/LegalKit.tsx). scrollMarginTop keeps a
// jump from the index from parking a heading under the fixed site header.
const h2Style: React.CSSProperties = { scrollMarginTop: '116px' };

/**
 * P3 #13: an 18-section agreement with no table of contents — users had to
 * scroll blind to find the refund or dispute-resolution clause. Every entry's
 * `id` matches the `id` on the corresponding <h2> below; the drift guard in
 * tests/regressions/p2-polish-batch-legal-toc.test.ts fails if a section is
 * renamed, reordered, or added on one side only.
 */
const TERMS_SECTIONS: ReadonlyArray<{ id: string; title: string }> = [
  { id: 'introduction', title: '1. Introduction & Operating Entity' },
  { id: 'acceptance-of-terms', title: '2. Acceptance of Terms' },
  { id: 'description-of-service', title: '3. Description of Service' },
  { id: 'eligibility-and-accounts', title: '4. Eligibility & Accounts' },
  { id: 'user-responsibilities', title: '5. User Responsibilities' },
  { id: 'job-postings', title: '6. Job Postings' },
  { id: 'pricing-and-payments', title: '7. Pricing, Launch Promotion & Payments' },
  { id: 'refund-policy', title: '8. Refund Policy' },
  { id: 'candidate-data', title: '9. Candidate Data, Unlocks & Privacy' },
  { id: 'intellectual-property', title: '10. Intellectual Property' },
  { id: 'disclaimer-of-warranties', title: '11. Disclaimer of Warranties' },
  { id: 'limitation-of-liability', title: '12. Limitation of Liability' },
  { id: 'indemnification', title: '13. Indemnification' },
  { id: 'termination', title: '14. Termination' },
  { id: 'governing-law', title: '15. Governing Law, Venue & Dispute Resolution' },
  { id: 'changes-to-terms', title: '16. Changes to These Terms' },
  { id: 'miscellaneous', title: '17. Miscellaneous' },
  { id: 'contact', title: '18. Contact' },
];

export default function TermsPage() {
  return (
    <>
      <BreadcrumbSchema items={[
        { name: 'Home', url: brand.baseUrl },
        { name: 'Terms of Service', url: `${brand.baseUrl}/terms` },
      ]} />
      <LegalHero icon={<BerryIcon name="document" size={120} />} mat="apricot" shape="arch">
        <h1 className="lg-h1">Terms of <em>Service</em></h1>
        <p className="lg-date">Last updated: October 26, 2026</p>
      </LegalHero>

      <div className="lg-read">
        <div className="lg-read-inner">
          {/* Table of contents: beside the column on a wide screen, above it on a narrow one */}
          <nav aria-labelledby="terms-toc-heading" className="lg-index">
            <h2 id="terms-toc-heading" className="lg-index-title">On this page</h2>
            <ol className="lg-index-list">
              {TERMS_SECTIONS.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="lg-index-link"><IndexLabel title={s.title} /></a>
                </li>
              ))}
            </ol>
          </nav>

          <article className="lg-prose">
            <h2 id="introduction" style={h2Style}>1. Introduction & Operating Entity</h2>
            <p>{brand.name} (the &quot;Service&quot;, &quot;our Service&quot;, &quot;the Platform&quot;) is operated by <strong>{ENTITY}</strong>, a {brand.legal.governingState} limited liability company with its registered office at {brand.legal.address} (&quot;{ENTITY_SHORT}&quot;, &quot;we&quot;, &quot;us&quot;, &quot;our&quot;).</p>
            <p>These Terms of Service (&quot;Terms&quot;, &quot;Agreement&quot;) form a legally binding agreement between you (&quot;you&quot;, &quot;User&quot;) and {ENTITY} governing your access to and use of {brand.name} at {brand.domain} and any related services, features, applications, and content.</p>

            <h2 id="acceptance-of-terms" style={h2Style}>2. Acceptance of Terms</h2>
            <p>By accessing, registering for, or using {brand.name}, you accept and agree to be bound by these Terms. If you do not agree, you must not use the Service.</p>
            <p>These Terms apply to all visitors, registered users, and others who access or use the Service, including job seekers ({brand.niche.long}s and other candidates), employers, recruiters, and any third parties acting on their behalf.</p>
            <p>If you are using the Service on behalf of an organization, you represent and warrant that you have the authority to bind that organization to these Terms, and references to &quot;you&quot; in this Agreement include both you individually and the organization.</p>

            <h2 id="description-of-service" style={h2Style}>3. Description of Service</h2>
            <p>{brand.name} is a job board platform connecting {brand.niche.long}s (&quot;{brand.niche.short}s&quot;) with employers seeking to hire them. The Service includes:</p>
            <ul>
              <li>Aggregation of job listings from third-party sources</li>
              <li>Direct job posting capabilities for verified employers</li>
              <li>Job search, filtering, and alert functionality for candidates</li>
              <li>Candidate profile and resume management</li>
              <li>Application tracking and direct messaging between employers and candidates</li>
              <li>Analytics, dashboard, and management tools for employers</li>
            </ul>
            <p>We reserve the right to modify, add, suspend, or discontinue any feature of the Service at any time, with or without notice. We are not liable to you or to any third party for any modification, suspension, or discontinuation of the Service.</p>

            <h2 id="eligibility-and-accounts" style={h2Style}>4. Eligibility & Accounts</h2>
            <p>You must be at least 18 years old and able to form a legally binding contract to use the Service. By creating an account, you represent that you meet these requirements.</p>
            <p>Employer accounts must be created using a legitimate company email address. Free email providers (such as Gmail, Yahoo, Outlook, iCloud) are not accepted for employer registrations to help us verify employer identity. Job seekers may use any valid email.</p>
            <p>You are responsible for maintaining the confidentiality of your account credentials, dashboard tokens, and edit tokens. You must immediately notify us of any unauthorized use of your account. We are not liable for losses arising from your failure to safeguard your credentials.</p>

            <h2 id="user-responsibilities" style={h2Style}>5. User Responsibilities</h2>
            <p>By using the Service, you agree to:</p>
            <ul>
              <li>Provide accurate, current, and complete information</li>
              <li>Maintain the security of your account credentials and tokens</li>
              <li>Not post false, misleading, fraudulent, discriminatory, or unlawful content</li>
              <li>Not use the Service for any illegal or unauthorized purpose</li>
              <li>Not transmit viruses, malware, or other malicious code</li>
              <li>Not attempt to gain unauthorized access to any portion of the Service or its underlying systems</li>
              <li>Not scrape, crawl, or harvest data from the Service except through publicly documented APIs and within rate limits we set</li>
              <li>Not use the Service to send unsolicited marketing communications to candidates or other users</li>
              <li>Comply with all applicable local, state, federal, and international laws and regulations, including employment, privacy, and data-protection laws</li>
            </ul>
            <p>Violation of any of these obligations may result in immediate suspension or termination of your account, removal of content, and legal action where appropriate.</p>

            <h2 id="job-postings" style={h2Style}>6. Job Postings</h2>
            <p className="lg-lead-in">Employer responsibilities:</p>
            <ul>
              <li>Employers are solely responsible for the accuracy, legality, and content of their job listings</li>
              <li>Job postings must comply with all applicable employment laws, including equal-employment-opportunity, anti-discrimination, wage-disclosure, and licensing requirements</li>
              <li>Job postings must not contain discriminatory language based on race, color, religion, national origin, sex, age, disability, sexual orientation, gender identity, or any other protected characteristic</li>
              <li>Employers must honor the terms stated in their job postings, including compensation, location, and role description</li>
              <li>Employers may not use the Service to post jobs on behalf of other parties without disclosure or to misrepresent the hiring entity</li>
            </ul>
            <p className="lg-lead-in">Our rights:</p>
            <ul>
              <li>We may review, edit, or remove any job posting at our sole discretion</li>
              <li>We may reject or remove postings that violate these Terms or that we deem misleading, fraudulent, or inappropriate</li>
              <li>We are not responsible for screening employers, verifying job listings, or vetting employer-candidate interactions</li>
              <li>We may suspend or terminate employer accounts that repeatedly violate these Terms</li>
            </ul>
            <p className="lg-lead-in">Listing duration & renewals:</p>
            {/* Every posting runs config.durationDays (post-free and the
                checkout write the same expiresAt), a 5-post pack posting
                included. A renewal is capped at config.renewalCapDays after
                creation (lib/expires-at.ts#renewalExpiresAt) and does not reset
                the posting's unlock or InMail counts. */}
            <p>All job postings, whether promotional, paid or published with a 5-post pack credit, are active for {config.durationDays} days from the date of publication unless the employer closes them sooner or we remove them under these Terms. After {config.durationDays} days, postings expire automatically. Employers may renew promotional, paid and pack postings through the employer dashboard. Each renewal adds {config.durationDays} days to the current expiration date, or to the renewal date if the posting has already expired; renewing early does not forfeit any remaining time on the existing posting. Renewals cannot extend a posting beyond {config.renewalCapDays} days after it was first published. A renewal extends a posting&apos;s term only; it does not add candidate unlocks or InMails.</p>

            <h2 id="pricing-and-payments" style={h2Style}>7. Pricing, Launch Promotion & Payments</h2>
            <p className="lg-lead-in">Launch promotion (through {config.promoEndsLabel}):</p>
            <ul>
              <li>Through {config.promoEndsLabel}, every job posting created by a verified employer is free, with no credit card required, and receives every feature listed below</li>
              <li>Promotional postings run for their full {config.durationDays}-day term even if that term ends after {config.promoEndsLabel}, and may be renewed at the renewal price for promotional postings set out below</li>
              <li>We may limit the number of concurrently live promotional postings per employer domain to prevent abuse</li>
            </ul>
            <p className="lg-lead-in">Pricing schedule from {config.ladderStartsLabel} (current as of the &quot;Last updated&quot; date above):</p>
            <ul>
              <li>The first paid posting per verified employer email domain is ${config.introPrice} USD, one-time (the &quot;intro&quot; price). Promotional postings do not consume the intro price</li>
              <li>Each additional paid posting is ${config.postingPrice} USD, one-time</li>
              <li>A 5-post pack is {config.formatDollars(config.packPrice)} USD, one-time, for {config.packPosts} posting credits ({config.formatDollars(config.packPrice / config.packPosts)} USD a posting). Each credit publishes one posting with the same features and duration as any other posting</li>
              <li>Pack credits may be used within {config.packValidityMonths} months of purchase; credits not used by then expire. Pack credits belong to the employer account that bought the pack and cannot be used by another account, including one at the same organization</li>
              <li>A pack bought through checkout counts as your organization&apos;s first paid purchase: after it, the intro price no longer applies, and each additional paid posting is ${config.postingPrice} USD</li>
              <li>Packs are sold from {config.ladderStartsLabel}, and only to employer accounts registered with a company email address</li>
              <li>Renewals are ${config.renewalPrice} USD for promotional, intro and pack postings and ${config.proRenewalPrice} USD for postings purchased at ${config.postingPrice}, one-time, and add {config.durationDays} days as described in §6</li>
              <li>All postings, whether promotional, paid or from a pack, receive the same features: {config.durationDays}-day duration, Featured badge, top placement in search results, {config.limits.candidateUnlocksPerPosting} candidate profile unlocks and {config.limits.inmailsPerPosting} InMails per posting, and full analytics. Renewing a posting does not add unlocks or InMails</li>
            </ul>
            <p>Current pricing is also published at <Link href="/pricing">{brand.domain}/pricing</Link> and is incorporated into this Agreement by reference. We may change pricing at any time, and changes will be effective for postings created after the change date. Postings and pack credits already paid for under prior pricing are not affected.</p>
            <p className="lg-lead-in">Payment terms:</p>
            <ul>
              <li>Job posting, renewal and pack fees are due at the time of purchase</li>
              <li>All payments are processed by Stripe, our third-party payment processor. Your card statement will show &quot;{brand.legal.stripeDescriptor}&quot; as the merchant</li>
              <li>All amounts are stated in US Dollars (USD) and are exclusive of any taxes that may apply in your jurisdiction</li>
              <li>Payment must be completed before a paid posting goes live</li>
              <li>You authorize us, through Stripe, to charge the payment method you provide</li>
              <li>Invoices for paid postings and renewals are available from your employer dashboard, and invoices for packs from the billing section of your employer settings</li>
            </ul>

            {/* All sales are final (owner decision 2026-10-25). Two exceptions
                only: a refund the law requires, and a billing error, which is
                corrected. /pricing, /faq and /for-employers answer the refund
                question with lib/pricing-copy.ts#REFUND_ANSWER, the same rule
                in plain words. */}
            <h2 id="refund-policy" style={h2Style}>8. Refund Policy</h2>
            <ul>
              <li>All sales are final. Fees for job postings, renewals and 5-post packs are non-refundable once paid, including pack credits left unused when the pack expires. If we remove a posting for violation of these Terms, no refund will be issued.</li>
              <li>Promotional postings have no associated payment and are therefore not refundable</li>
              <li>We will issue a refund where applicable law requires one</li>
              <li>We will correct a billing error, such as being charged twice for the same posting. To report one, email <a href={`mailto:${brand.email.support}`}>{brand.email.support}</a> with your order details</li>
            </ul>

            <h2 id="candidate-data" style={h2Style}>9. Candidate Data, Unlocks & Privacy</h2>
            <p>When an employer with an active posting uses an unlock to view a candidate&apos;s full profile, that candidate&apos;s information (including name, email, resume, and other contact details) becomes accessible to the employer&apos;s account. This access continues after the underlying posting expires, for as long as the candidate keeps their profile visible and open to opportunities.</p>
            <p>Employers receiving candidate data agree to:</p>
            <ul>
              <li>Use candidate information only to evaluate the candidate for the role they applied to or are being recruited for</li>
              <li>Not sell, license, redistribute, or share candidate information with third parties</li>
              <li>Comply with all applicable privacy laws (including GDPR, CCPA, and HIPAA where relevant)</li>
              <li>Honor candidate requests to delete or stop processing their information</li>
              <li>Maintain reasonable security practices to protect candidate data from unauthorized disclosure</li>
            </ul>
            <p>Candidates agree that, when they make their profile visible and indicate openness to opportunities, their profile may be discoverable by employers using the Service. Candidates may at any time make their profile non-visible or close their account. See our <Link href="/privacy">Privacy Policy</Link> for full details on how candidate data is collected, used, shared, and protected.</p>

            <h2 id="intellectual-property" style={h2Style}>10. Intellectual Property</h2>
            <p>All content provided by {ENTITY} on {brand.name}, including text, graphics, logos, icons, images, audio clips, data compilations, software, design, and the &quot;{brand.name}&quot; brand, is the property of {ENTITY} or its licensors and is protected by United States and international copyright, trademark, and other intellectual property laws.</p>
            <p>You may not reproduce, distribute, modify, create derivative works of, publicly display, or otherwise exploit any content from the Service without our prior written permission, except for your personal, non-commercial use within the Service.</p>
            <p>By submitting content to the Service (including job postings, candidate profiles, resumes, and messages), you grant {ENTITY} a worldwide, non-exclusive, royalty-free license to host, store, display, transmit, and use that content as necessary to operate, improve, and promote the Service. This license terminates when you delete the content, except where reasonably required for our backups, audit logs, or legal compliance.</p>

            <h2 id="disclaimer-of-warranties" style={h2Style}>11. Disclaimer of Warranties</h2>
            <p className="lg-lead">THE SERVICE IS PROVIDED &quot;AS IS&quot; AND &quot;AS AVAILABLE&quot; WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT.</p>
            <ul>
              <li>We do not guarantee job placement, interviews, hires, or any specific outcome from using the Service</li>
              <li>We are not a party to interactions or transactions between employers and candidates and are not responsible for them</li>
              <li>We do not verify the identity, credentials, employment history, licensure status, or background of users</li>
              <li>We do not guarantee the accuracy, completeness, or timeliness of job listings or candidate profiles</li>
              <li>We are not an employment agency, recruiter, or staffing firm</li>
              <li>We do not warrant that the Service will be uninterrupted, error-free, or free of harmful components</li>
            </ul>
            <p>Job seekers and employers use the Service at their own risk. We strongly encourage all users to conduct their own due diligence, including license verification, reference checks, and background checks where appropriate, before extending or accepting any offer.</p>

            <h2 id="limitation-of-liability" style={h2Style}>12. Limitation of Liability</h2>
            <p>TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, {ENTITY.toUpperCase()}, ITS OFFICERS, DIRECTORS, EMPLOYEES, CONTRACTORS, AGENTS, LICENSORS, AND SUPPLIERS SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, EXEMPLARY, OR PUNITIVE DAMAGES, INCLUDING BUT NOT LIMITED TO LOSS OF PROFITS, REVENUE, DATA, USE, GOODWILL, OR OTHER INTANGIBLE LOSSES, ARISING OUT OF OR RELATING TO YOUR USE OF, OR INABILITY TO USE, THE SERVICE.</p>
            <p>OUR TOTAL CUMULATIVE LIABILITY TO YOU FOR ALL CLAIMS ARISING FROM OR RELATED TO THE SERVICE SHALL NOT EXCEED THE GREATER OF: (A) THE TOTAL AMOUNT YOU PAID TO US IN THE TWELVE (12) MONTHS PRECEDING THE EVENT GIVING RISE TO THE CLAIM, OR (B) ONE HUNDRED US DOLLARS ($100).</p>
            <p>SOME JURISDICTIONS DO NOT ALLOW THE EXCLUSION OF CERTAIN WARRANTIES OR THE LIMITATION OR EXCLUSION OF LIABILITY FOR INCIDENTAL OR CONSEQUENTIAL DAMAGES. ACCORDINGLY, SOME OF THE ABOVE LIMITATIONS MAY NOT APPLY TO YOU.</p>

            <h2 id="indemnification" style={h2Style}>13. Indemnification</h2>
            <p>You agree to indemnify, defend, and hold harmless {ENTITY} and its officers, directors, employees, contractors, agents, licensors, and suppliers from and against any and all claims, liabilities, damages, losses, costs, expenses, and fees (including reasonable attorneys&apos; fees) arising out of or related to:</p>
            <ul>
              <li>Your use of, or inability to use, the Service</li>
              <li>Your violation of these Terms or any applicable law</li>
              <li>Your violation of any third-party right, including any intellectual property right or privacy right</li>
              <li>Any content you post, transmit, or otherwise make available through the Service</li>
              <li>Any dispute between you and any other user, including disputes between employers and candidates</li>
            </ul>

            <h2 id="termination" style={h2Style}>14. Termination</h2>
            <p>You may terminate your account at any time by following the account-deletion flow in your dashboard or by emailing <a href={`mailto:${brand.email.support}`}>{brand.email.support}</a>. Account deletion is subject to a 30-day grace period during which the account may be restored, after which it is permanently purged.</p>
            <p>We may suspend or terminate your access to the Service, or any portion of it, at any time, with or without notice, for any reason, including violation of these Terms, suspected fraud, or any other conduct we determine is harmful to the Service or other users.</p>
            <p>Upon termination, your right to use the Service immediately ceases. Provisions that by their nature should survive termination, including intellectual property, disclaimers, limitation of liability, indemnification, and dispute resolution, shall survive.</p>

            <h2 id="governing-law" style={h2Style}>15. Governing Law, Venue & Dispute Resolution</h2>
            <p>These Terms and any dispute arising out of or related to them or the Service are governed by the laws of the State of {brand.legal.governingState}, United States, without regard to its conflict-of-laws principles. The United Nations Convention on Contracts for the International Sale of Goods does not apply.</p>
            <p>You and {ENTITY} agree that any dispute, claim, or controversy arising out of or relating to these Terms or the Service shall be resolved exclusively by binding individual arbitration administered by the American Arbitration Association (AAA) under its Commercial Arbitration Rules, except that either party may seek injunctive or other equitable relief in any court of competent jurisdiction to protect intellectual property or confidential information. The arbitration shall be conducted in English in {brand.legal.arbitrationCity}, or by remote means as the parties may agree. The arbitrator&apos;s decision shall be final and binding.</p>
            <p className="lg-lead">YOU AND {ENTITY.toUpperCase()} EACH WAIVE THE RIGHT TO PARTICIPATE IN A CLASS ACTION OR CLASS ARBITRATION. CLAIMS MAY ONLY BE BROUGHT IN AN INDIVIDUAL CAPACITY.</p>
            <p>If for any reason a claim proceeds in court rather than in arbitration, you and {ENTITY} each consent to the exclusive personal jurisdiction and venue of the state and federal courts located in {brand.legal.venue}, and waive any objection to jurisdiction or venue in those courts.</p>

            <h2 id="changes-to-terms" style={h2Style}>16. Changes to These Terms</h2>
            <p>We may modify these Terms at any time. The &quot;Last updated&quot; date at the top of this document will reflect the date of the most recent change. For material changes, we will use reasonable efforts to notify users by email or through prominent notice on the Service before the change takes effect.</p>
            <p>Your continued use of the Service after changes become effective constitutes your acceptance of the updated Terms. If you do not agree to the updated Terms, you must stop using the Service.</p>

            <h2 id="miscellaneous" style={h2Style}>17. Miscellaneous</h2>
            <p><strong>Entire agreement.</strong> These Terms, together with our <Link href="/privacy">Privacy Policy</Link> and any other policies referenced here, constitute the entire agreement between you and {ENTITY} concerning the Service and supersede all prior agreements.</p>
            <p><strong>Severability.</strong> If any provision of these Terms is held to be invalid or unenforceable, the remaining provisions will remain in full force and effect.</p>
            <p><strong>No waiver.</strong> Our failure to enforce any right or provision of these Terms is not a waiver of that right or provision.</p>
            <p><strong>Assignment.</strong> You may not assign or transfer these Terms or your account without our prior written consent. We may assign these Terms freely, including to an affiliate or in connection with a merger, acquisition, or sale of assets.</p>
            <p><strong>Force majeure.</strong> We are not liable for any failure or delay in performance caused by events beyond our reasonable control, including acts of God, natural disasters, war, terrorism, civil unrest, governmental action, labor disputes, or failures of the internet or third-party services.</p>
            <p><strong>Notices.</strong> Notices to {ENTITY} must be sent to <a href={`mailto:${brand.email.support}`}>{brand.email.support}</a> or by mail to {brand.legal.addressLine}, {brand.legal.addressCity}, {brand.legal.addressRegion} {brand.legal.addressPostalCode}. Notices to you may be sent by email to the address associated with your account or by posting on the Service.</p>

            <h2 id="contact" style={h2Style}>18. Contact</h2>
            <p>If you have questions about these Terms, please contact us:</p>
            <ul className="lg-plain">
              <li><strong>Operator:</strong> {ENTITY}</li>
              <li><strong>Mailing address:</strong> {brand.legal.address}</li>
              <li><strong>Email:</strong> <a href={`mailto:${brand.email.support}`}>{brand.email.support}</a></li>
              <li><strong>Website:</strong> <Link href="/">{brand.domain}</Link></li>
            </ul>
            <p>For general questions, see our <Link href="/faq">FAQ page</Link> or our <Link href="/contact">Contact page</Link>.</p>
          </article>
        </div>
      </div>

      <LegalEnd ground="apricot" icon={<BerryIcon name="bookmark" size={80} />} titleId="terms-related-heading" title={<>Related <em>pages</em></>} landmark="nav">
        <ul className="lg-rows">
          {[
            { label: 'Privacy Policy', href: '/privacy' },
            { label: 'FAQ', href: '/faq' },
            { label: 'About Us', href: '/about' },
            { label: 'Contact', href: '/contact' },
          ].map(link => (
            <li key={link.href}><LegalRowLink href={link.href}>{link.label}</LegalRowLink></li>
          ))}
        </ul>
      </LegalEnd>
    </>
  );
}
