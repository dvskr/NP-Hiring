/**
 * The employer UI kit: the parts every signed-in employer screen and the post
 * a job flow are built from. README.md beside this file says when to use each
 * one, with an example.
 *
 *   import { EmpPage, EmpPageHeader, EmpCard, EmpButton } from '@/components/employer/ui';
 *
 * Every part must sit inside the zone (EmpZone). app/employer and
 * app/post-job put their pages in it; a page outside both wraps itself.
 */
export { EMP_ZONE_CLASS, EmpZone, type EmpZoneProps } from './EmpZone';
export { EmpPage, EmpPageHeader, EmpSection, type EmpPageHeaderProps, type EmpPageProps, type EmpSectionProps } from './Page';
export { EmpCard, EmpCardHeader, EmpPanel, type EmpCardHeaderProps, type EmpCardProps, type EmpPanelProps } from './Card';
export {
    EmpActions,
    EmpButton,
    EmpButtonLink,
    EmpIconButton,
    EmpLink,
    type EmpActionsProps,
    type EmpButtonLinkProps,
    type EmpButtonProps,
    type EmpButtonSize,
    type EmpButtonVariant,
    type EmpIconButtonProps,
    type EmpLinkProps,
} from './Button';
export { EMP_POST_STATUSES, EmpPill, EmpStatusPill, type EmpPillProps, type EmpPostStatus, type EmpStatusPillProps } from './StatusPill';
export { EmpStateMark, type EmpStateMarkProps } from './StateMark';
export { EmpChip, type EmpChipProps } from './Chip';
export { EmpProgressLine, type EmpProgressLineProps } from './ProgressLine';
export { EmpUsageMeter, type EmpUsageMeterProps } from './UsageMeter';
export { EmpEmptyState, type EmpEmptyStateProps } from './EmptyState';
export {
    EmpSkeleton,
    EmpSkeletonBlock,
    EmpSkeletonCards,
    EmpSkeletonRows,
    type EmpSkeletonBlockProps,
    type EmpSkeletonCardsProps,
    type EmpSkeletonProps,
    type EmpSkeletonRowsProps,
    type EmpSkeletonShape,
} from './Skeleton';
export { EmpAnnounce, EmpNotice, type EmpAnnounceProps, type EmpNoticeProps, type EmpNoticeTone } from './Notice';
export {
    EmpCheckbox,
    EmpField,
    EmpInput,
    EmpSelect,
    EmpTextarea,
    type EmpCheckboxProps,
    type EmpFieldControl,
    type EmpFieldProps,
    type EmpInputProps,
    type EmpSelectProps,
    type EmpTextareaProps,
} from './Field';
export { EmpNextSteps, type EmpNextStep, type EmpNextStepsProps } from './NextSteps';
export { EmpStepList, EmpStepRow, type EmpStepListProps, type EmpStepRowProps } from './StepRow';
export { EmpDetails, type EmpDetailsProps } from './Details';
export { EmpTabLink, EmpTabPanel, EmpTabs, nextTabId, type EmpTabItem, type EmpTabLinkProps, type EmpTabPanelProps, type EmpTabsProps } from './Tabs';
export type { EmpLinkAction, EmpTone } from './types';
