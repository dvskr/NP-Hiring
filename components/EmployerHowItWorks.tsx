'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { LazyMotion, domAnimation, m, useReducedMotion } from 'framer-motion';
import { brand } from '@/config/brand';
import { config } from '@/lib/config';

const fadeUp = {
    hidden: { opacity: 0, y: 24 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};
/* Opacity only, for the panel that holds the step drawings: a
   transform-animated ancestor can leave Chrome holding a stale low-res raster
   of a picture (composited-layer caching), which reads as permanent blur. */
const fadeIn = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { duration: 0.6 } },
};
const stagger = {
    visible: { transition: { staggerChildren: 0.15 } },
};

/* The bold thick-outline step drawings, lifted off their painted ground so
   each can stand on a ground of the palette (public/images/berry/steps, one
   720px source that next/image sizes). DO NOT rewire these to the
   hand-authored .svg recreations (d869d87): they lost too much fidelity and
   were explicitly rejected by the owner. */
const STEPS = [
    // No "live in 5 minutes": nothing measures posting time. Going live on
    // publish is what the post-job and /success flows actually do.
    { picture: '/images/berry/steps/step-employer-post.webp', title: 'Post Your Listing', desc: `Start from an ${brand.niche.short} template or generate the full description with AI. Set required experience, and your post goes live as soon as you publish it.` },
    { picture: '/images/berry/steps/step-employer-reach.webp', title: `Reach Every ${brand.niche.short}`, desc: 'Your listing surfaces in semantic search, the weekly digest, and new-grad-friendly filters, plus its own indexed SEO page on Google.' },
    { picture: '/images/berry/steps/step-employer-browse.webp', title: 'Browse & Unlock in Bulk', desc: 'Search the talent pool with experience filters, then unlock multiple profiles in one click using your remaining credits.' },
    { picture: '/images/berry/steps/step-employer-track.webp', title: 'Track & Hire', desc: 'See per-job views, apply clicks, and CTR in the analytics dashboard. Export CSV to your ATS or hiring spreadsheet anytime.' },
];

/** How long a step holds the stage while the band plays by itself. The fill
    behind the step in turn runs for the same time (4.6s in the stylesheet). */
const CYCLE_MS = 4600;
/** The band plays only while at least this share of it is on screen. */
const IN_VIEW_SHARE = 0.35;
/** From this width up, with scripts running, the stylesheet lays the steps
    out as one stage beside a list (the same query gates that layout below). */
const STAGE_QUERY = '(min-width: 761px) and (scripting: enabled)';

function subscribeToStageQuery(onChange: () => void): () => void {
    const query = window.matchMedia(STAGE_QUERY);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
}
const readStageQuery = (): boolean => window.matchMedia(STAGE_QUERY).matches;
/* The server cannot know the screen, so it prints the plain numbered list;
   the stage controls arrive once the browser has answered. */
const stageQueryOnServer = (): boolean => false;

function twoDigits(index: number): string {
    return String(index + 1).padStart(2, '0');
}

/* Berry Editorial employer band (2026-12-07): a berry ground, the heading and
   the post-a-job button on the left, and one cream panel on the right where
   the four steps take turns: the step in turn shows its drawing in an arch
   and its text under the list, while a soft fill runs behind its name. The
   reader can point at, tab to or press any step; pressing one stops the
   turns for good. Reduced motion, a narrow screen and a browser without
   scripts all get the steps as a plain list.

   Layout: the list IS the panel's grid. Each step's drawing, name and text
   are placed by the grid (display: contents on the item), so the four
   drawings share one cell and the four texts share another. That cell is as
   tall as the longest text, so nothing below moves when the step changes.

   Contrast on berry #B8185F: cream #FFF8F2 6.0:1, blush #FBE3EC 5.2:1,
   apricot #FFDCC6 4.9:1 (the heading word, large type). In the panel: ink
   #3A1626 and #4E3440 on cream are above 10:1; the number in turn #9C134F is
   5.5:1 on the pink fill #F6C9DA and 6.6:1 on blush.

   Static CSS only: no template interpolation in style blocks. */
const css = `
    .ehw-wrap {
        background: #B8185F;
        color: #FFF8F2;
        padding: var(--be-band-pad-y) var(--be-band-gutter);
    }
    .ehw-inner {
        max-width: var(--be-band-max);
        margin: 0 auto;
        display: grid;
        grid-template-columns: minmax(0, 0.62fr) minmax(0, 1fr);
        align-items: center;
        gap: clamp(28px, 4.2vw, 68px);
    }
    .ehw-head {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 26px;
    }
    .ehw-titles {
        display: flex;
        flex-direction: column;
        gap: 18px;
    }
    .ehw-h2 {
        margin: 0;
        font-family: var(--font-heading);
        font-weight: 400;
        font-size: clamp(38px, 4.3vw, 66px);
        line-height: 1.02;
        letter-spacing: -0.02em;
        color: #FFF8F2;
        text-wrap: balance;
    }
    .ehw-h2 em { font-style: normal; color: #FFDCC6; }
    .ehw-lede {
        margin: 0;
        max-width: 30ch;
        font-size: 17.5px;
        line-height: 1.55;
        color: #FBE3EC;
    }
    .ehw-cta {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: 56px;
        box-sizing: border-box;
        padding: 10px 26px;
        border-radius: 999px;
        background: #FFF8F2;
        color: #3A1626;
        font-size: 16px;
        font-weight: 700;
        text-align: center;
        white-space: nowrap;
        text-decoration: none;
        box-shadow: 0 3px 0 #7E0F40, 0 16px 30px rgba(58, 22, 38, 0.26);
        transition: transform 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
    }
    .ehw-cta:hover { background: #FFFFFF; transform: translateY(-2px); }
    .ehw-cta:active { transform: translateY(2px); box-shadow: 0 1px 0 #7E0F40, 0 8px 16px rgba(58, 22, 38, 0.22); }
    .ehw-cta:focus-visible { outline: 3px solid #FFF8F2; outline-offset: 3px; }
    .ehw-arrow { display: inline-block; flex: 0 0 auto; transition: transform 0.18s ease; }
    .ehw-cta:hover .ehw-arrow { transform: translate(2px, -2px); }

    /* ── The cream panel. Without the stage it is a plain list of four. ── */
    .ehw-steps {
        list-style: none;
        margin: 0;
        padding: clamp(20px, 2.3vw, 34px);
        border-radius: 38px;
        background: #FFF8F2;
        color: #3A1626;
        box-shadow: 0 30px 60px rgba(58, 22, 38, 0.26);
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 24px 30px;
    }
    .ehw-step { min-width: 0; }
    .ehw-pic { display: none; }
    .ehw-title { margin: 0; font-size: inherit; font-weight: 400; }
    .ehw-tab {
        display: flex;
        align-items: baseline;
        gap: 12px;
        width: 100%;
        box-sizing: border-box;
        margin: 0;
        padding: 0;
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        text-align: left;
    }
    .ehw-num {
        flex: 0 0 auto;
        font-family: var(--font-heading);
        font-size: 18px;
        line-height: 1;
        color: #9C134F;
    }
    .ehw-name {
        min-width: 0;
        font-family: var(--font-heading);
        font-weight: 400;
        font-size: 22px;
        line-height: 1.2;
        color: #3A1626;
    }
    .ehw-text {
        margin: 8px 0 0;
        font-size: 15.5px;
        line-height: 1.6;
        color: #4E3440;
    }

    /* ── The stage: one drawing and one text at a time, beside the list ── */
    @media (min-width: 761px) and (scripting: enabled) {
        .ehw-steps {
            grid-template-columns: minmax(0, 0.8fr) minmax(0, 1fr);
            grid-template-rows: 1fr repeat(5, auto) 1fr;
            gap: 0 clamp(22px, 3vw, 46px);
        }
        .ehw-step { display: contents; }
        .ehw-pic {
            display: block;
            position: relative;
            grid-column: 1;
            grid-row: 1 / -1;
            align-self: center;
            justify-self: center;
            width: min(100%, 400px);
            aspect-ratio: 1 / 1.08;
            /* A half circle on top: half the width is 46.3% of the height. */
            border-radius: 50% 50% 30px 30px / 46.3% 46.3% 30px 30px;
            overflow: hidden;
            opacity: 0;
            transition: opacity 0.5s ease;
        }
        .ehw-step:nth-child(1) .ehw-pic { background: #FBE3EC; }
        .ehw-step:nth-child(2) .ehw-pic { background: #FFDCC6; }
        .ehw-step:nth-child(3) .ehw-pic { background: #DCEFE3; }
        .ehw-step:nth-child(4) .ehw-pic { background: #FBE3EC; }
        .ehw-step.is-on .ehw-pic { opacity: 1; }
        .ehw-pic img {
            object-fit: contain;
            object-position: center bottom;
            box-sizing: border-box;
            padding: 16% 5% 4%;
        }

        .ehw-title { grid-column: 2; }
        .ehw-step:nth-child(1) .ehw-title { grid-row: 2; }
        .ehw-step:nth-child(2) .ehw-title { grid-row: 3; }
        .ehw-step:nth-child(3) .ehw-title { grid-row: 4; }
        .ehw-step:nth-child(4) .ehw-title { grid-row: 5; }
        .ehw-tab {
            position: relative;
            isolation: isolate;
            align-items: center;
            gap: 16px;
            padding: 14px 18px;
            border-radius: 22px;
            overflow: hidden;
            transition: background-color 0.2s ease;
        }
        button.ehw-tab { cursor: pointer; }
        button.ehw-tab:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }
        /* The fill that runs behind the step in turn: as tall as the row. */
        .ehw-tab::before {
            content: "";
            position: absolute;
            inset: 0;
            z-index: -1;
            background: #F6C9DA;
            transform: scaleX(0);
            transform-origin: 0 50%;
        }
        .ehw-step.is-on .ehw-tab { background: #FBE3EC; }
        .ehw-steps.is-timed .ehw-step.is-on .ehw-tab::before {
            transform: scaleX(1);
            transition: transform 4.6s linear;
        }
        .ehw-num { width: 1.9em; font-size: 20px; color: #6B4655; transition: color 0.2s ease; }
        .ehw-step.is-on .ehw-num { color: #9C134F; }
        .ehw-name { font-size: clamp(20px, 1.75vw, 25px); line-height: 1.16; }

        .ehw-text {
            grid-column: 2;
            grid-row: 6;
            margin: 14px 0 0;
            padding: 18px 18px 4px;
            border-top: 1px solid #EADBD3;
            font-size: 16.5px;
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.35s ease;
        }
        .ehw-step.is-on .ehw-text { opacity: 1; pointer-events: auto; }
    }

    /* Reduced motion: the steps never take turns (see isTimed), a chosen
       step swaps in at once, and the button does not lift. */
    @media (prefers-reduced-motion: reduce) {
        .ehw-cta, .ehw-arrow, .ehw-pic, .ehw-text, .ehw-tab, .ehw-tab::before, .ehw-num { transition: none; }
        .ehw-cta:hover, .ehw-cta:active, .ehw-cta:hover .ehw-arrow { transform: none; }
    }
    /* The entrances rest from the first paint under reduced motion, and in
       print: the server draws each part at the start of its entrance, inline,
       and only !important outranks an inline style. */
    @media print, (prefers-reduced-motion: reduce) {
        .ehw-h2, .ehw-lede, .ehw-go, .ehw-steps {
            opacity: 1 !important;
            transform: none !important;
        }
    }

    /* One column from here down: the heading and the button share a row on
       top of the panel (the button's label needs about 450px on one line). */
    @media (max-width: 1239px) {
        .ehw-inner { grid-template-columns: minmax(0, 1fr); }
        .ehw-head { flex-direction: row; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 20px 40px; }
        .ehw-lede { max-width: 46ch; }
    }

    /* Phone (760px and narrower), the phone restructure the owner approved
       on 2026-11-27: the four steps become a compact numbered list. The step
       drawings are left out (data-phone-hide, app/globals.css); they load
       lazily, so a phone never fetches them. Each number sits on a blush
       disc (#9C134F on #FBE3EC, 6.6:1), and the two-digit label steps aside. */
    @media (max-width: 760px) {
        .ehw-steps {
            grid-template-columns: minmax(0, 1fr);
            gap: 18px;
            padding: 20px 18px;
            border-radius: 26px;
            counter-reset: ehw-step;
        }
        .ehw-step {
            counter-increment: ehw-step;
            display: grid;
            grid-template-columns: 38px minmax(0, 1fr);
            column-gap: 14px;
            align-items: start;
        }
        .ehw-step::before {
            content: counter(ehw-step);
            grid-row: 1 / span 2;
            width: 38px;
            height: 38px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 50%;
            background: #FBE3EC;
            color: #9C134F;
            font-family: var(--font-heading);
            font-size: 18px;
        }
        .ehw-title, .ehw-text { grid-column: 2; }
        .ehw-num { display: none; }
        .ehw-name { font-size: 19px; }
        .ehw-text { margin-top: 4px; font-size: 15px; }
        .ehw-cta { width: 100%; white-space: normal; border-radius: 28px; }
    }
`;

interface EmployerHowItWorksProps {
    /**
     * Whether the launch promo is running, decided by the server page for
     * its own render clock (config.isPromoActive(now)). This is a client
     * component: reading the clock here instead lets the hydrating browser
     * disagree with server HTML rendered before config.promoEndsAt (an ISR
     * page can be an hour old), which is a hydration mismatch on the CTA.
     * Omitted, it falls back to the clock at render.
     */
    promoActive?: boolean;
}

export default function EmployerHowItWorks({ promoActive: promoActiveProp }: EmployerHowItWorksProps) {
    // B60: honor prefers-reduced-motion for the JS-driven framer entrances.
    // `initial` stays "hidden" for every reader: the server cannot know the
    // preference, and a first render that drew the parts at rest (initial
    // false) would not match the server's HTML, a hydration mismatch on the
    // style attribute. The stylesheet holds every part at rest under the
    // preference with !important, from the first paint, and once the
    // preference is known `animate` settles the parts at once. The same
    // preference keeps the steps from taking turns by themselves (see isTimed).
    const reduceMotion = useReducedMotion();
    // The CTA carries the pricing hook: "free through <date>" while the
    // launch promo runs, a plain "Post a Job" once the ladder is live. The
    // date comes from lib/config so this cannot outlive the promo by mistake.
    const promoActive = promoActiveProp ?? config.isPromoActive();

    const bandRef = useRef<HTMLElement>(null);
    const [active, setActive] = useState(0);
    const [isInView, setIsInView] = useState(false);
    const [isHeld, setIsHeld] = useState(false);
    const [hasPicked, setHasPicked] = useState(false);
    const hasStage = useSyncExternalStore(subscribeToStageQuery, readStageQuery, stageQueryOnServer);

    useEffect(() => {
        const band = bandRef.current;
        if (!band || typeof IntersectionObserver === 'undefined') return undefined;
        const observer = new IntersectionObserver(
            ([entry]) => setIsInView(entry.isIntersecting),
            { threshold: IN_VIEW_SHARE },
        );
        observer.observe(band);
        return () => observer.disconnect();
    }, []);

    // The steps take turns only when motion is welcome (the preference is
    // unknown until the browser answers, so `null` counts as "no"), the band
    // is on screen, nobody is pointing at or tabbing through the panel, and
    // the reader has not chosen a step.
    const isTimed = hasStage && reduceMotion === false && isInView && !isHeld && !hasPicked;

    useEffect(() => {
        if (!isTimed) return undefined;
        const timer = window.setTimeout(() => setActive((current) => (current + 1) % STEPS.length), CYCLE_MS);
        return () => window.clearTimeout(timer);
    }, [isTimed, active]);

    const pick = (index: number) => {
        setActive(index);
        setHasPicked(true);
    };

    return (
        <LazyMotion features={domAnimation}>
        <section ref={bandRef} className="ehw-wrap" aria-labelledby="employer-steps-heading">
            <style>{css}</style>

            <m.div
                initial="hidden"
                animate={reduceMotion ? 'visible' : undefined}
                whileInView="visible"
                viewport={{ once: true, margin: '-60px' }}
                variants={stagger}
                className="ehw-inner"
            >
                {/* Heading, with the CTA right under it */}
                <div className="ehw-head">
                    <div className="ehw-titles">
                        <m.h2 variants={fadeUp} id="employer-steps-heading" className="ehw-h2">
                            How employers <em>hire</em>
                        </m.h2>
                        <m.p variants={fadeUp} className="ehw-lede">
                            Built for hiring managers: four steps from a posted role to a hire.
                        </m.p>
                    </div>
                    <m.div variants={fadeUp} className="ehw-go">
                        <Link href="/post-job" className="ehw-cta">
                            {promoActive ? `Post a Job (Free Through ${config.promoEndsLabel})` : 'Post a Job'} <ArrowUpRight size={17} className="ehw-arrow" aria-hidden="true" />
                        </Link>
                    </m.div>
                </div>

                {/* The four steps. Plain li, NOT m.li, and the panel fades with
                    opacity only: see fadeIn above. */}
                <m.ol
                    variants={fadeIn}
                    className={isTimed ? 'ehw-steps is-timed' : 'ehw-steps'}
                    onMouseEnter={() => setIsHeld(true)}
                    onMouseLeave={() => setIsHeld(false)}
                    onFocus={() => setIsHeld(true)}
                    onBlur={() => setIsHeld(false)}
                >
                    {STEPS.map((step, index) => {
                        const isOn = index === active;
                        const label = (
                            <>
                                <span className="ehw-num" aria-hidden="true">{twoDigits(index)}</span>
                                <span className="ehw-name">{step.title}</span>
                            </>
                        );
                        return (
                            <li key={step.title} className={isOn ? 'ehw-step is-on' : 'ehw-step'}>
                                {/* The drawing in its arch. Left out on a phone,
                                    where the step takes a number instead. */}
                                <div className="ehw-pic" data-phone-hide="" aria-hidden="true">
                                    <Image
                                        src={step.picture}
                                        alt=""
                                        fill
                                        sizes="(max-width: 760px) 1px, (max-width: 1100px) 44vw, 400px"
                                        loading="lazy"
                                    />
                                </div>
                                <h3 className="ehw-title">
                                    {hasStage ? (
                                        <button
                                            type="button"
                                            className="ehw-tab"
                                            aria-current={isOn ? 'step' : undefined}
                                            onClick={() => pick(index)}
                                            onMouseEnter={() => setActive(index)}
                                            onFocus={() => setActive(index)}
                                        >
                                            {label}
                                        </button>
                                    ) : (
                                        <span className="ehw-tab">{label}</span>
                                    )}
                                </h3>
                                <p className="ehw-text">{step.desc}</p>
                            </li>
                        );
                    })}
                </m.ol>
            </m.div>
        </section>
        </LazyMotion>
    );
}
