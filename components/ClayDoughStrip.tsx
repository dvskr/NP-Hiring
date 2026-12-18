import { Fragment, type CSSProperties } from 'react';
import Link from 'next/link';
import StripPauseKey from '@/components/home/StripPauseKey';

/* The employer masthead: the owner's pick ("C. Masthead", 2026-12-09) for
   the homepage strip, built from the approved mock-ups (a computer 1440
   pixels wide and a phone 390 wide). It sits on the blush band with no box
   around it: a centred label, then one rail of employer names set large in
   the site's serif, each with its open roles raised beside it in berry and a
   solid berry leaf between two names. The rail slides slowly, stops while
   the pointer is on it or one of its links has keyboard focus, stops for
   the visit when the pause key above it is pressed, and stands still for a
   reader who asks for reduced motion.

   Static CSS only: no template interpolation in a style block (styled-jsx
   dynamic styles deadlock Turbopack). The one value that varies, how many
   names a pass carries, reaches the stylesheet as a custom property. */

/** One employer on the rail: display name, live job count, and where it links. */
export interface EmployerChip {
    name: string;
    count: number;
    /**
     * The company profile when it is indexable, else a keyword search
     * (components/EmployerTrustSection.tsx buildEmployerChips decides).
     */
    href: string;
}

interface ClayDoughStripProps {
    employers: EmployerChip[];
    /** The live total, formatted (for example "1,200+"), set in berry at the head of the label. */
    jobCountDisplay?: string;
}

/**
 * The fewest names one pass of the rail carries. The rail slides by one pass
 * and starts over, so a pass narrower than the screen would open a gap before
 * the next one; a short list is repeated whole until it is this long. Twelve
 * names span a very wide screen even when every name is short.
 */
export const MIN_RAIL_NAMES = 12;

/* The mock-ups' stylesheet, with two changes that draw nothing differently:
   a real space follows the figure in the label (the mock-up drew that gap as
   0.18em of margin), so the line reads and copies as words; and the track is
   8px taller than the mock-up's, the label's gap and the band's foot 4px
   shorter each, so every name sits where the mock-up draws it while a link's
   focus ring (2px off, 3px wide) stays inside the track, which clips
   whatever crosses its edge.
   The mock-ups looped five names, in 90s on a computer and 60s on a phone;
   here a loop lasts 18s or 12s a name, the same slow pace for any number of
   names. 90s stays as the fallback. */
export const MASTHEAD_CSS = `
.emh {
    background: #FBE3EC;
    padding: 52px 0 42px;
}
.emh-label {
    margin: 0 50px 16px;
    text-align: center;
    text-wrap: balance;
    font-size: 18px;
    font-weight: 600;
    line-height: 1.3;
    color: #3A1626;
}
.emh-num {
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: 30px;
    letter-spacing: -0.01em;
    color: #B8185F;
}
.emh-track {
    position: relative;
    height: 80px;
    overflow: hidden;
    -webkit-mask-image: linear-gradient(to right, transparent 0, #000 110px, #000 calc(100% - 110px), transparent 100%);
    mask-image: linear-gradient(to right, transparent 0, #000 110px, #000 calc(100% - 110px), transparent 100%);
}
.emh-lane {
    position: absolute;
    top: 0;
    left: 0;
    height: 100%;
    display: flex;
    width: max-content;
    animation: emh-slide 90s linear infinite;
    animation-duration: calc(var(--emh-names, 5) * 18s);
}
.emh:has(.eds-pause[aria-pressed='true']) .emh-lane,
.emh-track:hover .emh-lane,
.emh-track:focus-within .emh-lane {
    animation-play-state: paused;
}
@keyframes emh-slide {
    from { transform: translateX(0); }
    to { transform: translateX(-50%); }
}
.emh-pass {
    display: flex;
    align-items: center;
    height: 100%;
}
.emh-item {
    flex: none;
    display: inline-flex;
    align-items: flex-start;
    gap: 7px;
    white-space: nowrap;
    padding: 10px 2px;
    border-radius: 12px;
}
.emh-nm {
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: 40px;
    line-height: 1.12;
    letter-spacing: -0.012em;
    color: #3A1626;
    transition: color 0.18s ease;
}
.emh-ct {
    padding-top: 4px;
    font-size: 15px;
    font-weight: 700;
    line-height: 1;
    color: #B8185F;
    font-variant-numeric: tabular-nums;
}
.emh-item:hover .emh-nm, .emh-item:focus-visible .emh-nm {
    color: #B8185F;
}
.emh-item:focus-visible {
    outline: 3px solid #B8185F;
    outline-offset: 2px;
    box-shadow: none;
}
.emh-sep {
    flex: none;
    width: 86px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #B8185F;
}
.emh-sep svg {
    width: 22px;
    height: 22px;
}
@media (max-width: 760px) {
    .emh { padding: 38px 0 28px; }
    .emh-label { margin: 0 20px 12px; font-size: 15px; }
    .emh-num { font-size: 22px; }
    .emh-track {
        height: 64px;
        -webkit-mask-image: linear-gradient(to right, transparent 0, #000 20px, #000 calc(100% - 20px), transparent 100%);
        mask-image: linear-gradient(to right, transparent 0, #000 20px, #000 calc(100% - 20px), transparent 100%);
    }
    .emh-lane { animation-duration: calc(var(--emh-names, 5) * 12s); }
    .emh-item { gap: 5px; padding: 8px 2px; }
    .emh-nm { font-size: 30px; }
    .emh-ct { padding-top: 3px; font-size: 13.5px; }
    .emh-sep { width: 54px; }
    .emh-sep svg { width: 17px; height: 17px; }
}
@media (prefers-reduced-motion: reduce) {
    .emh-lane { animation: none; }
}
`;

const formatCount = (count: number): string => count.toLocaleString('en-US');

/** What a link says to a screen reader: the name, then its open roles. */
function rolesLabel({ name, count }: EmployerChip): string {
    return `${name}, ${formatCount(count)} open ${count === 1 ? 'role' : 'roles'}`;
}

/** The solid leaf set before each name: berry, its vein cut in the band's blush. */
function LeafMark() {
    return (
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24">
            <path d="M4 20c0-9.4 6.6-16 16-16 0 9.4-6.6 16-16 16z" fill="currentColor" />
            <path d="M5.2 18.8 13.4 10.6" fill="none" stroke="#FBE3EC" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
    );
}

interface RailPassProps {
    names: readonly EmployerChip[];
    /** How many names at the front are the reachable ones; every later name repeats one of them. */
    reachable: number;
}

/**
 * One pass of the rail: a leaf, then a name, for every name. A pass opens on
 * a leaf so the first name starts clear of the faded edge. Only the first
 * `reachable` names are in the tab order and the accessibility tree; a repeat
 * is hidden from both, so a keyboard or screen reader user meets each
 * employer once. A pass with none reachable is the echo, hidden whole.
 */
function RailPass({ names, reachable }: RailPassProps) {
    return (
        <div className="emh-pass" aria-hidden={reachable === 0 ? true : undefined}>
            {names.map((emp, i) => {
                const isRepeat = i >= reachable;
                return (
                    <Fragment key={`${emp.name}-${i}`}>
                        <span className="emh-sep" aria-hidden="true">
                            <LeafMark />
                        </span>
                        <Link
                            href={emp.href}
                            className="emh-item"
                            aria-label={rolesLabel(emp)}
                            aria-hidden={isRepeat ? true : undefined}
                            tabIndex={isRepeat ? -1 : undefined}
                        >
                            <span className="emh-nm">{emp.name}</span>{' '}
                            <span className="emh-ct">{formatCount(emp.count)}</span>
                        </Link>
                    </Fragment>
                );
            })}
        </div>
    );
}

export default function ClayDoughStrip({ employers, jobCountDisplay }: ClayDoughStripProps) {
    // One name per employer, compared without case or outer spaces.
    const seen = new Set<string>();
    const unique = employers.filter((emp) => {
        const key = emp.name.toLowerCase().trim();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });

    if (unique.length === 0) return null;

    const copies = Math.ceil(MIN_RAIL_NAMES / unique.length);
    const pass = Array.from({ length: copies }, () => unique).flat();
    const laneStyle = { '--emh-names': pass.length } as CSSProperties;

    return (
        <section className="emh" aria-label="Employers currently hiring">
            <style>{MASTHEAD_CSS}</style>
            <p className="emh-label">
                {jobCountDisplay ? (
                    <>
                        <span className="emh-num">{jobCountDisplay}</span> roles from teams like these
                    </>
                ) : (
                    'Teams hiring NPs right now'
                )}
            </p>
            {/* The pause key stops the rail for the visit; it names the track
                it controls by its id. */}
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 10 }}><StripPauseKey controls="emh-employer-rail" /></div>
            {/* Two passes of the same names: the lane slides by one and starts
                over, so the second takes the first one's place without a seam. */}
            <div id="emh-employer-rail" className="emh-track">
                <div className="emh-lane" style={laneStyle}>
                    <RailPass names={pass} reachable={unique.length} />
                    <RailPass names={pass} reachable={0} />
                </div>
            </div>
        </section>
    );
}
