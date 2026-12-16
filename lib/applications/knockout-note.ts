/**
 * Telling a knockout rejection apart from an application, for anything that
 * counts applications (the post checklist's phase rule: a post whose only
 * applicants were declined automatically is still short of applications).
 *
 * A knockout writes "Auto-rejected: <reason>" at the top of the notes and
 * sets the status to rejected (lib/applications/submit-direct.ts, with the
 * prefix from ./auto-reject). That pair is the only mark it leaves, so the
 * rule lives here once, as a predicate and as the same rule for a database
 * filter. tests/regressions/knockout-note-static.test.ts pins that
 * submit-direct still writes this prefix. Pure.
 */
import type { Prisma } from '@prisma/client';
import { AUTO_REJECT_NOTE_PREFIX, hasAutoRejectRecord } from './auto-reject';

/** The prefix submit-direct writes in front of a knockout's reason. */
export const KNOCKOUT_NOTE_PREFIX = AUTO_REJECT_NOTE_PREFIX;

/**
 * True for an application our knockout rules declined and the employer has
 * not since moved on: rejected, with the knockout's record on top of the
 * notes. A rejection the employer made by hand is not one.
 */
export function isKnockoutRejection(application: { status: string; notes: string | null | undefined }): boolean {
  return application.status === 'rejected' && hasAutoRejectRecord(application.notes);
}

/**
 * The applications that are NOT knockout rejections, as a Prisma filter that
 * agrees with isKnockoutRejection row for row. The `notes: null` arm is not
 * redundant: in SQL, NOT (notes LIKE '...%') is NULL rather than true for a
 * row with no notes, which would drop every hand-made rejection without them.
 */
export function notKnockoutRejectionWhere(): Prisma.JobApplicationWhereInput {
  return {
    OR: [
      { status: { not: 'rejected' } },
      { notes: null },
      { NOT: { notes: { startsWith: KNOCKOUT_NOTE_PREFIX } } },
    ],
  };
}
