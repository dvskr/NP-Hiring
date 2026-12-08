import type { CSSProperties } from 'react';
import type { PracticeAuthority } from '@/lib/state-practice-authority';

/**
 * The one colour source for the three AANP tiers on /scope-of-practice.
 * The page's tier pills, legend tiles and count tiles and the explorer's
 * pills all read it, so the two surfaces can never drift apart.
 *
 * Site palette grounds only (no yellow): full practice on leaf tint,
 * reduced on apricot, restricted on blush. Contrast of the words on each
 * ground: leaf on leaf tint 5.0:1, plum on apricot 12.3:1, dark berry on
 * blush 6.6:1.
 */
export const SOP_TIER_TONES: Record<PracticeAuthority, { ground: string; ink: string; edge: string }> = {
    full: { ground: '#DCEFE3', ink: '#23704E', edge: '#B6DBC4' },
    reduced: { ground: '#FFDCC6', ink: '#3A1626', edge: '#F2BFA0' },
    restricted: { ground: '#FBE3EC', ink: '#9C134F', edge: '#F3C6D7' },
};

/** The colours of a tier pill: its ground, its words and its edge. */
export function sopTierStyle(authority: PracticeAuthority): CSSProperties {
    const tone = SOP_TIER_TONES[authority];
    return { backgroundColor: tone.ground, color: tone.ink, border: `1px solid ${tone.edge}` };
}
