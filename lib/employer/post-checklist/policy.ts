/**
 * The post checklist's rules: the phase a post is in, how long it has left,
 * and whether it can be renewed. Pure: facts and a clock in, an answer out.
 *
 *   not live   unpaid, paused, held by us, or archived
 *   setup      live for less than SETUP_DAYS in its current cycle
 *   short      after setup. Easy Apply: fewer than ACTIVE_MIN_APPLICATIONS
 *              applications and none in the last ACTIVE_RECENT_DAYS. External:
 *              fewer than EXTERNAL_ACTIVE_MIN_CLICKS apply clicks
 *   active     after setup and not short
 *   ended      past its end date
 *
 * A knockout rejection is not an application here: the loader counts
 * countedApplications without them (lib/applications/knockout-note.ts).
 */
import { ctCalendarDaysUntil } from '@/lib/email/format-date';
import { renewalDaysOffered } from '@/lib/employer/renewal-days';
import type { PostFacts, PostPhase } from './types';

export const SETUP_DAYS = 3;
export const CLOSING_DAYS = 14;
export const ACTIVE_MIN_APPLICATIONS = 2;
export const ACTIVE_RECENT_DAYS = 14;
export const EXTERNAL_ACTIVE_MIN_CLICKS = 10;
/** The ?r= tag on the employer's own share links (lib/shortlinks, app/r/[code]). */
export const EMPLOYER_SHARE_TAG = 'employer-share';

const DAY_MS = 24 * 60 * 60 * 1000;
const PAID = 'paid';
const LIVE_PHASES: ReadonlySet<PostPhase> = new Set<PostPhase>(['setup', 'short', 'active']);

export function isLivePhase(phase: PostPhase): boolean {
  return LIVE_PHASES.has(phase);
}

/**
 * The gap past the posting's creation a renewal shows as. The backfill wrote
 * each posting's creation time as its cycle start (lib/tier-limits.ts
 * cycleStart), and no renewal comes within an hour of a post going up.
 */
const RENEWAL_MIN_GAP_MS = 60 * 60 * 1000;

/**
 * When the post was last renewed, or null for one never renewed: its current
 * cycle's start (employer_jobs.entitlement_cycle_started_at, moved by each
 * paid renewal) once that is past its creation. A renewed post's days left
 * count from this day, so this is the day it shows ("Renewed Nov 25"), not the
 * day it was first posted.
 */
export function renewedOn(postedAt: Date | null | undefined, cycleStartedAt: Date | null | undefined): Date | null {
  if (!postedAt || !cycleStartedAt) return null;
  return cycleStartedAt.getTime() - postedAt.getTime() >= RENEWAL_MIN_GAP_MS ? cycleStartedAt : null;
}

function hasEnded(facts: PostFacts, now: Date): boolean {
  return facts.expiresAt != null && facts.expiresAt.getTime() <= now.getTime();
}

/**
 * Held by us or archived stays not live after the end date too; a post that
 * was simply paused or unpublished by the expiry cleanup reads as ended once
 * its date has passed.
 */
function isNotLive(facts: PostFacts, now: Date): boolean {
  if (facts.paymentStatus !== PAID) return true;
  if (facts.archivedAt != null || facts.adminHoldAt != null) return true;
  if (hasEnded(facts, now)) return false;
  return facts.isPublished !== true || facts.isManuallyUnpublished === true;
}

function inSetup(facts: PostFacts, now: Date): boolean {
  if (!facts.cycleStartedAt) return false;
  return now.getTime() - facts.cycleStartedAt.getTime() < SETUP_DAYS * DAY_MS;
}

function isShort(facts: PostFacts, now: Date): boolean {
  if (facts.applyOnPlatform !== true) {
    return (facts.applyClickCount ?? 0) < EXTERNAL_ACTIVE_MIN_CLICKS;
  }
  if ((facts.countedApplications ?? 0) >= ACTIVE_MIN_APPLICATIONS) return false;
  const last = facts.lastCountedApplicationAt;
  const recent = last != null && now.getTime() - last.getTime() < ACTIVE_RECENT_DAYS * DAY_MS;
  return !recent;
}

export function phaseOf(facts: PostFacts, now: Date): PostPhase {
  if (isNotLive(facts, now)) return 'not_live';
  if (hasEnded(facts, now)) return 'ended';
  if (inSetup(facts, now)) return 'setup';
  return isShort(facts, now) ? 'short' : 'active';
}

/**
 * Whole US Central calendar days to the end date, as the employer emails
 * count them: 0 on the last day and after it. Null without an end date.
 */
export function daysLeftOf(facts: PostFacts, now: Date): number | null {
  if (!facts.expiresAt) return null;
  if (hasEnded(facts, now)) return 0;
  return Math.max(0, ctCalendarDaysUntil(facts.expiresAt, now));
}

/** In every live phase, closing once CLOSING_DAYS or fewer remain. */
export function isClosing(phase: PostPhase, daysLeft: number | null): boolean {
  return isLivePhase(phase) && daysLeft !== null && daysLeft <= CLOSING_DAYS;
}

/** Days a renewal bought now would add (0 when none can be sold), or null when unknown. */
export function renewalDaysFor(facts: PostFacts, now: Date): number | null {
  if (!facts.jobCreatedAt) return null;
  return renewalDaysOffered({ expiresAt: facts.expiresAt ?? null, createdAt: facts.jobCreatedAt }, now);
}

/**
 * The renewal checkout's own refusals (app/api/create-renewal-checkout):
 * never paid, held by us, archived, paused, or no runway left under the one
 * year cap. Its 30 minute double-charge lockout is left to the checkout.
 */
export function canRenew(facts: PostFacts, now: Date): boolean {
  if (facts.paymentStatus !== PAID) return false;
  if (facts.adminHoldAt != null || facts.archivedAt != null) return false;
  if (facts.isManuallyUnpublished === true) return false;
  const days = renewalDaysFor(facts, now);
  return days !== null && days >= 1;
}
