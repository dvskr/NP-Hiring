/**
 * app/companies/[slug]/profile-styles.ts: the static stylesheet of a company
 * profile (page.tsx renders it in a <style>) and of its claim step
 * (ClaimProfileCta.tsx, which renders only on this page). Plain CSS in one
 * string, with no interpolation, so it never becomes a dynamic style.
 *
 * Grounds, top to bottom, each band present or not: a cream hero, the white
 * facts band (footprint, pay and arrangement as leaf tint, blush and apricot
 * tiles), the blush hiring areas, the leaf tint practice rules, the cream open
 * positions, the white similar employers, the blush questions and the apricot
 * claim step. Whichever optional band drops out, no two neighbours share a
 * ground.
 *
 * Widths: every band's content sits in the reading box (--be-band-max). Only
 * the hero runs wider (--be-hero-max), and only its arch reaches out: the
 * hero's words keep the bands' left edge (--be-hero-inset).
 *
 * The clay JobCard list, PhoneRowLimit and the shared FAQ accordion keep their
 * own look; this sheet only places them. The chip and title hover colours stay
 * in the page's own small style block, which its tests read.
 *
 * Motion (the owner's Motion Library, ported): the hero pills pop in on load
 * (hero-chips-row); the fact tiles rise in turn (page-stagger), the pay bars
 * stand up (cards-bars) and the arrangement lines rise from behind their
 * rules (band-steps-rise); the area chips pop along the row
 * (steps-stones-pop); the practice rows arrive in turn, by opacity alone as
 * they hold pictures (jobs-rows-arrive); a similar employer lifts while the
 * others step back (strip-lift-dim); an opened answer rises in (faq-rise); the
 * buttons' arrows lean forward (buttons-arrow-nudge). Screen only, never for
 * reduced motion, and a waiting state only with script. The hero picture never
 * animates.
 */
export const PROFILE_CSS = `
.cpf-in { max-width: var(--be-band-max); margin: 0 auto; }
.cpf-h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: var(--be-h2);
    line-height: 1.1;
    letter-spacing: -0.02em;
    color: #3A1626;
    text-wrap: balance;
    overflow-wrap: break-word;
}
.cpf-h2 em { font-style: normal; color: #B8185F; }
.cpf-sub { margin: 16px 0 0; max-width: 560px; font-size: 16.5px; line-height: 1.6; color: #4E3440; }

/* Hero: cream, the employer's mark, name and trust marks on the left and one
   blush arch on the right that holds the hospital scene (2026-12-09: the
   petal, the round and the dot beside the arch were dropped so the words get
   the room). The mark is the employer's own logo, so it stays. */
.cpf-hero { background: #FFF8F2; padding: clamp(36px, 3.6vw, 64px) var(--be-band-gutter) clamp(48px, 4.6vw, 80px); }
.cpf-hero__in {
    max-width: var(--be-hero-max);
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 40px clamp(40px, 5vw, 88px);
}
.cpf-hero__copy {
    flex: 1 1 560px;
    min-width: 0;
    box-sizing: border-box;
    padding-left: var(--be-hero-inset);
}
.cpf-mark {
    display: grid;
    place-items: center;
    width: 88px;
    height: 88px;
    margin-bottom: clamp(18px, 2vw, 26px);
    border-radius: 50%;
    background-color: #FBE3EC;
    background-position: center;
    background-repeat: no-repeat;
    background-size: contain;
    background-origin: content-box;
    color: #B8185F;
    font-family: var(--font-heading);
    font-size: 44px;
    line-height: 1;
}
.cpf-mark--logo { padding: 14px; background-color: #FFFFFF; border: 1px solid #EADBD3; }
.cpf-name { display: flex; flex-wrap: wrap; align-items: center; gap: 14px 18px; }
/* A name stops at 13em, and may shrink inside its row, so a long word
   breaks instead of pushing the row past the page on a phone. */
.cpf-h1 {
    margin: 0;
    min-width: 0;
    max-width: 13em;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: var(--be-hero-h1);
    line-height: 1.04;
    letter-spacing: -0.015em;
    color: #3A1626;
    text-wrap: balance;
    overflow-wrap: break-word;
}
.cpf-badge {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-height: 48px;
    padding: 4px 18px 4px 4px;
    border-radius: 999px;
    font-size: 14.5px;
    font-weight: 700;
    line-height: 1.2;
    --bi-wash: #FFFFFF;
}
.cpf-badge .bi { width: 40px; height: 40px; }
.cpf-badge--seal { background: #FBE3EC; color: #9C134F; }
.cpf-badge--type { background: #FFDCC6; color: #3A1626; }
.cpf-badge--claimed { background: #DCEFE3; color: #23704E; }
/* The trust marks in one wrapping row, beside a short name or under a long
   one, then the claim's sentence under the row. */
.cpf-trust { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.cpf-trust__note { margin: 14px 0 0; max-width: 560px; font-size: 15px; line-height: 1.55; color: #4E3440; }
.cpf-meta { list-style: none; margin: clamp(28px, 2.6vw, 40px) 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 10px; }
.cpf-meta__pill {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-height: 52px;
    padding: 5px 20px 5px 6px;
    border-radius: 999px;
    background: #FFFFFF;
    box-shadow: inset 0 0 0 1px #EADBD3;
    color: #3A1626;
    font-size: 15.5px;
    font-weight: 700;
    line-height: 1.3;
    text-decoration: none;
}
.cpf-meta__pill .bi { width: 40px; height: 40px; }
a.cpf-meta__pill { transition: color 0.2s ease, box-shadow 0.2s ease; }
a.cpf-meta__pill:hover { color: #9C134F; box-shadow: inset 0 0 0 1px #B8185F; }
a.cpf-meta__pill:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
.cpf-lede { margin: clamp(20px, 1.8vw, 28px) 0 0; max-width: 600px; font-size: var(--be-hero-lede); line-height: 1.65; color: #4E3440; }
/* The arch: the hero's one picture. Four by five, a half circle on top and
   small corners below: half its width is two fifths of its height. The scene
   is shown whole on the arch's blush, standing at its foot. */
.cpf-arch {
    position: relative;
    overflow: hidden;
    flex: 0 0 auto;
    box-sizing: border-box;
    width: var(--be-arch-w);
    max-width: 100%;
    aspect-ratio: 4 / 5;
    border-radius: 50% 50% 30px 30px / 40% 40% 30px 30px;
    background: #FBE3EC;
}
.cpf-arch__pic { position: absolute; inset: 8% 4% 2%; }
.cpf-arch__pic img { object-fit: contain; object-position: center bottom; }

/* Facts: white, three tinted tiles in a bento; the pay tile leads. */
.cpf-facts-band { background: #FFFFFF; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.cpf-facts { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: clamp(14px, 1.6vw, 22px); }
.cpf-fact { display: flex; flex-direction: column; min-width: 0; padding: clamp(24px, 2.8vw, 42px); border-radius: 34px; }
/* A tile's title reads as a card title, under the bands' H2s (2026-12-09:
   it was 38 pixels, near the H2's own size). */
.cpf-fact h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(22px, 1.9vw, 28px);
    line-height: 1.12;
    letter-spacing: -0.015em;
    color: #3A1626;
    overflow-wrap: break-word;
}
.cpf-fact__icon { display: grid; place-items: center; width: 80px; height: 80px; margin-bottom: 20px; border-radius: 50%; background: #FFFFFF; }
.cpf-fact__icon .bi { width: 54px; height: 54px; }
.cpf-fact__text { margin: 14px 0 0; font-size: 16.5px; line-height: 1.65; color: #3A1626; }
.cpf-fact__note { margin: 12px 0 22px; font-size: 15px; line-height: 1.55; color: #4E3440; }
.cpf-fact--where { background: #DCEFE3; }
.cpf-fact--pay { background: #FBE3EC; }
.cpf-fact--how { background: #FFDCC6; }
.cpf-facts--0 .cpf-fact--pay { grid-column: 1 / -1; }
.cpf-facts--1 .cpf-fact--pay { grid-column: 1 / span 7; grid-row: 1; }
/* align-self: start, so the pay tile ends under its bars instead of
   stretching down beside both side tiles as an empty blush field. */
.cpf-facts--2 .cpf-fact--pay { grid-column: 1 / span 7; grid-row: 1 / span 2; align-self: start; }
.cpf-facts--1 .cpf-fact--side, .cpf-facts--2 .cpf-fact--side { grid-column: 8 / span 5; }
.cpf-stat { padding: 18px 16px 16px; border-radius: 22px; background: #FFFFFF; text-align: center; }
.cpf-stat__bar { display: flex; align-items: flex-end; justify-content: center; height: 64px; margin-bottom: 12px; border-bottom: 1px solid #EADBD3; }
.cpf-stat__bar i { width: 18px; height: calc(var(--h, 100) * 1%); border-radius: 6px 6px 0 0; background: #F3C6D7; transform-origin: 50% 100%; }
.cpf-stat:nth-child(2) .cpf-stat__bar i { background: #B8185F; }
.cpf-stat:nth-child(3) .cpf-stat__bar i { background: #9C134F; }
.cpf-stat__value { font-family: var(--font-heading); font-size: clamp(22px, 1.8vw, 26px); line-height: 1.1; color: #B8185F; }
.cpf-stat__label { margin-top: 6px; font-size: 13px; font-weight: 600; line-height: 1.35; color: #6B4655; }
/* A link in a sentence: no underline, told apart by its weight and berry. */
.cpf-inline-link { color: #9C134F; font-weight: 700; }
.cpf-inline-link:hover { color: #B8185F; }
.cpf-inline-link:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; border-radius: 4px; }
.cpf-steps { margin-top: 18px; }
.cpf-steps p { margin: 0; overflow: hidden; border-top: 1px solid #F2BFA0; }
.cpf-steps p:last-child { border-bottom: 1px solid #F2BFA0; }
.cpf-steps span { display: block; padding: 12px 2px; font-size: 16px; line-height: 1.55; color: #3A1626; }

/* Hiring areas: blush, the specialty and state chips beside a white panel of cities. */
.cpf-where { background: #FBE3EC; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.cpf-where__in {
    display: grid;
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.8fr);
    gap: clamp(28px, 4.6vw, 88px);
    align-items: start;
}
.cpf-where__in > :only-child { grid-column: 1 / -1; }
.cpf-where__group { margin-top: clamp(24px, 2.6vw, 36px); }
.cpf-h3 {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 0 0 14px;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(21px, 1.7vw, 26px);
    line-height: 1.2;
    color: #3A1626;
    --bi-wash: #FFFFFF;
}
.cpf-h3 .bi { width: 44px; height: 44px; }
.cpf-chips { display: flex; flex-wrap: wrap; gap: 10px; }
.cpf-where .ce-chip, .cpf-where .cpf-plain {
    min-height: 46px;
    padding: 6px 7px 6px 18px;
    gap: 10px;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.3;
    text-decoration: none;
}
.cpf-where .ce-chip { background: #FFFFFF; box-shadow: inset 0 0 0 1px #F3C6D7; transition: color 0.2s ease, box-shadow 0.2s ease; }
.cpf-where .ce-chip:hover { box-shadow: inset 0 0 0 1px #B8185F; }
.cpf-where .ce-chip:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
.cpf-where .cpf-plain { background: #FFF8F2; box-shadow: inset 0 0 0 1px #EADBD3; color: #4E3440; }
.cpf-count {
    display: inline-grid;
    place-items: center;
    min-width: 30px;
    height: 30px;
    padding: 0 9px;
    border-radius: 999px;
    background: #FBE3EC;
    color: #9C134F;
    font-size: 13px;
    font-weight: 700;
    line-height: 1;
}
.cpf-where__cities { padding: clamp(24px, 2.8vw, 40px); border-radius: 34px; background: #FFFFFF; }
.cpf-where__cities .cpf-h2 { font-size: clamp(24px, 2vw, 30px); }
.cpf-where__cities .cpf-chips { margin-top: 22px; }
/* The cities sit in equal columns, as many as fit at 188px each (one in
   the narrow panel beside the chips), so they line up instead of running
   one, two, two, one to a row. Each chip fills its column, the name at the
   start and the count at the end; the radius is half the chip's height,
   so a name that must wrap gives a soft block, not a tall capsule. */
.cpf-where__cities .cpf-chips { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 188px), 1fr)); }
.cpf-where__cities .ce-chip, .cpf-where__cities .cpf-plain { justify-content: space-between; border-radius: 23px; }

/* Practice rules: leaf tint, the heading and a small icon stage beside a
   white sheet of states. Each icon stage on the page (here and beside the
   open positions) is 210 pixels wide: a 144 pixel round with its 72 pixel
   icon, a petal and a dot (2026-12-09: they were up to twice the size). */
.cpf-rules { background: #DCEFE3; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.cpf-rules .cpf-h2 em { color: #23704E; }
.cpf-rules__in {
    display: grid;
    grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
    gap: clamp(28px, 4.6vw, 88px);
    align-items: start;
}
.cpf-rules__stage {
    margin-top: clamp(24px, 2.4vw, 36px);
    max-width: 210px;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 56px;
    gap: 10px;
    align-items: end;
}
.cpf-rules__round { grid-row: 1 / 3; display: grid; place-items: center; aspect-ratio: 1; border-radius: 50%; background: #FFFFFF; }
.cpf-rules__round .bi { width: 50%; height: auto; }
.cpf-rules__blush { display: grid; place-items: center; aspect-ratio: 1; border-radius: 14px 100% 14px 14px; background: #FBE3EC; --bi-wash: #FFFFFF; }
.cpf-rules__blush .bi { width: 66%; height: auto; }
.cpf-rules__dot { width: 52%; aspect-ratio: 1; justify-self: center; border-radius: 50%; background: #B8185F; }
.cpf-sheet { list-style: none; margin: 0; padding: clamp(6px, 1vw, 12px) clamp(20px, 2.6vw, 40px); border-radius: 34px; background: #FFFFFF; }
.cpf-rule { display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 18px; padding: 24px 0; border-top: 1px solid #EADBD3; }
.cpf-rule:first-child { border-top: 0; }
.cpf-rule__mat {
    position: relative;
    display: grid;
    place-items: center;
    width: 64px;
    height: 64px;
    border-radius: 50%;
    overflow: hidden;
    --bi-wash: #FFFFFF;
}
.cpf-rule__mat img { object-fit: contain; padding: 7px; }
.cpf-rule__line { margin: 0; font-size: 15.5px; line-height: 1.65; color: #3A1626; }
.cpf-rule__links { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0 0; }
.cpf-rule__links a {
    display: inline-flex;
    align-items: center;
    min-height: 36px;
    padding: 0 14px;
    border-radius: 999px;
    background: #FFF8F2;
    border: 1px solid #EADBD3;
    color: #9C134F;
    font-size: 13.5px;
    font-weight: 700;
    text-decoration: none;
    transition: background-color 0.18s ease, border-color 0.18s ease;
}
.cpf-rule__links a:hover { background: #FBE3EC; border-color: #F3C6D7; }
.cpf-rule__links a:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }

/* Open positions: cream, the heading, a small icon stage and the button beside the clay job cards. */
.cpf-pos { background: #FFF8F2; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.cpf-pos__in {
    display: grid;
    grid-template-columns: minmax(0, 0.34fr) minmax(0, 1fr);
    grid-template-rows: auto 1fr;
    gap: 28px clamp(28px, 4vw, 72px);
}
.cpf-pos__list { grid-column: 2; grid-row: 1 / span 2; min-width: 0; }
.cpf-pos__more { grid-column: 1; grid-row: 2; align-self: start; }
.cpf-pos__stage {
    margin-top: clamp(24px, 2.4vw, 36px);
    max-width: 210px;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 56px;
    gap: 10px;
    align-items: end;
}
.cpf-pos__round { grid-row: 1 / 3; display: grid; place-items: center; aspect-ratio: 1; border-radius: 50%; background: #FFFFFF; border: 1px solid #EADBD3; }
.cpf-pos__round .bi { width: 50%; height: auto; }
.cpf-pos__apricot { display: grid; place-items: center; aspect-ratio: 1; border-radius: 100% 14px 14px 14px; background: #FFDCC6; --bi-wash: #FFFFFF; }
.cpf-pos__apricot .bi { width: 66%; height: auto; }
.cpf-pos__dot { width: 52%; aspect-ratio: 1; justify-self: center; border-radius: 50%; background: #B8185F; }
.cpf-go, .cpf-claim__go {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
    min-height: 56px;
    padding: 0 10px 0 28px;
    border: 0;
    border-radius: 999px;
    background: #B8185F;
    color: #FFFFFF;
    font: inherit;
    font-size: 16.5px;
    font-weight: 700;
    line-height: 1.2;
    text-decoration: none;
    cursor: pointer;
    box-shadow: 0 3px 0 #7E0F40, 0 12px 24px rgba(184, 24, 95, 0.16);
    transition: transform 0.15s ease, background-color 0.15s ease;
}
.cpf-go:hover, .cpf-claim__go:hover { background: #9C134F; transform: translateY(-2px); }
.cpf-go:active, .cpf-claim__go:active { transform: translateY(2px); }
.cpf-go:focus-visible, .cpf-claim__go:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; box-shadow: 0 3px 0 #7E0F40; }
.cpf-go__arrow {
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.18);
    transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}
.cpf-go:hover .cpf-go__arrow, .cpf-claim__go:hover .cpf-go__arrow { transform: translateX(4px); }

/* Similar employers: white, the heading beside a strip of employers; one lifts, the rest step back. */
.cpf-sim { background: #FFFFFF; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.cpf-sim__in {
    display: grid;
    grid-template-columns: minmax(0, 0.34fr) minmax(0, 1fr);
    gap: clamp(28px, 4vw, 72px);
    align-items: center;
}
/* Six employers at most (MAX_SIMILAR_EMPLOYERS): three across, two on a
   phone, so a full strip never leaves one alone on a second row (auto-fill
   made five and one at 1440). (2026-12-09: six across fitted only the old
   1500 pixel band; in the reading box a column would be under 130 pixels
   and cut long names.) */
.cpf-strip {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 18px 14px;
}
.cpf-strip > li { min-width: 0; }
.cpf-strip__link {
    display: grid;
    justify-items: center;
    align-content: start;
    gap: 10px;
    padding: 10px 6px 12px;
    border-radius: 26px;
    text-align: center;
    text-decoration: none;
    transition: opacity 200ms ease-out, transform 250ms ease-out;
}
.cpf-strip__link:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }
.cpf-sim__mark {
    display: grid;
    place-items: center;
    width: 96px;
    height: 96px;
    margin-bottom: 4px;
    border-radius: 50%;
    background-color: #FBE3EC;
    background-position: center;
    background-repeat: no-repeat;
    background-size: contain;
    background-origin: content-box;
    color: #9C134F;
    font-family: var(--font-heading);
    font-size: 42px;
    line-height: 1;
    transition: box-shadow 250ms ease-out;
}
.cpf-strip > li:nth-child(3n + 2) .cpf-sim__mark { background-color: #DCEFE3; color: #23704E; }
.cpf-strip > li:nth-child(3n + 3) .cpf-sim__mark { background-color: #FFDCC6; color: #3A1626; }
.cpf-strip > li:nth-child(n) .cpf-sim__mark--logo { padding: 16px; background-color: #FFFFFF; border: 1px solid #EADBD3; }
.cpf-strip .ce-hover-title {
    max-width: 100%;
    white-space: normal;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    font-size: 15px;
    line-height: 1.3;
}
.cpf-sim__count { font-size: 13.5px; font-weight: 700; color: #9C134F; }
.cpf-strip:has(.cpf-strip__link:hover) .cpf-strip__link:not(:hover),
.cpf-strip:has(.cpf-strip__link:focus-visible) .cpf-strip__link:not(:focus-visible) { opacity: 0.5; }
.cpf-strip__link:hover, .cpf-strip__link:focus-visible { transform: translateY(-5px); }
.cpf-strip__link:hover .cpf-sim__mark, .cpf-strip__link:focus-visible .cpf-sim__mark { box-shadow: 0 14px 18px rgba(58, 22, 38, 0.12); }

/* Questions: blush, the heading and a small question bubble beside the
   answers: 96 to 112 pixels wide, its icon a little over half of that
   (2026-12-09: it was up to 200, its icon 116). */
.cpf-faq { background: #FBE3EC; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.cpf-faq__in {
    display: grid;
    grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
    gap: clamp(28px, 4.6vw, 88px);
    align-items: start;
}
.cpf-faq__bubble {
    display: grid;
    place-items: center;
    width: clamp(96px, 7vw, 112px);
    aspect-ratio: 1;
    margin-top: clamp(24px, 2.4vw, 36px);
    border-radius: 50% 50% 50% 10px;
    background: #FFFFFF;
}
.cpf-faq__bubble .bi { width: 57%; height: auto; }
.cpf-faq__list { min-width: 0; }

/* The claim step: apricot, a building in a small white arch beside the
   prompt and the form. The arch is 104 to 128 pixels wide, its icon at most
   72 (2026-12-09: it was up to 240, its icon 139). */
.cpf-claim { background: #FFDCC6; padding: var(--be-band-pad-y) var(--be-band-gutter); }
.cpf-claim__card {
    display: grid;
    grid-template-columns: clamp(104px, 9vw, 128px) minmax(0, 1fr);
    gap: clamp(24px, 4vw, 72px);
    align-items: center;
}
.cpf-claim__arch {
    display: grid;
    place-items: center;
    aspect-ratio: 4 / 5;
    border-radius: 50% 50% 16px 16px / 40% 40% 16px 16px;
    background: #FFFFFF;
}
.cpf-claim__arch .bi { width: 56%; height: auto; }
.cpf-claim__body { min-width: 0; max-width: 760px; }
.cpf-claim__title {
    display: flex;
    align-items: center;
    gap: 14px;
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: var(--be-h2);
    line-height: 1.1;
    letter-spacing: -0.02em;
    color: #3A1626;
    overflow-wrap: break-word;
}
.cpf-claim__check { flex: none; width: 40px; height: 40px; color: #23704E; }
.cpf-claim__intro { margin: 14px 0 0; max-width: 640px; font-size: 17px; line-height: 1.6; color: #4E3440; }
.cpf-claim__body > .cpf-claim__go { margin-top: 26px; }
.cpf-claim__go--plain { gap: 10px; padding: 0 26px; }
.cpf-claim__go:disabled { cursor: wait; opacity: 0.6; transform: none; background: #B8185F; }
.cpf-claim__form {
    display: grid;
    gap: 16px;
    max-width: 640px;
    margin-top: 24px;
    padding: clamp(20px, 2.4vw, 30px);
    border-radius: 28px;
    background: #FFFFFF;
}
.cpf-claim__form label { display: block; margin-bottom: 6px; font-size: 14px; font-weight: 700; color: #3A1626; }
.cpf-claim__form label span { font-weight: 400; color: #6B4655; }
.cpf-claim__field {
    display: block;
    width: 100%;
    padding: 11px 14px;
    border-radius: 14px;
    border: 1px solid #EADBD3;
    background: #FFF8F2;
    color: #3A1626;
    font: inherit;
    font-size: 16px;
}
.cpf-claim__field::placeholder { color: #6B4655; opacity: 1; }
.cpf-claim__field:focus { border-color: #B8185F; outline: 3px solid #B8185F; outline-offset: 2px; }
.cpf-claim__field:disabled { opacity: 0.7; }
.cpf-claim__field--note { resize: vertical; }
.cpf-claim__error { display: flex; align-items: flex-start; gap: 8px; margin: 0; font-size: 14.5px; line-height: 1.5; color: #DC2626; }
.cpf-claim__error svg { flex: none; margin-top: 2px; }
.cpf-claim__row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.cpf-claim__quiet {
    min-height: 52px;
    padding: 0 22px;
    border: 0;
    border-radius: 999px;
    background: #FFFFFF;
    box-shadow: inset 0 0 0 1px #EADBD3;
    color: #4E3440;
    font: inherit;
    font-size: 15px;
    font-weight: 700;
    cursor: pointer;
    transition: color 0.2s ease, box-shadow 0.2s ease;
}
.cpf-claim__quiet:hover { color: #9C134F; box-shadow: inset 0 0 0 1px #B8185F; }
.cpf-claim__quiet:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
.cpf-claim__quiet:disabled { cursor: default; opacity: 0.6; }

/* Motion: screen only, never for reduced motion, and a waiting state only with script. */
@media screen and (prefers-reduced-motion: no-preference) {
    .cpf-meta li {
        animation: cpf-pop 0.62s cubic-bezier(0.2, 1.3, 0.4, 1) both;
        animation-delay: calc(0.3s + var(--i, 0) * 90ms);
    }
    .cpf-faq .cfaq-item[open] .faq-answer { animation: cpf-rise 0.52s cubic-bezier(0.22, 1, 0.36, 1) both; }
}
@keyframes cpf-pop {
    from { opacity: 0; transform: translateY(12px) scale(0.6); }
    to { opacity: 1; transform: none; }
}
@keyframes cpf-rise {
    from { opacity: 0; transform: translateY(14px); }
    to { opacity: 1; transform: none; }
}
@media screen and (scripting: enabled) and (prefers-reduced-motion: no-preference) {
    .cpf-fact {
        opacity: 0;
        transform: translateY(22px);
        transition: opacity 460ms ease-out calc(var(--i, 0) * 90ms),
            transform 640ms cubic-bezier(0.22, 1, 0.36, 1) calc(var(--i, 0) * 90ms);
    }
    .cpf-facts.is-in .cpf-fact { opacity: 1; transform: none; }
    .cpf-stat__bar i { transform: scaleY(0.34); transition: transform 600ms cubic-bezier(0.2, 1.3, 0.4, 1) calc(420ms + var(--i, 0) * 80ms); }
    .cpf-facts.is-in .cpf-stat__bar i { transform: none; }
    .cpf-steps span { transform: translateY(110%); transition: transform 700ms cubic-bezier(0.22, 1, 0.36, 1) calc(320ms + var(--i, 0) * 100ms); }
    .cpf-facts.is-in .cpf-steps span { transform: none; }

    .cpf-chips > * { opacity: 0; }
    .cpf-where__in.is-in .cpf-chips > * {
        animation: cpf-pop 0.46s cubic-bezier(0.2, 1.3, 0.4, 1) both;
        animation-delay: calc(min(var(--i, 0), 12) * 40ms);
    }

    .cpf-rules__stage > span, .cpf-pos__stage > span, .cpf-faq__bubble { opacity: 0; }
    .cpf-rules__in.is-in .cpf-rules__stage > span,
    .cpf-pos__head.is-in .cpf-pos__stage > span,
    .cpf-faq__head.is-in .cpf-faq__bubble { animation: cpf-pop 0.62s cubic-bezier(0.2, 1.3, 0.4, 1) both; }
    .cpf-rules__in.is-in .cpf-rules__blush, .cpf-pos__head.is-in .cpf-pos__apricot { animation-delay: 0.12s; }
    .cpf-rules__in.is-in .cpf-rules__dot, .cpf-pos__head.is-in .cpf-pos__dot { animation-delay: 0.24s; }
    .cpf-sheet > li { opacity: 0; transition: opacity 520ms ease-out calc(min(var(--i, 0), 8) * 90ms + 120ms); }
    .cpf-rules__in.is-in .cpf-sheet > li { opacity: 1; }

    .cpf-strip > li { opacity: 0; transition: opacity 480ms ease-out calc(var(--i, 0) * 70ms); }
    .cpf-strip.is-in > li { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
    a.cpf-meta__pill, .cpf-where .ce-chip, .cpf-rule__links a, .cpf-go, .cpf-claim__go, .cpf-go__arrow,
    .cpf-strip__link, .cpf-sim__mark, .cpf-claim__quiet { transition: none; }
    .cpf-strip__link:hover, .cpf-strip__link:focus-visible { transform: none; }
    .cpf-claim .animate-spin { animation: none; }
}

/* Below 1280 px the positions band stacks: beside the heading column the
   clay job cards cut their titles, employers and towns short (1024). */
@media (max-width: 1279px) {
    .cpf-pos__in { grid-template-columns: minmax(0, 1fr); grid-template-rows: none; }
    .cpf-pos__list, .cpf-pos__more { grid-column: auto; grid-row: auto; }
    .cpf-pos__stage { display: none; }
}
/* Below 1024 px the hero's arch, once it drops under the words, stands in
   the middle; the fact tiles and the two column bands stack, and the icon
   stage and the bubble beside a heading drop out. */
@media (max-width: 1023px) {
    .cpf-arch { margin: 0 auto; }
    .cpf-facts { grid-template-columns: minmax(0, 1fr); }
    .cpf-facts--0 .cpf-fact--pay, .cpf-facts--1 .cpf-fact--pay, .cpf-facts--2 .cpf-fact--pay,
    .cpf-facts--1 .cpf-fact--side, .cpf-facts--2 .cpf-fact--side { grid-column: auto; grid-row: auto; }
    .cpf-where__in, .cpf-rules__in, .cpf-sim__in, .cpf-faq__in { grid-template-columns: minmax(0, 1fr); }
    .cpf-rules__stage, .cpf-faq__bubble { display: none; }
}
@media (max-width: 760px) {
    .cpf-hero__copy { flex-basis: 100%; }
    .cpf-claim__card { grid-template-columns: minmax(0, 1fr); }
    .cpf-mark { width: 72px; height: 72px; font-size: 36px; }
    .cpf-meta li, .cpf-meta__pill { width: 100%; }
    .cpf-rule { grid-template-columns: 52px minmax(0, 1fr); gap: 14px; }
    .cpf-rule__mat { width: 52px; height: 52px; }
    .cpf-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .cpf-sim__mark { width: 80px; height: 80px; font-size: 36px; }
    .cpf-go, .cpf-claim__go, .cpf-claim__quiet { width: 100%; }
}
`;
