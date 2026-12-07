'use client';

import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { LazyMotion, domAnimation, m, useReducedMotion } from 'framer-motion';
import { brand } from '@/config/brand';
import { config } from '@/lib/config';

const fadeUp = {
    hidden: { opacity: 0, y: 24 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};
const stagger = {
    visible: { transition: { staggerChildren: 0.15 } },
};

/* Bold thick-outline WebP set (commit 80c4759) served from a size ladder.
   The Berry Editorial frame shows each drawing 208px wide, cropped to 4:3,
   so the browser takes the 280 file at 100% scaling and 420 at 200%.
   DO NOT rewire these to the hand-authored .svg recreations (d869d87):
   they lost too much fidelity and were explicitly rejected by the owner. */
const STEP_SIZES = [280, 350, 420, 490, 560, 630, 700, 840];
const stepSrcSet = (base: string) =>
    STEP_SIZES.map((s) => `/images/how-it-works/${base}-${s}.webp ${s}w`).join(', ');

const STEPS = [
    // No "live in 5 minutes": nothing measures posting time. Going live on
    // publish is what the post-job and /success flows actually do.
    { base: 'step-employer-post', title: 'Post Your Listing', desc: `Start from an ${brand.niche.short} template or generate the full description with AI. Set required experience, and your post goes live as soon as you publish it.` },
    { base: 'step-employer-reach', title: `Reach Every ${brand.niche.short}`, desc: 'Your listing surfaces in semantic search, the weekly digest, and new-grad-friendly filters, plus its own indexed SEO page on Google.' },
    { base: 'step-employer-browse', title: 'Browse & Unlock in Bulk', desc: 'Search the talent pool with experience filters, then unlock multiple profiles in one click using your remaining credits.' },
    { base: 'step-employer-track', title: 'Track & Hire', desc: 'See per-job views, apply clicks, and CTR in the analytics dashboard. Export CSV to your ATS or hiring spreadsheet anytime.' },
];

/* Berry Editorial plum band (2026-12-07): cream words on #3A1626, the berry
   CTA under the heading, and the four steps as two-up cards, each drawing in
   a cream frame cropped to 4:3. Text on plum: #FFF8F2 (14.9:1), the eyebrow
   and step labels #F6C9DA (10.8:1), body #EBD3DC (11.3:1). Focus rings on
   plum are #F6C9DA so they show against the ground.

   Static CSS only: no template interpolation in style blocks. */
const css = `
    .ehw-wrap {
        background: #3A1626;
        color: #FFF8F2;
        padding: clamp(52px, 4.6vw, 66px) clamp(20px, 5vw, 96px);
    }
    .ehw-inner {
        max-width: 1200px;
        margin: 0 auto;
    }
    .ehw-head {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
        text-align: center;
    }
    .ehw-eyeb {
        margin: 0;
        font-size: 15.5px;
        font-weight: 700;
        color: #F6C9DA;
    }
    .ehw-h2 {
        margin: 0;
        font-family: var(--font-heading);
        font-weight: 400;
        font-size: clamp(36px, 3.75vw, 54px);
        line-height: 1.05;
        letter-spacing: -0.015em;
        color: #FFF8F2;
        text-wrap: balance;
    }
    .ehw-cta {
        margin-top: 14px;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-height: 54px;
        box-sizing: border-box;
        padding: 0 30px;
        border-radius: 999px;
        background: #B8185F;
        color: #FFFFFF;
        font-size: 16.5px;
        font-weight: 700;
        text-align: center;
        text-decoration: none;
        box-shadow: 0 3px 0 #7E0F40, 0 14px 34px rgba(232, 82, 150, 0.32);
        transition: transform 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
    }
    .ehw-cta:hover { background: #9C134F; transform: translateY(-2px); }
    .ehw-cta:active { transform: translateY(2px); box-shadow: 0 1px 0 #7E0F40, 0 8px 18px rgba(232, 82, 150, 0.24); }
    .ehw-cta:focus-visible { outline: 3px solid #F6C9DA; outline-offset: 3px; }
    .ehw-arrow { display: inline-block; transition: transform 0.18s ease; }
    .ehw-cta:hover .ehw-arrow { transform: translate(2px, -2px); }

    .ehw-grid {
        list-style: none;
        margin: clamp(30px, 2.8vw, 40px) 0 0;
        padding: 0;
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(480px, 100%), 1fr));
        gap: 22px 24px;
    }
    .ehw-step {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 16px 24px;
        padding: 14px;
        border-radius: 28px;
        background: rgba(255, 248, 242, 0.06);
        border: 1px solid rgba(255, 248, 242, 0.12);
    }
    .ehw-frame {
        flex: 0 0 auto;
        width: min(100%, 224px);
        box-sizing: border-box;
        padding: 8px;
        border-radius: 22px;
        background: #FFF8F2;
    }
    .ehw-frame img {
        display: block;
        width: 100%;
        height: auto;
        aspect-ratio: 4 / 3;
        object-fit: cover;
        border-radius: 15px;
        background: #C7D8C5;
    }
    .ehw-body {
        flex: 1 1 220px;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
    }
    .ehw-num {
        margin: 0;
        font-size: 13.5px;
        font-weight: 700;
        color: #F6C9DA;
    }
    .ehw-title {
        margin: 0;
        font-family: var(--font-heading);
        font-weight: 400;
        font-size: 22px;
        line-height: 1.2;
        color: #FFF8F2;
    }
    .ehw-text {
        margin: 0;
        font-size: 15px;
        line-height: 1.55;
        color: #EBD3DC;
    }
    @media (prefers-reduced-motion: reduce) {
        .ehw-cta, .ehw-arrow { transition: none; }
        .ehw-cta:hover, .ehw-cta:active, .ehw-cta:hover .ehw-arrow { transform: none; }
    }

    /* Phone (760px and narrower), the phone restructure the owner approved
       on 2026-11-27: the four steps become a compact numbered list. The step
       drawings are left out (data-phone-hide, app/globals.css); they load
       lazily, so a phone never fetches them. Each number is plum on a
       #F6C9DA disc (10.8:1), and the "Step N" label steps aside. */
    @media (max-width: 760px) {
        .ehw-grid { gap: 12px; counter-reset: ehw-step; }
        .ehw-step {
            counter-increment: ehw-step;
            flex-wrap: nowrap;
            align-items: flex-start;
            gap: 14px;
            padding: 14px 16px;
            border-radius: 22px;
        }
        .ehw-step::before {
            content: counter(ehw-step);
            flex: 0 0 38px;
            height: 38px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 50%;
            background: #F6C9DA;
            color: #3A1626;
            font-family: var(--font-heading);
            font-size: 18px;
        }
        .ehw-num { display: none; }
        .ehw-body { flex: 1 1 auto; }
        .ehw-title { font-size: 19px; }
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
    // B60: honor prefers-reduced-motion for JS-driven framer entrance
    // animations. `initial={false}` renders elements in their visible
    // resting state so whileInView never moves them.
    const reduceMotion = useReducedMotion();
    // The CTA carries the pricing hook: "free through <date>" while the
    // launch promo runs, a plain "Post a Job" once the ladder is live. The
    // date comes from lib/config so this cannot outlive the promo by mistake.
    const promoActive = promoActiveProp ?? config.isPromoActive();

    return (
        <LazyMotion features={domAnimation}>
        <section className="ehw-wrap" aria-labelledby="employer-steps-heading">
            <style>{css}</style>

            <m.div
                initial={reduceMotion ? false : 'hidden'}
                whileInView="visible"
                viewport={{ once: true, margin: '-60px' }}
                variants={stagger}
                className="ehw-inner"
            >
                {/* Header, with the CTA right under it */}
                <div className="ehw-head">
                    <m.p variants={fadeUp} className="ehw-eyeb">
                        Built for hiring managers
                    </m.p>
                    <m.h2 variants={fadeUp} id="employer-steps-heading" className="ehw-h2">
                        How employers hire
                    </m.h2>
                    <m.div variants={fadeUp}>
                        <Link href="/post-job" className="ehw-cta">
                            {promoActive ? `Post a Job (Free Through ${config.promoEndsLabel})` : 'Post a Job'} <ArrowUpRight size={17} className="ehw-arrow" aria-hidden="true" />
                        </Link>
                    </m.div>
                </div>

                {/* Four steps, two up */}
                <ol className="ehw-grid">
                    {STEPS.map((step, i) => (
                        /* Plain li, NOT m.li: a transform-animated ancestor can
                           leave Chrome holding a stale low-res raster of the image
                           (composited-layer caching), which reads as permanent blur.
                           Crisp art beats an entrance fade. */
                        <li key={step.title} className="ehw-step">
                            {/* The drawing in a cream frame. Left out on a phone,
                                where the step takes a number instead. */}
                            <div className="ehw-frame" data-phone-hide="">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={`/images/how-it-works/${step.base}-560.webp`}
                                    srcSet={stepSrcSet(step.base)}
                                    sizes="208px"
                                    alt={step.title}
                                    width={208}
                                    height={156}
                                    loading="lazy"
                                    decoding="async"
                                />
                            </div>
                            <div className="ehw-body">
                                <p className="ehw-num">Step {i + 1}</p>
                                <h3 className="ehw-title">{step.title}</h3>
                                <p className="ehw-text">{step.desc}</p>
                            </div>
                        </li>
                    ))}
                </ol>
            </m.div>
        </section>
        </LazyMotion>
    );
}
