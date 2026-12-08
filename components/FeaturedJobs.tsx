'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { normalizeDisplaySalary } from '@/lib/salary-display';
import { displayText } from '@/lib/display-text';
import { displayJobTitle } from '@/lib/display-job-title';
import Link from 'next/link';
import { MapPin, ArrowUpRight } from 'lucide-react';
import { LazyMotion, domAnimation, m, useReducedMotion } from 'framer-motion';
import { trackJobListView, buildJobItem } from '@/lib/analytics';

/* ── "Latest openings", then "How it works", Berry Editorial (2026-12-07).
   Two bands, each with its own ground and its own layout:
     1. Latest openings on white paper: a heading column that stays in view
        beside an editorial list of the newest jobs, one hairline per row.
     2. How it works on leaf green: the four seeker steps as cream arches in
        a gentle wave, joined by a dashed route that draws itself.
   Steps keep their original copy; jobs keep the live engine. ── */

interface FeaturedJob {
    id: string;
    slug: string | null;
    title: string;
    employer: string;
    location: string;
    jobType: string | null;
    displaySalary: string | null;
    createdAt: string;
    originalPostedAt?: string | null;
}

interface FeaturedJobsProps {
    jobs: FeaturedJob[];
    /** The "How it works" band after the openings. Off on /for-job-seekers,
     *  which has its own steps and is the page the band links to. */
    showSteps?: boolean;
}

function relativeTime(s: string): string {
    const ms = Date.now() - new Date(s).getTime();
    const m = Math.floor(ms / 60000), h = Math.floor(ms / 3600000), d = Math.floor(ms / 86400000);
    if (m < 1) return 'Just now';
    if (m < 60) return `${m}m ago`;
    if (h < 24) return `${h}h ago`;
    if (d < 30) return `${d}d ago`;
    return `${Math.floor(d / 30)}mo ago`;
}

/** Rows the list shows. */
const MAX_ROWS = 8;

/** "01" to "08": a row or step number, two digits. */
function twoDigits(index: number): string {
    return String(index + 1).padStart(2, '0');
}

const fadeUp = {
    hidden: { opacity: 0, y: 18 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.45 } },
};
/* A picture's ancestor fades only: a transform on it can leave Chrome holding
   a stale low resolution raster of the picture (project memory). */
const fadeIn = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { duration: 0.55 } },
};
const stagger = {
    visible: { transition: { staggerChildren: 0.08 } },
};

/* Each step says only what the board does: semantic search is off by
   default, alerts match on the criteria the seeker sets, and recruiter
   postings are listed too (tests/regressions/featured-jobs-steps-claims.test.ts). */
const STEPS = [
    { title: 'Build Your Profile', desc: 'Upload your resume once, then add license states, credentials, years of experience, and salary range. Reuse it on every application.' },
    { title: 'Search and Set Alerts', desc: 'Search by title, specialty or location, and get an email of new jobs that match your alert, daily or weekly.' },
    { title: 'Apply or Message the Employer', desc: "Create a free account, then use Easy Apply where the employer offers it, or continue to the employer's own application. On employer-posted roles you can also message the hiring manager in-app." },
    { title: 'Start Practicing', desc: 'Save jobs, track applications, and follow up with employers, all in one dashboard. Then accept your offer and start your next clinical role.' },
];

/* The drawings, lifted off their studio ground (transparent WebP), so each
   sits straight on its cream arch. */
const STEP_PICTURES = [1, 2, 3, 4].map((n) => `/images/berry/steps/seeker-step${n}-v2.webp`);
const SIDE_PICTURE = '/images/berry/scenes/full-time.webp';

/* Static CSS only: NO template interpolations in style blocks (styled-jsx
   dynamic styles deadlock Turbopack's route compile; see project memory). */
const css = `
    /* ═══ 1. Latest openings: white paper ═══ */
    .lo-wrap {
        background: #FFFFFF;
        padding: var(--be-band-pad-y) var(--be-band-gutter);
    }
    .lo-in {
        max-width: var(--be-band-max);
        margin: 0 auto;
        display: grid;
        grid-template-columns: minmax(0, 0.78fr) minmax(0, 1.6fr);
        align-items: start;
        gap: clamp(36px, 5vw, 88px);
    }
    .lo-side {
        position: sticky;
        top: 112px;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 20px;
    }
    .lo-h2 {
        margin: 0;
        font-family: var(--font-heading);
        font-weight: 400;
        font-size: clamp(38px, 4.3vw, 66px);
        line-height: 1.02;
        letter-spacing: -0.02em;
        color: #3A1626;
    }
    .lo-h2 em { font-style: normal; color: #B8185F; }
    .lo-sub {
        margin: 0;
        max-width: 30ch;
        font-size: 17px;
        line-height: 1.55;
        color: #6B4655;
    }
    .lo-all {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-height: 52px;
        padding: 0 26px;
        border-radius: 999px;
        background: #B8185F;
        color: #FFFFFF;
        font-size: 16.5px;
        font-weight: 700;
        text-decoration: none;
        box-shadow: 0 3px 0 #7E0F40, 0 12px 24px rgba(184, 24, 95, 0.18);
        transition: transform 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
    }
    .lo-all:hover { background: #9C134F; transform: translateY(-2px); }
    .lo-all:active { transform: translateY(2px); box-shadow: 0 6px 14px rgba(184, 24, 95, 0.14); }
    .lo-all:focus-visible, .lo-job:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
    .lo-arch {
        position: relative;
        width: min(100%, 290px);
        aspect-ratio: 4 / 5;
        margin-top: 14px;
        /* A half circle on top: half the width is 40% of the height. */
        border-radius: 50% 50% 28px 28px / 40% 40% 28px 28px;
        background: #DCEFE3;
        overflow: hidden;
    }
    .lo-arch img { object-fit: cover; object-position: center bottom; }

    .lo-list {
        list-style: none;
        margin: 0;
        padding: 0;
        border-bottom: 1px solid #EADBD3;
    }
    .lo-row { border-top: 1px solid #EADBD3; }
    .lo-job {
        display: grid;
        grid-template-columns: 2.5em minmax(0, 1fr) minmax(0, auto) 46px;
        align-items: center;
        gap: 6px clamp(14px, 1.7vw, 24px);
        padding: clamp(15px, 1.5vw, 21px) 14px;
        border-radius: 22px;
        text-decoration: none;
        color: #3A1626;
        transition: background-color 0.18s ease;
    }
    .lo-job:hover { background: #FBE3EC; }
    .lo-num {
        align-self: start;
        padding-top: 3px;
        font-family: var(--font-heading);
        font-size: 21px;
        line-height: 1.3;
        color: #B8185F;
    }
    .lo-body {
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 7px;
    }
    .lo-title {
        margin: 0;
        font-family: var(--font-heading);
        font-weight: 400;
        font-size: clamp(19.5px, 1.72vw, 25px);
        line-height: 1.2;
        letter-spacing: -0.005em;
        color: #3A1626;
    }
    .lo-meta {
        margin: 0;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 2px 7px;
        font-size: 14.5px;
        line-height: 1.4;
        color: #6B4655;
    }
    .lo-meta strong { font-weight: 700; color: #3A1626; }
    .lo-facts {
        min-width: 0;
        max-width: 250px;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 5px;
        font-size: 14.5px;
        line-height: 1.35;
        color: #6B4655;
        text-align: right;
    }
    .lo-place { display: inline-flex; align-items: center; gap: 5px; }
    .lo-place svg { color: #B8185F; flex: 0 0 auto; }
    .lo-sal {
        font-size: 16.5px;
        font-weight: 700;
        color: #B8185F;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }
    .lo-go {
        width: 46px;
        height: 46px;
        border-radius: 50%;
        background: #FBE3EC;
        color: #B8185F;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: background-color 0.18s ease, color 0.18s ease, transform 0.18s ease;
    }
    .lo-job:hover .lo-go { background: #B8185F; color: #FFFFFF; transform: rotate(45deg); }
    .lo-arrow { display: inline-block; transition: transform 0.18s ease; }
    .lo-all:hover .lo-arrow, .hs-join:hover .lo-arrow { transform: translate(2px, -2px); }

    @media (max-width: 980px) {
        .lo-in { grid-template-columns: minmax(0, 1fr); }
        .lo-side { position: static; flex-direction: row; flex-wrap: wrap; align-items: center; gap: 14px 28px; }
        .lo-h2 { flex-basis: 100%; }
        .lo-sub { max-width: 44ch; }
        .lo-arch { display: none; }
    }
    @media (max-width: 760px) {
        /* The employer takes a line of its own, so the dot after it, which
           would end that line, steps aside; the dot between the job type and
           the age stays, a short pair that keeps to one line. With the dots
           gone the line read as one run ("Pinecrest Primary Care Full-Time"). */
        .lo-meta strong { flex-basis: 100%; }
        .lo-meta strong + .lo-dot { display: none; }
        .lo-job {
            grid-template-columns: 2.1em minmax(0, 1fr) 38px;
            gap: 6px 10px;
            padding: 15px 4px;
        }
        .lo-num { font-size: 19px; }
        .lo-facts {
            grid-column: 2 / 3;
            grid-row: 2;
            max-width: none;
            flex-direction: row;
            flex-wrap: wrap;
            align-items: center;
            gap: 2px 14px;
            text-align: left;
        }
        .lo-go { grid-column: 3; grid-row: 1 / 3; width: 38px; height: 38px; }
    }

    /* ═══ 2. How it works: leaf green ═══
       On the leaf (#23704E): cream #FFF8F2 5.7:1, leaf tint #DCEFE3 5.0:1,
       apricot #FFDCC6 4.7:1. */
    .hs-wrap {
        background: #23704E;
        color: #FFF8F2;
        padding: var(--be-band-pad-y) var(--be-band-gutter);
    }
    .hs-in { max-width: var(--be-band-max); margin: 0 auto; }
    .hs-head {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        justify-content: space-between;
        gap: 18px 56px;
    }
    .hs-h2 {
        margin: 0;
        font-family: var(--font-heading);
        font-weight: 400;
        font-size: clamp(38px, 4.3vw, 66px);
        line-height: 1.02;
        letter-spacing: -0.02em;
        color: #FFF8F2;
    }
    .hs-h2 em { font-style: normal; color: #FFDCC6; }
    .hs-lede {
        margin: 0 0 6px;
        max-width: 36ch;
        font-size: 17.5px;
        line-height: 1.55;
        color: #DCEFE3;
    }

    /* The four steps. Every measure is a share of the row's width (the gap,
       the arch, the wave), so the route drawn over them, an SVG in the same
       units, lands on the arch tops at any width. */
    .hs-steps {
        position: relative;
        list-style: none;
        margin: clamp(84px, 8.2vw, 122px) 0 0;
        padding: 0;
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        column-gap: 2.6%;
        row-gap: 34px;
    }
    .hs-step {
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 10px;
    }
    /* A percentage margin on a grid item reads the column's width. */
    .hs-step:nth-child(even) { margin-top: 20%; }
    .hs-arch {
        position: relative;
        width: 100%;
        aspect-ratio: 5 / 6;
        margin-bottom: 12px;
        /* A half circle on top: half the width is 41.67% of the height. */
        border-radius: 50% 50% 26px 26px / 41.67% 41.67% 26px 26px;
        background: #FFF8F2;
        overflow: hidden;
    }
    .hs-arch img { object-fit: contain; object-position: center 70%; padding: 14% 8% 4%; }
    .hs-num {
        margin: 0;
        font-family: var(--font-heading);
        font-size: clamp(38px, 3.5vw, 54px);
        line-height: 1;
        color: #FFDCC6;
    }
    .hs-ttl {
        margin: 0;
        font-family: var(--font-heading);
        font-weight: 400;
        font-size: clamp(21px, 1.72vw, 25px);
        line-height: 1.2;
        color: #FFF8F2;
    }
    .hs-txt {
        margin: 0;
        font-size: 15.5px;
        line-height: 1.58;
        color: #DCEFE3;
    }

    /* The route: a dashed hop from arch top to arch top. Its box is 1000 by
       124 units of the row's width, and the first arch top sits 64 units
       down, so the box is lifted by 64 / 124 of its own height. */
    .hs-route {
        position: absolute;
        left: 0;
        top: 0;
        width: 100%;
        aspect-ratio: 1000 / 124;
        transform: translateY(-51.6%);
        overflow: visible;
        pointer-events: none;
    }
    .hs-route path { fill: none; stroke: #FFDCC6; stroke-width: 2.4; stroke-linecap: round; stroke-dasharray: 1 9; }
    .hs-route circle { fill: #FFDCC6; }
    @media screen and (prefers-reduced-motion: no-preference) {
        @supports (animation-timeline: view()) {
            .hs-route {
                animation: hs-draw linear both;
                animation-timeline: view();
                animation-range: entry 35% cover 42%;
            }
        }
    }
    @keyframes hs-draw {
        from { clip-path: inset(-60% 100% -60% 0); }
        to { clip-path: inset(-60% 0 -60% 0); }
    }

    .hs-cta-row {
        margin-top: clamp(40px, 4vw, 60px);
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px 30px;
    }
    /* Cream, not berry: a berry key on leaf green reads as a holiday card. */
    .hs-join {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-height: 54px;
        padding: 0 30px;
        border-radius: 999px;
        background: #FFF8F2;
        color: #3A1626;
        font-size: 16.5px;
        font-weight: 700;
        text-decoration: none;
        box-shadow: 0 14px 28px rgba(9, 38, 25, 0.26);
        transition: transform 0.15s ease, background-color 0.15s ease;
    }
    .hs-join:hover { background: #FFDCC6; transform: translateY(-2px); }
    .hs-join:active { transform: translateY(1px); }
    .hs-more {
        display: inline-flex;
        align-items: center;
        min-height: 44px;
        font-size: 16px;
        font-weight: 700;
        color: #FFF8F2;
        text-decoration: underline;
        text-decoration-thickness: 1px;
        text-underline-offset: 5px;
    }
    .hs-more:hover { color: #FFDCC6; }
    .hs-join:focus-visible, .hs-more:focus-visible { outline: 3px solid #FFF8F2; outline-offset: 3px; }

    @media (prefers-reduced-motion: reduce) {
        .lo-all, .lo-job, .lo-go, .lo-arrow, .hs-join { transition: none; }
        .lo-all:hover, .lo-all:active, .lo-job:hover .lo-go, .hs-join:hover, .hs-join:active,
        .lo-all:hover .lo-arrow, .hs-join:hover .lo-arrow { transform: none; }
    }
    /* The entrances rest from the first paint under reduced motion, and in
       print (a row never scrolled to still prints): the server draws each
       part at the start of its entrance, inline, and only !important
       outranks an inline style. */
    @media print, (prefers-reduced-motion: reduce) {
        .lo-h2, .lo-sub, .lo-cta, .lo-arch, .lo-row, .hs-h2, .hs-lede, .hs-step, .hs-cta-row {
            opacity: 1 !important;
            transform: none !important;
        }
    }

    /* Two by two: no wave, no route. */
    @media (max-width: 1100px) {
        .hs-steps { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 28px; margin-top: clamp(34px, 4vw, 48px); }
        .hs-step:nth-child(even) { margin-top: 0; }
        .hs-arch { max-width: 300px; }
        .hs-route { display: none; }
    }

    /* ── Phone (760px and narrower), the phone restructure the owner
       approved on 2026-11-27: How it works becomes a compact numbered list.
       The step drawings are left out (data-phone-hide, app/globals.css);
       they load lazily, so a phone never fetches them. Each step's number
       sits on a round cream mat: #23704E on #FFF8F2, 5.7:1. The large
       numeral says the same, so it steps aside. ── */
    @media (max-width: 760px) {
        .hs-steps { grid-template-columns: minmax(0, 1fr); counter-reset: hs-step; row-gap: 22px; }
        .hs-step {
            counter-increment: hs-step;
            display: grid;
            grid-template-columns: 40px minmax(0, 1fr);
            column-gap: 14px;
            row-gap: 5px;
        }
        .hs-step::before {
            content: counter(hs-step);
            grid-row: 1 / 3;
            width: 40px;
            height: 40px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 50%;
            background: #FFF8F2;
            color: #23704E;
            font-family: var(--font-heading);
            font-size: 19px;
        }
        .hs-num { display: none; }
        .hs-ttl, .hs-txt { grid-column: 2; }
        .hs-ttl { padding-top: 6px; }
    }
`;

export default function FeaturedJobs({ jobs, showSteps = true }: FeaturedJobsProps) {
    // Hydration guard: relativeTime() depends on Date.now(), so the ISR-cached
    // server HTML ("2m ago") differs from the client's recompute, firing React
    // hydration error #418 (same class JobCard already mount-guards). Render an
    // empty label on the server pass, swap to the live value after mount.
    const [mounted, setMounted] = useState(false);
    useEffect(() => {
        // Deferred a tick: swapping in the live relative-time label one
        // macrotask after mount avoids a cascading synchronous re-render
        // while keeping the SSR/first-render markup (empty label)
        // hydration-safe.
        const arm = setTimeout(() => setMounted(true), 0);
        return () => clearTimeout(arm);
    }, []);

    // B60: honor prefers-reduced-motion for the JS-driven framer entrances.
    // `initial` stays "hidden" for every reader: the server cannot know the
    // preference, and a first render that drew the parts at rest (initial
    // false) would not match the server's HTML, a hydration mismatch on the
    // style attribute. The stylesheet above holds every part at rest under
    // the preference with !important, from the first paint, and once the
    // preference is known `animate` settles the parts at once.
    const reduceMotion = useReducedMotion();
    const settle = reduceMotion ? 'visible' : undefined;

    useEffect(() => {
        if (jobs.length === 0) return;
        trackJobListView(
            jobs.map(j => buildJobItem({ id: j.id, title: j.title, employer: j.employer })),
            'Homepage Featured Jobs',
        );
    }, [jobs]);

    if (jobs.length === 0) return null;

    return (
        <LazyMotion features={domAnimation}>
            <style>{css}</style>

            {/* ═══ 1. Latest openings ═══ */}
            <section className="lo-wrap" aria-labelledby="latest-openings-heading">
                <div className="lo-in">
                    <m.div
                        className="lo-side"
                        initial="hidden"
                        animate={settle}
                        whileInView="visible"
                        viewport={{ once: true }}
                        variants={stagger}
                    >
                        <m.h2 variants={fadeUp} className="lo-h2" id="latest-openings-heading">
                            Latest <em>openings</em>
                        </m.h2>
                        <m.p variants={fadeUp} className="lo-sub">
                            Posted in the last three days, each with a direct way to apply.
                        </m.p>
                        <m.div variants={fadeUp} className="lo-cta">
                            <Link href="/jobs" className="lo-all">
                                View all jobs <ArrowUpRight size={17} className="lo-arrow" aria-hidden="true" />
                            </Link>
                        </m.div>
                        {/* Decoration beside the list: left out on a phone and on a narrow screen. */}
                        <m.div variants={fadeIn} className="lo-arch" data-phone-hide="">
                            <Image src={SIDE_PICTURE} alt="" fill sizes="(max-width: 980px) 1px, 290px" loading="lazy" />
                        </m.div>
                    </m.div>

                    <m.ol
                        className="lo-list"
                        aria-label="Latest openings"
                        initial="hidden"
                        animate={settle}
                        whileInView="visible"
                        viewport={{ once: true, amount: 0.08 }}
                        variants={stagger}
                    >
                        {jobs.slice(0, MAX_ROWS).map((job, index) => {
                            const href = job.slug ? `/jobs/${job.slug}` : `/jobs/${job.id}`;
                            const postedDate = job.originalPostedAt || job.createdAt;

                            return (
                                <m.li key={job.id} variants={fadeUp} className="lo-row">
                                    <Link href={href} className="lo-job">
                                        <span className="lo-num" aria-hidden="true">{twoDigits(index)}</span>
                                        <div className="lo-body">
                                            <h3 className="lo-title">{displayJobTitle(job.title)}</h3>
                                            <p className="lo-meta">
                                                <strong>{displayText(job.employer)}</strong>
                                                {/* On a phone the employer takes its own line and the dot after it steps aside (see .lo-meta in the phone rules). */}
                                                {job.jobType && <><span className="lo-dot" aria-hidden="true">·</span><span>{job.jobType}</span></>}
                                                <span className="lo-dot" aria-hidden="true">·</span>
                                                <span>{mounted ? relativeTime(postedDate) : ''}</span>
                                            </p>
                                        </div>
                                        <div className="lo-facts">
                                            {job.displaySalary && (
                                                <span className="lo-sal">{normalizeDisplaySalary(job.displaySalary)}</span>
                                            )}
                                            <span className="lo-place">
                                                <MapPin size={15} aria-hidden="true" />
                                                {displayText(job.location)}
                                            </span>
                                        </div>
                                        <span className="lo-go" aria-hidden="true">
                                            <ArrowUpRight size={19} />
                                        </span>
                                    </Link>
                                </m.li>
                            );
                        })}
                    </m.ol>
                </div>
            </section>

            {/* ═══ 2. How it works ═══ (left out where the page draws its own
                steps: /for-job-seekers passes showSteps={false}) */}
            {showSteps && (
                <section className="hs-wrap" aria-labelledby="how-it-works-heading">
                    <m.div
                        className="hs-in"
                        initial="hidden"
                        animate={settle}
                        whileInView="visible"
                        viewport={{ once: true, amount: 0.12 }}
                        variants={stagger}
                    >
                        <div className="hs-head">
                            <m.h2 variants={fadeUp} className="hs-h2" id="how-it-works-heading">
                                How it <em>works</em>
                            </m.h2>
                            <m.p variants={fadeUp} className="hs-lede">
                                Four steps from your first search to your first day. Free for job seekers.
                            </m.p>
                        </div>

                        <ol className="hs-steps">
                            {STEPS.map((step, i) => (
                                /* The li fades only (no transform): see fadeIn. */
                                <m.li key={step.title} variants={fadeIn} className="hs-step">
                                    {/* A step drawing: left out on a phone, where the step takes a number instead. */}
                                    <div className="hs-arch" data-phone-hide="">
                                        <Image
                                            src={STEP_PICTURES[i]}
                                            alt=""
                                            fill
                                            sizes="(max-width: 760px) 1px, 300px"
                                            loading="lazy"
                                        />
                                    </div>
                                    <p className="hs-num" aria-hidden="true">{twoDigits(i)}</p>
                                    <h3 className="hs-ttl">{step.title}</h3>
                                    <p className="hs-txt">{step.desc}</p>
                                </m.li>
                            ))}
                            {/* The route between the arch tops. Decoration: after the steps, so
                                the list still holds four items first for a screen reader. */}
                            <li aria-hidden="true" role="presentation" style={{ display: 'contents' }}>
                                <svg className="hs-route" viewBox="0 -24 1000 124" preserveAspectRatio="none" focusable="false">
                                    <path d="M115.3 40C172 -22 312 -8 371.8 86.1C426 8 566 -22 628.3 40C685 -22 825 -8 884.8 86.1" vectorEffect="non-scaling-stroke" />
                                    <circle cx="115.3" cy="40" r="4.2" />
                                    <circle cx="371.8" cy="86.1" r="4.2" />
                                    <circle cx="628.3" cy="40" r="4.2" />
                                    <circle cx="884.8" cy="86.1" r="4.2" />
                                </svg>
                            </li>
                        </ol>

                        {/* Indexing audit L-05: /register only 308s to /signup,
                            so link the destination. M-07: /for-job-seekers is
                            in the sitemap but had no crawlable link from an
                            indexable page, and this "How it works" band is
                            the one place on the homepage that describes it. */}
                        <m.div variants={fadeUp} className="hs-cta-row">
                            <Link href="/signup" className="hs-join">
                                Join Now <ArrowUpRight size={17} className="lo-arrow" aria-hidden="true" />
                            </Link>
                            <Link href="/for-job-seekers" className="hs-more">
                                How it works for job seekers
                            </Link>
                        </m.div>
                    </m.div>
                </section>
            )}
        </LazyMotion>
    );
}
