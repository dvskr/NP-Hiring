/**
 * Berry Editorial stylesheet for the long-read resource pages (2026-12-08):
 * the seven guides drawn by what-is-a-nurse-practitioner/guide-view.tsx and
 * the 1099 vs W-2, full practice authority and private practice guides.
 * Not a route file. Printed once per page with <style>{READ_CSS}</style>.
 *
 * The parts, in page order:
 *   - .rl-hero: cream. The crumb trail, the H1, the quick answer and the
 *     byline on the left; a wall of palette shapes on the right (an arch
 *     holding the page's scene or drawing, a round window, a berry dot and a
 *     leaf petal), as on the home hero. Nothing is laid over a picture.
 *   - .rl-band: one band box for every band (the home's padding and inner
 *     width), each on its own ground: cream, white, blush, leaf tint, apricot,
 *     and one berry band at the foot.
 *   - .rl-sec: a guide section. A side rail with the section's number (a CSS
 *     counter, so no digit sits in the page text) and its drawing, the
 *     heading and a reading column beside it.
 *   - Blocks: ticked lists (a berry mark for a caution), a numbered route of
 *     stones, ruled terms, large figures, tables in a white box, tiles,
 *     pills, a two panel split, tier panels (the lead one wide), a numbered
 *     look-for grid and a white sheet for a long list.
 *   - .rl-faq (questions that open onto a white card), .rl-sources (a ruled,
 *     numbered list), .rl-related (rows with an arrow in a circle) and
 *     .rl-cta (the berry band).
 *
 * Motion (Motion Library, ported to NP's colours, scroll driven so the pages
 * need no script): hero shapes pop in after the words (the home hero's
 * entrance); section headings rise as they enter (page-rise-in); ticks fill
 * and draw line by line (band-checklist); route stones pop in order
 * (steps-stones-pop). All of it only under prefers-reduced-motion:
 * no-preference, and only where animation-timeline: view() is supported, so
 * every other reader, and print, gets the finished page.
 *
 * Contrast: ink #3A1626 and #4E3440 are above 9:1 on every light ground;
 * #6B4655 is 6.6:1 on blush and 8.0:1 on white; berry #B8185F is 5.2:1 on
 * blush, 5.25:1 on leaf tint, 4.9:1 on apricot and 6.3:1 on white. On the
 * berry band cream #FFF8F2 is 6.0:1 and plum on the cream pill 13:1.
 *
 * Static CSS only: no template interpolation in a style block (styled-jsx
 * dynamic styles deadlock Turbopack).
 */
export const READ_CSS = `
.rl-page { counter-reset: rl-sec; background: #FFF8F2; }
.rl-band { padding: var(--be-band-pad-y) var(--be-band-gutter); }
.rl-in { max-width: var(--be-band-max); margin: 0 auto; }
.rl-g-cream { background: #FFF8F2; }
.rl-g-white { background: #FFFFFF; }
.rl-g-blush { background: #FBE3EC; }
.rl-g-leaf { background: #DCEFE3; }
.rl-g-apricot { background: #FFDCC6; }
/* A reading page ends on a band (the related guides or the berry CTA), and
   that band meets the footer: the footer comes 48px up over it
   (components/Footer.tsx reads the pull) and the band grows 48px to keep its
   words clear, so the footer's round top corners sit on the band's colour,
   not on a cream notch. Screen only: print sets every band compact (the
   print block at the end). */
@media screen {
    :root:has(.rl-page > .rl-band:last-child) { --site-footer-pull: -48px; }
    .rl-page > .rl-band:last-child { padding-bottom: calc(var(--be-band-pad-y) + 48px); }
}

/* ── Hero ── */
.rl-hero {
    background: #FFF8F2;
    color: #3A1626;
    padding: clamp(28px, 3.2vw, 56px) var(--be-band-gutter) clamp(52px, 5.4vw, 92px);
    overflow-x: clip;
}
.rl-hero-in {
    max-width: var(--be-band-max);
    margin: 0 auto;
    display: grid;
    grid-template-columns: minmax(0, 1.25fr) minmax(0, 0.75fr);
    align-items: center;
    gap: 40px clamp(36px, 5vw, 88px);
}
.rl-hero-words { min-width: 0; }
.rl-crumbs ol {
    list-style: none;
    margin: 0 0 clamp(18px, 2vw, 30px);
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 10px;
    font-size: 14.5px;
    font-weight: 600;
    color: #6B4655;
}
.rl-crumbs a { color: #6B4655; text-decoration: none; border-radius: 6px; }
.rl-crumbs a:hover { color: #B8185F; text-decoration: underline; text-underline-offset: 4px; }
.rl-crumbs a:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
.rl-crumbs [aria-current] { color: #3A1626; }
.rl-h1 {
    margin: 0;
    max-width: 15em;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(42px, 5vw, 84px);
    line-height: 1.01;
    letter-spacing: -0.02em;
    color: #3A1626;
    text-wrap: balance;
}
.rl-h1 em { font-style: normal; color: #B8185F; }
.rl-answer {
    margin: clamp(20px, 2vw, 30px) 0 0;
    max-width: 62ch;
    font-size: clamp(17.5px, 1.3vw, 20.5px);
    line-height: 1.62;
    color: #4E3440;
}
.rl-answer strong { color: #3A1626; }
.rl-updated {
    margin: 22px 0 0;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 34px;
    padding: 0 14px;
    border-radius: 999px;
    background: #FBE3EC;
    font-size: 14px;
    font-weight: 700;
    color: #3A1626;
}
/* The shared byline sets its colour inline; on cream it reads in the page's muted plum. */
.rl-byline > p { color: #6B4655 !important; font-size: 14px !important; }
.rl-byline strong { color: #3A1626 !important; }
.rl-hero-actions { margin-top: 26px; display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; }

/* The wall: a square of palette shapes. The arch is 64% wide and 80% tall,
   a 4:5 doorway, so its half circle is 50% of its width over 40% of its
   height. */
.rl-wall {
    position: relative;
    width: 100%;
    max-width: 560px;
    justify-self: end;
    aspect-ratio: 1 / 1;
}
.rl-wall > * { position: absolute; overflow: hidden; }
.rl-arch {
    left: 0;
    bottom: 0;
    width: 64%;
    height: 80%;
    border-radius: 50% 50% 30px 30px / 40% 40% 30px 30px;
    background: #FFDCC6;
}
.rl-arch img { object-fit: contain; object-position: center bottom; box-sizing: border-box; padding: 16% 2% 3%; }
.rl-round {
    right: 0;
    top: 0;
    width: 32%;
    aspect-ratio: 1 / 1;
    border-radius: 50%;
    background: #FBE3EC;
}
.rl-dot {
    right: 9%;
    top: 41%;
    width: 13%;
    aspect-ratio: 1 / 1;
    border-radius: 50%;
    background: #B8185F;
}
.rl-leaf {
    right: 0;
    bottom: 0;
    width: 30%;
    aspect-ratio: 1 / 1;
    border-radius: 100% 30px 30px 30px;
    background: #23704E;
}
.rl-mat { display: flex; align-items: center; justify-content: center; --bi-wash: #FFFFFF; }
/* Drawings stay inside the 40 to 120px they are made for. */
.rl-mat svg { width: min(60%, 120px); height: auto; aspect-ratio: 1 / 1; }
.rl-plate {
    width: 64%;
    aspect-ratio: 1 / 1;
    margin-top: 16%;
    border-radius: 50%;
    background: #FFFFFF;
    box-shadow: 0 18px 36px rgba(58, 22, 38, 0.08);
    display: flex;
    align-items: center;
    justify-content: center;
    --bi-wash: #FBE3EC;
}
.rl-plate svg { width: min(54%, 120px); }
.rl-arch.is-blush { background: #FBE3EC; }
.rl-arch.is-leaf { background: #DCEFE3; }
.rl-round.is-apricot { background: #FFDCC6; }
.rl-round.is-leaf { background: #DCEFE3; }
/* Islands: three round windows of different sizes. */
.rl-isle { border-radius: 50%; aspect-ratio: 1 / 1; }
.rl-isle img { object-fit: contain; box-sizing: border-box; padding: 7%; }
.rl-isle-a { left: 0; bottom: 0; width: 62%; background: #FBE3EC; }
.rl-isle-b { right: 0; top: 0; width: 44%; background: #DCEFE3; }
.rl-isle-c { right: 2%; bottom: 4%; width: 31%; background: #FFDCC6; }
.rl-isle-dot { left: 12%; top: 10%; width: 12%; aspect-ratio: 1 / 1; border-radius: 50%; background: #B8185F; }
@media (prefers-reduced-motion: no-preference) {
    .rl-round, .rl-dot, .rl-leaf, .rl-isle-b, .rl-isle-c, .rl-isle-dot { animation: rl-pop 0.62s cubic-bezier(0.2, 1.3, 0.4, 1) both; }
    .rl-round, .rl-isle-b { animation-delay: 0.18s; }
    .rl-dot, .rl-isle-dot { animation-delay: 0.3s; }
    .rl-leaf, .rl-isle-c { animation-delay: 0.42s; }
}
@keyframes rl-pop {
    from { opacity: 0; transform: scale(0.72); }
    to { opacity: 1; transform: scale(1); }
}

/* ── Band heads: Young Serif, one word in berry ── */
.rl-head { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; margin: 0 0 clamp(28px, 3vw, 44px); }
.rl-h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(38px, 4.3vw, 66px);
    line-height: 1.02;
    letter-spacing: -0.02em;
    color: #3A1626;
    text-wrap: balance;
}
.rl-h2 em { font-style: normal; color: #B8185F; }
.rl-g-leaf .rl-h2 em { color: #23704E; }
.rl-sub { margin: 0; max-width: 60ch; font-size: 17px; line-height: 1.55; color: #4E3440; }

/* ── On this page: a ruled index in two columns ── */
.rl-index-in { display: grid; grid-template-columns: minmax(0, 0.42fr) minmax(0, 1fr); gap: 24px clamp(32px, 5vw, 96px); align-items: start; }
.rl-index-label {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(30px, 3vw, 44px);
    line-height: 1.05;
    letter-spacing: -0.015em;
    color: #3A1626;
}
.rl-toc {
    list-style: none;
    margin: 0;
    padding: 0;
    counter-reset: rl-toc;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: clamp(24px, 3vw, 48px);
}
.rl-toc li { counter-increment: rl-toc; border-top: 1px solid #EADBD3; }
.rl-toc a {
    display: grid;
    grid-template-columns: 38px minmax(0, 1fr);
    align-items: baseline;
    gap: 10px;
    padding: 13px 6px;
    border-radius: 14px;
    font-size: 16px;
    font-weight: 600;
    line-height: 1.4;
    color: #3A1626;
    text-decoration: none;
    transition: background-color 0.18s ease, color 0.18s ease;
}
.rl-toc a::before {
    content: counter(rl-toc, decimal-leading-zero);
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: 17px;
    color: #B8185F;
}
.rl-toc a:hover { background: #FBE3EC; color: #9C134F; }
.rl-toc a:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }

/* ── A guide section: a side rail beside the heading and the reading column ── */
.rl-sec { counter-increment: rl-sec; }
.rl-page [id] { scroll-margin-top: 96px; }
.rl-sec-in { display: grid; grid-template-columns: minmax(0, 0.24fr) minmax(0, 1fr); gap: 24px clamp(32px, 5vw, 96px); align-items: start; }
.rl-rail { display: flex; flex-direction: column; align-items: flex-start; gap: 18px; }
.rl-num::before {
    content: counter(rl-sec, decimal-leading-zero);
    font-family: var(--font-heading);
    font-size: clamp(44px, 4.4vw, 72px);
    line-height: 1;
    color: #B8185F;
}
.rl-g-leaf .rl-num::before { color: #23704E; }
.rl-ico {
    display: flex;
    align-items: center;
    justify-content: center;
    width: clamp(96px, 8vw, 128px);
    aspect-ratio: 1 / 1;
    border-radius: 50%;
    background: #FFFFFF;
    box-shadow: 0 16px 32px rgba(58, 22, 38, 0.08);
}
.rl-g-white .rl-ico { background: #FBE3EC; box-shadow: none; --bi-wash: #FFFFFF; }
.rl-ico svg { width: 70%; height: auto; }
.rl-main { min-width: 0; }
.rl-main > .rl-h2 { margin-bottom: clamp(20px, 2.2vw, 32px); max-width: 18em; }
/* Text keeps a reading measure; tables, figures, tiles and panels use the whole column. */
.rl-read > :where(.rl-p, .rl-checks, .rl-steps, .rl-terms, .rl-links, .rl-note, .rl-caption) { max-width: 760px; }
.rl-read > :last-child { margin-bottom: 0; }

/* ── Blocks ── */
.rl-p { margin: 0 0 18px; font-size: 17.5px; line-height: 1.75; color: #4E3440; }
.rl-a { color: #B8185F; font-weight: 600; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 4px; }
.rl-a:hover { color: #9C134F; text-decoration-thickness: 2px; }
.rl-a:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; border-radius: 4px; }
.rl-caption { margin: 10px 0 0; font-size: 14px; line-height: 1.55; color: #6B4655; }

.rl-checks { list-style: none; margin: 0 0 22px; padding: 0; display: grid; gap: 12px; }
.rl-checks li { display: grid; grid-template-columns: 30px minmax(0, 1fr); gap: 14px; align-items: start; font-size: 16.5px; line-height: 1.65; color: #4E3440; }
.rl-tick { width: 30px; height: 30px; }
.rl-tick circle { fill: #23704E; }
.rl-tick path { fill: none; stroke: #FFFFFF; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
/* A caution in a ticked list: the same circle in berry with an exclamation mark. */
.rl-tick.is-warn circle { fill: #9C134F; }
.rl-tick.is-warn path { stroke-width: 3; }
/* Two columns of ticks in a white sheet, for a long list of short items. */
.rl-sheet { margin: 0 0 22px; padding: clamp(22px, 2.6vw, 36px); border-radius: 30px; background: #FFFFFF; box-shadow: 0 18px 40px rgba(58, 22, 38, 0.08); }
.rl-sheet > :last-child { margin-bottom: 0; }
@media (min-width: 1024px) {
    .rl-checks.is-two { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 36px; }
}

.rl-steps { list-style: none; margin: 0 0 22px; padding: 0; counter-reset: rl-step; display: grid; }
.rl-steps li {
    position: relative;
    counter-increment: rl-step;
    display: grid;
    grid-template-columns: 56px minmax(0, 1fr);
    column-gap: 20px;
    padding-bottom: 28px;
}
.rl-steps li:last-child { padding-bottom: 0; }
.rl-steps li::before {
    content: counter(rl-step);
    grid-row: 1 / span 2;
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: #FFFFFF;
    box-shadow: 0 0 0 2px #B8185F inset, 0 10px 20px rgba(184, 24, 95, 0.12);
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-heading);
    font-size: 24px;
    color: #B8185F;
}
/* The route: a column of dots from one stone to the next. */
.rl-steps li::after {
    content: '';
    position: absolute;
    left: 24px;
    top: 64px;
    bottom: 6px;
    width: 8px;
    background-image: radial-gradient(circle, #D9839F 1.7px, transparent 2.2px);
    background-size: 8px 11px;
    background-repeat: repeat-y;
}
.rl-steps li:last-child::after { display: none; }
.rl-step-t { margin: 12px 0 6px; font-family: var(--font-heading); font-weight: 400; font-size: clamp(20px, 1.6vw, 24px); line-height: 1.2; color: #3A1626; }
.rl-step-d { margin: 0; font-size: 16.5px; line-height: 1.7; color: #4E3440; }

.rl-terms { margin: 0 0 22px; border-top: 1px solid rgba(58, 22, 38, 0.12); }
.rl-terms > div { display: grid; grid-template-columns: minmax(0, 0.38fr) minmax(0, 1fr); gap: 8px 28px; padding: 18px 0; border-bottom: 1px solid rgba(58, 22, 38, 0.12); }
.rl-terms dt { font-family: var(--font-heading); font-weight: 400; font-size: 20px; line-height: 1.25; color: #3A1626; }
.rl-terms dd { margin: 0; font-size: 16.5px; line-height: 1.7; color: #4E3440; }

.rl-stats { margin: 0 0 22px; }
.rl-stats ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
.rl-stats li { display: flex; flex-direction: column; gap: 8px; padding: 22px 22px 20px; border-radius: 24px; background: #FFFFFF; box-shadow: 0 14px 30px rgba(58, 22, 38, 0.07); }
.rl-stats li:nth-child(2) { background: #DCEFE3; box-shadow: none; }
.rl-stats li:nth-child(3) { background: #FFDCC6; box-shadow: none; }
.rl-g-leaf .rl-stats li:nth-child(2) { background: #FFFFFF; box-shadow: 0 14px 30px rgba(58, 22, 38, 0.07); }
.rl-g-apricot .rl-stats li:nth-child(3) { background: #FFFFFF; box-shadow: 0 14px 30px rgba(58, 22, 38, 0.07); }
.rl-stat-v { font-family: var(--font-heading); font-weight: 400; font-size: clamp(34px, 3.2vw, 50px); line-height: 1; letter-spacing: -0.01em; color: #B8185F; }
.rl-stats li:nth-child(2) .rl-stat-v { color: #23704E; }
.rl-stat-l { font-size: 15px; font-weight: 600; line-height: 1.45; color: #4E3440; }

.rl-table-box {
    overflow-x: auto;
    margin: 0 0 22px;
    border-radius: 24px;
    background: #FFFFFF;
    border: 1px solid #EADBD3;
    box-shadow: 0 18px 40px rgba(58, 22, 38, 0.07);
}
.rl-table { width: 100%; border-collapse: collapse; font-size: 15.5px; }
.rl-table thead th { padding: 15px 18px; background: #FBE3EC; text-align: left; font-size: 14.5px; font-weight: 700; color: #3A1626; }
.rl-table tbody th { padding: 16px 18px; text-align: left; vertical-align: top; font-family: var(--font-heading); font-weight: 400; font-size: 17.5px; line-height: 1.3; color: #3A1626; }
.rl-table td { padding: 16px 18px; vertical-align: top; line-height: 1.6; color: #4E3440; }
.rl-table tbody tr + tr { border-top: 1px solid #F1E4DC; }
.rl-table tbody tr:hover { background: #FFF8F2; }

.rl-cards { list-style: none; margin: 0 0 22px; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.rl-card { display: flex; flex-direction: column; gap: 6px; padding: 22px 22px 20px; border-radius: 24px; background: #FFFFFF; box-shadow: 0 14px 30px rgba(58, 22, 38, 0.07); }
.rl-cards li:first-child:nth-last-child(odd) { grid-column: 1 / -1; }
.rl-cards li:nth-child(4n + 2) .rl-card { background: #FBE3EC; box-shadow: none; }
.rl-cards li:nth-child(4n + 3) .rl-card { background: #DCEFE3; box-shadow: none; }
.rl-g-blush .rl-cards li:nth-child(4n + 2) .rl-card { background: #FFF8F2; }
.rl-g-leaf .rl-cards li:nth-child(4n + 3) .rl-card { background: #FFF8F2; }
.rl-card-abbr { margin: 0; font-family: var(--font-heading); font-weight: 400; font-size: 30px; line-height: 1; color: #B8185F; }
.rl-card-name { margin: 4px 0 0; font-size: 17px; font-weight: 700; line-height: 1.35; color: #3A1626; }
.rl-card-focus { margin: 0 0 8px; font-size: 15.5px; line-height: 1.6; color: #4E3440; }
.rl-card .rl-go-link { margin-top: auto; }

.rl-go-link {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    font-size: 15.5px;
    font-weight: 700;
    color: #B8185F;
    text-decoration: none;
    border-radius: 999px;
}
.rl-go-link:hover { color: #9C134F; }
.rl-go-link:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
.rl-go {
    flex: 0 0 auto;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: #FBE3EC;
    color: #B8185F;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background-color 0.18s ease, color 0.18s ease, transform 0.18s ease;
}
.rl-go-link:hover .rl-go { background: #B8185F; color: #FFFFFF; transform: rotate(45deg); }

.rl-links { list-style: none; margin: 0 0 22px; padding: 0; display: flex; flex-wrap: wrap; gap: 10px; }
.rl-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 46px;
    box-sizing: border-box;
    padding: 0 20px;
    border-radius: 999px;
    background: #FFFFFF;
    border: 1px solid #EADBD3;
    font-size: 15px;
    font-weight: 700;
    color: #3A1626;
    text-decoration: none;
    transition: transform 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}
.rl-pill svg { color: #B8185F; transition: transform 0.18s ease; }
.rl-pill:hover { transform: translateY(-2px); border-color: #B8185F; color: #9C134F; }
.rl-pill:hover svg { transform: rotate(45deg); }
.rl-pill:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }

.rl-choices { margin: 0 0 22px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.rl-choice { padding: clamp(22px, 2.2vw, 30px); border-radius: 28px; background: #FFFFFF; box-shadow: 0 14px 30px rgba(58, 22, 38, 0.07); }
.rl-choice + .rl-choice { background: #DCEFE3; box-shadow: none; }
.rl-g-leaf .rl-choice + .rl-choice { background: #FFF8F2; }
.rl-choice-h { margin: 0 0 16px; font-family: var(--font-heading); font-weight: 400; font-size: clamp(22px, 1.9vw, 28px); line-height: 1.15; color: #3A1626; }
.rl-choice .rl-checks { margin: 0; }

/* A callout inside the reading column: a soft tint and a full radius, never an edge stripe. */
.rl-note { margin: 0 0 22px; padding: 20px 22px; border-radius: 22px; background: #FFF8F2; font-size: 15.5px; line-height: 1.65; color: #4E3440; }
.rl-g-cream .rl-note { background: #FFFFFF; }
.rl-note-h { margin: 0 0 8px; font-size: 15.5px; font-weight: 700; color: #3A1626; }

/* Tiers: the lead panel across the top with its two paragraphs side by side,
   the other two side by side under it, each on its own tint. Tall on the left
   beside the two stacked panels, the lead panel stood half empty above its
   count. */
.rl-tiers { margin: 10px 0 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.rl-tier { display: flex; flex-direction: column; gap: 10px; padding: clamp(22px, 2.4vw, 32px); border-radius: 30px; background: #FBE3EC; --bi-wash: #FFFFFF; }
.rl-tier:first-child {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-content: start;
    gap: 10px clamp(20px, 2.4vw, 36px);
    background: #DCEFE3;
}
.rl-tier:first-child > :is(.rl-tier-top, .rl-tier-count) { grid-column: 1 / -1; }
.rl-tier:first-child > .rl-tier-count { justify-self: start; }
.rl-tier:nth-child(2) { background: #FFDCC6; }
.rl-tier-top { display: flex; align-items: center; gap: 14px; margin: 0 0 2px; }
.rl-tier-top svg { flex: 0 0 auto; }
.rl-tier-h { margin: 0; font-family: var(--font-heading); font-weight: 400; font-size: clamp(22px, 1.9vw, 28px); line-height: 1.15; color: #3A1626; }
.rl-tier:first-child .rl-tier-h { font-size: clamp(27px, 2.5vw, 38px); }
.rl-tier p { margin: 0; font-size: 15.5px; line-height: 1.65; color: #4E3440; }
.rl-tier:first-child p { font-size: 16.5px; }
.rl-tier .rl-tier-count {
    align-self: flex-start;
    margin-top: auto;
    display: inline-flex;
    align-items: center;
    min-height: 36px;
    padding: 0 16px;
    border-radius: 999px;
    background: #FFFFFF;
    font-size: 14.5px;
    font-weight: 700;
    color: #3A1626;
}

/* Things to look for: a ruled grid, each item numbered by a counter, its lead words set as a small heading. */
.rl-lookfor { list-style: none; margin: 0 0 24px; padding: 0; counter-reset: rl-look; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: clamp(24px, 3vw, 48px); }
.rl-lookfor li {
    counter-increment: rl-look;
    display: grid;
    grid-template-columns: 54px minmax(0, 1fr);
    gap: 12px;
    padding: 20px 0 22px;
    border-top: 1px solid rgba(58, 22, 38, 0.14);
    font-size: 16px;
    line-height: 1.65;
    color: #4E3440;
}
.rl-lookfor li::before { content: counter(rl-look, decimal-leading-zero); font-family: var(--font-heading); font-size: 32px; line-height: 1; color: #B8185F; }
.rl-lookfor strong { display: block; margin: 0 0 4px; font-family: var(--font-heading); font-weight: 400; font-size: 21px; line-height: 1.2; color: #3A1626; }

/* Hero figures: ruled columns, a large number over its label. */
.rl-figs { list-style: none; margin: 30px 0 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); max-width: 620px; }
.rl-figs li { display: flex; flex-direction: column; gap: 8px; padding: 2px 18px 2px 0; }
.rl-figs li + li { padding-left: 18px; border-left: 1px solid #EADBD3; }
.rl-fig-v { font-family: var(--font-heading); font-weight: 400; font-size: clamp(40px, 4vw, 62px); line-height: 1; letter-spacing: -0.01em; color: #B8185F; }
.rl-figs .is-leaf .rl-fig-v { color: #23704E; }
.rl-figs .is-plum .rl-fig-v { color: #3A1626; }
.rl-fig-l { font-size: 14.5px; font-weight: 600; line-height: 1.4; color: #4E3440; }

/* A route of steps: a berry stone with the step's number, a dotted path down
   to the next stone, and the step beside it with its drawing. */
.rl-route { list-style: none; margin: 0; padding: 0; }
.rl-stop { position: relative; display: grid; grid-template-columns: 76px minmax(0, 1fr); column-gap: clamp(20px, 3vw, 48px); padding-bottom: clamp(40px, 4.4vw, 64px); }
.rl-stop:last-child { padding-bottom: 0; }
.rl-stop::after {
    content: '';
    position: absolute;
    left: 34px;
    top: 90px;
    bottom: 12px;
    width: 8px;
    background-image: radial-gradient(circle, #D9839F 1.8px, transparent 2.3px);
    background-size: 8px 12px;
    background-repeat: repeat-y;
    transform-origin: top center;
}
.rl-stop:last-child::after { display: none; }
.rl-stone {
    width: 76px;
    height: 76px;
    border-radius: 50%;
    background: #B8185F;
    color: #FFFFFF;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-heading);
    font-size: 34px;
    line-height: 1;
    box-shadow: 0 14px 28px rgba(184, 24, 95, 0.22);
}
.rl-stop-body { min-width: 0; max-width: 860px; }
.rl-stop-head { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin: 8px 0 16px; }
.rl-stop-h { margin: 0; font-family: var(--font-heading); font-weight: 400; font-size: clamp(28px, 2.8vw, 42px); line-height: 1.08; letter-spacing: -0.015em; color: #3A1626; text-wrap: balance; }
.rl-stop-ico { flex: 0 0 auto; width: 92px; height: 92px; border-radius: 50%; background: #FBE3EC; display: flex; align-items: center; justify-content: center; --bi-wash: #FFFFFF; }
.rl-stop-ico svg { width: 64px; height: 64px; }
.rl-stop:nth-child(3n + 2) .rl-stop-ico { background: #DCEFE3; }
.rl-stop:nth-child(3n) .rl-stop-ico { background: #FFDCC6; }
.rl-stop-body > .rl-p, .rl-stop-body > .rl-checks { max-width: 760px; }
.rl-stop-body > :last-child { margin-bottom: 0; }

/* A ruled list in a note: hairlines between the items, no marks. */
.rl-ruled { list-style: none; margin: 0; padding: 0; }
.rl-ruled li { padding: 11px 0; border-top: 1px solid rgba(58, 22, 38, 0.12); font-size: 15px; line-height: 1.6; color: #4E3440; }
.rl-ruled li:first-child { border-top: 0; padding-top: 2px; }
.rl-ruled strong { color: #3A1626; }

/* Figures in a table read right aligned; the column that matters most in berry. */
.rl-table .is-num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.rl-table thead th.is-num { text-align: right; }
.rl-table .is-key { color: #B8185F; font-weight: 700; }
/* Two columns set against each other: one leaf, one berry; costs in deep berry, a gain in leaf. */
.rl-table .is-leaf { color: #23704E; }
.rl-table .is-berry { color: #B8185F; }
.rl-table .is-minus { color: #9C134F; }
.rl-table .is-plus { color: #23704E; font-weight: 700; }
.rl-table tr.is-total { background: #FFF8F2; border-top: 1px solid #D9C3B8; }
.rl-table tr.is-total :is(th, td) { font-weight: 700; }
.rl-table tbody tr.is-total:hover { background: #FFF8F2; }
.rl-th-note { display: block; margin-top: 4px; font-family: var(--font-geist-sans), -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; font-size: 13px; line-height: 1.45; color: #6B4655; }

/* The figure to remember: a blush note with its line set in the serif. */
.rl-note > p { margin: 0; }
.rl-note > p + p { margin-top: 8px; }
.rl-note.is-key { background: #FBE3EC; }
.rl-note.is-key .rl-note-h { font-family: var(--font-heading); font-weight: 400; font-size: clamp(20px, 1.7vw, 25px); line-height: 1.25; color: #3A1626; }

/* Two sides set against each other: a blush panel and a leaf panel, each with its drawing. */
.rl-versus { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.rl-side { display: flex; flex-direction: column; gap: 18px; padding: clamp(24px, 2.8vw, 40px); border-radius: 32px; background: #FBE3EC; --bi-wash: #FFFFFF; }
.rl-side + .rl-side { background: #DCEFE3; }
.rl-side-top { display: flex; align-items: center; gap: 16px; }
.rl-side-top svg { flex: 0 0 auto; }
.rl-side-h { margin: 0; font-family: var(--font-heading); font-weight: 400; font-size: clamp(26px, 2.4vw, 36px); line-height: 1.1; letter-spacing: -0.01em; color: #3A1626; }
.rl-side .rl-checks { margin: 0; }
.rl-side-best { margin: auto 0 0; align-self: flex-start; padding: 10px 16px; border-radius: 18px; background: #FFFFFF; font-size: 14.5px; font-weight: 600; line-height: 1.45; color: #3A1626; }
.rl-after { margin: 22px 0 0; max-width: 980px; font-size: 14.5px; line-height: 1.65; color: #6B4655; }

/* Two columns under one heading, each with its own small serif heading. */
.rl-duo { display: grid; grid-template-columns: minmax(0, 1.08fr) minmax(0, 0.92fr); gap: 28px clamp(24px, 3vw, 48px); align-items: start; }
.rl-duo-h { margin: 0 0 16px; font-family: var(--font-heading); font-weight: 400; font-size: clamp(22px, 1.9vw, 28px); line-height: 1.15; color: #3A1626; }
.rl-terms.is-stacked > div { grid-template-columns: minmax(0, 1fr); gap: 4px; padding: 14px 0; }
.rl-terms.is-stacked dd { font-size: 15.5px; }

/* ── Questions: an open one lifts onto a white card ── */
.rl-faq-in { display: grid; grid-template-columns: minmax(0, 0.72fr) minmax(0, 1.28fr); gap: 40px clamp(40px, 6vw, 104px); }
.rl-faq-side { min-width: 0; display: flex; flex-direction: column; align-items: flex-start; justify-content: space-between; gap: clamp(26px, 2.8vw, 40px); }
.rl-bubble {
    position: relative;
    width: min(100%, 240px);
    aspect-ratio: 1 / 1;
    border-radius: 50% 50% 50% 12%;
    background: #FFDCC6;
    display: flex;
    align-items: center;
    justify-content: center;
    --bi-wash: #FFFFFF;
}
.rl-bubble svg { width: min(50%, 120px); height: auto; }
.rl-faq-list { min-width: 0; align-self: start; border-bottom: 1px solid #EADBD3; }
.rl-faq-list:has(.rl-q:last-child[open]) { border-bottom-color: transparent; }
.rl-q { border-top: 1px solid #EADBD3; }
/* The open card reaches past the rules on both sides, so its words stay in
   line with the closed questions. The reach is the band's side gutter less
   24px, from 12px to 26px: a fixed 26px ran the card to the screen's edge at
   768, where the gutter is 27px, and to within 10px of it at 1024. The calc
   adds -24px because a spaced minus sign in this style text reads as a dash
   to the guide's no-dash copy test. */
.rl-q[open] {
    --rl-faq-reach: clamp(12px, calc(var(--be-band-gutter) + -24px), 26px);
    margin: 10px calc(-1 * var(--rl-faq-reach));
    padding: 4px var(--rl-faq-reach) 0;
    border-top-color: transparent;
    border-radius: 30px;
    background: #FFFFFF;
    box-shadow: 0 18px 40px rgba(58, 22, 38, 0.10);
}
.rl-q:first-child[open] { margin-top: 0; }
.rl-q[open] + .rl-q { border-top-color: transparent; }
.rl-q summary {
    cursor: pointer;
    list-style: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    min-height: 74px;
    box-sizing: border-box;
    padding: 14px 0;
    border-radius: 18px;
}
.rl-q summary::-webkit-details-marker { display: none; }
.rl-q summary::marker { content: ''; }
.rl-q summary:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }
.rl-q-t {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(19px, 1.6vw, 24px);
    line-height: 1.24;
    color: #3A1626;
    transition: color 0.18s ease;
}
.rl-q summary:hover .rl-q-t { color: #9C134F; }
.rl-mark {
    flex: 0 0 auto;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: #FBE3EC;
    color: #B8185F;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background-color 0.2s ease, color 0.2s ease;
}
.rl-mark-v { transition: transform 0.25s ease; transform-box: fill-box; transform-origin: center; }
.rl-q summary:hover .rl-mark, .rl-q[open] .rl-mark { background: #B8185F; color: #FFFFFF; }
.rl-q[open] .rl-mark-v { transform: rotate(90deg); }
.rl-q-a { margin: 0; padding: 0 68px 28px 0; max-width: 68ch; font-size: 16.5px; line-height: 1.7; color: #4E3440; }
.rl-q[open] .rl-q-a { animation: rl-answer-in 0.3s ease both; }
@keyframes rl-answer-in {
    from { opacity: 0; transform: translateY(-6px); }
}

/* ── Sources: a ruled, numbered list ── */
.rl-sources { list-style: none; margin: 0; padding: 0; counter-reset: rl-src; columns: 2 380px; column-gap: clamp(28px, 4vw, 64px); }
.rl-sources li {
    counter-increment: rl-src;
    break-inside: avoid;
    display: grid;
    grid-template-columns: 34px minmax(0, 1fr);
    gap: 10px;
    padding: 14px 0;
    border-top: 1px solid #EADBD3;
    font-size: 15px;
    line-height: 1.6;
    color: #4E3440;
}
.rl-sources li::before { content: counter(rl-src); font-family: var(--font-heading); font-size: 18px; line-height: 1.35; color: #B8185F; }
.rl-sources-note { margin: 22px 0 0; max-width: 80ch; font-size: 14.5px; line-height: 1.6; color: #6B4655; }

/* ── Keep reading: rows with an arrow in a circle ── */
.rl-rel-in { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); gap: 32px clamp(40px, 6vw, 104px); align-items: start; }
.rl-rel-list { list-style: none; margin: 0; padding: 0; }
.rl-rel-list li { border-top: 1px solid #B7D6C2; }
.rl-rel-list li:last-child { border-bottom: 1px solid #B7D6C2; }
.rl-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 44px;
    align-items: center;
    gap: 18px;
    padding: 16px 14px;
    border-radius: 20px;
    color: #3A1626;
    text-decoration: none;
    transition: background-color 0.18s ease;
}
.rl-row:hover { background: rgba(255, 255, 255, 0.72); }
.rl-row:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }
.rl-row-t { margin: 0; font-family: var(--font-heading); font-weight: 400; font-size: clamp(19px, 1.55vw, 23px); line-height: 1.22; color: #3A1626; }
.rl-row-d { margin: 4px 0 0; font-size: 15px; line-height: 1.5; color: #4E3440; }
.rl-row .rl-go { width: 44px; height: 44px; background: #FFFFFF; }
.rl-row:hover .rl-go { background: #B8185F; color: #FFFFFF; transform: rotate(45deg); }

/* ── The berry band: cream words, a cream pill and a quiet one ── */
.rl-cta { background: #B8185F; color: #FFF8F2; }
.rl-cta-in { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 28px 48px; }
.rl-cta-h {
    margin: 0;
    max-width: 16em;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(36px, 4vw, 60px);
    line-height: 1.04;
    letter-spacing: -0.02em;
    color: #FFF8F2;
    text-wrap: balance;
}
.rl-cta-row { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; }
.rl-btn-cream {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 54px;
    box-sizing: border-box;
    padding: 0 28px;
    border-radius: 999px;
    background: #FFF8F2;
    color: #3A1626;
    font-size: 16.5px;
    font-weight: 700;
    text-decoration: none;
    box-shadow: 0 14px 28px rgba(58, 22, 38, 0.24);
    transition: transform 0.15s ease, background-color 0.15s ease;
}
.rl-btn-cream:hover { background: #FFDCC6; transform: translateY(-2px); }
.rl-btn-cream:active { transform: translateY(1px); }
.rl-btn-line {
    display: inline-flex;
    align-items: center;
    min-height: 54px;
    box-sizing: border-box;
    padding: 0 26px;
    border-radius: 999px;
    border: 1px solid rgba(255, 248, 242, 0.6);
    color: #FFF8F2;
    font-size: 16.5px;
    font-weight: 700;
    text-decoration: none;
    transition: background-color 0.15s ease;
}
.rl-btn-line:hover { background: rgba(255, 248, 242, 0.14); }
.rl-btn-cream:focus-visible, .rl-btn-line:focus-visible { outline: 3px solid #FFF8F2; outline-offset: 3px; }

/* Berry pill and quiet pill for light grounds. */
.rl-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 52px;
    box-sizing: border-box;
    padding: 0 26px;
    border: 0;
    border-radius: 999px;
    background: #B8185F;
    color: #FFFFFF;
    font-size: 16.5px;
    font-weight: 700;
    text-decoration: none;
    box-shadow: var(--be-shadow-button);
    transition: transform 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
}
.rl-btn:hover { background: #9C134F; transform: translateY(-2px); color: #FFFFFF; }
.rl-btn:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--be-keycap), 0 6px 14px rgba(184, 24, 95, 0.14); }
.rl-btn:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
.rl-btn-quiet {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 52px;
    box-sizing: border-box;
    padding: 0 24px;
    border-radius: 999px;
    background: #FFFFFF;
    border: 1px solid #EADBD3;
    color: #3A1626;
    font-size: 16px;
    font-weight: 700;
    text-decoration: none;
    transition: transform 0.15s ease, border-color 0.15s ease;
}
.rl-btn-quiet:hover { transform: translateY(-2px); border-color: #B8185F; }
.rl-btn-quiet:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }

/* The guides store card in its Berry paper variant (GuidePromo variant="sticker") needs the kit's chip. */
.rl-page .stk-chip {
    display: inline-block;
    align-self: flex-start;
    padding: 4px 12px;
    border-radius: 999px;
    border: 1px solid rgba(58,22,38,0.06);
    font-size: 13px;
    font-weight: 700;
    line-height: 1.4;
    color: var(--be-ink);
}

/* ── Scroll-driven entrances: words rise, ticks draw, stones pop ── */
@media screen and (prefers-reduced-motion: no-preference) {
    @supports (animation-timeline: view()) {
        .rl-main > .rl-h2, .rl-head > .rl-h2 {
            animation: rl-rise linear both;
            animation-timeline: view();
            animation-range: entry 0% cover 22%;
        }
        .rl-rail {
            animation: rl-fade linear both;
            animation-timeline: view();
            animation-range: entry 0% cover 22%;
        }
        .rl-tick circle {
            animation: rl-tick-fill linear both;
            animation-timeline: view();
            animation-range: entry 30% cover 34%;
        }
        .rl-tick path {
            stroke-dasharray: 1;
            animation: rl-tick-draw linear both;
            animation-timeline: view();
            animation-range: entry 55% cover 40%;
        }
        .rl-steps li::before, .rl-lookfor li::before {
            animation: rl-stone linear both;
            animation-timeline: view();
            animation-range: entry 20% cover 30%;
        }
        .rl-tick.is-warn circle { animation-name: rl-warn-fill; }
        .rl-stone {
            animation: rl-stone linear both;
            animation-timeline: view();
            animation-range: entry 20% cover 30%;
        }
        .rl-stop::after {
            animation: rl-path linear both;
            animation-timeline: view();
            animation-range: entry 30% cover 55%;
        }
        .rl-tier, .rl-sheet, .rl-side {
            animation: rl-rise linear both;
            animation-timeline: view();
            animation-range: entry 0% cover 20%;
        }
    }
}
@keyframes rl-warn-fill {
    from { fill: #F3C9D8; }
    to { fill: #9C134F; }
}
@keyframes rl-path {
    from { transform: scaleY(0); }
    to { transform: scaleY(1); }
}
@keyframes rl-rise {
    from { opacity: 0; transform: translateY(26px); }
    to { opacity: 1; transform: none; }
}
@keyframes rl-fade {
    from { opacity: 0; }
    to { opacity: 1; }
}
@keyframes rl-tick-fill {
    from { fill: #CBE3D4; }
    to { fill: #23704E; }
}
@keyframes rl-tick-draw {
    from { stroke-dashoffset: 1; }
    to { stroke-dashoffset: 0; }
}
@keyframes rl-stone {
    from { opacity: 0; transform: scale(0.6); }
    to { opacity: 1; transform: none; }
}

/* ── Narrower screens ── */
@media (max-width: 1023px) {
    .rl-hero-in { grid-template-columns: minmax(0, 1fr); }
    /* Under the words the wall centres, as the home hero's does: on the left
       it left an empty half of the hero beside it at 768. */
    .rl-wall { justify-self: center; max-width: 420px; }
    .rl-index-in, .rl-faq-in, .rl-rel-in { grid-template-columns: minmax(0, 1fr); }
    .rl-sec-in { grid-template-columns: minmax(0, 1fr); }
    .rl-rail { flex-direction: row; align-items: center; gap: 18px; }
    .rl-ico { width: 84px; }
    .rl-faq-side { flex-direction: row; align-items: center; }
    .rl-bubble { flex: 0 0 auto; width: clamp(140px, 22vw, 200px); }
}
/* Phone: one column, the wall a small picture under the words. */
@media (max-width: 760px) {
    .rl-wall { max-width: 300px; }
    .rl-toc { grid-template-columns: minmax(0, 1fr); }
    .rl-terms > div { grid-template-columns: minmax(0, 1fr); }
    .rl-cards, .rl-choices, .rl-tiers, .rl-lookfor, .rl-versus, .rl-duo { grid-template-columns: minmax(0, 1fr); }
    .rl-table-box .phone-split tr { padding: 12px 16px; }
    .rl-table-box .phone-split thead tr { background: #FBE3EC; }
    .rl-table-box .phone-split thead th { background: transparent; }
    /* A split row's two figures share half the box each, so a cell wraps:
       kept on one line, a figure column's head or a "None (...)" cell ran
       over its neighbour and out of the box at 390. */
    .rl-table-box .phone-split :is(th, td) { white-space: normal; }
    .rl-tier:first-child { grid-template-columns: minmax(0, 1fr); }
    .rl-stop { grid-template-columns: 52px minmax(0, 1fr); column-gap: 14px; }
    .rl-stone { width: 52px; height: 52px; font-size: 24px; }
    .rl-stop::after { left: 22px; top: 62px; }
    .rl-stop-head { margin-top: 6px; }
    .rl-stop-ico { display: none; }
    .rl-figs li { padding-right: 10px; }
    .rl-figs li + li { padding-left: 12px; }
    /* A third of the column is about 105px at 390: a figure such as "$225K"
       at 40px ran past its rule into the next figure. */
    .rl-fig-v { font-size: clamp(26px, 8vw, 40px); }
    .rl-fig-l { font-size: 13px; }
    .rl-bubble { display: none; }
    .rl-q summary { min-height: 62px; gap: 14px; padding: 12px 0; }
    .rl-q-t { font-size: 18px; }
    .rl-mark { width: 38px; height: 38px; }
    .rl-q[open] { margin: 8px -12px; padding: 2px 12px 0; border-radius: 24px; }
    .rl-q-a { padding: 0 0 22px; font-size: 15.5px; }
    .rl-steps li { grid-template-columns: 46px minmax(0, 1fr); column-gap: 14px; }
    .rl-steps li::before { width: 46px; height: 46px; font-size: 20px; }
    .rl-steps li::after { left: 19px; top: 54px; }
    .rl-table-box .phone-stack td[data-label]::before { color: #6B4655; }
    .rl-table-box .phone-stack tbody th { font-size: 17px; }
    .rl-cta-in { flex-direction: column; align-items: flex-start; }
    .rl-btn-cream, .rl-btn-line { width: 100%; justify-content: center; }
}
@media (prefers-reduced-motion: reduce) {
    .rl-toc a, .rl-go, .rl-pill, .rl-pill svg, .rl-q-t, .rl-mark, .rl-mark-v, .rl-row, .rl-btn, .rl-btn-quiet, .rl-btn-cream, .rl-btn-line { transition: none; }
    .rl-go-link:hover .rl-go, .rl-row:hover .rl-go, .rl-pill:hover, .rl-pill:hover svg, .rl-btn:hover, .rl-btn:active,
    .rl-btn-quiet:hover, .rl-btn-cream:hover, .rl-btn-cream:active { transform: none; }
    .rl-q[open] .rl-q-a { animation: none; }
}
@media print {
    .rl-wall, .rl-rail, .rl-bubble { display: none; }
    .rl-hero-in, .rl-sec-in, .rl-faq-in, .rl-rel-in, .rl-index-in { display: block; }
    .rl-q[open] .rl-q-a, .rl-round, .rl-dot, .rl-leaf, .rl-isle-b, .rl-isle-c, .rl-isle-dot, .rl-tick circle, .rl-tick path, .rl-steps li::before, .rl-lookfor li::before, .rl-tier, .rl-sheet, .rl-side, .rl-stone, .rl-stop::after, .rl-main > .rl-h2, .rl-head > .rl-h2 { animation: none; }
    .rl-band, .rl-hero, .rl-cta { padding: 18px 0; background: #FFFFFF; color: #3A1626; }
    .rl-cta-h { color: #3A1626; }
    /* The quiet button is drawn in cream for the berry band; on the white
       paper it prints as an ink outline with ink words. */
    .rl-btn-line { color: #3A1626; border-color: #3A1626; }
}
`;
