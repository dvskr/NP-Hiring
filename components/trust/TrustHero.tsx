import Image from 'next/image';
import type { ReactNode } from 'react';

/**
 * The page hero of the trust pages (/contact, /testimonials, /press,
 * /editorial-policy, /ai-apps), after the home hero
 * (components/HomepageHero.tsx): the words on the left, a wall of palette
 * shapes on the right. The wall is a three by three grid: one tall arch that
 * holds the page's own picture (a lifted scene, a step drawing, or a large
 * drawing of the icon family on its mat), a round window with a smaller
 * drawing, a dot and a leaf petal. Nothing is laid over the picture, nothing
 * floats or tilts, and there is no eyebrow above the H1.
 *
 * SERVER COMPONENT. The colours come from the tr-g-* grounds in
 * components/trust/trust-styles.ts, which the page prints once.
 *
 * Phone: the wall carries data-phone-hide (app/globals.css leaves it out at
 * 760 pixels and narrower) and the picture's 1 pixel size hint sends a phone
 * the smallest copy. Wide screens get the size the arch is drawn at.
 *
 * Motion: the words rise once on load and the three small shapes pop in a
 * beat after them (motion library hero-chips-row). The arch holds the LCP
 * picture, so it never waits for an entrance. Both stop under
 * prefers-reduced-motion and in print.
 */

export type TrustGround = 'cream' | 'white' | 'blush' | 'leaftint' | 'apricot' | 'berry' | 'leaf';

export type TrustHeroArt =
    /** A lifted scene (public/images/berry/scenes) that fills the arch and loses its sides. */
    | { kind: 'scene'; src: string; alt: string; focus?: 'left' | 'center' | 'right' }
    /** A step drawing (public/images/berry/steps), shown whole, a little below the middle of the arch. */
    | { kind: 'drawing'; src: string; alt: string }
    /** A large drawing of the icon family, on the arch's own mat. */
    | { kind: 'icon'; icon: ReactNode };

interface TrustHeroProps {
    /** The H1's id; the section is labelled by it. */
    id: string;
    heading: ReactNode;
    /** What stands under the H1: a meta line, the page's lede, actions. */
    children?: ReactNode;
    art: TrustHeroArt;
    arch: TrustGround;
    round: { ground: TrustGround; icon: ReactNode };
    dot: TrustGround;
    petal: TrustGround;
    /** The arch on the right and the small shapes on the left. */
    flip?: boolean;
    /** A route that gets the main column's 64 pixel top padding (components/MainContent.tsx) pulls up by it. */
    pulled?: boolean;
}

/* The arch is two thirds of the wall wide and the wall's full height, and a
   square picture fills its height, so the picture is drawn as wide as the
   wall: 640 pixels at most, 560 on a tablet. */
const ART_SIZES = '(max-width: 760px) 1px, (max-width: 1023px) 560px, 640px';

/* Static CSS only: no template interpolation in style blocks. */
const HERO_CSS = `
.trh {
    background: #FFF8F2;
    color: #3A1626;
    padding: clamp(28px, 2.8vw, 48px) var(--be-band-gutter) clamp(44px, 4.4vw, 76px);
    overflow-x: clip;
}
.trh--pulled { margin-top: -64px; }
.trh-in {
    max-width: var(--be-band-max);
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 40px 56px;
}
.trh-copy {
    flex: 1.25 1 520px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
}
.trh-h1 {
    margin: 0;
    max-width: 10em;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(50px, 6.2vw, 108px);
    line-height: 0.98;
    letter-spacing: -0.02em;
    color: #3A1626;
    text-wrap: balance;
}
.trh-h1 em { font-style: normal; color: #B8185F; }
.trh-meta {
    margin: clamp(18px, 1.6vw, 26px) 0 0;
    font-size: 15.5px;
    line-height: 1.6;
    color: #74505F;
}
.trh-lede {
    margin: clamp(18px, 1.6vw, 26px) 0 0;
    max-width: 620px;
    font-size: clamp(16.5px, 1.2vw, 19px);
    line-height: 1.62;
    color: #4E3440;
}
.trh-lede strong { color: #3A1626; }
.trh-actions {
    margin-top: clamp(24px, 2.4vw, 36px);
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
}

/* ── The wall ── */
.trh-wall {
    flex: 1 1 400px;
    min-width: 0;
    max-width: 640px;
    aspect-ratio: 1 / 1;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-template-rows: repeat(3, minmax(0, 1fr));
    gap: clamp(10px, 1vw, 16px);
}
.trh-t { position: relative; overflow: hidden; }
/* A half circle on top, small corners below: half the arch's width is a
   third of its height, as on the home hero. */
.trh-arch {
    grid-area: 1 / 1 / 4 / 3;
    border-radius: 50% 50% 30px 30px / 32.9% 32.9% 30px 30px;
}
.trh-scene { object-fit: cover; object-position: center bottom; }
.trh-scene--left { object-position: 30% bottom; }
.trh-scene--right { object-position: 62% bottom; }
/* A square drawing in an arch half again as tall as it is wide. Set at the
   foot it left the dome empty, two fifths of the arch; at 70% it sits a
   little below the middle, where the large icon sits on /editorial-policy
   and the step drawings sit in the home page's arches. */
.trh-drawing {
    object-fit: contain;
    object-position: center 70%;
    box-sizing: border-box;
    padding: 0 7% 9%;
}
.trh-bigicon {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding-top: 12%;
}
.trh-bigicon svg { width: 66%; height: auto; aspect-ratio: 1 / 1; }
.trh-round {
    grid-area: 1 / 3 / 2 / 4;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
}
.trh-round svg { width: 60%; height: auto; aspect-ratio: 1 / 1; }
.trh-dot { grid-area: 2 / 3 / 3 / 4; border-radius: 50%; }
.trh-petal { grid-area: 3 / 3 / 4 / 4; border-radius: 100% 30px 30px 30px; }
.trh-wall--flip .trh-arch { grid-area: 1 / 2 / 4 / 4; }
.trh-wall--flip .trh-round { grid-area: 1 / 1 / 2 / 2; }
.trh-wall--flip .trh-dot { grid-area: 2 / 1 / 3 / 2; }
.trh-wall--flip .trh-petal { grid-area: 3 / 1 / 4 / 2; border-radius: 30px 100% 30px 30px; }

@media (prefers-reduced-motion: no-preference) {
    .trh-copy > * { animation: trh-rise 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
    .trh-copy > :nth-child(2) { animation-delay: 0.08s; }
    .trh-copy > :nth-child(3) { animation-delay: 0.16s; }
    .trh-copy > :nth-child(n + 4) { animation-delay: 0.24s; }
    .trh-round, .trh-dot, .trh-petal { animation: trh-pop 0.62s cubic-bezier(0.2, 1.3, 0.4, 1) both; }
    .trh-round { animation-delay: 0.22s; }
    .trh-dot { animation-delay: 0.34s; }
    .trh-petal { animation-delay: 0.46s; }
}
@keyframes trh-rise {
    from { opacity: 0; transform: translateY(18px); }
}
@keyframes trh-pop {
    from { opacity: 0; transform: scale(0.72); }
}
/* From 1024 to 1099 the words and the wall (520 + 56 + 400) do not fit
   beside each other, least of all beside a desktop scrollbar, so the wall
   dropped under the words. A narrower start for the words keeps the two side
   by side; wider screens keep the 520. */
@media (max-width: 1099px) {
    .trh-copy { flex-basis: 440px; }
}
@media (max-width: 1023px) {
    .trh-wall { flex-basis: 100%; max-width: 560px; margin: 0 auto; }
}
@media (max-width: 760px) {
    .trh { padding-top: 24px; }
    .trh-in { gap: 28px; }
    .trh-copy { flex-basis: 100%; }
    .trh-actions { width: 100%; }
    .trh-actions > * { flex: 1 1 100%; }
}
@media print {
    .trh-copy > *, .trh-round, .trh-dot, .trh-petal { animation: none !important; }
}
`;

export default function TrustHero({ id, heading, children, art, arch, round, dot, petal, flip = false, pulled = false }: TrustHeroProps) {
    return (
        <section className={pulled ? 'trh trh--pulled' : 'trh'} aria-labelledby={id}>
            <style>{HERO_CSS}</style>
            <div className="trh-in">
                <div className="trh-copy">
                    <h1 id={id} className="trh-h1">
                        {heading}
                    </h1>
                    {children}
                </div>

                <div className={flip ? 'trh-wall trh-wall--flip' : 'trh-wall'} data-phone-hide="">
                    <div className={`trh-t trh-arch tr-g-${arch}`}>
                        {art.kind === 'icon' ? (
                            <div className="trh-bigicon" aria-hidden="true">
                                {art.icon}
                            </div>
                        ) : (
                            <Image
                                src={art.src}
                                alt={art.alt}
                                fill
                                priority
                                sizes={ART_SIZES}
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
                    <div className={`trh-t trh-round tr-g-${round.ground}`} aria-hidden="true">
                        {round.icon}
                    </div>
                    <div className={`trh-t trh-dot tr-g-${dot}`} aria-hidden="true" />
                    <div className={`trh-t trh-petal tr-g-${petal}`} aria-hidden="true" />
                </div>
            </div>
        </section>
    );
}
