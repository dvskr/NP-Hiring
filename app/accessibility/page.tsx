/**
 * /accessibility — public accessibility statement (content audit P2 #9,
 * trust cluster; sibling of /editorial-policy and /security).
 *
 * TRUTH RULES this page is built around:
 *   - Every "what works" claim below names a control that actually ships
 *     in this repo and is pinned by a regression test. Nothing here is
 *     aspirational marketing.
 *   - Every "known gap" below was VERIFIED against the current source on
 *     the review date, not guessed:
 *       · contrast — computed ratios for the muted text tokens used in
 *         secondary/meta positions (#B0BEC5 ≈ 1.9:1, #A0AEB5 ≈ 2.3:1,
 *         #94A3B8 ≈ 2.6:1, #8A9BA6 ≈ 2.9:1, #6B7F8A ≈ 4.2:1 on white)
 *         all fall under the 4.5:1 AA minimum for normal-size text;
 *       · status messages — components/ui/ToastProvider.tsx renders no
 *         role="status"/aria-live region, so toast feedback is visual only;
 *       · data tables — zero `<th scope>` attributes exist across app/
 *         and components/;
 *       · dialogs: ten files import lib/hooks/useFocusTrap
 *         (app/jobs/JobsPageClient.tsx, components/InPlatformApplyForm.tsx,
 *         components/MobileFilterDrawer.tsx, components/ReportJobButton.tsx,
 *         components/employer/ComposeMessageModal.tsx, components/PhoneMenu.tsx
 *         (mobile nav), components/ui/ConfirmDialog.tsx, app/messages/page.tsx
 *         (delete confirmation), app/admin/jobs/page.tsx (job editor), and
 *         components/ui/Dialog.tsx (the shared modal shell, which the apply
 *         sign-up step in components/apply/ApplySignupStep.tsx opens)).
 *         These role="dialog" files still have NO focus containment and
 *         no focus restore: components/CookieConsent.tsx (no aria-modal),
 *         components/profile/ResumeAutofillReview.tsx, the three modals in
 *         components/post-job/JdStarterPanel.tsx, DeskDialog in
 *         components/employer/desk/EmployerDeskKit.tsx (the applicant status
 *         confirmation in components/employer/ApplicantsTab.tsx), and the
 *         sample dialogs of the employer product demo
 *         (components/product-demo/employer/desk.tsx and ScreenTalent.tsx),
 *         which cover only the demo window, so they carry no aria-modal;
 *       · reduced motion — app/globals.css gates the CSS animations, and
 *         framer-motion is JS-driven and cannot be reached from CSS. All
 *         four components that import it call useReducedMotion()
 *         (EmployerHowItWorks, FeaturedJobs, TopStatesList, HomepageHero);
 *         the phone menu that replaced the Header's animated menu on
 *         2026-11-27 animates in CSS (components/phone-menu.ts), which the
 *         reduced motion rule turns off. There is still no
 *         <MotionConfig reducedMotion="user">, so any NEW importer must
 *         check the preference itself;
 *       · the lead-magnet PDF is printed by headless Chromium
 *         (scripts/generate-salary-pdf.ts), which emits an untagged PDF.
 *   - No conformance level is claimed outright. This is a self-assessment
 *     and says so; there is no third-party audit and no VPAT yet, and the
 *     page states that plainly instead of implying certification.
 *
 * When a gap below is fixed, move the row out of "Known gaps" in the SAME
 * change that fixes it, and bump ACCESSIBILITY_LAST_REVIEWED.
 */
import { Metadata } from 'next';
import Link from 'next/link';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import { ExternalLink } from 'lucide-react';
import BerryIcon from '@/components/berry/BerryIcon';
import { IndexLabel, LegalEnd, LegalHero } from '@/components/legal/LegalKit';
import { brand } from '@/config/brand';

/**
 * Date this statement was last checked against the live codebase. Bump it
 * whenever a claim below is added, removed, or re-verified — a stale date
 * on an accessibility statement is itself a trust problem.
 */
export const ACCESSIBILITY_LAST_REVIEWED = '2026-09-15';

/** Target we build to. Deliberately described as a target, not a claim. */
const CONFORMANCE_TARGET = 'WCAG 2.2 Level AA';

export const metadata: Metadata = {
    title: 'Accessibility Statement',
    description: `How ${brand.name} approaches accessibility: the ${CONFORMANCE_TARGET} target we build to, the assistive-technology support that ships today, the gaps we know about, and how to report a barrier.`,
    alternates: { canonical: `${brand.baseUrl}/accessibility` },
    robots: { index: true, follow: true },
};

interface SectionProps {
    /** The anchor the "On this page" index jumps to. */
    id: string;
    icon: React.ReactNode;
    title: string;
    children: React.ReactNode;
}

/**
 * One section of the statement: its icon on a tile beside the heading. On a
 * phone the icon sits beside the heading and the words below take the whole
 * width (.icon-section in app/phone-layout.css), which is why the heading and
 * the words stay together in the last child.
 */
function Section({ id, icon, title, children }: SectionProps) {
    return (
        <section id={id} className="icon-section" style={{ display: 'flex', gap: '14px', marginTop: '44px' }}>
            <div className="lg-tile">{icon}</div>
            <div className="lg-sec-text">
                <h2 className="lg-sec-title">{title}</h2>
                <div>{children}</div>
            </div>
        </section>
    );
}

/**
 * Muted/meta text for this page. The site's usual muted grey, #6B7F8A, is one
 * of the tokens the contrast gap below names: it measures 4.177:1 on #FFFFFF
 * and 3.689:1 on the #F5F0EB page background, both under the 4.5:1 AA minimum
 * for normal-size text. Publishing a contrast complaint in text that fails the
 * threshold it complains about is not a defensible thing to ship, so this page
 * uses the legal reading style's muted plum (components/legal/LegalKit.tsx):
 * 6.81:1 on #FFFFFF, 6.47:1 on the #FFF8F2 cream, 6.02:1 on #F5F0EB and 5.61:1
 * on the #FBE3EC blush, while staying visibly subordinate to the #4E3440 body
 * copy (11.12:1).
 *
 * Ratios are sRGB relative luminance per WCAG 2.x; recompute before changing
 * this value.
 */
const MUTED_TEXT = '#76505F';

/**
 * The "On this page" index. Each id is the id of the section it jumps to
 * (pinned in tests/regressions/legal-pages-design.test.ts), and each title is
 * that section's heading, word for word.
 */
const A11Y_SECTIONS: ReadonlyArray<{ id: string; title: string }> = [
    { id: 'what-works-today', title: 'What works today' },
    { id: 'known-gaps', title: 'Known gaps' },
    { id: 'parts-we-do-not-control', title: 'Parts of the experience we do not control' },
    { id: 'report-a-barrier', title: 'Report a barrier' },
    { id: 'standards-and-related-policies', title: 'Standards and related policies' },
];

/**
 * Controls that actually ship. Each entry names the mechanism (so the claim
 * is falsifiable by reading the code) and the success criterion it serves.
 */
const SHIPPED_CONTROLS: { claim: string; criterion: string }[] = [
    {
        claim: 'A "Skip to main content" link is the first focusable element on every page and jumps past the header navigation.',
        criterion: 'WCAG 2.4.1 Bypass Blocks',
    },
    {
        claim: 'Keyboard focus is always visible: a two-tone focus ring is applied globally on :focus-visible, so it appears for keyboard and switch users without adding a click outline for mouse users.',
        criterion: 'WCAG 2.4.7 Focus Visible',
    },
    {
        claim: 'The ten dialogs built on our shared focus-trap hook (the apply modal and its confirmation, the apply sign-up step, the job-alert modal, the mobile filter drawer, the employer message composer, the report-job flow, the mobile navigation menu, the shared confirm dialog, the message delete confirmation, and the admin job editor) behave the same way: focus moves into the dialog, Tab cycles inside it, Escape closes it, and focus returns to the control that opened it. A few other dialogs do not do this yet, and they are listed as a known gap below.',
        criterion: 'WCAG 2.1.2 No Keyboard Trap · 2.4.3 Focus Order',
    },
    {
        claim: 'Dialogs carry role="dialog", and every one except the cookie banner and the sample dialogs inside the employer product demo also carries aria-modal. Icon-only buttons carry accessible names, and list rows that behave like buttons expose role="button" with Enter/Space handling rather than a bare click target.',
        criterion: 'WCAG 4.1.2 Name, Role, Value',
    },
    {
        claim: 'Motion honors prefers-reduced-motion in CSS: smooth scrolling becomes instant jumps, and CSS entrance animations, scroll reveals, the phone menu opening, and the skeleton shimmer are switched off. All eight of the JavaScript-animated sections check the preference themselves and render straight to their resting state: on the home page the hero entrance, the featured-jobs grid, the top-states list and the employer how-it-works steps; the feature tiles on the employer page; the section entrances and the work-settings pictures on the job seeker page, which also stop changing on their own; and the section reveals on the programs page.',
        criterion: 'WCAG 2.3.3 Animation from Interactions',
    },
    {
        claim: 'Form fields, including employer screening questions on the apply form, have programmatic labels, client-side validation with in-context error text, and visible character limits rather than silent server-side truncation.',
        criterion: 'WCAG 3.3.1 Error Identification · 3.3.2 Labels or Instructions',
    },
    {
        claim: 'Feedback appears in the page itself instead of in blocking window.alert() pop-ups.',
        criterion: 'WCAG 2.2.1 Timing Adjustable (supporting)',
    },
];

/**
 * A criterion as the list prints it. A phone lets the criterion wrap
 * (.a11y-criterion in app/phone-layout.css), and it broke between "(WCAG"
 * and the number; no-break spaces keep "WCAG" with its number and a "·" with
 * the words before it.
 */
function criterionText(criterion: string): string {
    return criterion.replace('WCAG ', 'WCAG\u00A0').replace(' · ', '\u00A0· ');
}

/**
 * Verified gaps. Each entry states the barrier, who it affects, and what we
 * intend to do — no "we are committed to accessibility" filler.
 */
const KNOWN_GAPS: { gap: string; impact: string; plan: string }[] = [
    {
        gap: 'Low-contrast secondary text.',
        impact: 'Several muted gray tokens used for metadata, helper text, and captions measure between roughly 1.9:1 and 4.2:1 against our light backgrounds, which is below the 4.5:1 minimum for normal-size text. Anyone with low vision, or reading on a bright screen outdoors, may lose that text.',
        plan: 'We are darkening the muted text tokens site-wide. The primary body and heading colors already pass, so this affects secondary copy only.',
    },
    {
        gap: 'Focus is not trapped in every dialog.',
        impact: 'Ten dialogs share our focus-trap hook, but a few do not: the cookie banner, the resume-autofill review, the three job-description starter modals, the applicant status confirmation employers see before a candidate is moved, and the sample dialogs inside the employer product demo. In those, Tab can walk out of the dialog into the page behind it, and closing the dialog does not return focus to the control that opened it, so a keyboard or screen-reader user loses their place. The cookie banner and the demo\'s sample dialogs also lack aria-modal: the sample dialogs cover only the demo window, not the page.',
        plan: 'We are moving the remaining dialogs onto the same shared hook.',
    },
    {
        gap: 'Status messages are not announced.',
        impact: 'Confirmation and error toasts appear visually but are not exposed in a live region, so screen-reader users may not hear that a save, apply, or alert action succeeded.',
        plan: 'We are adding a live region so screen readers announce these messages.',
    },
    {
        gap: 'Some data tables lack header associations.',
        impact: 'Several tables, including the salary-guide and pricing tables, use visually styled header rows without scope attributes or a caption, so a screen reader may not tie a cell back to its column heading.',
        plan: 'We are adding scope attributes and captions table by table. The employer comparison table, the press data table, and the resource-guide tables have been corrected already.',
    },
    {
        gap: 'The downloadable salary-guide PDF is not tagged.',
        impact: 'It is produced by printing a web page to PDF, which does not emit a tagged reading order, so assistive technology may read it out of order.',
        plan: 'The same content is published as accessible HTML on our salary guide, and we link there as the primary source. Ask us and we will send the content in whatever format works for you.',
    },
    {
        gap: 'Employer-authored job descriptions.',
        impact: 'Job description HTML is written by the hiring organization. We sanitize it for safety, but we cannot guarantee its heading order, link text, or image alternatives.',
        plan: 'Report a specific listing and we will contact the employer or correct the markup.',
    },
    {
        gap: 'No independent audit or automated accessibility testing yet.',
        impact: 'This statement is based on our own review. There has been no third-party audit, and we do not publish a VPAT. Automated accessibility scans are not yet part of our testing.',
        plan: 'Automated scanning comes first, then an external review. This page will be updated when either is in place.',
    },
];

export default function AccessibilityPage() {
    return (
        <>
            <BreadcrumbSchema
                items={[
                    { name: 'Home', url: brand.baseUrl },
                    { name: 'Accessibility', url: `${brand.baseUrl}/accessibility` },
                ]}
            />
            <LegalHero icon={<BerryIcon name="eye" size={72} />} mat="blush" shape="circle">
                <h1 className="lg-h1">
                    Accessibility <em>Statement</em>
                </h1>
                {/* The chip is a flex box, so its words stay one item and the date inside keeps to one line */}
                <p className="lg-date">
                    <span>Last reviewed against the live site: <span className="lg-keep">{ACCESSIBILITY_LAST_REVIEWED}</span></span>
                </p>
                <p className="lg-summary">
                    {brand.name} (operated by <strong>{brand.legal.entityName}</strong>) is a job board for{' '}
                    {brand.niche.descriptor}s. People use it to find work, so it has to work with a keyboard, with a
                    screen reader, at high zoom, and with motion turned off.
                </p>
            </LegalHero>

            <div className="lg-read">
                <div className="lg-read-inner">
                    {/* Table of contents: beside the column on a wide screen, above it on a narrow one */}
                    <nav aria-labelledby="a11y-toc-heading" className="lg-index">
                        <h2 id="a11y-toc-heading" className="lg-index-title">On this page</h2>
                        <ol className="lg-index-list">
                            {A11Y_SECTIONS.map((s) => (
                                <li key={s.id}>
                                    <a href={`#${s.id}`} className="lg-index-link"><IndexLabel title={s.title} /></a>
                                </li>
                            ))}
                        </ol>
                    </nav>

                    <article className="lg-prose">
                        <div className="lg-note">
                            <p>
                                <strong>Conformance status: partial.</strong> We build to {CONFORMANCE_TARGET}, and we
                                do <em>not</em> claim to fully meet it. The known gaps are listed below. This is a
                                self-assessment. No independent audit has been performed, and we do not publish a VPAT.
                            </p>
                        </div>

                        <Section id="what-works-today" icon={<BerryIcon name="checklist" size={48} />} title="What works today">
                            <ul>
                                {SHIPPED_CONTROLS.map((c) => (
                                    <li key={c.criterion + c.claim.slice(0, 24)}>
                                        {c.claim}{' '}
                                        <span className="a11y-criterion" style={{ color: MUTED_TEXT, fontSize: '14.5px', whiteSpace: 'nowrap' }}>
                                            ({criterionText(c.criterion)})
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </Section>

                        <Section id="known-gaps" icon={<BerryIcon name="target" size={48} />} title="Known gaps">
                            <ul className="lg-ruled">
                                {KNOWN_GAPS.map((g) => (
                                    <li key={g.gap}>
                                        <p className="lg-ruled-title">
                                            {g.gap}
                                        </p>
                                        <p>
                                            {g.impact}
                                        </p>
                                        <p className="lg-ruled-plan">
                                            <strong>What we are doing:</strong> {g.plan}
                                        </p>
                                    </li>
                                ))}
                            </ul>
                        </Section>

                        <Section id="parts-we-do-not-control" icon={<BerryIcon name="globe" size={48} />} title="Parts of the experience we do not control">
                            <ul>
                                <li>
                                    <strong>Payment.</strong> Paid job posts are completed on Stripe&apos;s hosted checkout.
                                    That page is Stripe&apos;s, not ours, and its accessibility is governed by their own
                                    statement.
                                </li>
                                <li>
                                    <strong>Employer application sites.</strong> Many listings send you to the
                                    employer&apos;s own application system. Where a job supports applying on {brand.name}{' '}
                                    directly, that flow is ours and the accessibility commitments on this page apply to it.
                                </li>
                                <li>
                                    <strong>Outbound links to boards and agencies.</strong> State board of nursing sites,
                                    federal data sources, and certification bodies are third-party sites we cite but do not
                                    operate.
                                </li>
                            </ul>
                        </Section>
                    </article>
                </div>
            </div>

            {/* The way to reach us, on its own ground, then the standard and the sibling policies, in the statement's order */}
            <LegalEnd ground="blush" icon={<BerryIcon name="mail" size={56} />} titleId="report-a-barrier" title={<>Report a <em>barrier</em></>}>
                <p>
                    If any part of {brand.name} stops you from finding a job, applying, or posting a role, email{' '}
                    <a href={`mailto:${brand.email.contact}`}>
                        {brand.email.contact}
                    </a>{' '}
                    with the word &quot;accessibility&quot; in the subject. It helps if you can include:
                </p>
                <ul>
                    <li>the page address where it happened</li>
                    <li>what you were trying to do</li>
                    <li>your browser, and your screen reader or other assistive technology if you use one</li>
                </ul>
                <p>
                    We aim to acknowledge accessibility reports within five business days. If a fix will take
                    longer than that, we will tell you what the timeline is, and in the meantime we will get you
                    the information or complete the task with you another way, by email or phone, at no
                    disadvantage to you.
                </p>
                {/* An escalation address only when it is another inbox: every public
                    address is support@ today (config/brand.ts), and the band named it
                    twice, once to report and once to escalate to the same inbox. */}
                {brand.email.support !== brand.email.contact && (
                    <p>
                        If our response does not resolve things, you can escalate to{' '}
                        <a href={`mailto:${brand.email.support}`}>
                            {brand.email.support}
                        </a>
                        .
                    </p>
                )}

                <h2 id="standards-and-related-policies" className="lg-end-sub">Standards and related policies</h2>
                <p>
                    We measure ourselves against the{' '}
                    <a
                        href="https://www.w3.org/TR/WCAG22/"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        Web Content Accessibility Guidelines 2.2 <ExternalLink size={12} style={{ display: 'inline', verticalAlign: 'baseline' }} />
                    </a>{' '}
                    at Level AA.
                </p>
                <ul>
                    <li>
                        <Link href="/editorial-policy">
                            Editorial Policy
                        </Link>
                        : how our content and statistics are produced and sourced.
                    </li>
                    <li>
                        <Link href="/security">
                            Security &amp; Trust
                        </Link>
                        : how we protect your data.
                    </li>
                    <li>
                        <Link href="/privacy">
                            Privacy Policy
                        </Link>{' '}
                        and{' '}
                        <Link href="/terms">
                            Terms of Service
                        </Link>
                        .
                    </li>
                </ul>
            </LegalEnd>
        </>
    );
}
