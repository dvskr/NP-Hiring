/**
 * app/compare/comparison-styles.ts: the static stylesheet of the three
 * /compare/<slug> pages (comparison-shared.tsx renders it in a <style>).
 * Plain CSS in one string, with no interpolation, so it never becomes a
 * dynamic style. The design and its motion are described at the top of
 * comparison-shared.tsx.
 */
export const COMPARE_CSS = `
.cmp-in { max-width: var(--be-band-max); margin: 0 auto; }
.cmp-h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(38px, 4.3vw, 66px);
    line-height: 1.02;
    letter-spacing: -0.02em;
    color: #3A1626;
    text-wrap: balance;
}
.cmp-h2 em { font-style: normal; color: #B8185F; }

/* Hero: cream, the heading beside a wall of drawings. */
.cmp-hero {
    background: #FFF8F2;
    padding: clamp(36px, 4.6vw, 76px) var(--be-band-gutter) clamp(52px, 5.6vw, 96px);
}
.cmp-hero__in {
    display: grid;
    grid-template-columns: minmax(0, 1.3fr) minmax(0, 0.7fr);
    gap: clamp(28px, 4vw, 72px);
    align-items: center;
}
.cmp-h1 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(44px, 5.4vw, 92px);
    line-height: 0.98;
    letter-spacing: -0.02em;
    color: #3A1626;
    text-wrap: balance;
}
.cmp-h1 em { font-style: normal; color: #B8185F; }
.cmp-checked {
    display: flex;
    align-items: center;
    gap: 14px;
    max-width: 640px;
    margin: clamp(22px, 2.4vw, 34px) 0 0;
    font-size: 17px;
    font-weight: 600;
    line-height: 1.5;
    color: #4E3440;
}
.cmp-checked .bi { flex: none; }
.cmp-wall {
    justify-self: end;
    width: min(100%, 460px);
    aspect-ratio: 1 / 1.05;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-template-rows: repeat(3, minmax(0, 1fr));
    gap: clamp(10px, 1.2vw, 16px);
}
.cmp-wall > span { display: grid; place-items: center; }
.cmp-wall .bi { height: auto; }
.cmp-wall__arch {
    grid-area: 1 / 1 / 4 / 3;
    overflow: hidden;
    background: #FFDCC6;
    border-radius: 50% 50% 30px 30px / 32% 32% 30px 30px;
    --bi-wash: #FFFFFF;
}
.cmp-wall__arch .bi { width: 66%; }
.cmp-wall__round {
    grid-area: 1 / 3 / 2 / 4;
    align-self: center;
    aspect-ratio: 1;
    border-radius: 50%;
    background: #FBE3EC;
    --bi-wash: #FFFFFF;
}
.cmp-wall__round .bi { width: 64%; }
.cmp-wall__leaf {
    grid-area: 2 / 3 / 3 / 4;
    border-radius: 100% 30px 30px 30px;
    background: #DCEFE3;
    --bi-wash: #FFFFFF;
}
.cmp-wall__leaf .bi { width: 60%; }
.cmp-wall__dot {
    grid-area: 3 / 3 / 4 / 4;
    place-self: center;
    width: 44%;
    aspect-ratio: 1;
    border-radius: 50%;
    background: #B8185F;
}

/* Intro: one editorial column under a drop cap. */
.cmp-intro { background: #FFFFFF; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.cmp-intro__in {
    display: grid;
    grid-template-columns: minmax(0, 0.42fr) minmax(0, 1fr);
    gap: clamp(28px, 5vw, 96px);
    align-items: start;
}
.cmp-intro__mat {
    display: grid;
    place-items: center;
    justify-self: end;
    width: clamp(150px, 15vw, 230px);
    aspect-ratio: 1;
    border-radius: 50%;
    background: #FBE3EC;
    --bi-wash: #FFFFFF;
}
.cmp-intro__mat .bi { width: 58%; height: auto; }
.cmp-intro__text { max-width: 780px; }
.cmp-intro__text p {
    margin: 0 0 1.1em;
    font-size: clamp(18px, 1.35vw, 21px);
    line-height: 1.7;
    color: #4E3440;
}
.cmp-intro__text p:last-child { margin-bottom: 0; }
.cmp-intro__text p:first-child { font-size: clamp(20px, 1.65vw, 25px); line-height: 1.6; color: #3A1626; }
.cmp-intro__text p:first-child::first-letter {
    float: left;
    margin: 0.04em 0.12em 0 0;
    font-family: var(--font-heading);
    font-size: 3.9em;
    line-height: 0.8;
    color: #B8185F;
}

/* What the competitor does well: ticks on a white sheet, on leaf tint. */
.cmp-well { background: #DCEFE3; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.cmp-well__in {
    display: grid;
    grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
    gap: clamp(28px, 4.6vw, 88px);
    align-items: start;
}
.cmp-well .cmp-h2 em { color: #23704E; }
.cmp-well__mat {
    display: grid;
    place-items: center;
    margin-top: clamp(24px, 3vw, 40px);
    width: clamp(132px, 12vw, 180px);
    aspect-ratio: 1;
    border-radius: 50% 50% 50% 12%;
    background: #FFFFFF;
    --bi-wash: #DCEFE3;
}
.cmp-well__mat .bi { width: 60%; height: auto; }
.cmp-checks {
    list-style: none;
    margin: 0;
    padding: clamp(6px, 1vw, 14px) clamp(20px, 2.6vw, 40px);
    background: #FFFFFF;
    border-radius: 34px;
    box-shadow: 0 16px 34px rgba(35, 112, 78, 0.10);
}
.cmp-checks li { display: flex; gap: 18px; align-items: flex-start; padding: clamp(18px, 1.8vw, 24px) 0; }
.cmp-checks li + li { border-top: 1px solid #EADBD3; }
.cmp-checks p { margin: 0; padding-top: 4px; font-size: 17px; line-height: 1.6; color: #3A1626; }
.cmp-tick { flex: none; width: 34px; height: 34px; }
.cmp-tick circle { fill: #23704E; }
.cmp-tick path { fill: none; stroke: #FFFFFF; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
.cmp-src {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: #B8185F;
    font-weight: 700;
    white-space: nowrap;
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 3px;
}
.cmp-src:hover { color: #9C134F; text-decoration-thickness: 2px; }
.cmp-src:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; border-radius: 4px; }

/* Side by side: a ruled sheet; on a phone each row is a short stack. */
.cmp-side { background: #FFF8F2; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.cmp-side__head {
    display: grid;
    grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
    gap: 18px clamp(28px, 4.6vw, 88px);
    align-items: end;
}
.cmp-side__note { margin: 0; max-width: 640px; font-size: 16.5px; line-height: 1.6; color: #4E3440; }
.cmp-sheet {
    margin-top: clamp(28px, 3vw, 44px);
    padding: clamp(8px, 1.4vw, 20px) clamp(12px, 2.2vw, 32px);
    background: #FFFFFF;
    border-radius: 34px;
    box-shadow: 0 16px 34px rgba(122, 62, 28, 0.08);
}
.cmp-sheet__scroll { overflow-x: auto; }
.cmp-table { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 16px; line-height: 1.55; }
.cmp-table thead th {
    padding: 18px 20px 16px;
    text-align: left;
    vertical-align: bottom;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(20px, 1.7vw, 26px);
    line-height: 1.15;
    color: #3A1626;
}
.cmp-table thead th:first-child {
    font-family: inherit;
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #6B4655;
}
.cmp-table thead .cmp-us { color: #B8185F; border-radius: 22px 22px 0 0; }
.cmp-table tbody th {
    width: 24%;
    padding: 20px;
    text-align: left;
    vertical-align: top;
    font-weight: 700;
    color: #3A1626;
}
.cmp-table tbody td { padding: 20px; vertical-align: top; color: #4E3440; }
.cmp-table tbody tr > * { border-top: 1px solid #EADBD3; }
.cmp-table .cmp-us { background: #FDF0F5; }
.cmp-table tbody tr:last-child .cmp-us { border-radius: 0 0 22px 22px; }

/* Where we differ: numbered stones on the one berry band. */
.cmp-diff { background: #B8185F; color: #FFF8F2; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.cmp-diff .cmp-h2 { color: #FFF8F2; max-width: 900px; }
.cmp-diff .cmp-h2 em { color: #FFDCC6; }
.cmp-diff__list {
    list-style: none;
    margin: clamp(30px, 3.4vw, 52px) 0 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 clamp(28px, 4.6vw, 88px);
}
.cmp-diff__list li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: clamp(16px, 2vw, 24px);
    align-items: start;
    padding: clamp(22px, 2.2vw, 32px) 0;
    border-top: 1px solid rgba(255, 248, 242, 0.34);
}
.cmp-stone {
    display: grid;
    place-items: center;
    width: 58px;
    height: 58px;
    border-radius: 50%;
    background: #FFF8F2;
    color: #B8185F;
    font-family: var(--font-heading);
    font-size: 28px;
    line-height: 1;
}
.cmp-diff__list h3 {
    margin: 8px 0 10px;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(24px, 2vw, 31px);
    line-height: 1.15;
    letter-spacing: -0.01em;
    color: #FFF8F2;
}
.cmp-diff__list p { margin: 0; font-size: 17px; line-height: 1.6; color: #FFF8F2; }
.cmp-live {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: #FFF8F2;
    font-weight: 700;
    white-space: nowrap;
    text-decoration: underline;
    text-decoration-thickness: 1.5px;
    text-underline-offset: 3px;
}
.cmp-live:hover { color: #FFDCC6; }
.cmp-live:focus-visible { outline: 3px solid #FFF8F2; outline-offset: 3px; border-radius: 4px; }

/* The two better choices: a staggered pair on apricot. */
.cmp-guide { background: #FFDCC6; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.cmp-guide__in {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: clamp(20px, 2.6vw, 40px);
    align-items: start;
}
.cmp-guide__col {
    padding: clamp(26px, 3vw, 46px);
    border-radius: 34px;
    background: #FFFFFF;
    box-shadow: 0 16px 34px rgba(122, 62, 28, 0.10);
}
.cmp-guide__col--us { margin-top: clamp(0px, 4.4vw, 72px); background: #FBE3EC; }
.cmp-guide__mat {
    display: grid;
    place-items: center;
    width: 88px;
    height: 88px;
    border-radius: 50%;
    background: #FFDCC6;
    --bi-wash: #FFFFFF;
}
.cmp-guide__col--us .cmp-guide__mat { background: #FFFFFF; --bi-wash: #FBE3EC; }
.cmp-guide__col h2 {
    margin: 22px 0 20px;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(27px, 2.4vw, 38px);
    line-height: 1.1;
    letter-spacing: -0.015em;
    color: #3A1626;
    text-wrap: balance;
}
.cmp-guide__col ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; }
.cmp-guide__col li { display: flex; gap: 12px; align-items: flex-start; font-size: 16.5px; line-height: 1.6; color: #4E3440; }
.cmp-guide__tick {
    flex: none;
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    margin-top: 1px;
    border-radius: 50%;
    background: #DCEFE3;
    color: #23704E;
}
.cmp-guide__col--us .cmp-guide__tick { background: #FFFFFF; }

/* How we verified this page: the pages as rows on white. */
.cmp-method { background: #FFFFFF; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.cmp-method__in {
    display: grid;
    grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
    gap: clamp(28px, 4.6vw, 88px);
    align-items: start;
}
.cmp-method__lede { margin: 22px 0 0; max-width: 600px; font-size: 17px; line-height: 1.65; color: #4E3440; }
.cmp-method__mat {
    display: grid;
    place-items: center;
    margin-top: 28px;
    width: 128px;
    aspect-ratio: 1;
    border-radius: 50% 50% 50% 12%;
    background: #DCEFE3;
    --bi-wash: #FFFFFF;
}
.cmp-method__mat .bi { width: 62%; height: auto; }
.cmp-pages { list-style: none; margin: 0; padding: 0; }
.cmp-pages li + li { border-top: 1px solid #EADBD3; }
.cmp-page {
    position: relative;
    isolation: isolate;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
    padding: 18px 16px;
    border-radius: 22px;
    color: #3A1626;
    font-size: 16.5px;
    font-weight: 700;
    line-height: 1.45;
    text-decoration: none;
}
.cmp-page::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    border-radius: inherit;
    background: #FBE3EC;
    clip-path: polygon(0 0, 0 0, -16% 100%, 0 100%);
    transition: clip-path 380ms cubic-bezier(0.22, 1, 0.36, 1);
}
.cmp-page:hover::before,
.cmp-page:focus-visible::before { clip-path: polygon(0 0, 116% 0, 100% 100%, 0 100%); }
.cmp-page:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }
.cmp-page__circle {
    display: grid;
    place-items: center;
    flex: none;
    width: 42px;
    height: 42px;
    border-radius: 50%;
    background: #FBE3EC;
    color: #B8185F;
    transition: background-color 0.2s ease, color 0.2s ease, transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}
.cmp-page:hover .cmp-page__circle,
.cmp-page:focus-visible .cmp-page__circle { background: #B8185F; color: #FFFFFF; transform: rotate(45deg); }
.cmp-fine { margin: 24px 0 0; font-size: 15.5px; line-height: 1.65; color: #4E3440; }
.cmp-fine + .cmp-fine { margin-top: 12px; }
.cmp-fine a { color: #B8185F; font-weight: 700; text-decoration: underline; text-underline-offset: 3px; overflow-wrap: anywhere; }
.cmp-fine a:hover { color: #9C134F; }
.cmp-fine a:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; border-radius: 4px; }

/* The closing call: blush, two buttons beside a small wall. */
.cmp-cta { background: #FBE3EC; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.cmp-cta__in {
    display: grid;
    grid-template-columns: minmax(0, 1.3fr) minmax(0, 0.7fr);
    gap: clamp(28px, 4vw, 72px);
    align-items: center;
}
.cmp-cta__row { display: flex; flex-wrap: wrap; gap: 14px; margin-top: clamp(26px, 2.8vw, 40px); }
.cmp-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 54px;
    padding: 0 28px;
    border-radius: 999px;
    background: #B8185F;
    color: #FFFFFF;
    font-size: 16.5px;
    font-weight: 700;
    text-decoration: none;
    box-shadow: 0 3px 0 #7E0F40, 0 12px 24px rgba(184, 24, 95, 0.16);
    transition: transform 0.15s ease, background-color 0.15s ease;
}
.cmp-btn:hover { background: #9C134F; transform: translateY(-2px); }
.cmp-btn:active { transform: translateY(2px); }
.cmp-btn:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; box-shadow: 0 3px 0 #7E0F40; }
.cmp-btn__arrow { display: inline-flex; transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1); }
.cmp-btn:hover .cmp-btn__arrow { transform: translateX(4px); }
.cmp-quiet {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 54px;
    padding: 0 26px;
    border-radius: 999px;
    background: #FFFFFF;
    border: 1px solid #EADBD3;
    color: #3A1626;
    font-size: 16.5px;
    font-weight: 700;
    text-decoration: none;
    transition: border-color 0.15s ease, color 0.15s ease, transform 0.15s ease;
}
.cmp-quiet:hover { border-color: #B8185F; color: #9C134F; transform: translateY(-2px); }
.cmp-quiet:active { transform: translateY(1px); }
.cmp-quiet:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
.cmp-cta__art {
    justify-self: end;
    width: min(100%, 340px);
    aspect-ratio: 1.2;
    display: grid;
    grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
    grid-template-rows: repeat(2, minmax(0, 1fr));
    gap: 14px;
}
.cmp-cta__art > span { display: grid; place-items: center; }
.cmp-cta__art .bi { height: auto; }
.cmp-cta__arch {
    grid-area: 1 / 1 / 3 / 2;
    background: #FFDCC6;
    border-radius: 50% 50% 26px 26px / 34% 34% 26px 26px;
    --bi-wash: #FFFFFF;
}
.cmp-cta__arch .bi { width: 70%; }
.cmp-cta__round { aspect-ratio: 1; align-self: center; border-radius: 50%; background: #FFFFFF; }
.cmp-cta__round .bi { width: 66%; }
.cmp-cta__leaf { border-radius: 100% 26px 26px 26px; background: #DCEFE3; --bi-wash: #FFFFFF; }
.cmp-cta__leaf .bi { width: 60%; }

/* Motion: screen only, never for reduced motion, and a waiting state only with script. */
@media screen and (prefers-reduced-motion: no-preference) {
    .cmp-wall__arch .bi { animation: cmp-arch-rise 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.1s both; }
    .cmp-wall__round, .cmp-wall__leaf, .cmp-wall__dot { animation: cmp-pop 0.62s cubic-bezier(0.2, 1.3, 0.4, 1) both; }
    .cmp-wall__round { animation-delay: 0.3s; }
    .cmp-wall__leaf { animation-delay: 0.42s; }
    .cmp-wall__dot { animation-delay: 0.54s; }
}
@keyframes cmp-arch-rise {
    from { opacity: 0; transform: translateY(34%); }
    to { opacity: 1; transform: none; }
}
@keyframes cmp-pop {
    from { opacity: 0; transform: translateY(12px) scale(0.6); }
    to { opacity: 1; transform: none; }
}
@media screen and (scripting: enabled) and (prefers-reduced-motion: no-preference) {
    .cmp-intro__in > * {
        opacity: 0;
        transform: translateY(26px);
        transition: opacity 520ms ease-out, transform 700ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .cmp-intro__in > :nth-child(2) { transition-delay: 120ms; }
    .cmp-intro__in.is-in > * { opacity: 1; transform: none; }

    .cmp-checks .cmp-tick circle {
        transform-box: fill-box;
        transform-origin: center;
        opacity: 0;
        transform: scale(0.4);
        transition: opacity 200ms ease calc(var(--i, 0) * 250ms),
            transform 420ms cubic-bezier(0.2, 1.3, 0.4, 1) calc(var(--i, 0) * 250ms);
    }
    .cmp-checks .cmp-tick path {
        stroke-dasharray: 1 2;
        stroke-dashoffset: 1.05;
        transition: stroke-dashoffset 420ms ease-out calc(var(--i, 0) * 250ms + 180ms);
    }
    .cmp-checks.is-in .cmp-tick circle { opacity: 1; transform: none; }
    .cmp-checks.is-in .cmp-tick path { stroke-dashoffset: 0; }

    .cmp-sheet .cmp-table tbody tr {
        opacity: 0;
        transform: translateY(14px);
        transition: opacity 360ms ease-out calc(var(--i, 0) * 70ms),
            transform 520ms cubic-bezier(0.22, 1, 0.36, 1) calc(var(--i, 0) * 70ms);
    }
    .cmp-sheet.is-in .cmp-table tbody tr { opacity: 1; transform: none; }

    .cmp-diff__list .cmp-stone {
        transform: scale(0);
        transition: transform 600ms cubic-bezier(0.2, 1.3, 0.4, 1) calc(var(--i, 0) * 150ms);
    }
    .cmp-diff__list li > div {
        opacity: 0;
        transform: translateX(-10px);
        transition: opacity 260ms ease-out calc(var(--i, 0) * 150ms + 140ms),
            transform 520ms cubic-bezier(0.22, 1, 0.36, 1) calc(var(--i, 0) * 150ms + 140ms);
    }
    .cmp-diff__list.is-in .cmp-stone,
    .cmp-diff__list.is-in li > div { opacity: 1; transform: none; }

    .cmp-guide__col {
        opacity: 0;
        transform: translateY(22px) scale(0.98);
        transition: opacity 520ms ease-out calc(var(--i, 0) * 90ms),
            transform 520ms cubic-bezier(0.22, 1, 0.36, 1) calc(var(--i, 0) * 90ms);
    }
    .cmp-guide__in.is-in .cmp-guide__col { opacity: 1; transform: none; }
}
@media (prefers-reduced-motion: reduce) {
    .cmp-page::before, .cmp-page__circle, .cmp-btn, .cmp-btn__arrow, .cmp-quiet, .cmp-src { transition: none; }
}

@media (max-width: 1023px) {
    .cmp-hero__in, .cmp-cta__in { grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.8fr); }
    .cmp-intro__in { grid-template-columns: minmax(0, 1fr); }
    .cmp-intro__mat { justify-self: start; width: 120px; }
    .cmp-well__in, .cmp-side__head, .cmp-method__in { grid-template-columns: minmax(0, 1fr); }
    .cmp-well__head, .cmp-method__head { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 24px; align-items: start; }
    .cmp-well__head .cmp-h2, .cmp-method__head .cmp-h2 { grid-column: 1; }
    .cmp-well__mat, .cmp-method__mat { grid-column: 2; grid-row: 1 / span 2; margin-top: 0; width: 112px; }
    .cmp-method__lede { grid-column: 1; }
    .cmp-diff__list { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 760px) {
    .cmp-hero__in, .cmp-cta__in, .cmp-guide__in { grid-template-columns: minmax(0, 1fr); }
    .cmp-well__mat, .cmp-method__mat { width: 84px; }
    .cmp-guide__col--us { margin-top: 0; }
    .cmp-checks { padding: 4px 18px; border-radius: 26px; }
    .cmp-stone { width: 46px; height: 46px; font-size: 22px; }
    .cmp-diff__list h3 { margin-top: 6px; }
    .cmp-btn, .cmp-quiet { width: 100%; }

    .cmp-sheet { padding: 6px 16px; border-radius: 26px; }
    .cmp-table.phone-stack tbody tr { padding: 18px 0; }
    .cmp-table.phone-stack tbody tr + tr { border-top: 1px solid #EADBD3; }
    .cmp-table.phone-stack tbody tr > * { border-top: 0; }
    .cmp-table.phone-stack tr > th:first-child {
        width: auto;
        font-family: var(--font-heading);
        font-weight: 400 !important;
        font-size: 21px;
        line-height: 1.2;
    }
    .cmp-table.phone-stack td {
        margin-top: 10px;
        padding: 12px 14px !important;
        border-radius: 16px;
    }
    .cmp-table.phone-stack td.cmp-us { background: #FBE3EC; }
    .cmp-table.phone-stack td:not(.cmp-us) { background: #FFF8F2; box-shadow: inset 0 0 0 1px #EADBD3; }
    .cmp-table.phone-stack tbody tr:last-child .cmp-us { border-radius: 16px; }
    .cmp-table.phone-stack td[data-label]::before {
        content: attr(data-label);
        display: block;
        margin-bottom: 4px;
        font-size: 12.5px;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #6B4655;
    }
    .cmp-table.phone-stack td.cmp-us[data-label]::before { color: #9C134F; }
}
`;
