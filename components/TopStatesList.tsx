'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, MapPin } from 'lucide-react';
import { LazyMotion, domAnimation, m, useReducedMotion } from 'framer-motion';
import { brand } from '@/config/brand';

/* The state islands lifted off their studio ground for this band
   (public/images/berry/islands, transparent WebP). Eight states are left
   out on purpose and fall back to the map, because their picture must not
   be shown this large: four carry a red cross emblem, two show a real
   health system's name, one a racetrack's initials and one casino signs. */
const STAGE_ISLANDS = new Set([
    'alabama', 'alaska', 'arizona', 'arkansas', 'california',
    'colorado', 'connecticut', 'delaware', 'district-of-columbia', 'florida',
    'georgia', 'illinois', 'iowa', 'kansas', 'kentucky',
    'maryland', 'massachusetts', 'michigan', 'minnesota', 'mississippi',
    'missouri', 'montana', 'nebraska', 'new-hampshire', 'new-mexico',
    'new-york', 'north-carolina', 'north-dakota', 'ohio', 'oklahoma',
    'oregon', 'pennsylvania', 'puerto-rico', 'rhode-island', 'south-carolina',
    'tennessee', 'texas', 'utah', 'vermont', 'virginia',
    'washington', 'west-virginia', 'wisconsin', 'wyoming',
]);
const STAGE_FALLBACK = '/images/berry/scenes/us-map.webp';

function stagePicture(slug: string): string {
    return STAGE_ISLANDS.has(slug) ? `/images/berry/islands/${slug}.webp` : STAGE_FALLBACK;
}

/** How long the stage rests on a state before it moves to the next. */
const CYCLE_MS = 2800;
/** How much of the band must be on screen before the stage starts to cycle. */
const IN_VIEW_SHARE = 0.35;

const fadeUp = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 },
};
/* A picture's ancestor fades only: a transform on it can leave Chrome holding
   a stale low resolution raster of the picture (project memory). */
const fadeIn = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { duration: 0.5 } },
};
const stagger = {
    visible: { transition: { staggerChildren: 0.04 } },
};

interface TopStatesProps {
    states: { name: string; count: number; slug: string }[];
}

/** "01" to "12": the row's rank, two digits. */
function twoDigits(index: number): string {
    return String(index + 1).padStart(2, '0');
}

/**
 * Berry Editorial (2026-12-07): an index beside a stage, on cream.
 * Left: the states as a two column index in Young Serif, each with its
 * count. Right: one round blush stage showing the island of the state the
 * reader is on. Pointing at a row (or tabbing to it) puts its island on the
 * stage; while nobody is pointing, the stage walks down the list by itself,
 * only while the band is on screen and never for a reader who prefers
 * reduced motion. The stage is decoration: the list says everything.
 *
 * Narrow screens (960px and narrower) leave the stage out, and each row
 * takes its island as a small 52px round icon instead: the phone restructure
 * the owner approved on 2026-11-27. Those icons load lazily and are not laid
 * out on a wide screen, so a wide screen never fetches them.
 *
 * Static CSS only: no template interpolation in style blocks.
 */
const TSL_CSS = `
.tsl-wrap {
  background: #FFF8F2;
  padding: var(--be-band-pad-y) var(--be-band-gutter);
}
.tsl-inner {
  max-width: var(--be-band-max);
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
  align-items: center;
  gap: clamp(32px, 4.6vw, 76px);
}
.tsl-head {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.tsl-h2 {
  margin: 0;
  font-family: var(--font-heading);
  font-weight: 400;
  font-size: clamp(38px, 4.3vw, 66px);
  line-height: 1.02;
  letter-spacing: -0.02em;
  color: #3A1626;
  text-wrap: balance;
}
.tsl-h2 em { font-style: normal; color: #B8185F; }
.tsl-sub {
  margin: 0;
  max-width: 46ch;
  font-size: 17px;
  line-height: 1.55;
  color: #6B4655;
}

/* ── The index: two columns, read down the first and then the second ── */
.tsl-list {
  list-style: none;
  margin: clamp(22px, 2.4vw, 34px) 0 0;
  padding: 0;
  display: grid;
  grid-auto-flow: column;
  grid-template-rows: repeat(6, auto);
  grid-auto-columns: minmax(0, 1fr);
  column-gap: clamp(18px, 2.6vw, 40px);
}
.tsl-item { border-top: 1px solid #EADBD3; }
.tsl-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 4px 12px;
  padding: 12px 10px 12px 8px;
  border-radius: 16px;
  text-decoration: none;
  color: #3A1626;
  transition: background-color 0.2s ease;
}
.tsl-row:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }
.tsl-rank {
  min-width: 1.7em;
  font-size: 14px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: #B8185F;
}
.tsl-name {
  min-width: 0;
  font-family: var(--font-heading);
  font-size: clamp(21px, 1.95vw, 28px);
  line-height: 1.16;
  color: #3A1626;
  transition: color 0.2s ease;
}
/* The count: a number on a leaf-tint pill (#23704E on #DCEFE3, 5:1). The
   word after it is read out, and shown where the row has the room. */
.tsl-count {
  min-width: 2.7em;
  padding: 4px 11px;
  border-radius: 999px;
  background: #DCEFE3;
  font-size: 14.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: #23704E;
  text-align: center;
  white-space: nowrap;
}
.tsl-word {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
/* The row on the stage (#B8185F on #FBE3EC, 5.2:1). */
.tsl-item.is-on .tsl-row { background: #FBE3EC; }
.tsl-item.is-on .tsl-name { color: #B8185F; }

/* The island as a small round icon: only where the stage is left out. */
.tsl-pic {
  display: none;
  position: relative;
  flex: 0 0 52px;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: #FBE3EC;
  color: #B8185F;
  overflow: hidden;
  align-items: center;
  justify-content: center;
}
.tsl-pic img { object-fit: cover; }

.tsl-all {
  margin-top: clamp(20px, 2.2vw, 30px);
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 44px;
  font-size: 16.5px;
  font-weight: 700;
  color: #B8185F;
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 5px;
}
.tsl-all:hover { color: #9C134F; }
.tsl-all:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
.tsl-arrow { display: inline-flex; transition: transform 0.18s ease; }
.tsl-all:hover .tsl-arrow { transform: translate(2px, -2px); }

/* ── The stage: one round blush ground, the islands cross-fading on it ── */
.tsl-stage-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
}
.tsl-stage {
  position: relative;
  width: min(100%, 440px);
  aspect-ratio: 1 / 1;
  border-radius: 50%;
  background: #FBE3EC;
  /* The round frame cuts each island's cast shadow where it leaves the ground. */
  overflow: hidden;
}
.tsl-isle {
  object-fit: cover;
  opacity: 0;
  transition: opacity 0.5s ease;
}
.tsl-isle.is-on { opacity: 1; }
.tsl-cap {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: center;
  gap: 2px 12px;
  text-align: center;
}
.tsl-cap-name {
  font-family: var(--font-heading);
  font-size: clamp(24px, 2.1vw, 30px);
  line-height: 1.15;
  color: #3A1626;
}
.tsl-cap-count { font-size: 15.5px; font-weight: 600; color: #23704E; }

@media (prefers-reduced-motion: reduce) {
  .tsl-row, .tsl-name, .tsl-isle, .tsl-arrow { transition: none; }
  .tsl-all:hover .tsl-arrow { transform: none; }
}
/* The entrances rest from the first paint under reduced motion, and in
   print: the server draws each part at the start of its entrance, inline,
   and only !important outranks an inline style. */
@media print, (prefers-reduced-motion: reduce) {
  .tsl-h2, .tsl-sub, .tsl-item, .tsl-more, .tsl-stage-col {
    opacity: 1 !important;
    transform: none !important;
  }
}

/* ── Narrow: no stage, a small island icon on every row ── */
@media (max-width: 960px) {
  .tsl-inner { grid-template-columns: minmax(0, 1fr); }
  .tsl-stage-col { display: none; }
  .tsl-pic { display: flex; }
  .tsl-row {
    grid-template-columns: 52px minmax(0, 1fr) auto;
    align-items: center;
    gap: 2px 14px;
    padding: 10px 6px;
  }
  .tsl-rank { display: none; }
  .tsl-count { padding: 0; background: none; font-weight: 600; text-align: right; }
  .tsl-word { position: static; width: auto; height: auto; overflow: visible; clip-path: none; }
  .tsl-item.is-on .tsl-row { background: transparent; }
  .tsl-item.is-on .tsl-name { color: #3A1626; }
  .tsl-row:hover { background: #FBE3EC; }
}
@media (max-width: 760px) {
  .tsl-list { grid-auto-flow: row; grid-template-rows: none; grid-template-columns: minmax(0, 1fr); }
  .tsl-name { font-size: 20px; }
}
`;

export default function TopStatesList({ states }: TopStatesProps) {
    // B60: honor prefers-reduced-motion for the JS-driven framer entrances.
    // `initial` stays "hidden" for every reader: the server cannot know the
    // preference, and a first render that drew the parts at rest (initial
    // false) would not match the server's HTML, a hydration mismatch on the
    // style attribute. TSL_CSS holds every part at rest under the preference
    // with !important, from the first paint, and once the preference is
    // known `animate` settles the parts at once. Hook is called before the
    // early return below (rules of hooks).
    const reduceMotion = useReducedMotion();
    const settle = reduceMotion ? 'visible' : undefined;

    const bandRef = useRef<HTMLElement>(null);
    const [active, setActive] = useState(0);
    /* Islands the stage has been asked for, in the order they were asked
       for. Only these are in the page, so a visit loads the islands it
       shows and no more. */
    const [staged, setStaged] = useState<readonly number[]>([0]);
    const [isHeld, setIsHeld] = useState(false);
    const [isInView, setIsInView] = useState(false);
    const total = states.length;

    /** Puts a state on the stage, and gets the one after it ready. */
    const show = useCallback((index: number) => {
        setActive(index);
        setStaged((previous) => {
            const wanted = [index, (index + 1) % Math.max(total, 1)].filter((i) => !previous.includes(i));
            return wanted.length ? [...previous, ...wanted] : previous;
        });
    }, [total]);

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

    /* The walk down the list: one step at a time, re-armed by each step, so
       it stops the moment the reader points at a row, the band leaves the
       screen, or the reader prefers reduced motion. */
    useEffect(() => {
        if (reduceMotion !== false || !isInView || isHeld || total < 2) return undefined;
        const step = window.setTimeout(() => show((active + 1) % total), CYCLE_MS);
        return () => window.clearTimeout(step);
    }, [active, isHeld, isInView, reduceMotion, show, total]);

    if (!states.length) return null;

    const current = states[Math.min(active, total - 1)];

    return (
        <LazyMotion features={domAnimation}>
        <section className="tsl-wrap" aria-labelledby="top-states-heading" ref={bandRef}>
            <style>{TSL_CSS}</style>
            <div className="tsl-inner">
                <div>
                    <m.div
                        initial="hidden"
                        animate={settle}
                        whileInView="visible"
                        viewport={{ once: true, margin: '-60px' }}
                        variants={stagger}
                        className="tsl-head"
                    >
                        <m.h2 variants={fadeUp} id="top-states-heading" className="tsl-h2">
                            Top states hiring <em>{brand.niche.short}s</em>
                        </m.h2>
                        <m.p variants={fadeUp} className="tsl-sub">
                            Open listings by state, counted now. Pick a state to see its jobs.
                        </m.p>
                    </m.div>

                    <m.ul
                        className="tsl-list"
                        initial="hidden"
                        animate={settle}
                        whileInView="visible"
                        viewport={{ once: true, margin: '-60px' }}
                        variants={stagger}
                        onMouseEnter={() => setIsHeld(true)}
                        onMouseLeave={() => setIsHeld(false)}
                        onFocus={() => setIsHeld(true)}
                        onBlur={() => setIsHeld(false)}
                    >
                        {states.map((state, index) => (
                            <m.li key={state.slug} variants={fadeIn} className={index === active ? 'tsl-item is-on' : 'tsl-item'}>
                                <Link
                                    href={`/jobs/state/${state.slug}`}
                                    className="tsl-row"
                                    onMouseEnter={() => show(index)}
                                    onFocus={() => show(index)}
                                >
                                    <span className="tsl-pic" aria-hidden="true">
                                        {STAGE_ISLANDS.has(state.slug) ? (
                                            <Image src={stagePicture(state.slug)} alt="" fill sizes="52px" loading="lazy" />
                                        ) : (
                                            <MapPin size={22} />
                                        )}
                                    </span>
                                    <span className="tsl-rank" aria-hidden="true">{twoDigits(index)}</span>
                                    <span className="tsl-name">{state.name}</span>
                                    <span className="tsl-count">
                                        {state.count}<span className="tsl-word"> {state.count === 1 ? 'opening' : 'openings'}</span>
                                    </span>
                                </Link>
                            </m.li>
                        ))}
                    </m.ul>

                    <m.div
                        className="tsl-more"
                        initial="hidden"
                        animate={settle}
                        whileInView="visible"
                        viewport={{ once: true }}
                        variants={fadeUp}
                    >
                        <Link href="/jobs" className="tsl-all">
                            Browse all jobs <span className="tsl-arrow" aria-hidden="true"><ArrowUpRight size={17} /></span>
                        </Link>
                    </m.div>
                </div>

                {/* The stage repeats what the list says, so it is hidden from a
                    screen reader, and left out on a phone. */}
                <m.div
                    className="tsl-stage-col"
                    data-phone-hide=""
                    aria-hidden="true"
                    initial="hidden"
                    animate={settle}
                    whileInView="visible"
                    viewport={{ once: true, margin: '-60px' }}
                    variants={fadeIn}
                >
                    <div className="tsl-stage">
                        {staged.filter((index) => index < total).map((index) => (
                            <Image
                                key={states[index].slug}
                                src={stagePicture(states[index].slug)}
                                alt=""
                                fill
                                sizes="(max-width: 960px) 1px, 440px"
                                loading="lazy"
                                className={index === active ? 'tsl-isle is-on' : 'tsl-isle'}
                            />
                        ))}
                    </div>
                    <p className="tsl-cap">
                        <span className="tsl-cap-name">{current.name}</span>
                        <span className="tsl-cap-count">{current.count} {current.count === 1 ? 'opening' : 'openings'}</span>
                    </p>
                </m.div>
            </div>
        </section>
        </LazyMotion>
    );
}
