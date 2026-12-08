import Image from 'next/image';
import type { ReactNode } from 'react';

/**
 * The page hero of the trust pages (/contact, /testimonials, /press,
 * /editorial-policy, /ai-apps), after the home hero
 * (components/HomepageHero.tsx): the words on the left and one tall arch on
 * the right that holds the page's own picture (a lifted scene, a step
 * drawing, or a drawing of the icon family on its mat). The round window,
 * dot and leaf petal that stood beside the arch are gone (owner, 2026-12-09:
 * they crowded the words). Nothing is laid over the picture, nothing floats
 * or tilts, and there is no eyebrow above the H1.
 *
 * Widths: the words keep the bands' left edge (--be-hero-inset, the reading
 * box --be-band-max); only the arch reaches out, to --be-hero-max.
 *
 * SERVER COMPONENT. The colours come from the tr-g-* grounds in
 * components/trust/trust-styles.ts, which the page prints once.
 *
 * Phone: the arch carries data-phone-hide (app/globals.css leaves it out at
 * 760 pixels and narrower) and the picture's 1 pixel size hint sends a phone
 * the smallest copy.
 *
 * Motion: the words rise once on load. The arch holds the LCP picture, so it
 * never waits for an entrance. Both stop under prefers-reduced-motion and in
 * print.
 */

export type TrustGround = 'cream' | 'white' | 'blush' | 'leaftint' | 'apricot' | 'berry' | 'leaf';

export type TrustHeroArt =
    /** A lifted scene (public/images/berry/scenes) that fills the arch and loses its sides. */
    | { kind: 'scene'; src: string; alt: string; focus?: 'left' | 'center' | 'right' }
    /** A step drawing (public/images/berry/steps), shown whole, a little below the middle of the arch. */
    | { kind: 'drawing'; src: string; alt: string }
    /** A drawing of the icon family, on the arch's own mat. */
    | { kind: 'icon'; icon: ReactNode };

interface TrustHeroProps {
    /** The H1's id; the section is labelled by it. */
    id: string;
    heading: ReactNode;
    /** What stands under the H1: a meta line, the page's lede, actions. */
    children?: ReactNode;
    art: TrustHeroArt;
    arch: TrustGround;
    /** The arch on the left and the words on the right. */
    flip?: boolean;
    /** A route that gets the main column's 64 pixel top padding (components/MainContent.tsx) pulls up by it. */
    pulled?: boolean;
}

/* A square picture covers the four by five arch, so it is drawn at the
   arch's HEIGHT: 1.25 times --be-arch-w (300 to 480 pixels wide). Each hint
   is at or a little above that height; a phone, which never shows the arch,
   gets the smallest copy. */
const ART_SIZES = '(max-width: 760px) 1px, (max-width: 999px) 400px, (max-width: 1599px) 40vw, 640px';
const ART_QUALITY = 90;

/* Static CSS only: no template interpolation in style blocks. */
const HERO_CSS = `
.trh {
    background: #FFF8F2;
    color: #3A1626;
    padding: clamp(36px, 3.6vw, 64px) var(--be-band-gutter) clamp(48px, 4.6vw, 80px);
    overflow-x: clip;
}
.trh--pulled { margin-top: -64px; }
.trh-in {
    max-width: var(--be-hero-max);
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 40px clamp(40px, 5vw, 88px);
}
.trh-copy {
    flex: 1 1 560px;
    min-width: 0;
    box-sizing: border-box;
    padding-left: var(--be-hero-inset);
    display: flex;
    flex-direction: column;
    align-items: flex-start;
}
.trh-in--flip { flex-direction: row-reverse; }
.trh-in--flip .trh-copy { padding-left: 0; padding-right: var(--be-hero-inset); }
.trh-h1 {
    margin: 0;
    max-width: 13em;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: var(--be-hero-h1);
    line-height: 1.04;
    letter-spacing: -0.015em;
    color: #3A1626;
    text-wrap: balance;
}
.trh-h1 em { font-style: normal; color: #B8185F; }
.trh-meta {
    margin: clamp(18px, 1.6vw, 24px) 0 0;
    font-size: 15.5px;
    line-height: 1.6;
    color: #74505F;
}
.trh-lede {
    margin: clamp(20px, 1.8vw, 28px) 0 0;
    max-width: 600px;
    font-size: var(--be-hero-lede);
    line-height: 1.65;
    color: #4E3440;
}
.trh-lede strong { color: #3A1626; }
.trh-actions {
    margin-top: clamp(28px, 2.6vw, 40px);
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
}

/* ── The arch: the hero's one picture ──
   Four by five, a half circle on top and small corners below: half its
   width is two fifths of its height. */
.trh-arch {
    position: relative;
    overflow: hidden;
    flex: 0 0 auto;
    box-sizing: border-box;
    width: var(--be-arch-w);
    max-width: 100%;
    aspect-ratio: 4 / 5;
    border-radius: 50% 50% 30px 30px / 40% 40% 30px 30px;
}
.trh-scene { object-fit: cover; object-position: center bottom; }
.trh-scene--left { object-position: 30% bottom; }
.trh-scene--right { object-position: 62% bottom; }
/* A square drawing in an arch a quarter again as tall as it is wide: it sits
   a little below the middle, clear of the dome. */
.trh-drawing {
    object-fit: contain;
    object-position: center 68%;
    box-sizing: border-box;
    padding: 0 9% 10%;
}

@media (prefers-reduced-motion: no-preference) {
    .trh-copy > * { animation: trh-rise 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
    .trh-copy > :nth-child(2) { animation-delay: 0.08s; }
    .trh-copy > :nth-child(3) { animation-delay: 0.16s; }
    .trh-copy > :nth-child(n + 4) { animation-delay: 0.24s; }
}
@keyframes trh-rise {
    from { opacity: 0; transform: translateY(18px); }
}
@media (max-width: 1023px) {
    .trh-arch { margin: 0 auto; }
}
@media (max-width: 760px) {
    .trh { padding-top: 24px; }
    .trh-in { gap: 28px; }
    .trh-copy { flex-basis: 100%; }
    .trh-actions { width: 100%; }
    .trh-actions > * { flex: 1 1 100%; }
}
@media print {
    .trh-copy > * { animation: none !important; }
}
`;

export default function TrustHero({ id, heading, children, art, arch, flip = false, pulled = false }: TrustHeroProps) {
    return (
        <section className={pulled ? 'trh trh--pulled' : 'trh'} aria-labelledby={id}>
            <style>{HERO_CSS}</style>
            <div className={flip ? 'trh-in trh-in--flip' : 'trh-in'}>
                <div className="trh-copy">
                    <h1 id={id} className="trh-h1">
                        {heading}
                    </h1>
                    {children}
                </div>

                <div className={`trh-arch tr-g-${arch}`} data-phone-hide="">
                    {art.kind === 'icon' ? (
                        <span className="be-arch-emblem" aria-hidden="true">
                            {art.icon}
                        </span>
                    ) : (
                        <Image
                            src={art.src}
                            alt={art.alt}
                            fill
                            priority
                            sizes={ART_SIZES}
                            quality={ART_QUALITY}
                            className={
                                art.kind === 'drawing'
                                    ? 'trh-drawing'
                                    : art.focus && art.focus !== 'center'
                                      ? `trh-scene trh-scene--${art.focus}`
                                      : 'trh-scene'
                            }
                        />
                    )}
                </div>
            </div>
        </section>
    );
}
