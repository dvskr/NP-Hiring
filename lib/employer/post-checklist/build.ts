/**
 * buildChecklist(facts, flags, now): the post checklist of one post, as a
 * pure function of our own records about it (PostFacts), the feature flags
 * and the clock. It never queries, never reads the browser, and never throws
 * on a missing fact: an unknown value leaves its row not done or its line
 * out. Section 4.2 of the employer journey spec is the rule book.
 *
 * Rows that do not apply are absent, not greyed. A feature whose flag is off
 * has no row and no words anywhere in the result.
 */
import { config } from '@/lib/config';
import { displayJobTitle } from '@/lib/display-job-title';
import { applicationsClosed } from '@/lib/jobs/role-at-a-glance';
import { CANONICAL_STATE_CODES } from '@/lib/us-states';
import * as words from './copy';
import type { RowWords } from './copy';
import { canRenew, daysLeftOf, isClosing, isLivePhase, phaseOf, renewalDaysFor, renewedOn } from './policy';
import { employerShareLinks } from './share-links';
import type {
  ChecklistAllowance, ChecklistFlags, ChecklistGroup, ChecklistRow, ChecklistRowId,
  IncludedLine, PostChecklist, PostFacts, PostPhase, ShareLinks,
} from './types';

/** Used when the caller passes no site address (the short link route's own fallback). */
export const DEFAULT_BASE_URL = 'https://nphiring.com';

/** The edit form fields a row opens (/jobs/edit/{token}?fix={field}). */
export const EDIT_FIELDS = { easyApply: 'applyOnPlatform', pay: 'salaryMin', screening: 'screeningQuestions' } as const;

/** Where a post's checklist page lives (unit C2). */
export function checklistPageHref(employerJobId: string): string {
  return `/employer/jobs/${encodeURIComponent(employerJobId)}`;
}

export interface BuildOptions { baseUrl?: string }

interface Context {
  facts: PostFacts;
  flags: ChecklistFlags;
  now: Date;
  phase: PostPhase;
  live: boolean;
  closing: boolean;
  daysLeft: number | null;
  allowance: ChecklistAllowance | null;
  share: ShareLinks | null;
}

const enc = encodeURIComponent;
const positive = (n: number | null | undefined): boolean => typeof n === 'number' && n > 0;
const filled = (s: string | null | undefined): boolean => typeof s === 'string' && s.trim() !== '';

function makeRow(
  id: ChecklistRowId, group: ChecklistGroup, counted: boolean, done: boolean, w: RowWords, href: string | null,
): ChecklistRow {
  return { id, group, counted, done, title: w.title, detail: w.detail, action: href ? { label: w.actionLabel, href } : null };
}

function editHref(facts: PostFacts, field: string): string | null {
  return facts.editToken ? `/jobs/edit/${enc(facts.editToken)}?fix=${field}` : null;
}

function allowanceOf(facts: PostFacts, live: boolean): ChecklistAllowance | null {
  if (!live || facts.allowanceApplies !== true) return null;
  if (facts.unlocksInCycle == null || facts.inmailsInCycle == null) return null;
  const limits = config.getTierLimits(facts.pricingTier ?? undefined);
  if (!Number.isFinite(limits.candidateUnlocksPerPosting) || !Number.isFinite(limits.inmailsPerPosting)) return null;
  return {
    unlocksUsed: facts.unlocksInCycle,
    unlocksLimit: limits.candidateUnlocksPerPosting,
    messagesUsed: facts.inmailsInCycle,
    messagesLimit: limits.inmailsPerPosting,
  };
}

// ─── Set up and reach rows (live phases only) ──────────────────────────────

function easyApplyRow(ctx: Context): ChecklistRow {
  const done = ctx.facts.applyOnPlatform === true;
  const w = words.easyApplyWords({ done, contactEmail: ctx.facts.contactEmail, notifies: ctx.facts.notifyOnApplication });
  return makeRow('easy_apply', 'setup', true, done, w, editHref(ctx.facts, EDIT_FIELDS.easyApply));
}

/** Only on a post known to have no pay; the row leaves once either end is set. */
function payRow(ctx: Context): ChecklistRow | null {
  const { minSalary, maxSalary } = ctx.facts;
  if (minSalary === undefined || maxSalary === undefined) return null;
  if (positive(minSalary) || positive(maxSalary)) return null;
  return makeRow('pay_shown', 'setup', true, false, words.payWords(), editHref(ctx.facts, EDIT_FIELDS.pay));
}

/** Flag on, and messages left to invite with or invitations already sent. */
function inviteRowPresent(ctx: Context): boolean {
  if (!ctx.flags.talentInvites || !ctx.live) return false;
  const sent = (ctx.facts.invites?.invited ?? 0) > 0;
  const left = ctx.allowance ? ctx.allowance.messagesLimit - ctx.allowance.messagesUsed : 0;
  return sent || left > 0;
}

function inviteRow(ctx: Context): ChecklistRow {
  const done = (ctx.facts.invites?.invited ?? 0) > 0;
  const w = words.inviteWords({ done, invites: ctx.facts.invites });
  return makeRow('invite_matches', 'reach', true, done, w, `${checklistPageHref(ctx.facts.employerJobId)}/invite`);
}

/** The talent pool filtered to the post's license states, else the job's state; a nationwide role gets none. */
export function talentPoolStates(facts: PostFacts): string[] {
  const known = new Set(CANONICAL_STATE_CODES);
  const codes = (list: readonly (string | null | undefined)[] | null | undefined): string[] =>
    [...new Set((list ?? []).filter((c): c is string => typeof c === 'string').map((c) => c.trim().toUpperCase()))]
      .filter((c) => known.has(c));
  const limited = (list: string[]): string[] => (list.length < known.size ? list.sort() : []);
  const license = codes(facts.licenseStates);
  if (license.length > 0) return limited(license);
  if (facts.isRemote === true) return limited(codes(facts.eligibleStateCodes));
  return codes([facts.stateCode]);
}

function talentPoolHref(ctx: Context): string {
  if (ctx.flags.aiTalentSearch) return `/employer/candidates?postingId=${enc(ctx.facts.employerJobId)}`;
  const states = talentPoolStates(ctx.facts);
  return states.length > 0 ? `/employer/candidates?states=${states.join(',')}` : '/employer/candidates';
}

function talentPoolRow(ctx: Context, counted: boolean): ChecklistRow {
  const { unlocksInCycle, savedCandidates, outreachConversations } = ctx.facts;
  const done = positive(unlocksInCycle) || positive(savedCandidates) || positive(outreachConversations);
  const w = words.talentPoolWords({ done, allowance: ctx.allowance, aiSearch: ctx.flags.aiTalentSearch });
  return makeRow('talent_pool', 'reach', counted, done, w, talentPoolHref(ctx));
}

function shareRow(ctx: Context): ChecklistRow {
  const visits = ctx.facts.shareVisits ?? 0;
  const done = visits > 0;
  return makeRow('share', 'reach', true, done, words.shareWords({ done, visits }), ctx.share?.copy ?? null);
}

function companyProfileRow(ctx: Context): ChecklistRow {
  const done = filled(ctx.facts.companyLogoUrl) && filled(ctx.facts.companyDescription);
  return makeRow('company_profile', 'setup', false, done, words.companyProfileWords({ done }), '/employer/settings?section=company');
}

function screeningRow(ctx: Context): ChecklistRow | null {
  if (ctx.facts.applyOnPlatform !== true) return null;
  const questions = ctx.facts.screeningQuestions ?? 0;
  const done = questions > 0;
  const w = words.screeningWords({ done, questions, knockouts: ctx.facts.screeningKnockouts ?? 0 });
  return makeRow('screening', 'setup', false, done, w, editHref(ctx.facts, EDIT_FIELDS.screening));
}

function setupAndReachRows(ctx: Context): ChecklistRow[] {
  if (!ctx.live) return [];
  const invites = inviteRowPresent(ctx);
  return [
    easyApplyRow(ctx),
    payRow(ctx),
    invites ? inviteRow(ctx) : null,
    talentPoolRow(ctx, !invites),
    shareRow(ctx),
    companyProfileRow(ctx),
    screeningRow(ctx),
  ].filter((r): r is ChecklistRow => r !== null);
}

// ─── Respond rows (every phase) ────────────────────────────────────────────

function repliesRow(ctx: Context): ChecklistRow | null {
  const unread = ctx.facts.unreadMessages ?? 0;
  if (unread <= 0) return null;
  const href = ctx.facts.unreadConversationId ? `/messages?c=${enc(ctx.facts.unreadConversationId)}` : '/messages';
  return makeRow('replies', 'respond', false, false, words.repliesWords({ unread }), href);
}

/** Any application received; done once none is left in status "applied". */
function applicantsRow(ctx: Context): ChecklistRow | null {
  const total = ctx.facts.applications ?? 0;
  const fresh = ctx.facts.newApplications;
  if (total <= 0 || fresh == null) return null;
  const w = words.applicantsWords({ total, fresh });
  return makeRow('applicants', 'respond', false, fresh === 0, w, `/employer/applicants?jobId=${enc(ctx.facts.jobId)}`);
}

function renewRow(ctx: Context): ChecklistRow | null {
  if (!(ctx.closing || ctx.phase === 'ended') || !canRenew(ctx.facts, ctx.now)) return null;
  const days = renewalDaysFor(ctx.facts, ctx.now) ?? config.durationDays;
  const w = words.renewWords({ endsOn: ctx.facts.expiresAt ?? null, ended: ctx.phase === 'ended', days });
  return makeRow('renew', 'respond', false, false, w, `/employer/dashboard?renew=${enc(ctx.facts.jobId)}`);
}

function respondRows(ctx: Context): ChecklistRow[] {
  return [repliesRow(ctx), applicantsRow(ctx), renewRow(ctx)].filter((r): r is ChecklistRow => r !== null);
}

// ─── Already working for this post ─────────────────────────────────────────

function includedLines(ctx: Context): IncludedLine[] {
  if (!ctx.live) return [];
  const f = ctx.facts;
  const lines: Array<IncludedLine | null> = [
    f.isFeatured === true && f.expiresAt ? { id: 'featured', text: words.featuredLine(f.expiresAt) } : null,
    { id: 'alerts', text: words.alertsLine(f.firstAlertSentAt ?? null) },
    // The job page publishes the markup only while applications are open (review L2).
    applicationsClosed({ employmentClass: f.employmentClass, applyBy: f.applyBy }, ctx.now)
      ? null
      : { id: 'google', text: words.googleLine() },
    f.applyOnPlatform === true ? { id: 'match_score', text: words.matchScoreLine() } : null,
    f.applyOnPlatform === true && f.notifyOnApplication === true && filled(f.contactEmail)
      ? { id: 'emailed_to', text: words.emailedToLine((f.contactEmail as string).trim()) }
      : null,
    f.isVerifiedEmployer === true ? { id: 'verified', text: words.verifiedLine() } : null,
  ];
  return lines.filter((l): l is IncludedLine => l !== null);
}

// ─── The next step ─────────────────────────────────────────────────────────

const REACH_ORDER: readonly ChecklistRowId[] = ['easy_apply', 'pay_shown', 'invite_matches', 'talent_pool', 'share'];
const SETUP_ONLY_ORDER: readonly ChecklistRowId[] = ['company_profile', 'screening'];
export const MAX_NEXT_STEPS = 3;

/**
 * Section 4.2, first match wins: reply, review applicants, then by phase.
 * Ended: renew. Active: renew if closing, else nothing. Setup and short: the
 * first row not done in REACH_ORDER (and, in setup only, the optional rows
 * after it); short never offers an optional row. Closing with nothing else
 * to do: renew.
 */
export function orderNextSteps(rows: readonly ChecklistRow[], phase: PostPhase, closing: boolean): ChecklistRow[] {
  const open = (id: ChecklistRowId): ChecklistRow | undefined => rows.find((r) => r.id === id && !r.done);
  const steps: Array<ChecklistRow | undefined> = [open('replies'), open('applicants')];
  if (phase === 'ended' || (phase === 'active' && closing)) steps.push(open('renew'));
  if (phase === 'setup' || phase === 'short') {
    const ids = phase === 'setup' ? [...REACH_ORDER, ...SETUP_ONLY_ORDER] : REACH_ORDER;
    for (const id of ids) {
      const candidate = open(id);
      if (candidate && (phase === 'setup' || candidate.counted)) steps.push(candidate);
    }
    if (closing) steps.push(open('renew'));
  }
  return steps.filter((r): r is ChecklistRow => r !== undefined);
}

// ─── The checklist ─────────────────────────────────────────────────────────

function contextOf(facts: PostFacts, flags: ChecklistFlags, now: Date, baseUrl: string): Context {
  const phase = phaseOf(facts, now);
  const live = isLivePhase(phase);
  const daysLeft = daysLeftOf(facts, now);
  return {
    facts, flags, now, phase, live, daysLeft,
    closing: isClosing(phase, daysLeft),
    allowance: allowanceOf(facts, live),
    share: live ? employerShareLinks(facts.jobId, displayJobTitle(facts.jobTitle), baseUrl) : null,
  };
}

function figuresOf(facts: PostFacts): PostChecklist['figures'] {
  const easyApply = facts.applyOnPlatform === true;
  return {
    // People's views (lib/people-counting.ts).
    views: facts.humanViewCount ?? 0,
    applyClicks: facts.applyClickCount ?? 0,
    applications: easyApply ? facts.applications ?? 0 : null,
    newApplications: easyApply ? facts.newApplications ?? 0 : null,
  };
}

export function buildChecklist(facts: PostFacts, flags: ChecklistFlags, now: Date, options: BuildOptions = {}): PostChecklist {
  const ctx = contextOf(facts, flags, now, options.baseUrl || DEFAULT_BASE_URL);
  const rows = [...setupAndReachRows(ctx), ...respondRows(ctx)];
  const counted = rows.filter((r) => r.counted);
  const nextSteps = orderNextSteps(rows, ctx.phase, ctx.closing).slice(0, MAX_NEXT_STEPS);
  return {
    employerJobId: facts.employerJobId,
    jobId: facts.jobId,
    jobTitle: displayJobTitle(facts.jobTitle),
    jobSlug: facts.jobSlug ?? null,
    phase: ctx.phase,
    closing: ctx.closing,
    daysLeft: ctx.daysLeft,
    endsAt: facts.expiresAt ? facts.expiresAt.toISOString() : null,
    postedAt: facts.postedAt ? facts.postedAt.toISOString() : null,
    renewedAt: renewedOn(facts.postedAt, facts.cycleStartedAt)?.toISOString() ?? null,
    rows,
    included: includedLines(ctx),
    progress: { done: counted.filter((r) => r.done).length, total: counted.length },
    nextStep: nextSteps[0] ?? null,
    nextSteps,
    allowance: ctx.allowance,
    figures: figuresOf(facts),
    share: ctx.share,
  };
}
