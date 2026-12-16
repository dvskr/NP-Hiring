/**
 * The three scenes of "After you post" (./AfterYouPost.tsx), one per act, each built from the product's own parts
 * with sample data (./samples.ts) and its clay picture as the act's large object:
 *
 * - Reach out: a talent pool card. Its key, in the live row's words ("Unlock", then what it uses), is pressed, the lock
 *   opens and the contact line appears, a message goes, and the two counters drop by one from the post's limits
 *   (lib/config.ts).
 * - Share: the live page's share row. Copy link turns to Link copied, then the row says the link is being opened
 *   and its visits count up beside small rising bars.
 * - Review: the applicants list. Three Easy Apply applications slide into one list, best match first, each ring
 *   filling to its score with the list's own words beside it.
 *
 * Every scene is a picture a screen reader skips (the step's sentence beside it says what it shows) and is marked
 * Sample. At rest, the server's HTML and reduced motion show each scene finished; ./after-scenes.css plays it when
 * its act starts.
 */
import type { CSSProperties, ReactNode } from 'react';
import Image from 'next/image';
import { Check, Copy, Mail, Send, Zap } from 'lucide-react';
import { MESSAGES_METER, TALENT_POOL_TITLE, UNLOCK, UNLOCKS_METER, rowUnlockCost } from '@/components/employer/search/copy';
import { config } from '@/lib/config';
import { shareButtonLabels, shareWords } from '@/lib/employer/post-checklist/copy';
import type { AfterStepId } from './copy';
import { SAMPLE_LABEL, SAMPLE_POST, SAMPLE_TALENT, SAMPLE_VISITS, SAMPLE_VISIT_BARS, sampleApplicants } from './samples';

/** The clay picture's side at its largest, in CSS px (after-scenes.css draws it smaller on a phone). */
const ART_SIZE = 220;

/** Each act's clay picture: a paper plane carrying a profile card, a chain link and a bar chart, a clipboard. */
const ART: Record<AfterStepId, string> = {
    reach: '/illustrations/employer/after-reach-out.webp',
    share: '/illustrations/employer/after-share.webp',
    review: '/illustrations/employer/after-review.webp',
};

/** The applicants list's header and its sort, as the screen names them. */
const APPLICANTS_TITLE = 'Applicants';
const BEST_MATCH_FIRST = 'Best match first';

/** A custom property for a staggered or measured part. */
function vars(values: Record<string, string | number>): CSSProperties {
    return values as CSSProperties;
}

function Art({ id }: { id: AfterStepId }) {
    return (
        <span className="emk-scene-art">
            <Image src={ART[id]} alt="" width={ART_SIZE} height={ART_SIZE} sizes="(min-width: 1024px) 220px, 132px" loading="lazy" />
        </span>
    );
}

function ScreenBar({ title, children }: { title: string; children?: ReactNode }) {
    return (
        <div className="emk-screen-bar">
            <span className="emk-screen-title">{title}</span>
            {children}
            <span className="emk-sample">{SAMPLE_LABEL}</span>
        </div>
    );
}

/** A number that rolls from one figure to the next: both are in the markup, the last one shows at rest. */
function Roll({ from, to, steps }: { from: number; to: number; steps?: boolean }) {
    const figures = steps ? Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => from + Math.sign(to - from) * i) : [from, to];
    return (
        <span className="emk-roll" style={vars({ '--rows': figures.length - 1 })}>
            <span className="emk-roll-col">
                {figures.map((figure, i) => (
                    <span key={i} className="emk-roll-n">
                        {figure}
                    </span>
                ))}
            </span>
        </span>
    );
}

/** A lock drawn in two parts, so its shackle can lift open. */
function LockMark() {
    return (
        <svg className="emk-lock" viewBox="0 0 24 24" focusable="false">
            <path className="emk-lock-shackle" d="M7.5 11V8a4.5 4.5 0 0 1 9 0v3" />
            <rect className="emk-lock-body" x="4.5" y="10.5" width="15" height="10.5" rx="3" />
        </svg>
    );
}

function ReachScene() {
    const unlocks = config.limits.candidateUnlocksPerPosting;
    const messages = config.limits.inmailsPerPosting;
    const cost = rowUnlockCost(unlocks);
    return (
        <>
            <Art id="reach" />
            <div className="emk-screen emk-reach">
                <ScreenBar title={TALENT_POOL_TITLE} />
                <div className="emk-reach-card">
                    <span className="emk-avatar" data-tone="teal">
                        {SAMPLE_TALENT.initials}
                    </span>
                    <span className="emk-reach-who">
                        <b>{SAMPLE_TALENT.name}</b>
                        <span>{SAMPLE_TALENT.headline}</span>
                    </span>
                    <span className="emk-chips">
                        {SAMPLE_TALENT.chips.map((chip) => (
                            <span key={chip} className="emk-chip">
                                {chip}
                            </span>
                        ))}
                    </span>
                    <span className="emk-reach-contact">
                        <LockMark />
                        <span className="emk-reach-veil" />
                        <span className="emk-reach-email">{SAMPLE_TALENT.email}</span>
                    </span>
                    <span className="emk-key emk-reach-key">
                        <span className="emk-key-from">
                            {UNLOCK}
                            {cost ? <span className="emk-key-cost">{cost}</span> : null}
                        </span>
                        <span className="emk-key-to">
                            <Mail size={15} strokeWidth={2.4} /> Message
                        </span>
                    </span>
                </div>
                <div className="emk-reach-thread">
                    <span className="emk-bubble">{SAMPLE_TALENT.message}</span>
                    <span className="emk-sent">
                        <Send size={13} strokeWidth={2.6} /> Sent
                    </span>
                </div>
                <div className="emk-meters">
                    <span className="emk-meter" data-meter="unlocks">
                        <span className="emk-meter-label">{UNLOCKS_METER}</span>
                        <span className="emk-meter-figure">
                            <Roll from={unlocks} to={unlocks - 1} /> left
                        </span>
                    </span>
                    <span className="emk-meter" data-meter="messages">
                        <span className="emk-meter-label">{MESSAGES_METER}</span>
                        <span className="emk-meter-figure">
                            <Roll from={messages} to={messages - 1} /> left
                        </span>
                    </span>
                </div>
            </div>
        </>
    );
}

function ShareScene() {
    const keys = shareButtonLabels();
    const before = shareWords({ done: false, visits: 0 });
    const after = shareWords({ done: true, visits: SAMPLE_VISITS });
    return (
        <>
            <Art id="share" />
            <div className="emk-screen emk-share">
                <ScreenBar title={SAMPLE_POST.title} />
                <div className="emk-share-row">
                    <span className="emk-swap emk-share-title">
                        <span className="emk-swap-from">{before.title}</span>
                        <span className="emk-swap-to">{after.title}</span>
                    </span>
                    <span className="emk-share-link">{SAMPLE_POST.link}</span>
                    <span className="emk-share-keys">
                        <span className="emk-key emk-share-copy">
                            <span className="emk-key-from">
                                <Copy size={15} strokeWidth={2.4} /> {keys.copy}
                            </span>
                            <span className="emk-key-to">
                                <Check size={15} strokeWidth={3} /> {keys.copied}
                            </span>
                        </span>
                        <span className="emk-key emk-key-quiet">{keys.linkedin}</span>
                        <span className="emk-key emk-key-quiet">{keys.email}</span>
                    </span>
                </div>
                <div className="emk-visits">
                    <span className="emk-visits-count">
                        <Roll from={0} to={SAMPLE_VISITS} steps />
                    </span>
                    <span className="emk-visits-words">{after.detail.replace(/^\d+\s+/, '')}</span>
                    <span className="emk-visits-bars">
                        {SAMPLE_VISIT_BARS.map((share, i) => (
                            <span key={i} className="emk-visits-bar" style={vars({ '--h': share, '--i': i })} />
                        ))}
                    </span>
                </div>
            </div>
        </>
    );
}

/** A ring that fills to the score: pathLength 1, so its dash offset is the share left empty. */
function MatchRing({ score }: { score: number }) {
    return (
        <svg className="emk-ring" viewBox="0 0 36 36" focusable="false" style={vars({ '--fill': (score / 100).toFixed(2) })}>
            <circle className="emk-ring-track" cx="18" cy="18" r="15" />
            <circle className="emk-ring-arc" cx="18" cy="18" r="15" pathLength={1} />
        </svg>
    );
}

function ReviewScene() {
    return (
        <>
            <Art id="review" />
            <div className="emk-screen emk-review">
                <ScreenBar title={APPLICANTS_TITLE}>
                    <span className="emk-screen-sort">{BEST_MATCH_FIRST}</span>
                </ScreenBar>
                <ol className="emk-review-list">
                    {sampleApplicants().map((applicant, i) => (
                        <li key={applicant.name} className="emk-review-row" style={vars({ '--i': i })}>
                            <span className="emk-avatar" data-tone={i === 0 ? 'violet' : i === 1 ? 'apricot' : 'teal'}>
                                {applicant.initials}
                            </span>
                            <span className="emk-review-who">
                                <b>{applicant.name}</b>
                                <span>{applicant.headline}</span>
                            </span>
                            <span className="emk-tag">
                                <Zap size={12} strokeWidth={2.6} fill="currentColor" /> Easy Apply
                            </span>
                            <span className="emk-review-score">
                                <MatchRing score={applicant.score} />
                                <span className="emk-review-words">{applicant.scoreWords}</span>
                            </span>
                        </li>
                    ))}
                </ol>
            </div>
        </>
    );
}

/** The scene for each act, in the steps' order. */
export function afterScene(id: AfterStepId): ReactNode {
    if (id === 'reach') return <ReachScene />;
    if (id === 'share') return <ShareScene />;
    return <ReviewScene />;
}
