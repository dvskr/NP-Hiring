import { Metadata } from 'next';
import Link from 'next/link';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import { ArrowDown, Check } from 'lucide-react';
import BerryIcon from '@/components/berry/BerryIcon';
import TrustHero from '@/components/trust/TrustHero';
import { TRUST_BASE_CSS } from '@/components/trust/trust-styles';
import { brand } from '@/config/brand';
import { aiAppListings } from '@/config/ai-apps';
import { SCOPE_PERMISSIONS, resourceUrl } from '@/lib/mcp/oauth/config';
import { CANDIDATE_ENDPOINT } from '@/lib/mcp/endpoints/candidate';

/**
 * Public documentation for the NP Hiring app in Claude and ChatGPT: how to
 * connect, what it can do, what sign-in allows, example prompts and support.
 * Both directories require a documentation URL (docs/ai-apps/submission.md),
 * and the OAuth metadata names this page as the service documentation.
 */
export const metadata: Metadata = {
    title: `${brand.name} in Claude and ChatGPT`,
    description: `Search ${brand.niche.short} and APRN jobs, check pay and practice authority, apply with Easy Apply and follow your applications from Claude or ChatGPT.`,
    alternates: { canonical: `${brand.baseUrl}/ai-apps` },
    robots: { index: true, follow: true },
};

/* Berry Editorial (2026-12-08). Each band its own ground and layout:
     hero               cream      words and two jumps left, the shape wall
                                   right, the apply drawing in a leaf arch
     what it does       white      the first line large across, the other
                                   four on hairlines two to a row
     connect            leaf tint  the two connect steps as a pair of cards,
                                   the connector URL on an ink line in each
     signing in         apricot    the heading and a key arch on the left,
                                   the permissions as a ticked list on the right
     applying           cream      one centred statement under a round mat
     example prompts    blush      the prompts as speech bubbles that wrap
     tools              white      the heading, then the table on one card
     privacy, support   berry      a mat and the two notes side by side, cream
                                   words, the last band, under the footer
   Every section keeps its id, so links into the page still land.
   Static CSS only: no template interpolation in style blocks.

   Contrast: the connector URL is cream on ink (15.1:1); the ticks are leaf on
   white (5.6:1); a berry prompt bubble's words are white (6.3:1); a "Yes" in
   the tools table is #9C134F on blush (6.6:1); on the berry band the words
   are cream (6.0:1). */
const AI_APPS_CSS = `
.ai-anchor { scroll-margin-top: 112px; }
.ai-mat { width: clamp(96px, 9vw, 132px); aspect-ratio: 1 / 1; }
.ai-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 24px 48px;
    margin-bottom: clamp(24px, 2.6vw, 40px);
}

/* ── What it does: a lead line, then four on hairlines ── */
.ai-does {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 clamp(32px, 4vw, 72px);
}
.ai-does > li {
    padding: 20px 0;
    border-top: 1px solid #EADBD3;
    font-size: 17px;
    line-height: 1.6;
    color: #4E3440;
}
.ai-does > li:first-child {
    grid-column: 1 / -1;
    padding: 0 0 26px;
    border-top: 0;
    max-width: 30em;
    font-family: var(--font-heading);
    font-size: clamp(22px, 2.1vw, 32px);
    line-height: 1.32;
    letter-spacing: -0.01em;
    color: #3A1626;
}

/* ── Connect: a pair of cards ── */
.ai-connect {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: clamp(16px, 2vw, 28px);
}
/* Both cards are white, as every card on a tinted band of the trust pages
   is (the form on /contact, the quotes on /testimonials, the citation on
   /press, the table on /editorial-policy); a cream second card beside the
   white one looked like a mistake. Side by side they stand equally tall
   and each URL bar sits at its card's foot, so the two bars line up when
   one card's words run a line longer (AI-N1). */
.ai-card {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: clamp(24px, 2.6vw, 40px);
    border-radius: 32px;
    background: #FFFFFF;
    box-shadow: 0 24px 60px rgba(35, 112, 78, 0.12);
    font-size: 16px;
    line-height: 1.7;
    color: #4E3440;
}
.ai-card > p { margin: 14px 0 0; }
.ai-card > h2 + p { margin-top: 20px; }
.ai-card > p:last-child { margin-top: auto; padding-top: 14px; }
.ai-url {
    display: block;
    padding: 14px 18px;
    border-radius: 16px;
    background: #3A1626;
    color: #FFF8F2;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 14px;
    line-height: 1.5;
    word-break: break-all;
}

/* ── Signing in ── */
.ai-split {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 40px clamp(40px, 6vw, 112px);
}
.ai-split-side { min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 28px; }
.ai-arch { width: clamp(150px, 15vw, 220px); }
.ai-split .tr-prose { font-size: 16.5px; }
.ai-ticks { list-style: none; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.ai-ticks > li { display: flex; align-items: flex-start; gap: 12px; color: #3A1626; }
.ai-tick {
    flex: 0 0 auto;
    width: 26px;
    height: 26px;
    margin-top: 1px;
    border-radius: 50%;
    background: #FFFFFF;
    color: #23704E;
    display: inline-flex;
    align-items: center;
    justify-content: center;
}

/* ── Applying: one centred statement ── */
.ai-statement { max-width: 860px; margin: 0 auto; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 22px; }
.ai-statement > p {
    margin: 0;
    font-family: var(--font-heading);
    font-size: clamp(20px, 1.8vw, 26px);
    line-height: 1.45;
    letter-spacing: -0.01em;
    color: #3A1626;
}

/* ── Example prompts: speech bubbles that wrap ── */
/* Each bubble keeps its own height: a row of flex items stretches to its
   tallest, which drew a one-line prompt beside a two-line one as a tall
   bubble with an empty foot. */
.ai-prompts {
    list-style: none;
    margin: clamp(24px, 2.6vw, 40px) 0 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 14px 16px;
}
.ai-prompts > li {
    max-width: 34em;
    padding: 16px 22px;
    border-radius: 26px 26px 26px 8px;
    background: #FFFFFF;
    font-size: 17px;
    line-height: 1.5;
    color: #3A1626;
    box-shadow: 0 12px 30px rgba(126, 15, 64, 0.08);
}
.ai-prompts > li:nth-child(even) { border-radius: 26px 26px 8px 26px; background: #B8185F; color: #FFFFFF; }

/* ── Tools ── */
.ai-table-card {
    margin-top: clamp(24px, 2.6vw, 40px);
    padding: clamp(18px, 2.2vw, 30px);
    border: 1px solid #EADBD3;
    border-radius: 32px;
    background: #FFF8F2;
    overflow-x: auto;
}
.ai-table { width: 100%; border-collapse: collapse; font-size: 15px; line-height: 1.5; }
.ai-table thead tr { text-align: left; color: #74505F; }
.ai-table th { padding: 0 12px 12px 0; font-size: 13.5px; font-weight: 700; }
.ai-table tbody tr { border-top: 1px solid #EADBD3; }
.ai-table td { padding: 12px 12px 12px 0; vertical-align: top; color: #4E3440; }
.ai-table td.ai-tool { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 14px; color: #3A1626; white-space: nowrap; }
.ai-pill {
    display: inline-block;
    min-width: 44px;
    padding: 2px 12px;
    border-radius: 999px;
    background: #FFFFFF;
    border: 1px solid #EADBD3;
    font-size: 13.5px;
    font-weight: 700;
    text-align: center;
    color: #4E3440;
}
.ai-pill--yes { background: #FBE3EC; border-color: #FBE3EC; color: #9C134F; }

/* ── Privacy and support ── */
.ai-close {
    display: grid;
    grid-template-columns: auto repeat(2, minmax(0, 1fr));
    gap: 32px clamp(32px, 4vw, 72px);
    align-items: start;
}
.ai-close-mat { width: clamp(110px, 10vw, 156px); aspect-ratio: 1 / 1; background: #FFF8F2; --bi-wash: #FBE3EC; }
.ai-close section { min-width: 0; }
.ai-close .tr-prose { margin-top: 18px; font-size: 16.5px; }

/* Below 1024 the band ends as /press and /editorial-policy do: the mat on
   the left, the two notes one under the other beside it. A phone leaves the
   mat out (data-phone-hide) and sets the notes full width. */
@media (max-width: 1023px) {
    .ai-close { grid-template-columns: auto minmax(0, 1fr); }
    .ai-close-mat { grid-row: span 2; }
}
@media (max-width: 900px) {
    .ai-does, .ai-connect, .ai-split { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 760px) {
    .ai-close { grid-template-columns: minmax(0, 1fr); }
    .ai-statement { text-align: left; align-items: flex-start; }
    .ai-prompts > li { font-size: 16px; }
}
`;

/** The connector's own tools, as it lists them to Claude and ChatGPT. */
const TOOLS = CANDIDATE_ENDPOINT.tools.map((tool) => ({ name: tool.name, does: tool.title, signIn: tool.auth === 'required' }));

const EXAMPLE_PROMPTS: readonly string[] = [
    `Find remote ${brand.niche.short} jobs in Texas that pay over $150k.`,
    'Show me Easy Apply family practice jobs in Florida and help me apply to one.',
    `Which of my ${brand.name} applications are still active?`,
    `Does Arizona give ${brand.niche.short}s full practice authority?`,
    'Compare a $140k W-2 offer with a $95 an hour 1099 contract.',
];

export default function AiAppsPage() {
    const endpoint = resourceUrl('candidate');
    return (
        <div className="tr-page">
            <style>{TRUST_BASE_CSS}</style>
            <style>{AI_APPS_CSS}</style>
            <BreadcrumbSchema
                items={[
                    { name: 'Home', url: brand.baseUrl },
                    { name: 'AI apps', url: `${brand.baseUrl}/ai-apps` },
                ]}
            />

            <TrustHero
                id="ai-apps-heading"
                pulled
                heading={<>{brand.name} in <em>Claude and ChatGPT</em></>}
                art={{
                    kind: 'drawing',
                    src: '/images/berry/steps/seeker-step3-v2.webp',
                    alt: 'Drawing of a woman tapping a button on a large phone screen as a paper plane flies to an office building',
                }}
                arch="leaftint"
                round={{ ground: 'apricot', icon: <BerryIcon name="sparkle" size={120} /> }}
                dot="blush"
                petal="berry"
            >
                <p className="trh-lede">
                    Search {brand.niche.short} and APRN jobs, apply with Easy Apply and follow your applications without
                    leaving the conversation.
                </p>
                <div className="trh-actions">
                    <a href="#connect-claude" className="tr-btn">
                        Connect in Claude
                        <span className="tr-btn__arrow tr-btn__arrow--down" aria-hidden="true"><ArrowDown size={18} strokeWidth={2.4} /></span>
                    </a>
                    <a href="#connect-chatgpt" className="tr-btn-quiet">
                        Connect in ChatGPT
                    </a>
                </div>
            </TrustHero>

            <section id="what-it-does" className="tr-band tr-g-white ai-anchor" aria-labelledby="what-it-does-heading">
                <div className="tr-in">
                    <div className="ai-head">
                        <h2 id="what-it-does-heading" className="tr-h2 tr-rise">
                            What it <em>does</em>
                        </h2>
                        {/* Decorative: left out on a phone (760 pixels and narrower). */}
                        <div className="tr-mat tr-mat--bubble tr-g-blush ai-mat tr-fade" data-phone-hide="">
                            <BerryIcon name="checklist" size={96} />
                        </div>
                    </div>
                    <ul className="ai-does">
                        <li className="tr-rise">Searches every job listed on {brand.name} by specialty, APRN role, place, work mode, schedule and pay.</li>
                        <li className="tr-rise">Shows a job in full, compares two or three side by side, and gives advertised pay and practice authority by state.</li>
                        <li className="tr-rise">Sends Easy Apply applications with the resume on your profile, after you review and agree.</li>
                        <li className="tr-rise">Lists your applications and saved jobs, withdraws an application when you ask, and sets up job alerts.</li>
                        <li className="tr-rise">Finds {brand.name} articles and runs the pay calculators, including W-2 against 1099.</li>
                    </ul>
                </div>
            </section>

            <div className="tr-band tr-g-leaftint">
                <div className="tr-in ai-connect">
                    <section id="connect-claude" className="ai-card ai-anchor tr-rise" aria-labelledby="connect-claude-heading">
                        <h2 id="connect-claude-heading" className="tr-h2 tr-h2--pair">
                            Connect in <em>Claude</em>
                        </h2>
                        {aiAppListings.claude ? (
                            <p>
                                Open the{' '}
                                <a href={aiAppListings.claude} className="tr-link" target="_blank" rel="noopener noreferrer">
                                    {brand.name} listing in Claude&apos;s connectors directory
                                </a>{' '}
                                and choose Connect.
                            </p>
                        ) : null}
                        <p>{aiAppListings.claude ? 'Or add' : 'Add'} a custom connector in Claude with this URL:</p>
                        <p>
                            <code className="ai-url">{endpoint}</code>
                        </p>
                    </section>

                    <section id="connect-chatgpt" className="ai-card ai-anchor tr-rise" aria-labelledby="connect-chatgpt-heading">
                        <h2 id="connect-chatgpt-heading" className="tr-h2 tr-h2--pair">
                            Connect in <em>ChatGPT</em>
                        </h2>
                        {aiAppListings.chatgpt ? (
                            <p>
                                Open the{' '}
                                <a href={aiAppListings.chatgpt} className="tr-link" target="_blank" rel="noopener noreferrer">
                                    {brand.name} listing in ChatGPT
                                </a>{' '}
                                and add it.
                            </p>
                        ) : null}
                        <p>
                            {aiAppListings.chatgpt ? 'ChatGPT plans that allow custom MCP servers can also add' : 'ChatGPT plans that allow custom MCP servers can add'}{' '}
                            the same URL:
                        </p>
                        <p>
                            <code className="ai-url">{endpoint}</code>
                        </p>
                    </section>
                </div>
            </div>

            <section id="sign-in" className="tr-band tr-g-apricot ai-anchor" aria-labelledby="sign-in-heading">
                <div className="tr-in ai-split">
                    <div className="ai-split-side">
                        <h2 id="sign-in-heading" className="tr-h2 tr-rise">
                            <em>Signing</em> in
                        </h2>
                        {/* Decorative: left out on a phone (760 pixels and narrower). */}
                        <div className="tr-mat tr-mat--arch tr-g-white ai-arch tr-fade" data-phone-hide="">
                            <BerryIcon name="key" size={120} />
                        </div>
                    </div>
                    <div className="tr-prose tr-rise">
                        <p>
                            Searching jobs works without an account. To apply or see your applications, the app asks you to
                            sign in on a {brand.name} page and approve what it may do:
                        </p>
                        <ul className="ai-ticks">
                            {SCOPE_PERMISSIONS.candidate.map((line) => (
                                <li key={line}>
                                    <span className="ai-tick" aria-hidden="true"><Check size={15} strokeWidth={3} /></span>
                                    <span>{line}.</span>
                                </li>
                            ))}
                        </ul>
                        <p>
                            You can remove access at any time in <Link href="/settings?tab=account" className="tr-link">Settings</Link>,
                            under Account, in Connected apps.
                        </p>
                    </div>
                </div>
            </section>

            <section id="applying" className="tr-band tr-g-cream ai-anchor" aria-labelledby="applying-heading">
                <div className="tr-in ai-statement">
                    {/* Decorative: left out on a phone (760 pixels and narrower). */}
                    <div className="tr-mat tr-g-leaftint ai-mat tr-fade" data-phone-hide="">
                        <BerryIcon name="send" size={96} />
                    </div>
                    <h2 id="applying-heading" className="tr-h2 tr-rise">
                        <em>Applying</em>
                    </h2>
                    <p className="tr-rise">
                        For an Easy Apply job, the assistant opens a review with the resume on your profile, a cover letter
                        you can edit, the employer&apos;s screening questions and the consent line. Nothing is sent until you
                        submit it. Other jobs continue on the employer&apos;s site, through the job page.
                    </p>
                </div>
            </section>

            <section id="examples" className="tr-band tr-g-blush ai-anchor" aria-labelledby="examples-heading">
                <div className="tr-in">
                    <h2 id="examples-heading" className="tr-h2 tr-rise">
                        Example <em>prompts</em>
                    </h2>
                    <ul className="ai-prompts">
                        {EXAMPLE_PROMPTS.map((prompt) => (
                            <li key={prompt} className="tr-rise">{prompt}</li>
                        ))}
                    </ul>
                </div>
            </section>

            <section id="tools" className="tr-band tr-g-white ai-anchor" aria-labelledby="tools-heading">
                <div className="tr-in">
                    <h2 id="tools-heading" className="tr-h2 tr-rise">
                        <em>Tools</em>
                    </h2>
                    <div className="ai-table-card tr-rise">
                        <table className="phone-stack ai-table">
                            <thead>
                                <tr>
                                    <th>Tool</th>
                                    <th>What it does</th>
                                    <th>Sign-in</th>
                                </tr>
                            </thead>
                            <tbody>
                                {TOOLS.map((tool) => (
                                    <tr key={tool.name}>
                                        <td className="ai-tool">
                                            {tool.name}
                                        </td>
                                        <td>{tool.does}</td>
                                        <td data-label="Sign-in">
                                            <span className={tool.signIn ? 'ai-pill ai-pill--yes' : 'ai-pill'}>{tool.signIn ? 'Yes' : 'No'}</span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </section>

            <div className="tr-band tr-g-berry tr-last">
                <div className="tr-in ai-close">
                    {/* Decorative: left out on a phone (760 pixels and narrower). */}
                    <div className="tr-mat ai-close-mat" aria-hidden="true" data-phone-hide="">
                        <BerryIcon name="shield" size={120} />
                    </div>
                    <section id="privacy" className="ai-anchor" aria-labelledby="privacy-heading">
                        <h2 id="privacy-heading" className="tr-h2 tr-h2--pair tr-rise">
                            <em>Privacy</em>
                        </h2>
                        <div className="tr-prose">
                            <p>
                                The app never asks for your NPI, DEA or Social Security number, your license numbers or your EEO
                                information, and it does not receive your conversation. Section 17 of our{' '}
                                <Link href="/privacy#ai-apps" className="tr-link">Privacy Policy</Link> explains what an assistant
                                receives and how long we keep it.
                            </p>
                        </div>
                    </section>
                    <section id="support" className="ai-anchor" aria-labelledby="support-heading">
                        <h2 id="support-heading" className="tr-h2 tr-h2--pair tr-rise">
                            <em>Support</em>
                        </h2>
                        <div className="tr-prose">
                            <p>
                                Email <a href={`mailto:${brand.email.support}`} className="tr-link">{brand.email.support}</a> for help,{' '}
                                <a href={`mailto:${brand.email.privacy}`} className="tr-link">{brand.email.privacy}</a> for privacy
                                requests and <a href={`mailto:${brand.email.security}`} className="tr-link">{brand.email.security}</a>{' '}
                                to report a security issue.
                            </p>
                        </div>
                    </section>
                </div>
            </div>
        </div>
    );
}
