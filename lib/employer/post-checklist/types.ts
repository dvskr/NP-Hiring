/**
 * The post checklist's contract. Unit C1 owns this file; the screens (the
 * live page, the post page, the dashboard card) and the employer emails build
 * against it, and nobody else changes it. Fields may be added; none may be
 * removed or change meaning.
 *
 * A row's `done` comes only from our own records about the post (PostFacts),
 * never from a click, a visit or anything kept in the browser.
 */

export type ChecklistRowId =
  | 'easy_apply' | 'pay_shown' | 'invite_matches' | 'talent_pool' | 'share'
  | 'company_profile' | 'screening' | 'applicants' | 'replies' | 'renew';
export type ChecklistGroup = 'setup' | 'reach' | 'respond';
export type PostPhase = 'not_live' | 'setup' | 'short' | 'active' | 'ended';

export interface ChecklistAction { label: string; href: string }
export interface ChecklistRow {
  id: ChecklistRowId;
  group: ChecklistGroup;
  counted: boolean;          // false = optional or respond
  done: boolean;
  title: string;             // changes with done, e.g. "Easy Apply is on"
  detail: string;            // one sentence built from the facts
  action: ChecklistAction | null;
}

export type IncludedLineId = 'featured' | 'alerts' | 'google' | 'match_score' | 'emailed_to' | 'verified';
export interface IncludedLine { id: IncludedLineId; text: string }

export interface ShareLinks { copy: string; linkedin: string; email: string }

export interface ChecklistAllowance {
  unlocksUsed: number;
  unlocksLimit: number;
  messagesUsed: number;
  messagesLimit: number;
}

export interface PostChecklist {
  employerJobId: string;
  jobId: string;
  jobTitle: string;
  jobSlug: string | null;
  phase: PostPhase;
  closing: boolean;
  /** Whole US Central calendar days to the end date, 0 on its last day and after; null with no end date. */
  daysLeft: number | null;
  /** The end date as ISO, for "until {date}" and "Ended {date}"; null with no end date. */
  endsAt: string | null;
  /** When the posting was made (employer_jobs.created_at) as ISO, for "Posted {date}". */
  postedAt: string | null;
  /** When it was last renewed as ISO (policy.ts renewedOn), for "Renewed {date}"; null if never renewed. */
  renewedAt: string | null;
  rows: ChecklistRow[];
  included: IncludedLine[];
  progress: { done: number; total: number };
  /** The one next step (first of nextSteps), or null. */
  nextStep: ChecklistRow | null;
  /** Up to three next steps in the order of section 4.2, for "Three things to do next". */
  nextSteps: ChecklistRow[];
  allowance: ChecklistAllowance | null;
  /** applications and newApplications are null on an external post. */
  figures: { views: number; applyClicks: number; applications: number | null; newApplications: number | null };
  share: ShareLinks | null;  // null when not live
}

export interface ChecklistFlags { talentInvites: boolean; aiTalentSearch: boolean }

export interface InviteFigures { invited: number; read: number; replied: number; applied: number }

/**
 * Everything the builder knows about one post. Identity is required; every
 * other fact may be missing (undefined) or known to be empty (null), and the
 * builder treats a missing fact as unknown: its row stays not done, or its
 * line is left out. loadPostFacts (facts.ts) fills every field.
 */
export interface PostFacts {
  employerJobId: string;
  jobId: string;
  jobTitle: string;
  jobSlug?: string | null;
  editToken?: string | null;

  // State of the posting
  paymentStatus?: string | null;
  fundingSource?: string | null;
  pricingTier?: string | null;
  /** employer_jobs.created_at */
  postedAt?: Date | null;
  /** cycleStart(posting) from lib/tier-limits.ts: a renewal moves it forward. */
  cycleStartedAt?: Date | null;
  /** jobs.created_at, the anchor of the one-year renewal cap. */
  jobCreatedAt?: Date | null;
  isPublished?: boolean | null;
  isManuallyUnpublished?: boolean | null;
  archivedAt?: Date | null;
  adminHoldAt?: Date | null;
  expiresAt?: Date | null;
  /**
   * The post's own closing date (jobs.apply_by) and employment class: once that date has passed on a post with the
   * posting facts, its page carries no Google job markup (applicationsClosed), and the checklist says so (review L2).
   */
  applyBy?: Date | null;
  employmentClass?: string | null;

  // The job as posted
  applyOnPlatform?: boolean | null;
  minSalary?: number | null;
  maxSalary?: number | null;
  isFeatured?: boolean | null;
  isVerifiedEmployer?: boolean | null;
  /** People's views (jobs.human_view_count, lib/people-counting.ts); the retired jobs.view_count is never read. */
  humanViewCount?: number | null;
  applyClickCount?: number | null;
  stateCode?: string | null;
  isRemote?: boolean | null;
  licenseStates?: readonly string[] | null;
  eligibleStateCodes?: readonly string[] | null;
  contactEmail?: string | null;
  notifyOnApplication?: boolean | null;
  companyLogoUrl?: string | null;
  companyDescription?: string | null;

  // Proof, per post
  screeningQuestions?: number | null;
  /** Knockout questions that can decline someone: marked knockout and given an answer. */
  screeningKnockouts?: number | null;
  /** Applications received: consent given, not withdrawn. Knockout rejections included. */
  applications?: number | null;
  /** Of those, still in status "applied". */
  newApplications?: number | null;
  /** Received, less knockout rejections: what the phase rule counts. */
  countedApplications?: number | null;
  lastCountedApplicationAt?: Date | null;
  /** Candidates saved to this post in the current cycle. */
  savedCandidates?: number | null;
  /** getUnlocksForPosting for the current cycle (the gate's own count). */
  unlocksInCycle?: number | null;
  /** getInMailsForPosting for the current cycle (the gate's own count). */
  inmailsInCycle?: number | null;
  /** True when the account gates charge this posting (it is the account's own row). */
  allowanceApplies?: boolean | null;
  /** Conversations the employer started about this post in the cycle: not invitations, not with applicants. */
  outreachConversations?: number | null;
  /** Null when the invitation figures were not read (the feature is off). */
  invites?: InviteFigures | null;
  /** Human visits through the employer's own share links (tag employer-share). */
  shareVisits?: number | null;
  firstAlertSentAt?: Date | null;
  /** Unread messages from candidates about this post, in threads the employer can still open. */
  unreadMessages?: number | null;
  /** The conversation of the newest unread message. */
  unreadConversationId?: string | null;
}

/** What Review prints under "Set up on this post", from the form before payment. */
export interface DraftChecklist {
  applyMethod: 'easy_apply' | 'external';
  /** "Easy Apply on NP Hiring", or the link the post sends candidates to. */
  applyMethodText: string;
  hasInbox: boolean;
  /** The "Applicant inbox and match scores" line for this draft. */
  inboxText: string;
  /** Null on an external draft: screening questions belong to Easy Apply. */
  questions: { count: number; knockouts: number; text: string; actionLabel: string } | null;
  pay: { given: boolean; text: string };
  contactEmail: string | null;
  closing: { choice: 'open' | 'date'; text: string };
}
