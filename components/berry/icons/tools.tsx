/* The "ink and wash" icon family: one per free tool and per guide.
   Each icon is drawn by hand on a 64 by 64 grid: one soft wash shape first,
   then the object in plum ink line (no class), with fills named by class
   (bi-f paper, bi-t tint, bi-lt leaf tint, bi-p berry, bi-l leaf, bi-s apricot,
   bi-i solid ink, bi-k a cream line on a colour, bi-h and bi-h2 heavier
   strokes). The colours live in app/globals.css, so a ground can re-theme
   them. Show one with components/berry/BerryIcon.tsx. */
import type { ReactNode } from 'react';

export const clinicProfit: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <rect className="bi-f" x="8" y="26" width="26" height="26" rx="2" />
        <path className="bi-s" d="M10 16h22l4 10c0 3-10 3-10 0 0 3-10 3-10 0 0 3-10 3-10 0l4-10z" />
        <path className="bi-lt" d="M16 52v-9a5 5 0 0 1 10 0v9" />
        <rect className="bi-f" x="39" y="40" width="6" height="12" />
        <rect className="bi-f" x="45" y="30" width="6" height="22" />
        <rect className="bi-p" x="51" y="18" width="6" height="34" />
        <path d="M5 52h55" />
    </>
);

export const clinicalHours: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <rect className="bi-f" x="13" y="8" width="30" height="44" rx="4" />
        <path className="bi-h2" d="M10 17h6M10 26.500h6M10 36h6" />
        <path d="M21 18h15M21 26h15M21 34h9" />
        <circle className="bi-l" cx="44" cy="44" r="10.500" />
        <path className="bi-k" d="M44 38.500V44l3.800 2.600" />
    </>
);

export const costOfLiving: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <rect className="bi-f" x="10" y="29" width="28" height="23" rx="2" />
        <path className="bi-s" d="M6 30 24 13l18 17z" />
        <path className="bi-lt" d="M19 52v-9a5 5 0 0 1 10 0v9" />
        <path className="bi-p" d="M36 30 45.200 29.300 57.900 42 48 51.900 35.300 39.200z" />
        <circle className="bi-f" cx="41" cy="35" r="2" />
        <path className="bi-k" d="M49.47 39.56c-0.43 -0.81 -1.24 -1.24 -2.17 -1.24c-1.24 0 -2.11 0.68 -2.11 1.67c0 2.17 4.34 1.12 4.34 3.29c0 1.05 -0.93 1.74 -2.23 1.74c-0.99 0 -1.86 -0.5 -2.29 -1.36M47.3 37.08v8.43" />
    </>
);

export const vacancyCost: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <rect className="bi-f" x="14" y="8" width="26" height="23" rx="7" />
        <rect className="bi-t" x="9" y="30" width="36" height="8" rx="4" />
        <path d="M27 38v8M27 46l-9 5M27 46l9 5" />
        <g className="bi-i">
            <circle cx="17" cy="53" r="2.400" />
            <circle cx="37" cy="53" r="2.400" />
        </g>
        <circle className="bi-p" cx="47" cy="44" r="9.500" />
        <path className="bi-k" d="M47 39v5l3.500 2.500" />
    </>
);

export const costPerHire: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <circle className="bi-f" cx="27" cy="18" r="8.500" />
        <path className="bi-t" d="M9 52v-2c0-9.500 8-16 18-16s18 6.500 18 16v2z" />
        <circle className="bi-p" cx="45" cy="44" r="10.500" />
        <path className="bi-k" d="M48.5 41.2c-0.7 -1.3 -2 -2 -3.5 -2c-2 0 -3.4 1.1 -3.4 2.7c0 3.5 7 1.8 7 5.3c0 1.7 -1.5 2.8 -3.6 2.8c-1.6 0 -3 -0.8 -3.7 -2.2M45 37.2v13.6" />
    </>
);

export const credentialingTimeline: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <rect className="bi-f" x="9" y="13" width="44" height="39" rx="5" />
        <path className="bi-p" d="M9 24v-6a5 5 0 0 1 5-5h34a5 5 0 0 1 5 5v6z" />
        <path className="bi-h2" d="M20 9v7M42 9v7" />
        <path d="M17 38h28" />
        <circle className="bi-l" cx="17" cy="38" r="3.600" />
        <circle className="bi-l" cx="31" cy="38" r="3.600" />
        <circle className="bi-f" cx="45" cy="38" r="3.600" />
    </>
);

export const emCoding: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <path className="bi-f" d="M14 8h28v44l-3.500-3-3.500 3-3.500-3-3.500 3-3.500-3-3.500 3-3.500-3-3.500 3z" />
        <path d="M20 17h16M20 24h16M20 31h10" />
        <circle className="bi-p" cx="45" cy="45" r="10.500" />
        <path className="bi-k" d="M43.200 39.500l-1.600 11M48.400 39.500l-1.600 11M40.200 42.400h10.400M39.400 47.600h10.400" />
    </>
);

export const incidentTo: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <circle className="bi-f" cx="18" cy="30" r="6" />
        <path className="bi-p" d="M7 53c0-7.500 4.900-12.500 11-12.500s11 5 11 12.500z" />
        <circle className="bi-f" cx="46" cy="30" r="6" />
        <path className="bi-t" d="M35 53c0-7.500 4.900-12.500 11-12.500s11 5 11 12.500z" />
        <path d="M20 17c4-6 20-6 24 0" />
        <path d="M38.95 15.74L44 17L44.72 11.85" />
    </>
);

export const interviewScorecard: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <rect className="bi-f" x="12" y="8" width="33" height="45" rx="5" />
        <rect className="bi-t" x="17" y="13" width="12" height="12.500" rx="3" />
        <circle className="bi-i" cx="23" cy="17.400" r="2.300" />
        <path d="M19.300 24.600c.6-2.400 2-3.600 3.700-3.600s3.100 1.200 3.700 3.600" />
        <path d="M33 16h7M33 22h5M18 33h18M18 40.500h12" />
        <circle className="bi-p" cx="45" cy="45" r="10.500" />
        <path className="bi-k" d="M45 39.2 46.7 43.25 51.09 43.62 47.76 46.5 48.76 50.78 45 48.5 41.24 50.78 42.24 46.5 38.91 43.62 43.3 43.25z" />
    </>
);

export const jobDescription: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <rect className="bi-f" x="11" y="8" width="32" height="44" rx="4" />
        <path d="M17 17h20M17 24h20M17 31h14M17 38h8" />
        <path className="bi-p" d="M32.800 44.300 46.900 30.200 51.900 35.100 37.700 49.200z" />
        <path className="bi-s" d="M46.900 30.200 49.700 27.300 54.700 32.300 51.900 35.100z" />
        <path className="bi-f" d="M32.800 44.300 37.700 49.200 31 51z" />
    </>
);

export const loanRepayment: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <path className="bi-f" d="M17 26v10c0 3.500 6.700 6.500 15 6.500s15-3 15-6.500V26z" />
        <path className="bi-p" d="M32 11 57 21 32 31 7 21z" />
        <path d="M32 21 14 24.500V35" />
        <path className="bi-h2" d="M14 35v4" />
        <circle className="bi-l" cx="46" cy="45" r="10" />
        <path className="bi-k" d="M49.33 42.34c-0.66 -1.23 -1.9 -1.9 -3.32 -1.9c-1.9 0 -3.23 1.04 -3.23 2.56c0 3.32 6.65 1.71 6.65 5.03c0 1.61 -1.42 2.66 -3.42 2.66c-1.52 0 -2.85 -0.76 -3.52 -2.09M46 38.54v12.92" />
    </>
);

export const offerAnalyzer: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <rect className="bi-f" x="10" y="8" width="32" height="42" rx="4" />
        <path d="M16 17h20M16 24h20M16 31h9M16 43.500c2-4 4-4.500 4.500-1.200s2.800 3 5.500-1.300" />
        <circle className="bi-t" cx="40" cy="40" r="10.500" />
        <path d="M42.98 37.62c-0.59 -1.1 -1.7 -1.7 -2.98 -1.7c-1.7 0 -2.89 0.94 -2.89 2.29c0 2.98 5.95 1.53 5.95 4.5c0 1.44 -1.27 2.38 -3.06 2.38c-1.36 0 -2.55 -0.68 -3.15 -1.87M40 34.22v11.56" />
        <path className="bi-h" d="m47.800 47.800 7 7" />
    </>
);

export const payTransparency: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <rect className="bi-lt" x="7" y="17" width="50" height="30" rx="5" />
        <path className="bi-f" d="M18 32c3.800-6.200 8.400-9 14-9s10.200 2.800 14 9c-3.800 6.200-8.400 9-14 9s-10.200-2.800-14-9z" />
        <circle className="bi-p" cx="32" cy="32" r="5" />
        <g className="bi-i">
            <circle cx="12.500" cy="22.500" r="1.800" />
            <circle cx="51.500" cy="41.500" r="1.800" />
        </g>
    </>
);

export const prescriptiveAuthority: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <rect className="bi-f" x="11" y="8" width="34" height="45" rx="4" />
        <path className="bi-p" d="M11 17v-5a4 4 0 0 1 4-4h26a4 4 0 0 1 4 4v5z" />
        <path d="M18 41V22h6.500a4.500 4.500 0 0 1 0 9H18M23 31l10 10.500M32 32.500l-8 8.500" />
        <circle className="bi-l" cx="46" cy="45" r="10" />
        <path className="bi-k" d="m41.300 45.200 3.300 3.300 6.300-6.900" />
    </>
);

export const practiceRevenue: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <path d="M41 20v6" />
        <rect className="bi-t" x="31" y="9" width="20" height="11" rx="3" />
        <path className="bi-f" d="M14 25h36a3 3 0 0 1 3 2.700L55 44H9l2-16.300A3 3 0 0 1 14 25z" />
        <g className="bi-i">
            <circle cx="18" cy="31.500" r="1.900" />
            <circle cx="24.500" cy="31.500" r="1.900" />
            <circle cx="31" cy="31.500" r="1.900" />
            <circle cx="18" cy="38" r="1.900" />
            <circle cx="24.500" cy="38" r="1.900" />
            <circle cx="31" cy="38" r="1.900" />
        </g>
        <rect className="bi-s" x="37" y="30" width="12" height="10" rx="2" />
        <rect className="bi-p" x="7" y="44" width="50" height="10" rx="2.500" />
        <path className="bi-k" d="M27 49h10" />
    </>
);

export const salaryBenchmark: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <rect className="bi-f" x="10" y="33" width="7" height="20" rx="1.500" />
        <rect className="bi-p" x="22.500" y="23" width="7" height="30" rx="1.500" />
        <rect className="bi-f" x="35" y="28" width="7" height="25" rx="1.500" />
        <rect className="bi-f" x="47.500" y="19" width="7" height="34" rx="1.500" />
        <path d="M26 23V9" />
        <path className="bi-l" d="M26 9h10l-2.500 3.500L36 16H26z" />
        <path d="M6 53h52" />
    </>
);

export const salaryConverter: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <circle className="bi-f" cx="20" cy="21" r="11" />
        <path d="M20 15v6l4 2.500" />
        <rect className="bi-f" x="33" y="32" width="22" height="21" rx="4" />
        <path className="bi-p" d="M33 40v-4a4 4 0 0 1 4-4h14a4 4 0 0 1 4 4v4z" />
        <path d="M36 13c7 .5 12 5 13 12M28 51c-7-.5-12-5-13-12" />
        <path d="M45.02 21.66L49 25L51.91 20.69M18.98 42.34L15 39L12.09 43.31" />
    </>
);

export const specialtyFinder: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <circle className="bi-s" cx="32" cy="32" r="21" />
        <circle className="bi-f" cx="32" cy="32" r="15.500" />
        <g className="bi-i">
            <circle cx="32" cy="20.500" r="1.400" />
            <circle cx="43.500" cy="32" r="1.400" />
            <circle cx="32" cy="43.500" r="1.400" />
            <circle cx="20.500" cy="32" r="1.400" />
        </g>
        <path className="bi-p" d="M40.500 23.500 35 35 29 29z" />
        <path className="bi-f" d="M23.500 40.500 35 35 29 29z" />
    </>
);

export const tailCoverage: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <path d="M32 10V5.500" />
        <path className="bi-p" d="M8 30C8 18 19 10 32 10s24 8 24 20c-2.500-2.500-7.100-2.500-9.600 0-2.500-2.500-7.100-2.500-9.600 0-2.500-2.500-7.100-2.500-9.600 0-2.500-2.500-7.100-2.500-9.600 0-2.500-2.500-7.100-2.500-9.600 0z" />
        <path className="bi-f" d="M22 36h15l6 6v12H22a3 3 0 0 1-3-3V39a3 3 0 0 1 3-3z" />
        <path d="M37 36v6h6M24 43h8M24 48.500h13" />
    </>
);

export const totalComp: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <path className="bi-p" d="M32 11A21 21 0 1 1 24.82 51.73L28.07 42.81A11.5 11.5 0 1 0 32 20.5z" />
        <path className="bi-s" d="M24.82 51.73A21 21 0 0 1 12.27 24.82L21.19 28.07A11.5 11.5 0 0 0 28.07 42.81z" />
        <path className="bi-t" d="M12.27 24.82A21 21 0 0 1 32 11L32 20.5A11.5 11.5 0 0 0 21.19 28.07z" />
        <path d="M34.73 29.82c-0.55 -1.01 -1.56 -1.56 -2.73 -1.56c-1.56 0 -2.65 0.86 -2.65 2.11c0 2.73 5.46 1.4 5.46 4.13c0 1.33 -1.17 2.18 -2.81 2.18c-1.25 0 -2.34 -0.62 -2.89 -1.72M32 26.7v10.61" />
    </>
);

export const travelStipend: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <path d="M20 17V8.500h12V17" />
        <rect className="bi-s" x="12" y="17" width="28" height="32" rx="5" />
        <path d="M20 24v18M32 24v18" />
        <g className="bi-i">
            <circle cx="18" cy="52.500" r="2.600" />
            <circle cx="34" cy="52.500" r="2.600" />
        </g>
        <circle className="bi-p" cx="46" cy="42" r="10" />
        <path className="bi-k" d="M49.33 39.34c-0.66 -1.23 -1.9 -1.9 -3.32 -1.9c-1.9 0 -3.23 1.04 -3.23 2.56c0 3.32 6.65 1.71 6.65 5.03c0 1.61 -1.42 2.66 -3.42 2.66c-1.52 0 -2.85 -0.76 -3.52 -2.09M46 35.54v12.92" />
    </>
);

export const wrvu: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <path className="bi-f" d="M12.95 47A22 22 0 1 1 51.05 47z" />
        <path className="bi-t" d="M16.41 45A18 18 0 0 1 47.59 27L42.83 29.75A12.5 12.5 0 0 0 21.17 42.25z" />
        <path className="bi-p" d="M47.59 27A18 18 0 0 1 47.59 45L42.83 42.25A12.5 12.5 0 0 0 42.83 29.75z" />
        <path className="bi-h2" d="M32 36 42.61 25.39" />
        <circle className="bi-i" cx="32" cy="36" r="3.400" />
    </>
);

export const dnpVsNp: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <path className="bi-f" d="M11 25.5v6.500c0 2.200 3.600 4 8 4s8-1.800 8-4V25.5z" />
        <path className="bi-p" d="M19 18L32.5 24L19 30L5.5 24z" />
        <path d="M19 24L9.5 26.2V34" />
        <path className="bi-h2" d="M9.5 34v3" />
        <path className="bi-f" d="M37 36.5v6.500c0 2.200 3.600 4 8 4s8-1.800 8-4V36.5z" />
        <path className="bi-l" d="M45 29L58.5 35L45 41L31.5 35z" />
        <path d="M45 35L54.5 37.2V45" />
        <path className="bi-h2" d="M54.5 45v3" />
    </>
);

export const certRenewal: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <path d="M42.5 13.81A21 21 0 0 1 42.5 50.19M44.11 45.24L42.5 50.19L47.59 51.27" />
        <path d="M21.5 50.19A21 21 0 0 1 21.5 13.81M19.89 18.76L21.5 13.81L16.41 12.73" />
        <path className="bi-p" d="M32 19 34.8 21.57 38.5 20.74 39.64 24.36 43.26 25.5 42.43 29.2 45 32 42.43 34.8 43.26 38.5 39.64 39.64 38.5 43.26 34.8 42.43 32 45 29.2 42.43 25.5 43.26 24.36 39.64 20.74 38.5 21.57 34.8 19 32 21.57 29.2 20.74 25.5 24.36 24.36 25.5 20.74 29.2 21.57z" />
        <path className="bi-k" d="m27.300 32.200 3.300 3.300 6.300-6.900" />
    </>
);

export const licenseByState: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <path className="bi-f" d="M8 15l15-5 17 5 16-5v35l-16 5-17-5-15 5z" />
        <path className="bi-t" d="M23 10l17 5v35l-17-5z" />
        <rect className="bi-f" x="31" y="34" width="26" height="19" rx="3.500" />
        <circle className="bi-i" cx="37.500" cy="40.500" r="2.300" />
        <path d="M33.800 48.500c.6-2.500 2-3.700 3.700-3.700s3.100 1.200 3.700 3.700M45 40h7M45 45.500h5" />
    </>
);

export const npVsDoctor: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <circle className="bi-f" cx="18.500" cy="20" r="6" />
        <path className="bi-p" d="M8 52v-5c0-6.500 4.700-11 10.500-11S29 40.500 29 47v5z" />
        <path className="bi-k" d="M14 37.800v3.200a4.500 4.500 0 0 0 9 0v-3.200" />
        <circle className="bi-f" cx="18.500" cy="47.800" r="2.400" />
        <circle className="bi-f" cx="45.500" cy="20" r="6" />
        <path className="bi-f" d="M35 52v-5c0-6.500 4.700-11 10.500-11S56 40.500 56 47v5z" />
        <path d="M41 36.900l4.500 6.600 4.500-6.600" />
        <path className="bi-l" d="M45.500 43.500l-2.300 2.800L45.500 52l2.300-5.700z" />
    </>
);

export const npVsPa: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <path d="M12 7 19 24l7-17" />
        <rect className="bi-f" x="9" y="24" width="20" height="29" rx="3.500" />
        <path className="bi-p" d="M9 31v-3.500a3.500 3.500 0 0 1 3.500-3.500h13a3.500 3.500 0 0 1 3.500 3.500V31z" />
        <circle className="bi-i" cx="19" cy="38" r="3" />
        <path d="M14 48c.700-3.200 2.500-4.800 5-4.800s4.300 1.600 5 4.800" />
        <path d="M38 7 45 24l7-17" />
        <rect className="bi-f" x="35" y="24" width="20" height="29" rx="3.500" />
        <path className="bi-l" d="M35 31v-3.500a3.500 3.500 0 0 1 3.500-3.500h13a3.500 3.500 0 0 1 3.500 3.500V31z" />
        <circle className="bi-i" cx="45" cy="38" r="3" />
        <path d="M40 48c.700-3.200 2.500-4.800 5-4.800s4.300 1.600 5 4.800" />
    </>
);

export const npVsRn: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <path className="bi-f" d="M6 54V45h25v-8h27v17z" />
        <circle className="bi-f" cx="18.500" cy="20" r="4.800" />
        <path className="bi-t" d="M12 45v-9.500a6.500 6.500 0 0 1 13 0V45z" />
        <circle className="bi-f" cx="44.500" cy="11.500" r="4.800" />
        <path className="bi-p" d="M38 37v-9.500a6.500 6.500 0 0 1 13 0V37z" />
    </>
);

export const practitioner: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <circle className="bi-f" cx="32" cy="18.500" r="9" />
        <path className="bi-t" d="M11 55v-3c0-10.500 9.400-18 21-18s21 7.500 21 18v3z" />
        <path d="M24 35.500v5.500a8 8 0 0 0 16 0v-5.500" />
        <circle className="bi-p" cx="32" cy="51.500" r="3.600" />
    </>
);

export const practiceAuthority: ReactNode = (
    <>
        <path className="bi-w" d="M8 30c1-13 12-21 25-20s23 9 22 22-11 23-24 23S7 44 8 30z" />
        <path className="bi-lt" d="M10 13h29l3 4h10l-1 10 3 7-6 8-7 1H14l-3-8 2-9z" />
        <path className="bi-h2" d="M40.700 40.700 25 25M28.500 28.500 25 32M33 33l-3.500 3.500" />
        <circle className="bi-p" cx="46" cy="46" r="7.500" />
        <circle className="bi-f" cx="46" cy="46" r="2.500" />
    </>
);

export const taxForms: ReactNode = (
    <>
        <path className="bi-w" d="M9 33C9 19 20 8 33 9s22 10 22 23-9 24-23 24S9 46 9 33z" />
        <rect className="bi-t" x="9" y="7" width="28" height="37" rx="4" />
        <path d="M15 15h12" />
        <rect className="bi-f" x="22" y="15" width="32" height="39" rx="4" />
        <path className="bi-p" d="M42 15h8a4 4 0 0 1 4 4v8z" />
        <circle cx="31" cy="28" r="2.600" />
        <circle cx="41" cy="38" r="2.600" />
        <path d="M42 27 30 39M29 46.500h18" />
    </>
);

export const startupChecklist: ReactNode = (
    <>
        <path className="bi-w" d="M10 34c-1-14 9-25 22-25s24 9 23 23-10 23-23 23-21-8-22-21z" />
        <rect className="bi-f" x="12" y="11" width="32" height="43" rx="4" />
        <rect className="bi-p" x="20" y="7" width="16" height="8" rx="2.500" />
        <path d="m17.500 24.500 2.500 2.500 4.500-5M17.500 33.500l2.500 2.500 4.500-5M28 25h11M28 34h11M28 43h5" />
        <rect x="17.500" y="40" width="6" height="6" rx="1.500" />
        <circle className="bi-l" cx="45" cy="45" r="10.500" />
        <circle className="bi-k" cx="41.600" cy="48.400" r="2.800" />
        <path className="bi-k" d="M43.600 46.400 50 40M47.400 42.600l2 2" />
    </>
);
