/* The "ink and wash" icon family: the first ten: the six home tools and four general meanings.
   Each icon is drawn by hand on a 64 by 64 grid: one soft wash shape first,
   then the object in plum ink line (no class), with fills named by class
   (bi-f paper, bi-t tint, bi-lt leaf tint, bi-p berry, bi-l leaf, bi-s apricot,
   bi-i solid ink, bi-k a cream line on a colour, bi-h and bi-h2 heavier
   strokes). The colours live in app/globals.css, so a ground can re-theme
   them. Show one with components/berry/BerryIcon.tsx. */
import type { ReactNode } from 'react';

export const calculator: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <rect className="bi-f" x="15" y="9" width="27" height="40" rx="5" />
        <rect className="bi-t" x="20" y="14" width="17" height="8" rx="2.5" />
        <g className="bi-i">
            <circle cx="22.500" cy="29" r="2" />
            <circle cx="28.500" cy="29" r="2" />
            <circle cx="34.500" cy="29" r="2" />
            <circle cx="22.500" cy="35.500" r="2" />
            <circle cx="28.500" cy="35.500" r="2" />
            <circle cx="34.500" cy="35.500" r="2" />
            <circle cx="22.500" cy="42" r="2" />
            <circle cx="28.500" cy="42" r="2" />
        </g>
        <circle className="bi-p" cx="45" cy="45" r="10.500" />
        <path className="bi-k" d="M48.500 42.200c-.7-1.300-2-2-3.500-2-2 0-3.400 1.100-3.400 2.700 0 3.500 7 1.800 7 5.300 0 1.700-1.500 2.800-3.600 2.800-1.600 0-3-.8-3.700-2.200M45 38.200v13.600" />
    </>
);

export const license: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <rect className="bi-f" x="7" y="15" width="44" height="31" rx="5" />
        <rect className="bi-t" x="12" y="20.500" width="13" height="14.500" rx="3" />
        <circle className="bi-i" cx="18.500" cy="25.800" r="2.500" />
        <path d="M14.300 34.500c.6-2.600 2.200-3.900 4.200-3.900s3.600 1.300 4.200 3.900" />
        <path d="M30 23.500h15M30 30h15M12 40.500h20" />
        <circle className="bi-l" cx="49" cy="45.500" r="10" />
        <path className="bi-k" d="m44.300 45.700 3.300 3.300 6.300-6.900" />
    </>
);

export const scale: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <path d="M32 15v36M22 52h20" />
        <path d="M13 21.500c6-2.500 12-3.700 19-3.700s13 1.200 19 3.700" />
        <path d="M13 21.500 7 35M13 21.500 19 35M51 21.500 45 35M51 21.500 57 35" />
        <path className="bi-t" d="M5 35h16c0 4.600-3.500 8.200-8 8.200S5 39.600 5 35z" />
        <path className="bi-s" d="M43 35h16c0 4.600-3.500 8.200-8 8.200s-8-3.600-8-8.200z" />
        <circle className="bi-p" cx="32" cy="13.500" r="3.400" />
    </>
);

export const certificate: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <path className="bi-f" d="M17 7h21l10 10v35a4 4 0 0 1-4 4H17a4 4 0 0 1-4-4V11a4 4 0 0 1 4-4z" />
        <path d="M38 7v6.500a3.500 3.500 0 0 0 3.500 3.500H48" />
        <path d="M20 24h18M20 31h21M20 38h9" />
        <path className="bi-p" d="M35 48v11l4.500-3 4.500 3V48" />
        <circle className="bi-p" cx="39.500" cy="44.500" r="8" />
        <path className="bi-k" d="m36 44.700 2.500 2.500 4.500-4.900" />
    </>
);

export const clinic: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <rect className="bi-f" x="12" y="25" width="40" height="29" rx="2" />
        <path className="bi-p" d="M12 13h40l4 11.500c0 3.300-9.600 3.300-9.600 0 0 3.300-9.600 3.300-9.600 0 0 3.300-9.600 3.300-9.600 0 0 3.300-9.600 3.300-9.600 0 0 3.300-9.600 3.300-9.600 0L12 13z" />
        <path className="bi-lt" d="M27 54V41a5 5 0 0 1 10 0v13" />
        <rect className="bi-t" x="16" y="35" width="7" height="9" rx="1.500" />
        <rect className="bi-t" x="41" y="35" width="7" height="9" rx="1.500" />
        <path d="M6 54h52" />
    </>
);

export const bell: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <path className="bi-f" d="M32 9c-8.300 0-13.500 6.200-13.500 14.500V32L13 42.500h38L45.500 32v-8.500C45.500 15.200 40.300 9 32 9z" />
        <path d="M26.500 47.500a5.700 5.700 0 0 0 11 0M32 9V5.500" />
        <circle className="bi-p" cx="47" cy="15.500" r="7.500" />
        <path className="bi-k" d="m45.600 13.300 2-1.300v7.200" />
    </>
);

export const search: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <circle className="bi-f" cx="27" cy="27" r="15" />
        <path d="M19.300 25a8.300 8.300 0 0 1 5.700-5.700" />
        <path className="bi-h" d="m38.800 38.800 12.700 12.700" />
    </>
);

export const building: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <path className="bi-t" d="M9 54V34a3 3 0 0 1 3-3h9v23" />
        <path className="bi-f" d="M21 54V13a3 3 0 0 1 3-3h19a3 3 0 0 1 3 3v41" />
        <g className="bi-s">
            <rect x="26.500" y="16.500" width="5.500" height="5.500" rx="1.200" />
            <rect x="35" y="16.500" width="5.500" height="5.500" rx="1.200" />
            <rect x="26.500" y="26" width="5.500" height="5.500" rx="1.200" />
            <rect x="35" y="26" width="5.500" height="5.500" rx="1.200" />
        </g>
        <path d="M30 54v-9.500h7V54M13.500 38.500h3M13.500 44.500h3" />
        <path d="M5 54h54" />
    </>
);

export const stethoscope: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <path d="M19 10v12.500a10.500 10.500 0 0 0 21 0V10" />
        <path className="bi-h2" d="M16.500 9.500h5M37.500 9.500h5" />
        <path d="M29.500 33v6.500a9.800 9.800 0 0 0 19.600 0V36" />
        <circle className="bi-p" cx="49" cy="31" r="5.200" />
    </>
);

export const pin: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <path className="bi-p" d="M32 56S14.500 40 14.500 26.500a17.500 17.500 0 0 1 35 0C49.500 40 32 56 32 56z" />
        <circle className="bi-f" cx="32" cy="26.500" r="6.800" />
    </>
);
