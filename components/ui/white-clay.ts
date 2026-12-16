/**
 * The plain white clay card (owner, 2026-11-26, on the home page's featured
 * jobs and guide bundles: "we should use plain white clay cards"). A pure
 * white slab with a large radius on the plain page background
 * (--bg-primary), read as soft clay rather than as a tinted panel:
 *
 *  - a soft, wide drop shadow tucked under the card (negative spread), so it
 *    lifts from below without a grey halo filling the gaps between cards;
 *  - a tight contact shadow that keeps the edge crisp;
 *  - a hairline edge, lightest on top and darkest at the bottom, and a
 *    shaded lower lip inside the card: light from above, as on clay. A white
 *    inner highlight would draw nothing on a pure white fill, so the lit top
 *    is the lighter top edge instead.
 *
 * Every shade is the page ink (--text-primary-rgb) at a low alpha, never
 * black, so the shadows stay soft on the cream page.
 *
 * Put WHITE_CLAY_CLASS on the card and WHITE_CLAY_HOST_CLASS on the element
 * that wraps it (the job link, the bundle's list item): the host takes the
 * hover and stays put while the card lifts, so a pointer on the card's lower
 * edge never makes it flicker. Render WHITE_CLAY_CSS as
 * `<style href={WHITE_CLAY_STYLE_HREF} precedence="default">`; React hoists
 * it and keeps one copy however many sections use it. The lift and its
 * transition run only for a pointer that can hover and when the visitor has
 * not asked for reduced motion.
 */

/** Which card look a section draws: the tinted clay most pages use, or plain white clay. */
export type CardVariant = 'default' | 'white-clay';

export const WHITE_CLAY_CLASS = 'white-clay';
export const WHITE_CLAY_HOST_CLASS = 'white-clay-host';
export const WHITE_CLAY_STYLE_HREF = 'white-clay';

const INK = 'var(--text-primary-rgb)';

/** The lower lip, the same at rest and on hover. */
const LIP = `inset 0 -2px 4px rgba(${INK}, 0.05)`;

const REST_SHADOW = [
    `0 14px 32px -10px rgba(${INK}, 0.14)`,
    `0 2px 6px rgba(${INK}, 0.05)`,
    LIP,
].join(', ');

const HOVER_SHADOW = [
    `0 22px 40px -12px rgba(${INK}, 0.18)`,
    `0 4px 10px rgba(${INK}, 0.06)`,
    LIP,
].join(', ');

export const WHITE_CLAY_CSS = `
.${WHITE_CLAY_CLASS} {
  background: #FFFFFF;
  border: 1px solid rgba(${INK}, 0.06);
  border-top-color: rgba(${INK}, 0.03);
  border-bottom-color: rgba(${INK}, 0.09);
  border-radius: var(--radius-xl);
  box-shadow: ${REST_SHADOW};
}
@media (hover: hover) {
  .${WHITE_CLAY_HOST_CLASS}:hover > .${WHITE_CLAY_CLASS} { box-shadow: ${HOVER_SHADOW}; }
}
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .${WHITE_CLAY_CLASS} { transition: transform 0.25s ease, box-shadow 0.25s ease; }
  .${WHITE_CLAY_HOST_CLASS}:hover > .${WHITE_CLAY_CLASS} { transform: translateY(-3px); }
}
`;
