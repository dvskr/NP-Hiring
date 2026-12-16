/** Types the parts of the employer UI kit share. */

/**
 * Where an action leads. The post checklist's own actions have this shape
 * (lib/employer/post-checklist), so a checklist row can be handed over as is.
 */
export interface EmpLinkAction {
    readonly label: string;
    readonly href: string;
}

/**
 * The kit's four tints. Teal is good news and the site's own colour, amber
 * asks for attention, red is a failure or something taken away, neutral is
 * everything else. A tint never stands alone: it comes with a full border, an
 * icon and a word.
 */
export type EmpTone = 'teal' | 'amber' | 'red' | 'neutral';
