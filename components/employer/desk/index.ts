/**
 * The employer desk: the one set of shared parts every signed-in employer screen is built from (desk.css says what
 * each is). Import the stylesheet once on the screen that uses them:
 *   import '@/components/employer/desk/desk.css';
 * Inside the employer zone (.emp) the parts style themselves; a wrapper outside it (the inbox a job seeker shares, a
 * dialog in a portal) carries the class `dk`. An employer page gives its EmpPage the class `dk-page` (one top
 * spacing under the bar).
 */
export { DeskBand, DeskHead, DeskSectionHead, DeskStage, type DeskBack, type DeskBandProps, type DeskHeadProps, type DeskSectionHeadProps, type DeskStageProps } from './DeskStage';
export {
    DeskDial,
    DeskGauge,
    DeskRingFace,
    DeskStepsRing,
    type DeskDialProps,
    type DeskGaugeProps,
    type DeskRingFaceProps,
    type DeskRingSurface,
    type DeskRingTone,
    type DeskStepsRingProps,
} from './DeskRing';
export { DeskTokens, PersonToken, StackToken, initialsOf, type PersonTokenProps, type PersonTokenSize } from './DeskPerson';
export {
    DeskBulkBar,
    DeskConsole,
    DeskDialogCard,
    DeskEmpty,
    DeskFoot,
    DeskNote,
    DeskSheet,
    DeskTicket,
    Padlock,
    type DeskBulkBarProps,
    type DeskDialogCardProps,
    type DeskEmptyProps,
    type DeskNoteProps,
    type DeskNoteTone,
    type DeskSheetProps,
    type DeskTicketProps,
} from './DeskParts';
export { DeskRail } from './DeskRail';
export { InView, useInView } from './use-in-view';

export { tokenTone, gaugeFigures, TOKEN_TONES, GAUGE_MAX_SEGMENTS } from './tokens';
export type { GaugeFigures, AllowanceLike } from './tokens';
