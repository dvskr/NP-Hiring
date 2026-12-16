/**
 * Shared pure helpers for Employer Desk tokens and allowance rings.
 */
export const TOKEN_TONES = 7;

export function tokenTone(id: string): number {
    let hash = 0x811c9dc5;
    for (let i = 0; i < id.length; i++) {
        hash ^= id.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash % TOKEN_TONES;
}

export interface AllowanceLike {
    used: number;
    limit: number;
}

export interface GaugeFigures {
    left: number | null;
    limit: number | null;
    unlimited: boolean;
    segments: number | null;
    fraction: number;
}

export const GAUGE_MAX_SEGMENTS = 40;

export function gaugeFigures(allowance: AllowanceLike | null | undefined): GaugeFigures | null {
    if (!allowance || allowance.limit === 0) return null;
    if (allowance.limit < 0) return { left: null, limit: null, unlimited: true, segments: null, fraction: 1 };
    const left = Math.max(0, allowance.limit - allowance.used);
    return {
        left,
        limit: allowance.limit,
        unlimited: false,
        segments: allowance.limit <= GAUGE_MAX_SEGMENTS ? allowance.limit : null,
        fraction: left / allowance.limit,
    };
}
