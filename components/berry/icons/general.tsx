/* The "ink and wash" icon family: general meanings: jobs, pay, reading, contact, place, trust.
   Each icon is drawn by hand on a 64 by 64 grid: one soft wash shape first,
   then the object in plum ink line (no class), with fills named by class
   (bi-f paper, bi-t tint, bi-lt leaf tint, bi-p berry, bi-l leaf, bi-s apricot,
   bi-i solid ink, bi-k a cream line on a colour, bi-h and bi-h2 heavier
   strokes). The colours live in app/globals.css, so a ground can re-theme
   them. Show one with components/berry/BerryIcon.tsx. */
import type { ReactNode } from 'react';

export const briefcase: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <path d="M24 19v-4.500a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3V19" />
        <rect className="bi-f" x="8" y="19" width="48" height="33" rx="5" />
        <path d="M8 32h19.500M36.500 32H56" />
        <rect className="bi-p" x="27.500" y="27.500" width="9" height="9" rx="2.200" />
    </>
);

export const people: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <circle className="bi-f" cx="17" cy="23.500" r="5" />
        <path className="bi-t" d="M7 45c0-7.500 4.500-12.500 10-12.500S27 37.500 27 45z" />
        <circle className="bi-f" cx="47" cy="23.500" r="5" />
        <path className="bi-t" d="M37 45c0-7.500 4.500-12.500 10-12.500S57 37.500 57 45z" />
        <circle className="bi-f" cx="32" cy="26.500" r="6.500" />
        <path className="bi-p" d="M19 53c0-9 5.800-15 13-15s13 6 13 15z" />
    </>
);

export const resume: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <rect className="bi-f" x="14" y="8" width="36" height="48" rx="5" />
        <rect className="bi-t" x="19" y="13" width="12.500" height="14" rx="3" />
        <circle className="bi-i" cx="25.250" cy="18.300" r="2.500" />
        <path d="M21 26.800c.6-2.500 2.200-3.800 4.250-3.800s3.650 1.300 4.250 3.800" />
        <path className="bi-h2" d="M36 16.500h9" />
        <path d="M36 23.500h7M19 35h26M19 42h26M19 49h15" />
    </>
);

export const bookmark: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <rect className="bi-f" x="8" y="16" width="46" height="36" rx="5" />
        <path d="M15 26h16M15 33h16M15 42h32" />
        <path className="bi-p" d="M37 10h12v24l-6-5-6 5z" />
    </>
);

export const handshake: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <path className="bi-p" d="M5 38 12 21l8 3.500-7 17z" />
        <path className="bi-l" d="M59 38 52 21l-8 3.500 7 17z" />
        <path className="bi-f" d="M20 24.500c4-2.500 8.500-4 12-4s8 1.500 12 4l7 17-11 8c-2 1.500-4.500 1.500-6.500.3L13 41.500z" />
        <path d="M43 24.500c-4 .3-8 1.600-11 4l-5.500 4.500c-1.600 1.300-1.200 3.800.7 4.400 1.300.4 2.700.1 3.700-.8L35 33" />
        <path d="M47 44 40 37.500M42 48l-6.500-6M36.500 50.500l-5-4.500" />
    </>
);

export const target: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <circle className="bi-f" cx="30" cy="35" r="20" />
        <circle className="bi-t" cx="30" cy="35" r="12.500" />
        <circle className="bi-p" cx="30" cy="35" r="5.500" />
        <path d="M30 35 50 15" />
        <path className="bi-s" d="M45 13v6h6l5-5h-6V8z" />
    </>
);

export const megaphone: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <rect className="bi-t" x="8" y="26" width="11" height="12" rx="2.500" />
        <path className="bi-f" d="M21 38.500 23.800 48h6l-2.600-8.500" />
        <path className="bi-f" d="M19 26 42 15v34L19 38z" />
        <ellipse className="bi-p" cx="42" cy="32" rx="4" ry="17" />
        <path d="M51 24.500 55.500 21.500M52 32h5.500M51 39.500l4.500 3" />
    </>
);

export const inbox: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <path className="bi-t" d="M8 37 14 24h36l6 13" />
        <rect className="bi-f" x="21" y="9" width="22" height="30" rx="3" />
        <path d="M26 16h12M26 22h12" />
        <path className="bi-p" d="M8 37h13l3 5h16l3-5h13v11a5 5 0 0 1-5 5H13a5 5 0 0 1-5-5z" />
    </>
);

export const money: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <rect className="bi-lt" x="6" y="12" width="42" height="27" rx="4" />
        <circle className="bi-f" cx="27" cy="25.500" r="6.500" />
        <circle className="bi-i" cx="13" cy="25.500" r="2" />
        <circle className="bi-i" cx="41" cy="25.500" r="2" />
        <path className="bi-s" d="M36 38v12c0 2.200 4.500 4 10 4s10-1.800 10-4V38" />
        <ellipse className="bi-s" cx="46" cy="38" rx="10" ry="4" />
        <path d="M36 42.500c0 2.200 4.500 4 10 4s10-1.800 10-4M36 47c0 2.200 4.500 4 10 4s10-1.800 10-4" />
    </>
);

export const wallet: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <rect className="bi-lt" x="14" y="10" width="32" height="16" rx="2.500" />
        <rect className="bi-f" x="7" y="18" width="46" height="34" rx="5" />
        <path className="bi-p" d="M57 28.500H44a6.500 6.500 0 0 0 0 13h13z" />
        <circle className="bi-f" cx="44.500" cy="35" r="1.600" />
    </>
);

export const percent: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <path className="bi-p" d="M7 32 20.500 17.600a5 5 0 0 1 3.700-1.600H50a4 4 0 0 1 4 4v24a4 4 0 0 1-4 4H24.200a5 5 0 0 1-3.700-1.600z" />
        <circle className="bi-f" cx="18.500" cy="32" r="3" />
        <path className="bi-k" d="M30 42.500 44 21.500" />
        <circle className="bi-k" cx="31.500" cy="25" r="3.300" />
        <circle className="bi-k" cx="42.500" cy="39" r="3.300" />
    </>
);

export const chart: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <rect className="bi-t" x="12" y="38" width="8" height="14" rx="1.500" />
        <rect className="bi-t" x="27" y="31" width="8" height="21" rx="1.500" />
        <rect className="bi-p" x="42" y="23" width="8" height="29" rx="1.500" />
        <path d="M8 52h48" />
        <path d="M16 29 31 22 46 11" />
        <circle className="bi-f" cx="16" cy="29" r="2.600" />
        <circle className="bi-f" cx="31" cy="22" r="2.600" />
        <circle className="bi-f" cx="46" cy="11" r="2.600" />
    </>
);

export const trendUp: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <path className="bi-lt" d="M11 44 24 31l9 7 14-14.800V51H11z" />
        <path d="M47 23.200 52 18M44 18h8v8" />
    </>
);

export const documentIcon: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <path className="bi-f" d="M16 7h20l13 13v32a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V11a4 4 0 0 1 4-4z" />
        <path className="bi-p" d="M36 7v9a4 4 0 0 0 4 4h9z" />
        <path className="bi-h2" d="M19 26h12" />
        <path d="M19 34h23M19 41h23M19 48h15" />
    </>
);

export const book: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <path className="bi-p" d="M6 18v32c9-1.500 18 0 26 4 8-4 17-5.500 26-4V18" />
        <path className="bi-f" d="M32 18c-6-4-14-5.500-22-4.500v32c8-1 16 .5 22 4.500z" />
        <path className="bi-f" d="M32 18c6-4 14-5.500 22-4.500v32c-8-1-16 .5-22 4.500z" />
        <path d="M16 22.500c3.700-.3 7.300.4 10.500 1.800M16 30c3.700-.3 7.300.4 10.500 1.800M48 22.500c-3.700-.3-7.300.4-10.500 1.800M48 30c-3.700-.3-7.300.4-10.500 1.800" />
    </>
);

export const checklist: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <rect className="bi-f" x="13" y="11" width="38" height="46" rx="5" />
        <rect className="bi-p" x="23" y="7" width="18" height="8.500" rx="3" />
        <path d="m19 25.500 2.700 2.700 4.800-5.200M19 36.500l2.700 2.700 4.800-5.200M19 47.500l2.700 2.700 4.800-5.200" />
        <path d="M31 26h13M31 37h13M31 48h9" />
    </>
);

export const graduation: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <path className="bi-f" d="M17 28v11c0 4 6.700 7 15 7s15-3 15-7V28" />
        <path className="bi-p" d="M32 12 58 23 32 34 6 23z" />
        <path d="M32 23l18 6.500V40" />
        <path className="bi-s" d="M47.500 40h5l1.500 7h-8z" />
    </>
);

export const award: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <path className="bi-p" d="M21 6h9l5 20h-9z" />
        <path className="bi-t" d="M43 6h-9l-5 20h9z" />
        <circle className="bi-s" cx="32" cy="39" r="15" />
        <path d="M32 31.500l2.300 4.600 5 .7-3.600 3.500.8 5-4.500-2.400-4.500 2.400.8-5-3.600-3.500 5-.7z" />
    </>
);

export const newspaper: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <path className="bi-t" d="M16 24H9a3 3 0 0 0-3 3v22a5 5 0 0 0 10 0" />
        <path className="bi-f" d="M16 49V13a3 3 0 0 1 3-3h33a3 3 0 0 1 3 3v36a5 5 0 0 1-5 5H11a5 5 0 0 0 5-5z" />
        <rect className="bi-p" x="22" y="16" width="27" height="8" rx="2" />
        <rect className="bi-t" x="22" y="30" width="11" height="10" rx="2" />
        <path d="M38 31.500h11M38 38.500h11M22 46.500h27" />
    </>
);

export const school: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <rect className="bi-t" x="8" y="35" width="13" height="19" rx="1.500" />
        <rect className="bi-t" x="43" y="35" width="13" height="19" rx="1.500" />
        <path d="M32 21V8" />
        <path className="bi-p" d="M32 8h11l-3 4 3 4H32z" />
        <path className="bi-f" d="M20 54V31l12-10 12 10v23" />
        <circle className="bi-s" cx="32" cy="33" r="3.500" />
        <path className="bi-p" d="M27 54v-7.500a5 5 0 0 1 10 0V54" />
        <path d="M12.500 42h4M47.500 42h4M5 54h54" />
    </>
);

export const question: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <path className="bi-p" d="M32 9C19 9 9 17.500 9 28.500c0 6 3 11.200 8 14.700L15 53l11.500-5.500c1.800.4 3.600.5 5.500.5 13 0 23-8.500 23-19.500S45 9 32 9z" />
        <path className="bi-k" d="M26.500 23.500c0-3.300 2.500-5.500 5.500-5.500s5.500 2.200 5.500 5c0 4.500-5.500 4.500-5.500 9" />
        <circle className="bi-k" cx="32" cy="38.500" r="1" />
    </>
);

export const lightbulb: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <path className="bi-s" d="M32 8c-8.800 0-16 7-16 15.800 0 5.700 2.900 9.200 5.300 12 1.700 2 2.700 3.700 2.700 6.200v1h16v-1c0-2.500 1-4.200 2.700-6.200 2.400-2.800 5.300-6.300 5.300-12C48 15 40.800 8 32 8z" />
        <path className="bi-f" d="M24 43h16v6a4 4 0 0 1-4 4h-8a4 4 0 0 1-4-4z" />
        <path d="M24 48h16M24.500 22a8 8 0 0 1 6-6.500" />
        <path d="M9 13l3.500 2.500M55 13l-3.500 2.500M6 27h4.500M58 27h-4.500" />
    </>
);

export const mail: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <rect className="bi-f" x="8" y="15" width="48" height="34" rx="5" />
        <path className="bi-p" d="M9.500 18 32 35l22.500-17" />
    </>
);

export const message: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <path className="bi-p" d="M30 9h20a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6v6l-7-6H30a6 6 0 0 1-6-6V15a6 6 0 0 1 6-6z" />
        <path className="bi-f" d="M14 23h22a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H22l-8 7v-7a6 6 0 0 1-6-6V29a6 6 0 0 1 6-6z" />
        <g className="bi-i">
            <circle cx="18" cy="35" r="2.200" />
            <circle cx="25" cy="35" r="2.200" />
            <circle cx="32" cy="35" r="2.200" />
        </g>
    </>
);

export const send: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <path className="bi-p" d="M56 9 28 36l12 19z" />
        <path className="bi-f" d="M56 9 7 27l21 9z" />
    </>
);

export const calendar: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <rect className="bi-f" x="9" y="13" width="46" height="42" rx="5" />
        <path className="bi-p" d="M9 18a5 5 0 0 1 5-5h36a5 5 0 0 1 5 5v8H9z" />
        <path className="bi-h2" d="M21 8v9M43 8v9" />
        <g className="bi-i">
            <circle cx="18" cy="35" r="2.200" />
            <circle cx="27" cy="35" r="2.200" />
            <circle cx="36" cy="35" r="2.200" />
            <circle cx="18" cy="45" r="2.200" />
            <circle cx="27" cy="45" r="2.200" />
        </g>
        <rect className="bi-s" x="40.500" y="39.500" width="9" height="9" rx="2.500" />
    </>
);

export const clock: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <circle className="bi-f" cx="32" cy="32" r="22" />
        <path d="M32 14v3M50 32h-3M32 50v-3M14 32h3" />
        <path d="M32 21.500V32l8 5.500" />
        <circle className="bi-p" cx="32" cy="32" r="3.400" />
    </>
);

export const clockHalf: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <circle className="bi-f" cx="32" cy="32" r="22" />
        <path className="bi-p" d="M32 10a22 22 0 0 1 0 44z" />
        <path d="M14 32h3.500M32 14v3" />
        <circle className="bi-i" cx="32" cy="32" r="2.800" />
    </>
);

export const timer: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <path d="M32 16v-4.500M46.500 20.500l2.800-2.800" />
        <rect className="bi-p" x="25" y="6" width="14" height="6" rx="2.500" />
        <circle className="bi-f" cx="32" cy="35" r="19" />
        <path className="bi-t" d="M32 35V19a16 16 0 0 1 13.900 24z" />
        <circle className="bi-i" cx="32" cy="35" r="2.600" />
    </>
);

export const map: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <path className="bi-f" d="M7 16l15-5 20 6 15-5v37l-15 5-20-6-15 5z" />
        <path className="bi-t" d="M22 11l20 6v37l-20-6z" />
        <path d="M14 42c4 0 6-6 11-6s7 5 12 5 7-8 11-13" />
        <circle className="bi-i" cx="13" cy="42" r="2.400" />
        <circle className="bi-p" cx="48.500" cy="27" r="3.800" />
    </>
);

export const globe: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <circle className="bi-lt" cx="32" cy="32" r="21" />
        <ellipse className="bi-f" cx="32" cy="32" rx="9" ry="21" />
        <path d="M11 32h42M14 21.500h36M14 42.500h36" />
    </>
);

export const home: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <rect className="bi-f" x="40" y="12" width="6" height="14" />
        <path className="bi-f" d="M15 25.800V50a4 4 0 0 0 4 4h26a4 4 0 0 0 4-4V25.800L32 11z" />
        <path d="M9 31 32 11l23 20" />
        <path className="bi-t" d="M27 54V44a5 5 0 0 1 10 0v10" />
        <path className="bi-p" d="M32 37c-4.500-2.800-6.500-5.300-6.500-7.700a3.200 3.200 0 0 1 6.500-1 3.200 3.200 0 0 1 6.500 1c0 2.400-2 4.900-6.500 7.700z" />
    </>
);

export const telehealth: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <rect className="bi-f" x="11" y="11" width="42" height="35" rx="4" />
        <rect className="bi-t" x="15.500" y="15.500" width="33" height="26" rx="2" />
        <circle className="bi-p" cx="32" cy="25" r="4.500" />
        <path className="bi-p" d="M22.500 41.500c0-5.500 4.200-9 9.500-9s9.500 3.500 9.500 9z" />
        <path className="bi-f" d="M5 46h54v2a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" />
    </>
);

export const hospital: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <rect className="bi-t" x="7" y="27" width="16" height="27" rx="1.500" />
        <rect className="bi-t" x="41" y="27" width="16" height="27" rx="1.500" />
        <path className="bi-f" d="M21 54V13a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v41" />
        <path className="bi-p" d="M32 29c-4.800-3-7-5.600-7-8.200a3.500 3.500 0 0 1 7-1.100 3.500 3.500 0 0 1 7 1.100c0 2.600-2.200 5.200-7 8.200z" />
        <rect className="bi-t" x="27" y="44" width="10" height="10" />
        <path className="bi-s" d="M21.500 44.500 25 38.500h14l3.500 6z" />
        <path d="M11.500 35h7M11.500 43h7M45.500 35h7M45.500 43h7M5 54h54" />
    </>
);

export const shield: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <path className="bi-f" d="M32 7l19 7v15c0 12.500-8 21.500-19 26-11-4.500-19-13.500-19-26V14z" />
        <path className="bi-p" d="M32 13.500l13 4.800V29c0 8.800-5.500 15.300-13 18.800C24.500 44.300 19 37.800 19 29V18.300z" />
        <path className="bi-k" d="m25.500 30 4.500 4.500 8.500-9" />
    </>
);

export const lock: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <path className="bi-h2" d="M21.500 29v-7a10.500 10.500 0 0 1 21 0v7" />
        <rect className="bi-p" x="13" y="28" width="38" height="27" rx="5" />
        <circle className="bi-k" cx="32" cy="39" r="3.200" />
        <path className="bi-k" d="M32 42.200V47" />
    </>
);

export const key: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <path className="bi-h2" d="M28.500 29.500 52 53M44 45l-5 5M49.500 50.500 46 54" />
        <circle className="bi-p" cx="21" cy="22" r="11" />
        <circle className="bi-f" cx="18.500" cy="19.500" r="3.500" />
    </>
);

export const star: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <path className="bi-p" d="M30 15 35.600 27.300 49 28.800 39 37.900 41.800 51.200 30 44.500 18.200 51.200 21 37.900 11 28.800 24.400 27.300z" />
        <path className="bi-s" d="M50 6c.7 4 3 6.300 7 7-4 .7-6.300 3-7 7-.7-4-3-6.300-7-7 4-.7 6.300-3 7-7z" />
    </>
);

export const sparkle: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <path className="bi-p" d="M27 16c1.600 9.500 6.500 14.400 16 16-9.500 1.600-14.400 6.500-16 16-1.600-9.500-6.500-14.400-16-16 9.500-1.600 14.400-6.500 16-16z" />
        <path className="bi-s" d="M47 8c.8 4.600 3.400 7.200 8 8-4.600.8-7.200 3.400-8 8-.8-4.600-3.400-7.200-8-8 4.600-.8 7.200-3.400 8-8z" />
        <path className="bi-f" d="M48 40c.6 3.400 2.600 5.400 6 6-3.400.6-5.400 2.600-6 6-.6-3.400-2.600-5.400-6-6 3.400-.6 5.400-2.600 6-6z" />
    </>
);

export const rocket: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <g transform="rotate(45 32 32)">
            <path className="bi-s" d="M27 43h10l-1.500 6.500L32 56l-3.500-6.500z" />
            <path className="bi-p" d="M24 32l-7 6v10l7-4z" />
            <path className="bi-p" d="M40 32l7 6v10l-7-4z" />
            <path className="bi-f" d="M32 6c6.500 5.500 9 13 9 21v17H23V27c0-8 2.500-15.500 9-21z" />
            <circle className="bi-t" cx="32" cy="25" r="4.500" />
        </g>
    </>
);

export const gift: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <path className="bi-p" d="M32 21c-3-6-10.500-9.500-13-5.500-2 3.500 4 5.500 13 5.500z" />
        <path className="bi-p" d="M32 21c3-6 10.500-9.500 13-5.500 2 3.500-4 5.500-13 5.500z" />
        <rect className="bi-f" x="12" y="30" width="40" height="24" rx="3" />
        <rect className="bi-f" x="9" y="21" width="46" height="10" rx="3" />
        <rect className="bi-p" x="28" y="21" width="8" height="33" />
    </>
);

export const lightning: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <circle className="bi-s" cx="32" cy="33" r="20" />
        <path className="bi-p" d="M37 8 20 35h12l-5 21 19-28H34z" />
    </>
);

export const trophy: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <path d="M20 15h-6v4c0 5.500 3.500 9 8 9.500M44 15h6v4c0 5.500-3.500 9-8 9.500" />
        <path className="bi-s" d="M20 10h24v14c0 7.200-5.400 12.500-12 12.500S20 31.200 20 24z" />
        <path d="M32 36.500V44" />
        <rect className="bi-p" x="21" y="44" width="22" height="9" rx="2.500" />
    </>
);

export const heartPulse: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <path className="bi-p" d="M32 54C20 46 9 37 9 25.500 9 18.500 14.500 13 21 13c4.800 0 8.800 2.700 11 6.500C34.200 15.700 38.200 13 43 13c6.500 0 12 5.500 12 12.500C55 37 44 46 32 54z" />
        <path className="bi-k" d="M11.500 33H21l3.500-6 4.500 12 5-16 4.500 10h14" />
        <path d="M5 33h3.500M55.500 33H59" />
    </>
);

export const eye: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <path className="bi-f" d="M7 32c6-9.500 14.500-15.500 25-15.500S51 22.500 57 32c-6 9.500-14.500 15.500-25 15.500S13 41.500 7 32z" />
        <circle className="bi-p" cx="32" cy="32" r="10" />
        <circle className="bi-i" cx="32" cy="32" r="4.200" />
        <circle className="bi-k" cx="34.800" cy="29.200" r=".8" />
    </>
);

export const cursor: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <path className="bi-p" d="M24 17v34.800l8.700-8 5.800 13.100 5.800-2.400-5.800-12.800h10.200z" />
        <path d="M21.900 11.400 20.200 6.700M18.400 15 13.700 13.200" />
    </>
);

export const embed: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <rect className="bi-f" x="8" y="14" width="48" height="36" rx="5" />
        <path className="bi-p" d="M8 24v-5a5 5 0 0 1 5-5h38a5 5 0 0 1 5 5v5z" />
        <circle className="bi-k" cx="14.500" cy="19" r="1.100" />
        <circle className="bi-k" cx="21" cy="19" r="1.100" />
        <circle className="bi-k" cx="27.500" cy="19" r="1.100" />
        <path d="M24 31 18 37l6 6M40 31l6 6-6 6M35 29l-6 16" />
    </>
);

export const bug: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <path d="M29 16.500c-.8-3-2.500-5.200-5-6.500M35 16.500c.8-3 2.500-5.200 5-6.500" />
        <path d="M18 30 12.500 26.800M16 38h-6.500M18 46l-5.500 3.200M46 30l5.500-3.200M48 38h6.500M46 46l5.500 3.200" />
        <circle className="bi-i" cx="32" cy="21" r="6.500" />
        <circle className="bi-p" cx="32" cy="38" r="16" />
        <path d="M32 22v32" />
        <path className="bi-k" d="M21.200 36.100a11 11 0 0 1 5.300-7.600" />
    </>
);

export const consent: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <circle className="bi-f" cx="23" cy="18" r="7" />
        <path className="bi-t" d="M8 45v-1.500c0-8.500 6.500-14.500 15-14.500s15 6 15 14.500V45z" />
        <rect className="bi-p" x="25" y="35" width="32" height="19" rx="9.500" />
        <circle className="bi-f" cx="47.500" cy="44.500" r="6" />
    </>
);
