'use client';

import { useEffect, useState } from 'react';
import { normalizeDisplaySalary } from '@/lib/salary-display';
import { displayText } from '@/lib/display-text';
import { displayJobTitle } from '@/lib/display-job-title';
import Link from 'next/link';
import { MapPin, ArrowUpRight } from 'lucide-react';
import { LazyMotion, domAnimation, m, useReducedMotion } from 'framer-motion';
import { trackJobListView, buildJobItem } from '@/lib/analytics';

/* ── "How it works" beside "Latest openings", Berry Editorial (2026-12-07).
   Cream ground. Left: the four seeker steps, each drawing on a round white
   mat. Right: one white panel listing the newest jobs as numbered rows.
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

/** Rows the panel lists. */
const MAX_ROWS = 8;

/** "01" to "08": the row number, two digits. */
function rowNumber(index: number): string {
    return String(index + 1).padStart(2, '0');
}

const fadeUp = {
    hidden: { opacity: 0, y: 18 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.45 } },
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

/* Static CSS only: NO template interpolations in style blocks (styled-jsx
   dynamic styles deadlock Turbopack's route compile; see project memory). */
const css = `
    .fjs-wrap {
        background: #FFF8F2;
        padding: clamp(52px, 4.6vw, 66px) clamp(20px, 5vw, 96px);
    }
    .fjs-split {
        max-width: 1200px;
        margin: 0 auto;
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
        gap: 48px 60px;
    }
    .fjs-col-left {
        flex: 1 1 400px;
        min-width: 0;
    }
    .fjs-col-right {
        flex: 1.4 1 520px;
        min-width: 0;
        box-sizing: border-box;
        padding: clamp(14px, 2vw, 28px);
        border-radius: 32px;
        background: #FFFFFF;
        border: 1px solid #EADBD3;
        box-shadow: 0 26px 52px rgba(58, 22, 38, 0.07);
    }
    .fjs-h2 {
        margin: 0;
        font-family: var(--font-heading);
        font-weight: 400;
        font-size: clamp(34px, 3.4vw, 48px);
        line-height: 1.06;
        letter-spacing: -0.015em;
        color: #3A1626;
        text-wrap: balance;
    }

    /* ── Steps: each drawing on a round white mat ── */
    .fjs-spine {
        list-style: none;
        margin: clamp(24px, 2.25vw, 32px) 0 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 20px;
    }
    .fjs-step {
        display: flex;
        align-items: flex-start;
        gap: 22px;
    }
    .fjs-stimg-wrap {
        flex: 0 0 auto;
        width: clamp(76px, 7.5vw, 108px);
        height: clamp(76px, 7.5vw, 108px);
        box-sizing: border-box;
        padding: 5px;
        border-radius: 50%;
        background: #FFFFFF;
        box-shadow: 0 10px 24px rgba(58, 22, 38, 0.09);
    }
    .fjs-stimg-wrap img {
        display: block;
        width: 100%;
        height: 100%;
        border-radius: 50%;
        object-fit: cover;
        background: #C7D8C5;
    }
    .fjs-stbody {
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 5px;
        padding-top: 6px;
    }
    .fjs-stnum {
        margin: 0;
        font-size: 13.5px;
        font-weight: 700;
        color: #23704E;
    }
    .fjs-sttl {
        margin: 0;
        font-family: var(--font-heading);
        font-weight: 400;
        font-size: 22px;
        line-height: 1.2;
        color: #3A1626;
    }
    .fjs-stxt {
        margin: 0;
        font-size: 15.5px;
        line-height: 1.55;
        color: #6B4655;
    }

    /* ── CTA ── */
    .fjs-cta-row {
        margin-top: clamp(28px, 2.6vw, 36px);
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px 26px;
    }
    .fjs-join {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-height: 52px;
        padding: 0 28px;
        border-radius: 999px;
        background: #B8185F;
        color: #FFFFFF;
        font-size: 16.5px;
        font-weight: 700;
        text-decoration: none;
        box-shadow: 0 3px 0 #7E0F40, 0 12px 24px rgba(184, 24, 95, 0.18);
        transition: transform 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
    }
    .fjs-join:hover { background: #9C134F; transform: translateY(-2px); }
    .fjs-join:active { transform: translateY(2px); box-shadow: 0 1px 0 #7E0F40, 0 6px 14px rgba(184, 24, 95, 0.14); }
    .fjs-more {
        display: inline-flex;
        align-items: center;
        min-height: 44px;
        font-size: 16px;
        font-weight: 700;
        color: #B8185F;
        text-decoration: underline;
        text-decoration-thickness: 1px;
        text-underline-offset: 5px;
    }
    .fjs-more:hover { color: #9C134F; }
    .fjs-more:focus-visible, .fjs-join:focus-visible, .fjs-all:focus-visible {
        outline: 3px solid #B8185F;
        outline-offset: 3px;
    }

    /* ── Latest openings: numbered rows in one white panel ── */
    .fjs-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 6px 20px;
        padding: 2px 10px 12px;
    }
    .fjs-latest {
        margin: 0;
        font-family: var(--font-heading);
        font-weight: 400;
        font-size: clamp(28px, 2.5vw, 36px);
        line-height: 1.1;
        letter-spacing: -0.01em;
        color: #3A1626;
    }
    .fjs-all {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-height: 44px;
        font-size: 16px;
        font-weight: 700;
        color: #B8185F;
        text-decoration: none;
    }
    .fjs-all:hover { text-decoration: underline; text-underline-offset: 4px; }
    .fjs-list {
        list-style: none;
        margin: 0;
        padding: 0;
    }
    .fjs-row { border-top: 1px solid #EADBD3; }
    .fjs-job {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto;
        align-items: center;
        gap: 4px 16px;
        padding: 13px 10px;
        border-radius: 18px;
        text-decoration: none;
        color: #3A1626;
        transition: background-color 0.18s ease;
    }
    .fjs-job:hover { background: #FBE3EC; }
    .fjs-job:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }
    .fjs-num {
        align-self: start;
        min-width: 1.6em;
        font-family: var(--font-heading);
        font-size: 23px;
        line-height: 1.25;
        color: #B8185F;
    }
    .fjs-jbody {
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 4px;
    }
    .fjs-jmeta {
        margin: 0;
        font-size: 14px;
        line-height: 1.4;
        color: #6B4655;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 2px 6px;
    }
    .fjs-jmeta strong { font-weight: 700; color: #3A1626; }
    .fjs-jtitle {
        margin: 0;
        font-family: var(--font-heading);
        font-weight: 400;
        font-size: 19.5px;
        line-height: 1.3;
        color: #3A1626;
    }
    .fjs-jplace {
        margin: 0;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 2px 16px;
        font-size: 14.5px;
        color: #6B4655;
    }
    .fjs-jplace svg { color: #B8185F; flex: 0 0 auto; }
    .fjs-jsal {
        color: #B8185F;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
    }
    .fjs-go {
        width: 42px;
        height: 42px;
        border-radius: 50%;
        background: #FBE3EC;
        color: #B8185F;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: background-color 0.18s ease, color 0.18s ease, transform 0.18s ease;
    }
    .fjs-job:hover .fjs-go { background: #B8185F; color: #FFFFFF; transform: rotate(45deg); }
    .fjs-arrow { display: inline-block; transition: transform 0.18s ease; }
    .fjs-join:hover .fjs-arrow, .fjs-all:hover .fjs-arrow { transform: translate(2px, -2px); }
    @media (prefers-reduced-motion: reduce) {
        .fjs-join, .fjs-job, .fjs-go, .fjs-arrow { transition: none; }
        .fjs-join:hover, .fjs-join:active, .fjs-job:hover .fjs-go,
        .fjs-join:hover .fjs-arrow, .fjs-all:hover .fjs-arrow { transform: none; }
    }
    @media (max-width: 520px) {
        .fjs-job { gap: 4px 12px; padding: 12px 6px; }
        .fjs-num { font-size: 19px; }
        .fjs-jtitle { font-size: 17.5px; }
        .fjs-go { width: 36px; height: 36px; }
    }

    /* ── Phone (760px and narrower), the phone restructure the owner
       approved on 2026-11-27: How it works becomes a compact numbered list.
       The step drawings are left out (data-phone-hide, app/globals.css);
       they load lazily, so a phone never fetches them. Each step's number
       sits on a round leaf-tint mat: #23704E on #DCEFE3, 5:1. The words
       "Step N" above each title say the same, so they step aside. ── */
    @media (max-width: 760px) {
        .fjs-dot { display: none; }
        .fjs-spine { counter-reset: fjs-step; gap: 18px; }
        .fjs-step { counter-increment: fjs-step; gap: 14px; }
        .fjs-step::before {
            content: counter(fjs-step);
            flex: 0 0 40px;
            height: 40px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 50%;
            background: #DCEFE3;
            color: #23704E;
            font-family: var(--font-heading);
            font-size: 19px;
        }
        .fjs-stnum { display: none; }
        .fjs-stbody { padding-top: 2px; }
    }
`;

export default function FeaturedJobs({ jobs }: FeaturedJobsProps) {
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

    // B60: honor prefers-reduced-motion for the JS-driven framer entrance
    // animations (the global CSS gate in globals.css cannot reach inline
    // styles framer sets). `initial={false}` renders elements already in
    // their visible resting state, so whileInView becomes a no-op.
    const reduceMotion = useReducedMotion();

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
        <section className="fjs-wrap">
            <style>{css}</style>

            <div className="fjs-split">

                {/* ═══ LEFT: how it works ═══ */}
                <m.div
                    className="fjs-col-left"
                    initial={reduceMotion ? false : 'hidden'}
                    whileInView="visible"
                    viewport={{ once: true }}
                    variants={stagger}
                >
                    <m.h2 variants={fadeUp} className="fjs-h2">
                        How it works
                    </m.h2>

                    <ol className="fjs-spine">
                        {STEPS.map((step, i) => (
                            /* Plain li, NOT m.li: transform-animated ancestors
                               can leave Chrome holding a stale low-res raster of
                               the image (see EmployerHowItWorks + project memory). */
                            <li key={step.title} className="fjs-step">
                                {/* A step drawing: left out on a phone, where the step takes a number instead. */}
                                <div className="fjs-stimg-wrap" data-phone-hide="">
                                    {/* Exact-DPR ladder (scripts/regen-image-ladders.mjs):
                                        the mat shows the drawing at up to 98 CSS px. */}
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                        src={`/images/how-it-works/seeker-step${i + 1}-v2-160.webp`}
                                        srcSet={[80, 100, 120, 140, 160, 180, 200, 240]
                                            .map((w) => `/images/how-it-works/seeker-step${i + 1}-v2-${w}.webp ${w}w`)
                                            .join(', ')}
                                        sizes="(max-width: 1013px) 66px, 98px"
                                        alt=""
                                        width={98}
                                        height={98}
                                        loading="lazy"
                                        decoding="async"
                                    />
                                </div>
                                <div className="fjs-stbody">
                                    <p className="fjs-stnum">Step {i + 1}</p>
                                    <p className="fjs-sttl">{step.title}</p>
                                    <p className="fjs-stxt">{step.desc}</p>
                                </div>
                            </li>
                        ))}
                    </ol>

                    {/* Indexing audit L-05: /register only 308s to /signup,
                        so link the destination. M-07: /for-job-seekers is
                        in the sitemap but had no crawlable link from an
                        indexable page, and this "How it works" column is
                        the one place on the homepage that describes it. */}
                    <m.div variants={fadeUp} className="fjs-cta-row">
                        <Link href="/signup" className="fjs-join">
                            Join Now <ArrowUpRight size={17} className="fjs-arrow" aria-hidden="true" />
                        </Link>
                        <Link href="/for-job-seekers" className="fjs-more">
                            How it works for job seekers
                        </Link>
                    </m.div>
                </m.div>

                {/* ═══ RIGHT: latest openings ═══ */}
                <m.div
                    className="fjs-col-right"
                    initial={reduceMotion ? false : 'hidden'}
                    whileInView="visible"
                    viewport={{ once: true }}
                    variants={stagger}
                >
                    <m.div variants={fadeUp} className="fjs-head">
                        <p className="fjs-latest">Latest openings</p>
                        <Link href="/jobs" className="fjs-all">
                            View all <ArrowUpRight size={16} className="fjs-arrow" aria-hidden="true" />
                        </Link>
                    </m.div>

                    <ol className="fjs-list" aria-label="Latest openings">
                        {jobs.slice(0, MAX_ROWS).map((job, index) => {
                            const href = job.slug ? `/jobs/${job.slug}` : `/jobs/${job.id}`;
                            const postedDate = job.originalPostedAt || job.createdAt;

                            return (
                                <m.li key={job.id} variants={fadeUp} className="fjs-row">
                                    <Link href={href} className="fjs-job">
                                        <span className="fjs-num" aria-hidden="true">{rowNumber(index)}</span>
                                        <div className="fjs-jbody">
                                            <p className="fjs-jmeta">
                                                <strong>{displayText(job.employer)}</strong>
                                                {/* The dots are left out on a phone, where the line wraps and one would start or end it. */}
                                                {job.jobType && <><span className="fjs-dot" aria-hidden="true">·</span><span>{job.jobType}</span></>}
                                                <span className="fjs-dot" aria-hidden="true">·</span>
                                                <span>{mounted ? relativeTime(postedDate) : ''}</span>
                                            </p>
                                            <h3 className="fjs-jtitle">{displayJobTitle(job.title)}</h3>
                                            <p className="fjs-jplace">
                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                                                    <MapPin size={15} aria-hidden="true" />
                                                    {displayText(job.location)}
                                                </span>
                                                {job.displaySalary && (
                                                    <span className="fjs-jsal">{normalizeDisplaySalary(job.displaySalary)}</span>
                                                )}
                                            </p>
                                        </div>
                                        <span className="fjs-go" aria-hidden="true">
                                            <ArrowUpRight size={18} />
                                        </span>
                                    </Link>
                                </m.li>
                            );
                        })}
                    </ol>
                </m.div>
            </div>
        </section>
        </LazyMotion>
    );
}
