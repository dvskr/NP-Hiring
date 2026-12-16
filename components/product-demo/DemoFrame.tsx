'use client';

/**
 * The frame every product demo plays in, taken from Board Prep's landing demo
 * (owner, 2026-12-05) so the job board's demos keep the same quality: a big
 * rounded stage with a backdrop behind it, and on the stage the app itself in
 * a window (its own left rail, top bar and one screen per place), with the
 * mascot peeking over the window's top edge and changing look with what
 * happens inside.
 *
 * It plays like a video: a drawn cursor clicks through every place
 * (tour.ts, director.ts). The window is as tall as the open screen needs, so
 * nothing scrolls inside it and no scroll is ever caught by it. A visitor's
 * own click or key press inside the window stops the tour for good; Pause,
 * Play and the two skip buttons are always there (WCAG 2.2.2), and the mascot
 * sleeps while the visitor has paused. It never starts by itself under
 * reduced motion or on narrow screens, where the places are one row of icons.
 * Links and form submits inside a screen are cancelled where they start
 * (guard.ts), so nothing in the window leaves the page or sends anything.
 *
 * While the stage has the screen, the site's own header slides away (the
 * data-demo-focus mark on the page, read by frame.css), and once the mascot
 * has scrolled out of view a small player keeps the controls in the corner,
 * unless the cookie, push or install prompt holds the screen's overlay slot.
 * The rail follows the ARIA tabs pattern with arrow keys, Home and End. The
 * whole frame is kept out of search snippets.
 *
 * A demo supplies the slots: its places (tabs and tour), the address host,
 * the sample person's badge, the rail's brand and foot, the top bar, one
 * screen per place (renderPanel), an optional mascot and backdrop. Styles in
 * ./frame.css and ./frame-app.css, under the .pdx class.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { Lock, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { useOverlaySlot } from '@/components/OverlayCoordinator';
import { useDirector } from '@/components/product-demo/director';
import { moveFocusInView, panelHoldsFocus } from '@/components/product-demo/focus';
import { guardWindowEvent } from '@/components/product-demo/guard';
import { keyTakesOver } from '@/components/product-demo/keys';
import type { Tour } from '@/components/product-demo/tour';
import { useIsClient, useMediaQuery } from '@/components/product-demo/use-client';
import '@/components/product-demo/frame.css';
import '@/components/product-demo/frame-app.css';

export interface DemoFrameTab<Id extends string> {
    readonly id: Id;
    /** The place's name, as the app's own menu names it. */
    readonly label: string;
    /** The place's picture in the rail. */
    readonly icon: ReactNode;
    /** The place's path on the site, shown in the window's address. */
    readonly path: string;
}

/** What every screen gets from the frame. */
export interface DemoPanelProps<Id extends string, Look extends string> {
    /** True while the tour is running; a screen may play its own small script then. */
    readonly autoplay: boolean;
    /** Ask the mascot for a look. */
    readonly onPose: (look: Look) => void;
    /** Say what just happened, for screen readers. */
    readonly onAnnounce: (message: string) => void;
    /** Open another place in the demo. */
    readonly onGo: (tab: Id) => void;
}

export interface DemoMascot<Look extends string> {
    /** Draws the mascot in a look; the frame places it over the window and in the corner player. */
    readonly render: (look: Look) => ReactNode;
    /** The look it greets the visitor with. */
    readonly hello: Look;
    /** The look it keeps while the visitor has paused the tour, if any. */
    readonly sleep?: Look;
}

export interface DemoFrameProps<Id extends string, Look extends string> {
    /** Names this demo's ids: `${name}-tab-${place}` and `${name}-panel-${place}`. One frame per name on a page. */
    readonly name: string;
    readonly tabs: readonly DemoFrameTab<Id>[];
    /** The script and captions, one chapter per tab. */
    readonly tour: Tour<Id>;
    /** The site's host, for the window's address. */
    readonly host: string;
    /** Says the person in the window is a sample, e.g. "Sample job seeker". */
    readonly badge: string;
    /** The rail's name for screen readers, e.g. "NP Hiring, a tour for job seekers". */
    readonly railLabel: string;
    readonly brand?: ReactNode;
    readonly railFoot?: ReactNode;
    readonly topBar?: ReactNode;
    /** The open place's screen. */
    readonly renderPanel: (id: Id, panel: DemoPanelProps<Id, Look>) => ReactNode;
    readonly mascot?: DemoMascot<Look>;
    readonly backdrop?: ReactNode;
    /** A theme class beside .pdx. */
    readonly className?: string;
}

/** The mascot says hello this long before the first screen takes over. */
const GREETING_MS = 1300;
/** The stage has the screen once its top is this close to the top: the site header (100px tall) gives way. */
const FOCUS_TOP_PX = 96;
/** Past this much scroll into the stage, the mascot is out of view and the corner player takes over. */
const DEEP_PX = 190;

/**
 * On narrow screens the screens stack and their heights differ, so a tour
 * that plays by itself would make the page jump under a reader's thumb. There
 * the demo waits for a tap on Play tour.
 */
const NARROW_QUERY = '(max-width: 899px)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** "auto" follows the device (on for wide screens without reduced motion); a visitor's choice then wins. */
type TourMode = 'auto' | 'stopped' | 'on';

function clamp01(value: number): number {
    return Math.max(0, Math.min(1, value));
}

interface DemoScreenProps<Id extends string, Look extends string> {
    readonly id: Id;
    readonly panel: DemoPanelProps<Id, Look>;
    readonly render: (id: Id, panel: DemoPanelProps<Id, Look>) => ReactNode;
}

/** The open place's screen, drawn as its own component: the frame hands it callbacks, never calls them while drawing. */
function DemoScreen<Id extends string, Look extends string>({ id, panel, render }: DemoScreenProps<Id, Look>) {
    return <>{render(id, panel)}</>;
}

export function DemoFrame<Id extends string, Look extends string>({
    name,
    tabs,
    tour,
    host,
    badge,
    railLabel,
    brand,
    railFoot,
    topBar,
    renderPanel,
    mascot,
    backdrop,
    className,
}: DemoFrameProps<Id, Look>) {
    const [active, setActive] = useState<Id>(tabs[0].id);
    const isClient = useIsClient();
    const reduce = useMediaQuery(REDUCED_MOTION_QUERY);
    const narrow = useMediaQuery(NARROW_QUERY);
    const [mode, setMode] = useState<TourMode>('auto');
    const playing = mode === 'on' || (mode === 'auto' && isClient && !reduce && !narrow);
    const [visible, setVisible] = useState(false);
    const [focus, setFocus] = useState(false);
    const [deep, setDeep] = useState(false);
    const hello = mascot?.hello;
    const [look, setLook] = useState<Look | undefined>(hello);
    /** The visitor pressed Pause: the mascot sleeps until Play or their next move in a screen. */
    const [resting, setResting] = useState(false);
    const [announcement, setAnnouncement] = useState('');
    /** Moves on when the open place should play again from its start. */
    const [replay, setReplay] = useState(0);
    const greeted = useRef(false);
    const wanted = useRef<Look | undefined>(hello);
    const stageRef = useRef<HTMLDivElement>(null);
    const windowRef = useRef<HTMLDivElement>(null);
    const cursorRef = useRef<HTMLSpanElement>(null);
    const screenRef = useRef<HTMLDivElement>(null);
    const screenInnerRef = useRef<HTMLDivElement>(null);
    const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
    /** A place whose tab takes the focus that was inside the panel a switch removed. */
    const tabToFocus = useRef<Id | null>(null);
    // The corner player yields to the cookie, push and install prompts.
    const cornerSlot = useOverlaySlot('demo' as Parameters<typeof useOverlaySlot>[0], deep);

    // The mascot's hello, then whatever the open screen asked for.
    useEffect(() => {
        const timer = window.setTimeout(
            () => {
                greeted.current = true;
                setLook(wanted.current);
            },
            reduce ? 0 : GREETING_MS,
        );
        return () => window.clearTimeout(timer);
    }, [reduce]);

    // Where the stage is on the screen: in view at all, holding the screen, or scrolled past the mascot.
    useEffect(() => {
        const stage = stageRef.current;
        if (!stage) return;
        let frame = 0;
        const read = () => {
            frame = 0;
            const box = stage.getBoundingClientRect();
            const height = window.innerHeight;
            setVisible(box.bottom > height * 0.12 && box.top < height * 0.92);
            setFocus(box.top <= FOCUS_TOP_PX && box.bottom >= height * 0.5);
            setDeep(box.top <= -DEEP_PX && box.bottom >= height * 0.94);
            // The backdrop drifts a little slower than the page.
            stage.style.setProperty('--pdx-drift', clamp01((height - box.top) / (height + box.height)).toFixed(3));
        };
        const queue = () => {
            if (!frame) frame = window.requestAnimationFrame(read);
        };
        queue();
        window.addEventListener('scroll', queue, { passive: true });
        window.addEventListener('resize', queue);
        return () => {
            window.cancelAnimationFrame(frame);
            window.removeEventListener('scroll', queue);
            window.removeEventListener('resize', queue);
        };
    }, []);

    // While the stage holds the screen, the site's header slides away (frame.css reads the mark).
    useEffect(() => {
        const page = document.documentElement;
        if (focus) page.setAttribute('data-demo-focus', '');
        else page.removeAttribute('data-demo-focus');
        return () => page.removeAttribute('data-demo-focus');
    }, [focus]);

    // The window is as tall as the open screen: its height follows the content, eased.
    useEffect(() => {
        const outer = screenRef.current;
        const inner = screenInnerRef.current;
        if (!outer || !inner || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(() => {
            outer.style.height = `${inner.offsetHeight}px`;
        });
        observer.observe(inner);
        return () => observer.disconnect();
    }, []);

    const chapter = tour.chapterOf(active);
    const at = tour.chapterIndex(active);
    const spec = tabs.find((t) => t.id === active) ?? tabs[0];
    const running = playing && visible;
    const tabId = (id: Id) => `${name}-tab-${id}`;

    const onPose = useCallback((next: Look) => {
        wanted.current = next;
        setResting(false);
        if (greeted.current) setLook(next);
    }, []);
    const onAnnounce = useCallback((message: string) => setAnnouncement(message), []);

    /** Selecting the place already open keeps the visitor's progress in it. */
    function select(id: Id) {
        if (id === active) return;
        // The open panel goes with the switch (the tour's own included): focus inside it moves to the new place's tab, never to the page (A3C-06).
        const panel = windowRef.current?.querySelector('[role="tabpanel"]') ?? null;
        if (panelHoldsFocus(panel, document.activeElement)) tabToFocus.current = id;
        setActive(id);
    }

    useEffect(() => {
        if (tabToFocus.current !== active) return;
        tabToFocus.current = null;
        const tab = tabRefs.current[active];
        if (tab) moveFocusInView(tab);
    }, [active]);

    useDirector({
        rootRef: windowRef,
        cursorRef,
        enabled: running,
        chapter: active,
        steps: chapter.steps,
        tabSelector: (id) => `#${name}-tab-${id}`,
        restartKey: replay,
        onFinish: () => select(tour.neighbour(active, 1)),
    });

    /** A visitor's own click or key press inside the window ends the tour for good. */
    function takeOver() {
        if (playing) setMode('stopped');
    }

    function onTabKey(event: KeyboardEvent<HTMLButtonElement>) {
        let to = -1;
        if (event.key === 'ArrowDown' || event.key === 'ArrowRight') to = (at + 1) % tabs.length;
        else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') to = (at - 1 + tabs.length) % tabs.length;
        else if (event.key === 'Home') to = 0;
        else if (event.key === 'End') to = tabs.length - 1;
        if (to < 0) return;
        event.preventDefault();
        takeOver();
        const id = tabs[to].id;
        select(id);
        tabRefs.current[id]?.focus();
    }

    function togglePlay() {
        if (playing) {
            setMode('stopped');
            setResting(true);
            setAnnouncement('The tour is paused.');
            return;
        }
        setMode('on');
        setResting(false);
        setReplay((n) => n + 1);
        setAnnouncement('The tour plays each place in turn.');
    }

    /** The skip buttons move the tour on or back, as on a video. */
    function skip(step: 1 | -1) {
        select(tour.neighbour(active, step));
    }

    const panel: DemoPanelProps<Id, Look> = { autoplay: running, onPose, onAnnounce, onGo: select };
    const panelId = `${name}-panel-${active}`;
    /** The tour as a list, for screen readers: the rail of places points to it. */
    const placesId = `${name}-places`;
    const place = `${at + 1} of ${tour.chapters.length}`;
    const shownLook = resting && mascot?.sleep ? mascot.sleep : look;
    const cornerOn = deep && cornerSlot;

    const controls = (shown: boolean) => (
        <>
            <button type="button" className="pdx-ctl" onClick={() => skip(-1)} aria-label="Previous place" tabIndex={shown ? 0 : -1}>
                <SkipBack size={16} aria-hidden />
            </button>
            <button type="button" className="pdx-ctl pdx-ctl-main" onClick={togglePlay} aria-label={playing ? 'Pause the tour' : 'Play the tour'} tabIndex={shown ? 0 : -1}>
                {playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
                <span>{playing ? 'Pause' : 'Play tour'}</span>
            </button>
            <button type="button" className="pdx-ctl" onClick={() => skip(1)} aria-label="Next place" tabIndex={shown ? 0 : -1}>
                <SkipForward size={16} aria-hidden />
            </button>
        </>
    );

    return (
        <div className={className ? `pdx ${className}` : 'pdx'} data-nosnippet="">
            {/* A text alternative for the tour: the tabs and the caption name one place at a time and the tour plays
                itself, so every place, its title and its line, is also listed here in order, for screen readers only
                (and, inside data-nosnippet, never in a search snippet). */}
            <div className="pdx-sr" id={placesId}>
                <p>{`This tour shows ${tour.chapters.length} places, in order:`}</p>
                <ol>
                    {tour.chapters.map((c) => (
                        <li key={c.id}>{`${c.title}. ${c.line}`}</li>
                    ))}
                </ol>
            </div>
            <div className="pdx-track">
                <div ref={stageRef} className="pdx-stage">
                    {backdrop ? (
                        <div className="pdx-backdrop" aria-hidden>
                            {backdrop}
                        </div>
                    ) : null}

                    <div className="pdx-band">
                        <div key={active} className="pdx-cap">
                            <p className="pdx-cap-count">{place}</p>
                            <p className="pdx-cap-title">{chapter.title}</p>
                            <p className="pdx-cap-line">{chapter.line}</p>
                        </div>
                        <div className="pdx-controls" role="group" aria-label="Tour">
                            <ol className="pdx-steps" aria-hidden>
                                {tour.chapters.map((c) => (
                                    <li key={c.id} data-on={c.id === active ? '' : undefined} />
                                ))}
                            </ol>
                            {controls(true)}
                        </div>
                    </div>

                    <div className="pdx-wrap">
                        {mascot && shownLook !== undefined ? <div className="pdx-mascot">{mascot.render(shownLook)}</div> : null}
                        <div ref={windowRef} className="pdx-window">
                            <div className="pdx-chrome">
                                <span className="pdx-lights" aria-hidden>
                                    <span />
                                    <span />
                                    <span />
                                </span>
                                <p className="pdx-url">
                                    <Lock size={12} aria-hidden />
                                    <span>
                                        {host}
                                        <span className="pdx-url-path">{spec.path}</span>
                                    </span>
                                </p>
                                <span className="pdx-sample">{badge}</span>
                                <span className="pdx-live">Live demo</span>
                            </div>

                            <div className="pdx-app">
                                <div className="pdx-rail">
                                    <div className="pdx-rail-inner">
                                        {brand ? <div className="pdx-brand">{brand}</div> : null}
                                        <div
                                            className="pdx-nav-list"
                                            role="tablist"
                                            aria-label={railLabel}
                                            aria-describedby={placesId}
                                            aria-orientation="vertical"
                                            style={{ '--pdx-places': tabs.length } as CSSProperties}
                                        >
                                            {tabs.map((tab) => {
                                                const selected = tab.id === active;
                                                return (
                                                    <button
                                                        key={tab.id}
                                                        ref={(el) => {
                                                            tabRefs.current[tab.id] = el;
                                                        }}
                                                        type="button"
                                                        role="tab"
                                                        id={tabId(tab.id)}
                                                        aria-selected={selected}
                                                        aria-controls={selected ? panelId : undefined}
                                                        tabIndex={selected ? 0 : -1}
                                                        className="pdx-nav"
                                                        title={tab.label}
                                                        onClick={(event) => {
                                                            // The tour's own press is not a visitor taking over.
                                                            if (event.nativeEvent.isTrusted) takeOver();
                                                            select(tab.id);
                                                        }}
                                                        onKeyDown={onTabKey}
                                                    >
                                                        <span className="pdx-nav-art">{tab.icon}</span>
                                                        <span className="pdx-nav-label">{tab.label}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        {railFoot ? <div className="pdx-rail-foot">{railFoot}</div> : null}
                                    </div>
                                </div>

                                <div className="pdx-main">
                                    {topBar ? <div className="pdx-topbar">{topBar}</div> : null}

                                    <div ref={screenRef} className="pdx-screen">
                                        <div ref={screenInnerRef} className="pdx-screen-inner">
                                            <div
                                                key={active}
                                                id={panelId}
                                                role="tabpanel"
                                                aria-labelledby={tabId(active)}
                                                className="pdx-panel"
                                                data-enter=""
                                                onPointerDownCapture={takeOver}
                                                onKeyDownCapture={(e) => {
                                                    if (keyTakesOver(e.key, e.target)) takeOver();
                                                }}
                                                onClickCapture={guardWindowEvent}
                                                onAuxClickCapture={guardWindowEvent}
                                                onSubmitCapture={guardWindowEvent}
                                            >
                                                <DemoScreen id={active} panel={panel} render={renderPanel} />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <span ref={cursorRef} className="pdx-cursor" aria-hidden>
                                <svg width="22" height="26" viewBox="0 0 22 26">
                                    <path d="M2 1.6v19.2l5.1-4.6 3.3 7.6 3.5-1.5-3.3-7.5h7L2 1.6z" fill="#1f1a16" stroke="#ffffff" strokeWidth="1.6" strokeLinejoin="round" />
                                </svg>
                            </span>
                            <p className="pdx-sr" aria-live="polite">
                                {announcement}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="pdx-float" data-on={cornerOn ? '' : undefined} aria-hidden={cornerOn ? undefined : true}>
                    {mascot && shownLook !== undefined ? <div className="pdx-mascot pdx-float-mascot">{mascot.render(shownLook)}</div> : null}
                    <p className="pdx-float-text">
                        <b>{chapter.title}</b>
                        <span>{place}</span>
                    </p>
                    <div className="pdx-float-ctl" role="group" aria-label="Tour">
                        {controls(cornerOn)}
                    </div>
                </div>
            </div>
        </div>
    );
}
