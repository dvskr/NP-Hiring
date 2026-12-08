/**
 * app/companies/companies-styles.ts: the static stylesheet of the /companies
 * directory (page.tsx renders it in a <style>). Plain CSS in one string, with
 * no interpolation, so it never becomes a dynamic style.
 *
 * Grounds, top to bottom: a cream hero, a white editorial intro (page 1), the
 * leaf tint spotlight (page 1) and the blush A to Z index, so no two
 * neighbouring bands share a ground on page 1 or on a paged view.
 *
 * The clay CompanyCard keeps its own inline look and its hover rule in
 * page.tsx; this sheet only places it (each card sits in a list item).
 *
 * Motion (the owner's Motion Library, ported): the hero chips and shapes pop
 * in on load (hero-chips-row); the intro rises in (page-rise-in); the
 * spotlight cards arrive in turn (jobs-rows-arrive); the letter stones pop
 * along the row (steps-stones-pop); each letter and its cards rise as the
 * group comes into view (page-stagger); the button's arrow leans forward
 * (buttons-arrow-nudge). Screen only, never for reduced motion, and a
 * waiting state only with script. The hero picture never animates.
 */
export const COMPANIES_CSS = `
.cdx-in { max-width: var(--be-band-max); margin: 0 auto; }
.cdx-h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(38px, 4.3vw, 66px);
    line-height: 1.02;
    letter-spacing: -0.02em;
    color: #3A1626;
    text-wrap: balance;
}
.cdx-h2 em { font-style: normal; color: #B8185F; }

/* Hero: cream, the words left, the hospital scene in a leaf tint arch. */
.cdx-hero {
    background: #FFF8F2;
    padding: clamp(36px, 4.6vw, 76px) var(--be-band-gutter) clamp(52px, 5.6vw, 96px);
}
.cdx-hero__in {
    display: grid;
    grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
    gap: clamp(28px, 4vw, 72px);
    align-items: center;
}
.cdx-h1 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(46px, 6vw, 104px);
    line-height: 0.96;
    letter-spacing: -0.025em;
    color: #3A1626;
    text-wrap: balance;
}
.cdx-lede {
    margin: clamp(20px, 2.2vw, 30px) 0 0;
    max-width: 620px;
    font-size: clamp(18px, 1.4vw, 21px);
    line-height: 1.6;
    color: #4E3440;
}
.cdx-chips ul {
    list-style: none;
    margin: clamp(26px, 2.8vw, 40px) 0 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
}
.cdx-chip {
    display: inline-flex;
    align-items: center;
    gap: 12px;
    min-height: 56px;
    padding: 7px 22px 7px 8px;
    border-radius: 999px;
    background: #FFFFFF;
    box-shadow: inset 0 0 0 1px #EADBD3;
    color: #3A1626;
    font-size: 16px;
    font-weight: 700;
    line-height: 1.3;
    text-decoration: none;
    transition: color 0.2s ease, box-shadow 0.2s ease;
}
.cdx-chip .bi { width: 40px; height: 40px; }
.cdx-chip:hover { color: #9C134F; box-shadow: inset 0 0 0 1px #B8185F; }
.cdx-chip:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
.cdx-wall {
    justify-self: end;
    width: min(100%, 560px);
    display: grid;
    grid-template-columns: minmax(0, 1fr) clamp(70px, 8vw, 116px);
    gap: clamp(10px, 1.2vw, 16px);
    align-items: end;
}
.cdx-wall__mat {
    position: relative;
    aspect-ratio: 4 / 5;
    border-radius: 50% 50% 34px 34px / 40% 40% 34px 34px;
    background: #DCEFE3;
    overflow: hidden;
}
.cdx-wall__arch { position: absolute; inset: 8% 4% 2%; }
.cdx-wall__arch img { object-fit: contain; object-position: center bottom; }
.cdx-wall__side { display: grid; gap: clamp(10px, 1.2vw, 16px); }
.cdx-wall__side > span { display: grid; place-items: center; aspect-ratio: 1; --bi-wash: #FFFFFF; }
.cdx-wall__side .bi { width: 66%; height: auto; }
.cdx-wall__apricot { border-radius: 50%; background: #FFDCC6; }
.cdx-wall__blush { border-radius: 26px 100% 26px 26px; background: #FBE3EC; }
.cdx-wall__dot { width: 52%; justify-self: center; border-radius: 50%; background: #B8185F; }

/* Intro: white, an icon arch beside an editorial column with a drop cap. */
.cdx-intro { background: #FFFFFF; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.cdx-intro__in {
    display: grid;
    grid-template-columns: minmax(0, 0.42fr) minmax(0, 1fr);
    gap: clamp(28px, 5vw, 96px);
    align-items: start;
}
.cdx-intro__mat {
    display: grid;
    place-items: center;
    width: 100%;
    max-width: 320px;
    aspect-ratio: 4 / 5;
    border-radius: 50% 50% 30px 30px / 40% 40% 30px 30px;
    background: #FBE3EC;
    --bi-wash: #FFFFFF;
}
.cdx-intro__mat .bi { width: 50%; height: auto; }
.cdx-intro__text { max-width: 760px; font-size: clamp(17px, 1.25vw, 19px); line-height: 1.75; color: #3A1626; }
.cdx-intro__text p { margin: 0 0 18px; }
.cdx-intro__text p:last-child { margin-bottom: 0; }
.cdx-intro__text strong { font-weight: 700; color: #3A1626; }
.cdx-intro__text > p:first-child::first-letter {
    float: left;
    margin: 8px 14px 0 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: 92px;
    line-height: 0.76;
    color: #B8185F;
}

/* Spotlight: leaf tint, the heading and an icon stage beside the cards. */
.cdx-spot { background: #DCEFE3; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.cdx-spot .cdx-h2 em { color: #23704E; }
.cdx-spot__in {
    display: grid;
    grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
    gap: clamp(28px, 4.6vw, 88px);
    align-items: start;
}
.cdx-spot__stage {
    margin-top: clamp(28px, 3vw, 48px);
    max-width: 420px;
    display: grid;
    grid-template-columns: minmax(0, 1fr) clamp(70px, 8vw, 110px);
    gap: 14px;
    align-items: end;
}
.cdx-spot__round {
    grid-row: 1 / 3;
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    border-radius: 50%;
    background: #FFFFFF;
}
.cdx-spot__round .bi { width: 50%; height: auto; }
.cdx-spot__apricot {
    display: grid;
    place-items: center;
    aspect-ratio: 1;
    border-radius: 100% 26px 26px 26px;
    background: #FFDCC6;
    --bi-wash: #FFFFFF;
}
.cdx-spot__apricot .bi { width: 66%; height: auto; }
.cdx-spot__dot { width: 52%; aspect-ratio: 1; justify-self: center; border-radius: 50%; background: #B8185F; }
/* Columns at least 340 px wide (never wider than the list), so a clay card
   has room for its name: at 280 px the names ended in an ellipsis after a
   word or two (1024, 768). Each card fills its list item, so the cards of a
   row share one height whether or not one carries the Claimed chip. */
.cdx-cards {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(340px, 100%), 1fr));
    gap: 16px;
}
.cdx-cards > li { min-width: 0; }
.cdx-cards > li > a { display: block; height: 100%; }
.cdx-cards > li > a > .company-card { height: 100%; }
.cdx-cards--spot { grid-template-columns: repeat(2, minmax(0, 1fr)); }

/* A to Z: blush, the letter stones, then each letter large beside its cards. */
.cdx-az { background: #FBE3EC; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.cdx-az__head {
    display: grid;
    grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
    gap: 22px clamp(28px, 4.6vw, 88px);
    align-items: end;
}
.cdx-letters { display: flex; flex-wrap: wrap; gap: 8px; }
.cdx-letters > * {
    display: inline-grid;
    place-items: center;
    min-width: 44px;
    height: 44px;
    padding: 0 12px;
    border-radius: 999px;
    font-size: 16px;
    font-weight: 700;
    line-height: 1;
}
.cdx-letters .letter-jump {
    background: #FFFFFF;
    color: #9C134F;
    text-decoration: none;
    box-shadow: inset 0 0 0 1px #F3C6D7;
    transition: background-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
}
.cdx-letters .letter-jump:hover, .cdx-letters .letter-jump:focus-visible { background: #B8185F; color: #FFFFFF; box-shadow: none; }
.cdx-letters .letter-jump:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
.cdx-letters__off { color: rgba(58, 22, 38, 0.4); }
.cdx-groups { margin-top: clamp(36px, 4vw, 60px); }
.cdx-group {
    display: grid;
    grid-template-columns: clamp(88px, 9vw, 140px) minmax(0, 1fr);
    gap: clamp(18px, 3vw, 48px);
    padding: clamp(26px, 2.8vw, 40px) 0;
    border-top: 1px solid rgba(58, 22, 38, 0.14);
}
.cdx-group:last-child { border-bottom: 1px solid rgba(58, 22, 38, 0.14); }
.cdx-letter {
    margin: 0;
    scroll-margin-top: 120px;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(64px, 7vw, 120px);
    line-height: 0.9;
    color: #B8185F;
}
.cdx-letter--word { font-size: clamp(30px, 2.8vw, 44px); line-height: 1; }
.cdx-letter span {
    display: block;
    margin-top: 12px;
    font-family: var(--font-geist-sans), sans-serif;
    font-size: 14px;
    font-weight: 700;
    line-height: 1.3;
    letter-spacing: 0;
    color: #6B4655;
}

/* The close of the index: a white panel with the pager and the button. With
   one page there is no pager, and the button stands on the blush alone
   rather than in a wide empty panel. */
.cdx-close {
    margin-top: clamp(36px, 4vw, 60px);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 20px 32px;
    padding: clamp(18px, 2.2vw, 28px);
    border-radius: 34px;
    background: #FFFFFF;
}
.cdx-close--solo { padding: 0; background: none; }
.cdx-pager { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.cdx-pager .pager-link, .cdx-pager__off {
    display: inline-flex;
    align-items: center;
    min-height: 48px;
    padding: 0 20px;
    border-radius: 999px;
    font-size: 15px;
    font-weight: 700;
    text-decoration: none;
}
.cdx-pager .pager-link {
    color: #9C134F;
    background: #FFFFFF;
    box-shadow: inset 0 0 0 1px #EADBD3;
    transition: background-color 0.2s ease, box-shadow 0.2s ease;
}
.cdx-pager .pager-link:hover { background: #FBE3EC; box-shadow: inset 0 0 0 1px #B8185F; }
.cdx-pager .pager-link:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
.cdx-pager__off { color: rgba(58, 22, 38, 0.4); box-shadow: inset 0 0 0 1px #F3E7EC; }
.cdx-pager__at { font-size: 15px; font-weight: 700; color: #4E3440; }
.cdx-go {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
    min-height: 56px;
    padding: 0 10px 0 28px;
    border-radius: 999px;
    background: #B8185F;
    color: #FFFFFF;
    font-size: 16.5px;
    font-weight: 700;
    text-decoration: none;
    box-shadow: 0 3px 0 #7E0F40, 0 12px 24px rgba(184, 24, 95, 0.16);
    transition: transform 0.15s ease, background-color 0.15s ease;
}
.cdx-go:hover { background: #9C134F; transform: translateY(-2px); }
.cdx-go:active { transform: translateY(2px); }
.cdx-go:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; box-shadow: 0 3px 0 #7E0F40; }
.cdx-go__arrow {
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.18);
    transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}
.cdx-go:hover .cdx-go__arrow { transform: translateX(4px); }

/* Motion: screen only, never for reduced motion, and a waiting state only with script. */
@media screen and (prefers-reduced-motion: no-preference) {
    .cdx-wall__side > span, .cdx-chips li { animation: cdx-pop 0.62s cubic-bezier(0.2, 1.3, 0.4, 1) both; }
    .cdx-wall__apricot { animation-delay: 0.15s; }
    .cdx-wall__blush { animation-delay: 0.27s; }
    .cdx-wall__dot { animation-delay: 0.39s; }
    .cdx-chips li { animation-delay: calc(0.3s + var(--i, 0) * 90ms); }
}
@keyframes cdx-pop {
    from { opacity: 0; transform: translateY(12px) scale(0.6); }
    to { opacity: 1; transform: none; }
}
@media screen and (scripting: enabled) and (prefers-reduced-motion: no-preference) {
    .cdx-intro__mat { opacity: 0; transform: scale(0.9); transition: opacity 500ms ease-out, transform 700ms cubic-bezier(0.22, 1, 0.36, 1); }
    .cdx-intro__text {
        opacity: 0;
        transform: translateY(26px);
        transition: opacity 520ms ease-out 120ms, transform 700ms cubic-bezier(0.22, 1, 0.36, 1) 120ms;
    }
    .cdx-intro__in.is-in .cdx-intro__mat, .cdx-intro__in.is-in .cdx-intro__text { opacity: 1; transform: none; }

    .cdx-cards--spot > li {
        opacity: 0;
        transform: translateY(18px);
        transition: opacity 420ms ease-out calc(var(--i, 0) * 60ms),
            transform 560ms cubic-bezier(0.22, 1, 0.36, 1) calc(var(--i, 0) * 60ms);
    }
    .cdx-cards--spot.is-in > li { opacity: 1; transform: none; }

    .cdx-letters > * { opacity: 0; }
    .cdx-az__head.is-in .cdx-letters > * {
        animation: cdx-pop 0.46s cubic-bezier(0.2, 1.3, 0.4, 1) both;
        animation-delay: calc(var(--i, 0) * 18ms);
    }

    .cdx-group .cdx-letter, .cdx-group .cdx-cards > li {
        opacity: 0;
        transform: translateY(16px);
        transition: opacity 420ms ease-out, transform 560ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .cdx-group .cdx-cards > li { transition-delay: calc(min(var(--i, 0), 8) * 50ms + 80ms); }
    .cdx-group.is-in .cdx-letter, .cdx-group.is-in .cdx-cards > li { opacity: 1; transform: none; }
}
@media (prefers-reduced-motion: reduce) {
    .cdx-chip, .cdx-letters .letter-jump, .cdx-pager .pager-link, .cdx-go, .cdx-go__arrow { transition: none; }
}

/* Below 1280 px the spotlight stacks, its cards under the heading across
   the full width: two columns beside the heading cut every name (1024). */
@media (max-width: 1279px) {
    .cdx-spot__in { grid-template-columns: minmax(0, 1fr); }
    .cdx-spot__stage { display: none; }
    .cdx-cards--spot { grid-template-columns: repeat(auto-fill, minmax(min(340px, 100%), 1fr)); }
}
/* Below 1024 px each big letter sits over its cards, its count beside it,
   so the cards take the full width (768 cut their names beside it). */
@media (max-width: 1023px) {
    .cdx-hero__in { grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.8fr); }
    .cdx-intro__in { grid-template-columns: minmax(0, 0.34fr) minmax(0, 1fr); }
    .cdx-az__head { grid-template-columns: minmax(0, 1fr); }
    .cdx-group { grid-template-columns: minmax(0, 1fr); gap: 14px; }
    .cdx-letter { display: flex; align-items: baseline; gap: 14px; font-size: 56px; }
    .cdx-letter--word { font-size: 34px; }
    .cdx-letter span { margin-top: 0; }
}
/* From 761 to 1023 px the 27 stones fit two rows with a 6 px gap; at 8 px,
   768 sent Z alone to a third row. */
@media (min-width: 761px) and (max-width: 1023px) {
    .cdx-letters { gap: 6px; }
}
@media (max-width: 760px) {
    .cdx-hero__in, .cdx-intro__in { grid-template-columns: minmax(0, 1fr); }
    .cdx-chips li, .cdx-chip { width: 100%; }
    .cdx-close { flex-direction: column; align-items: stretch; border-radius: 26px; }
    .cdx-pager { justify-content: space-between; }
    .cdx-go { width: 100%; }
}
`;
