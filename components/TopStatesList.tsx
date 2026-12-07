'use client';

import { LazyMotion, domAnimation, m, useReducedMotion } from 'framer-motion';
import Link from 'next/link';
import StateImage from './StateImage';
import { brand } from '@/config/brand';

const DIORAMA_STATES = new Set([
    'alabama', 'alaska', 'arizona', 'arkansas', 'california',
    'colorado', 'connecticut', 'delaware', 'florida', 'georgia',
    'hawaii', 'idaho', 'illinois', 'indiana', 'iowa',
    'kansas', 'kentucky', 'louisiana', 'maine', 'maryland',
    'massachusetts', 'michigan', 'minnesota', 'mississippi', 'missouri',
    'montana', 'nebraska', 'nevada', 'new-hampshire', 'new-jersey',
    'new-mexico', 'new-york', 'north-carolina', 'north-dakota', 'ohio',
    'oklahoma', 'oregon', 'pennsylvania', 'rhode-island', 'south-carolina',
    'south-dakota', 'tennessee', 'texas', 'utah', 'vermont',
    'virginia', 'washington', 'west-virginia', 'wisconsin', 'wyoming',
]);

const fadeUp = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 },
};

const stagger = {
    visible: { transition: { staggerChildren: 0.06 } },
};

interface TopStatesProps {
    states: { name: string; count: number; slug: string }[];
}

/**
 * Berry Editorial (2026-12-07): a leaf-tint band. Each state's island sits
 * on a round white mat, its name in Young Serif and its count in deep leaf
 * (#23704E on #DCEFE3, 5:1). Hover tints the tile, turns the name berry and
 * eases the island in. States live in CSS, not in mouse handlers.
 *
 * Phone (760px and narrower), the phone restructure the owner approved on
 * 2026-11-27: the tiles become white rows, each with its island as a small
 * 52px round icon beside the name and the count, so the list takes a screen
 * instead of five. The size hint on the picture asks a phone for the small
 * copy. The count stays #23704E, 6:1 on the white row.
 *
 * Static CSS only: no template interpolation in style blocks.
 */
const TSL_CSS = `
.tsl-wrap {
  background: #DCEFE3;
  padding: clamp(52px, 4.6vw, 66px) clamp(20px, 5vw, 96px);
}
.tsl-inner {
  max-width: 1200px;
  margin: 0 auto;
}
.tsl-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  text-align: center;
}
.tsl-eyeb {
  margin: 0;
  font-size: 15.5px;
  font-weight: 700;
  color: #23704E;
}
.tsl-h2 {
  margin: 0;
  font-family: var(--font-heading);
  font-weight: 400;
  font-size: clamp(34px, 3.4vw, 48px);
  line-height: 1.06;
  letter-spacing: -0.015em;
  color: #3A1626;
  text-wrap: balance;
}
.tsl-grid {
  list-style: none;
  margin: clamp(24px, 2.25vw, 32px) 0 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(206px, 44%), 1fr));
  gap: 18px;
}
.tsl-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 10px 8px 14px;
  border-radius: 28px;
  text-decoration: none;
  color: #3A1626;
  transition: background-color 0.2s ease;
}
.tsl-card:hover { background-color: rgba(255, 255, 255, 0.55); }
.tsl-card:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }
.tsl-pic {
  display: block;
  width: min(100%, 146px);
  aspect-ratio: 1 / 1;
  box-sizing: border-box;
  padding: 7px;
  margin-bottom: 10px;
  border-radius: 50%;
  background: #FFFFFF;
  box-shadow: 0 12px 26px rgba(35, 112, 78, 0.16);
}
.tsl-pic-in {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  overflow: hidden;
  background: #DFA09A;
}
.tsl-pic-in img {
  object-fit: cover;
  transition: transform 0.45s ease;
}
.tsl-card:hover .tsl-pic-in img { transform: scale(1.06); }
.tsl-name {
  font-family: var(--font-heading);
  font-size: 21px;
  line-height: 1.2;
  color: #3A1626;
  text-align: center;
  transition: color 0.2s ease;
}
.tsl-card:hover .tsl-name { color: #B8185F; }
.tsl-count {
  font-size: 14.5px;
  font-weight: 600;
  color: #23704E;
  text-align: center;
}
.tsl-foot {
  margin-top: clamp(26px, 2.5vw, 36px);
  display: flex;
  justify-content: center;
}
.tsl-all {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 52px;
  box-sizing: border-box;
  padding: 0 28px;
  border-radius: 999px;
  background: #FFFFFF;
  border: 1px solid #BFDCC9;
  color: #3A1626;
  font-size: 16.5px;
  font-weight: 700;
  text-decoration: none;
  box-shadow: 0 10px 22px rgba(35, 112, 78, 0.12);
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}
.tsl-all:hover { transform: translateY(-2px); box-shadow: 0 14px 28px rgba(35, 112, 78, 0.16); }
.tsl-all:active { transform: translateY(1px); }
.tsl-all:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
.tsl-arrow { display: inline-block; transition: transform 0.18s ease; }
.tsl-all:hover .tsl-arrow { transform: translateX(3px); }
@media (prefers-reduced-motion: reduce) {
  .tsl-card, .tsl-pic-in img, .tsl-name, .tsl-all, .tsl-arrow { transition: none; }
  .tsl-card:hover .tsl-pic-in img, .tsl-all:hover, .tsl-all:active, .tsl-all:hover .tsl-arrow { transform: none; }
}
@media (max-width: 760px) {
  .tsl-grid { display: flex; flex-direction: column; gap: 8px; }
  .tsl-card {
    display: grid;
    grid-template-columns: 52px 1fr;
    column-gap: 14px;
    row-gap: 0;
    align-items: center;
    padding: 8px 14px 8px 8px;
    border-radius: 18px;
    background-color: #FFFFFF;
    border: 1px solid #BFDCC9;
  }
  .tsl-card:hover { background-color: #FFFFFF; }
  .tsl-pic {
    grid-row: 1 / span 2;
    width: 52px;
    height: 52px;
    padding: 3px;
    margin: 0;
    box-shadow: none;
    background: #DCEFE3;
  }
  .tsl-name, .tsl-count { text-align: left; margin: 0; }
  .tsl-name { font-size: 18px; }
}
`;

export default function TopStatesList({ states }: TopStatesProps) {
    // B60: honor prefers-reduced-motion for JS-driven framer entrance
    // animations. `initial={false}` renders elements in their visible
    // resting state so whileInView never moves them. Hook is called before
    // the early return below (rules of hooks).
    const reduceMotion = useReducedMotion();

    if (!states.length) return null;

    const dioramaStates = states.filter((s) => DIORAMA_STATES.has(s.slug)).slice(0, 10);

    return (
        <LazyMotion features={domAnimation}>
        <section className="tsl-wrap" aria-labelledby="top-states-heading">
            <style>{TSL_CSS}</style>
            <div className="tsl-inner">
                {/* Header */}
                <m.div
                    initial={reduceMotion ? false : 'hidden'}
                    whileInView="visible"
                    viewport={{ once: true, margin: '-60px' }}
                    variants={stagger}
                    className="tsl-head"
                >
                    <m.p variants={fadeUp} className="tsl-eyeb">
                        Browse by state
                    </m.p>
                    <m.h2 variants={fadeUp} id="top-states-heading" className="tsl-h2">
                        Top states hiring {brand.niche.short}s
                    </m.h2>
                </m.div>

                {/* State islands on round mats */}
                <m.ul
                    className="tsl-grid"
                    initial={reduceMotion ? false : 'hidden'}
                    whileInView="visible"
                    viewport={{ once: true, margin: '-60px' }}
                    variants={stagger}
                >
                    {dioramaStates.map((state) => (
                        <m.li key={state.slug} variants={fadeUp}>
                            <Link href={`/jobs/state/${state.slug}`} className="tsl-card">
                                <span className="tsl-pic">
                                    <span className="tsl-pic-in">
                                        {/* SEO Fix H15: StateImage falls back to a plain
                                            tile if a state has no artwork. */}
                                        <StateImage
                                            slug={state.slug}
                                            alt={`${state.name} ${brand.niche.short} jobs`}
                                            fill
                                            sizes="(max-width: 760px) 52px, 132px"
                                        />
                                    </span>
                                </span>
                                <span className="tsl-name">{state.name}</span>
                                <span className="tsl-count">{state.count} {state.count === 1 ? 'opening' : 'openings'}</span>
                            </Link>
                        </m.li>
                    ))}
                </m.ul>

                {/* Browse all jobs: a quiet white pill */}
                <m.div
                    className="tsl-foot"
                    initial={reduceMotion ? false : 'hidden'}
                    whileInView="visible"
                    viewport={{ once: true }}
                    variants={fadeUp}
                >
                    <Link href="/jobs" className="tsl-all">
                        Browse all jobs <span className="tsl-arrow" aria-hidden="true">→</span>
                    </Link>
                </m.div>
            </div>
        </section>
        </LazyMotion>
    );
}
