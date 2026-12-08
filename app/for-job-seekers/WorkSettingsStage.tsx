'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { m, useReducedMotion } from 'framer-motion';

/* "Find Your Ideal Work Setting" (Berry Editorial, 2026-12-08): the four
   settings as ruled rows beside a round blush stage on the band's leaf tint,
   whose pictures cross-fade to the row in play (the home page's
   TopStatesList pattern). The stage walks down the list by itself only while
   motion is allowed, the band is in view and nobody points at or tabs into
   the rows. The stage repeats what the rows say, so it is hidden from a
   screen reader and left out below 960 pixels, where each row shows its
   picture small instead. Styles: seeker-sections.css (sk-set-*).
   The entrances start "hidden" on the server and in the browser alike, so
   the two renders match; reduced motion settles them at once, and
   for-job-seekers.css holds every sk-in part at rest (seeker-motion.tsx). */

export interface WorkSetting {
    title: string;
    desc: string;
    href: string;
    /** A lifted scene, public/images/berry/scenes. */
    img: string;
}

const CYCLE_MS = 3600;
const IN_VIEW_SHARE = 0.35;

const fadeIn = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { duration: 0.5 } },
};
const stagger = {
    visible: { transition: { staggerChildren: 0.09 } },
};

/** "01" to "04". */
function twoDigits(index: number): string {
    return String(index + 1).padStart(2, '0');
}

export default function WorkSettingsStage({ settings }: { settings: readonly WorkSetting[] }) {
    const reduceMotion = useReducedMotion();
    const bandRef = useRef<HTMLDivElement>(null);
    const [active, setActive] = useState(0);
    /* Pictures the stage has been asked for: only these are in the page. */
    const [staged, setStaged] = useState<readonly number[]>([0]);
    const [isHeld, setIsHeld] = useState(false);
    const [isInView, setIsInView] = useState(false);
    const total = settings.length;

    /** Puts a setting on the stage, and gets the next one ready. */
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

    /* One step at a time, re-armed by each step, so the walk stops the moment
       a reader points at a row, the band leaves the screen, or the reader
       prefers reduced motion. */
    useEffect(() => {
        if (reduceMotion !== false || !isInView || isHeld || total < 2) return undefined;
        const step = window.setTimeout(() => show((active + 1) % total), CYCLE_MS);
        return () => window.clearTimeout(step);
    }, [active, isHeld, isInView, reduceMotion, show, total]);

    if (total === 0) return null;
    const current = settings[Math.min(active, total - 1)];

    return (
        <div className="sk-set" ref={bandRef}>
            <m.ol
                className="sk-in seeker-types-grid sk-set__list"
                initial="hidden"
                animate={reduceMotion ? 'visible' : undefined}
                whileInView="visible"
                viewport={{ once: true, margin: '-60px' }}
                variants={stagger}
                onMouseEnter={() => setIsHeld(true)}
                onMouseLeave={() => setIsHeld(false)}
                onFocus={() => setIsHeld(true)}
                onBlur={() => setIsHeld(false)}
            >
                {settings.map((setting, index) => (
                    <m.li
                        key={setting.title}
                        variants={fadeIn}
                        className={index === active ? 'sk-in sk-set__item is-on' : 'sk-in sk-set__item'}
                    >
                        <Link
                            href={setting.href}
                            className="sk-set__row"
                            onMouseEnter={() => show(index)}
                            onFocus={() => show(index)}
                        >
                            <span className="sk-set__pic" aria-hidden="true">
                                <Image src={setting.img} alt="" fill sizes="(max-width: 760px) 1px, (max-width: 960px) 64px, 1px" loading="lazy" />
                            </span>
                            <span className="sk-set__num" aria-hidden="true">{twoDigits(index)}</span>
                            <div className="sk-set__words">
                                <h3 className="sk-set__title">{setting.title}</h3>
                                <p className="sk-set__desc">{setting.desc}</p>
                            </div>
                            <span className="sk-set__go">
                                <span className="sk-set__go-word">Explore</span>
                                <span className="sk-arrow-circle" aria-hidden="true">
                                    <ArrowUpRight size={19} />
                                </span>
                            </span>
                        </Link>
                    </m.li>
                ))}
            </m.ol>

            <m.div
                className="sk-in sk-set__stage-col"
                data-phone-hide=""
                aria-hidden="true"
                initial="hidden"
                animate={reduceMotion ? 'visible' : undefined}
                whileInView="visible"
                viewport={{ once: true, margin: '-60px' }}
                variants={fadeIn}
            >
                <div className="sk-set__stage">
                    {staged.filter((index) => index < total).map((index) => (
                        <Image
                            key={settings[index].img}
                            src={settings[index].img}
                            alt=""
                            fill
                            sizes="(max-width: 960px) 1px, 440px"
                            loading="lazy"
                            className={index === active ? 'sk-set__scene is-on' : 'sk-set__scene'}
                        />
                    ))}
                </div>
                <p className="sk-set__cap">{current.title}</p>
            </m.div>
        </div>
    );
}
