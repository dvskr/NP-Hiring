'use client';

/**
 * The employer demo on /for-employers (owner, 2026-12-11: "a live demo
 * showing all our employer features, at the quality of the Board Prep landing
 * page's demo, with Brio"). The job board's frame (board/BoardDemoFrame.tsx:
 * the site's mark, the felt stage, Brio) around the employer side of the app
 * in a window: seven places in the rail, the sample post's profile unlocks
 * and messages in the top bar, and one screen per place, each with a tour
 * script (tour.ts) the cursor plays like a video.
 *
 * Brought up to today's screens on 2026-12-15 (owner: "Lets update mockup of
 * employers since the ui is updated but keep the same ui quality of the
 * mockup demo"): every screen now stands on the employer desk the real
 * screens share (desk.tsx: the mint band, its centred head and clay picture,
 * the rings, the person tokens, solid white panels), and the places are named
 * as the app names its pages. The rail stays the demo's own way between
 * places; the app's role bar is not drawn in the window.
 *
 * The practice is a sample ("Sample practice" in the window's bar) and so is
 * everything it holds (sample.ts, sample-jobs.ts). Prices and limits come
 * from lib/config.ts; the sample post's pay is the live national middle half,
 * read on the server and passed in, as is the moment the page was drawn, so
 * the dates the screens print are the same on the server and in the browser.
 * Nothing in the window writes storage, calls an API or reads the visitor's
 * account; links and submits inside it are cancelled by the frame.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { BarChart3, Check, FilePlus2, FileText, LayoutDashboard, MessageSquare, Settings, Users } from 'lucide-react';
import { BoardDemoFrame } from '@/components/product-demo/board/BoardDemoFrame';
import type { DemoFrameTab } from '@/components/product-demo/DemoFrame';
import { config } from '@/lib/config';
import { instrumentWords, usageLabels } from '@/lib/employer/dashboard/copy';
import { postIncludesHeading, postIncludesItems, postIncludesSubhead } from '@/lib/employer/post-checklist/copy';
import { EMPLOYER_TOUR, type EmployerPlace } from '@/components/product-demo/employer/tour';
import { MAIN_POST_TITLE, PRACTICE } from '@/components/product-demo/employer/sample';
import type { PayRange } from '@/components/product-demo/employer/posting-flow';
import type { ScreenProps, Usage } from '@/components/product-demo/employer/types';
import { gauge, person } from '@/components/product-demo/employer/desk';
import { PRACTICE_SEED, demoPictures, warmPictures } from '@/components/product-demo/employer/warm-pictures';
import { ScreenPost } from '@/components/product-demo/employer/ScreenPost';
import { ScreenApplicants } from '@/components/product-demo/employer/ScreenApplicants';
import { ScreenTalent } from '@/components/product-demo/employer/ScreenTalent';
import { ScreenMessages } from '@/components/product-demo/employer/ScreenMessages';
import { ScreenAnalytics } from '@/components/product-demo/employer/ScreenAnalytics';
import { ScreenDashboard } from '@/components/product-demo/employer/ScreenDashboard';
import { ScreenSettings } from '@/components/product-demo/employer/ScreenSettings';
import '@/components/product-demo/employer/employer-demo.css';
import '@/components/product-demo/employer/employer-desk.css';
import '@/components/product-demo/employer/employer-post.css';
import '@/components/product-demo/employer/employer-applicants.css';
import '@/components/product-demo/employer/employer-talent.css';
import '@/components/product-demo/employer/employer-messages.css';
import '@/components/product-demo/employer/employer-analytics.css';
import '@/components/product-demo/employer/employer-dashboard.css';
import '@/components/product-demo/employer/employer-settings.css';

/**
 * Fetches the other places' pictures once, the first time the tour plays (the stage is then on screen), so each place
 * opens with its band picture and its people drawn. A visitor who never plays the tour fetches none of them.
 */
function WarmOnPlay({ playing, doneRef }: { playing: boolean; doneRef: MutableRefObject<boolean> }) {
    useEffect(() => {
        if (!playing || doneRef.current) return;
        doneRef.current = true;
        warmPictures(demoPictures());
    }, [playing, doneRef]);
    return null;
}

function railIcon(tone: string, icon: ReactNode): ReactNode {
    return (
        <span className="ed-rail-ico" data-tone={tone}>
            {icon}
        </span>
    );
}

/** The seven places, named as the app names its pages (its role bar, and Settings in the account menu). */
export const EMPLOYER_TABS: readonly DemoFrameTab<EmployerPlace>[] = [
    { id: 'post', label: 'Post a Job', icon: railIcon('teal', <FilePlus2 size={18} />), path: '/post-job' },
    { id: 'applicants', label: 'Applicants', icon: railIcon('lilac', <FileText size={18} />), path: '/employer/applicants' },
    { id: 'talent', label: 'Talent Pool', icon: railIcon('mint', <Users size={18} />), path: '/employer/candidates' },
    { id: 'messages', label: 'Messages', icon: railIcon('apricot', <MessageSquare size={18} />), path: '/messages' },
    { id: 'analytics', label: 'Analytics', icon: railIcon('sky', <BarChart3 size={18} />), path: '/employer/analytics' },
    { id: 'dashboard', label: 'Dashboard', icon: railIcon('sea', <LayoutDashboard size={18} />), path: '/employer/dashboard' },
    { id: 'settings', label: 'Settings', icon: railIcon('rose', <Settings size={18} />), path: '/employer/settings?section=alerts' },
];

const SCREENS: Readonly<Record<EmployerPlace, (props: ScreenProps) => ReactNode>> = {
    post: ScreenPost,
    applicants: ScreenApplicants,
    talent: ScreenTalent,
    messages: ScreenMessages,
    analytics: ScreenAnalytics,
    dashboard: ScreenDashboard,
    settings: ScreenSettings,
};

/** What every post includes, under the rail: the post form's own list (lib/employer/post-checklist/copy.ts). */
export function RailFoot() {
    return (
        <div className="ed-rail-foot">
            <span className="ed-rail-foot-title">{postIncludesHeading()}</span>
            <span className="ed-rail-foot-sub">{postIncludesSubhead()}</span>
            <ul>
                {postIncludesItems({ easyApply: true }).map((item) => (
                    <li key={item.id}>
                        <Check size={12} strokeWidth={3} aria-hidden /> {item.label}
                    </li>
                ))}
            </ul>
        </div>
    );
}

/** The practice, the post the meters count for, and what is left of its profile unlocks and messages, as rings. */
export function TopBar({ usage }: { usage: Usage }) {
    const labels = usageLabels();
    const left = instrumentWords().left;
    return (
        <div className="ed-top">
            <span className="ed-top-who">
                <span className="ed-top-avatar" aria-hidden>
                    {person(PRACTICE_SEED, PRACTICE.avatarKey, 'sm')}
                </span>
                <span className="ed-top-text">
                    <b>{PRACTICE.name}</b>
                    <small>{MAIN_POST_TITLE}</small>
                </span>
            </span>
            <span className="ed-top-meters">
                {gauge({ label: labels.unlocks, used: usage.unlocks, limit: config.limits.candidateUnlocksPerPosting, tone: 'apricot', leftLine: left, size: 'sm', surface: 'paper' })}
                {gauge({ label: labels.messages, used: usage.inmails, limit: config.limits.inmailsPerPosting, tone: 'mint', leftLine: left, size: 'sm', surface: 'paper' })}
            </span>
        </div>
    );
}

export interface EmployerDemoProps {
    /** The site's host, for the window's address, read on the server. */
    readonly host: string;
    /** The sample post's pay: the live national middle half, or null when it could not be read. */
    readonly samplePay: PayRange | null;
    /** When the page was drawn (ISO), so the sample's dates agree on the server and in the browser; else now. */
    readonly today?: string;
}

export function EmployerDemo({ host, samplePay, today }: EmployerDemoProps) {
    const [usage, setUsage] = useState<Usage>({ unlocks: 0, inmails: 0 });
    const [paths, setPaths] = useState<Readonly<Partial<Record<EmployerPlace, string>>>>({});
    // One clock for every screen: the page's moment when the server gave one, else the first render's.
    const [now] = useState(() => (today ? new Date(today) : new Date()));

    const warmedRef = useRef(false);
    const tabs = useMemo(() => EMPLOYER_TABS.map((tab) => (paths[tab.id] ? { ...tab, path: paths[tab.id] as string } : tab)), [paths]);
    const pathFor = useCallback(
        (id: EmployerPlace) => (path: string | null) =>
            setPaths((was) => {
                if ((was[id] ?? null) === path) return was;
                const next = { ...was };
                if (path) next[id] = path;
                else delete next[id];
                return next;
            }),
        [],
    );
    const onPaths = useMemo(() => Object.fromEntries(EMPLOYER_TABS.map((tab) => [tab.id, pathFor(tab.id)])) as Record<EmployerPlace, (path: string | null) => void>, [pathFor]);
    return (
        <BoardDemoFrame<EmployerPlace>
            name="edemo"
            className="pdx-emp"
            audience="for employers"
            backdropSizes="100vw"
            tabs={tabs}
            tour={EMPLOYER_TOUR}
            host={host}
            badge="Sample practice"
            railLabel="NP Hiring, a tour for employers"
            railFoot={<RailFoot />}
            topBar={<TopBar usage={usage} />}
            renderPanel={(id, panel) => {
                const Screen = SCREENS[id];
                return (
                    <>
                        <Screen {...panel} onUsage={setUsage} samplePay={samplePay} today={now} onPath={onPaths[id]} />
                        <WarmOnPlay playing={panel.autoplay} doneRef={warmedRef} />
                    </>
                );
            }}
        />
    );
}
