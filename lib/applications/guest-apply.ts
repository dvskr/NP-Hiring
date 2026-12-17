/**
 * Server-only logic for Guest Easy Apply (applying without signing in first).
 * Creates an unclaimed job_seeker account hidden from employer directories until
 * first sign-in, and rolls back cleanly if submission fails.
 */
import type { User } from '@supabase/supabase-js';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { createAdminClient } from '@/lib/supabase/admin';
import { accountAtAddress, type AccountProfileRow, type AuthAccountRow } from '@/lib/auth/account-at-address';
import { limiterAddress } from '@/lib/email/limiter-address';
import { ensureProfileFromAuth } from '@/lib/auth/ensure-profile';
import { recoveryLandingFor } from '@/lib/auth/password-reset-paths';
import { deleteFile } from '@/lib/supabase-storage';
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL } from '@/lib/upload-limits';
import { GUEST_FIELDS } from './guest-apply-fields';
import { EASY_APPLY_ACCOUNT, EASY_APPLY_LEAD_SOURCE, REVEAL_ON_CLAIM, madeByEasyApply } from './guest-account-marks';

export { madeByEasyApply, limiterAddress };
export type { AuthAccountRow, AccountProfileRow };

const MAX_COVER_LETTER_LENGTH = 5000;
const LONGEST_NAME = 60;
const LONGEST_ADDRESS = 254;
const LONGEST_JOB_ID = 64;
const LONGEST_FILE_NAME = 100;
const MOST_ANSWERS = 20;
const LONGEST_ANSWER = 2000;
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_SHAPE = /^[\p{L}\p{M}][\p{L}\p{M}'’ .-]*$/u;
const DOMAIN_LIKE = /\.\p{L}/u;
const RESUME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

export interface GuestApplication {
  firstName: string;
  lastName: string;
  email: string;
  jobId: string;
  coverLetter: string | null;
  screeningAnswers: { questionId: string; answer: string }[] | undefined;
  resume: File;
  resumeName: string;
}

export type GuestApplicationParse =
  | { ok: true; value: GuestApplication }
  | { ok: false; error: string };

function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

function nameError(value: string, label: string): string | null {
  if (!value) return `Please enter your ${label}.`;
  if (value.length > LONGEST_NAME) return `Your ${label} can be at most ${LONGEST_NAME} characters.`;
  if (!NAME_SHAPE.test(value) || DOMAIN_LIKE.test(value)) return `Please enter your ${label} using letters only.`;
  return null;
}

function answersOf(raw: string): GuestApplication['screeningAnswers'] {
  if (!raw) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return undefined;
    return parsed.slice(0, MOST_ANSWERS).flatMap((item) => {
      const { questionId, answer } = (item ?? {}) as { questionId?: unknown; answer?: unknown };
      if (typeof questionId !== 'string' || typeof answer !== 'string') return [];
      return [{ questionId, answer: answer.slice(0, LONGEST_ANSWER) }];
    });
  } catch {
    return undefined;
  }
}

export function isGuestHoneypotFilled(form: FormData): boolean {
  return text(form, GUEST_FIELDS.honeypot) !== '';
}

export function parseGuestApplication(form: FormData): GuestApplicationParse {
  const firstName = text(form, GUEST_FIELDS.firstName);
  const lastName = text(form, GUEST_FIELDS.lastName);
  const firstError = nameError(firstName, 'first name') ?? nameError(lastName, 'last name');
  if (firstError) return { ok: false, error: firstError };

  const email = text(form, GUEST_FIELDS.email).toLowerCase();
  if (!email || email.length > LONGEST_ADDRESS || !EMAIL_SHAPE.test(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }

  const jobId = text(form, GUEST_FIELDS.jobId);
  if (!jobId || jobId.length > LONGEST_JOB_ID) return { ok: false, error: 'jobId is required' };

  if (text(form, GUEST_FIELDS.consent) !== 'true') {
    return { ok: false, error: 'Please tick the box to agree before you apply.' };
  }

  const resume = form.get(GUEST_FIELDS.resume);
  if (!(resume instanceof File) || resume.size === 0) {
    return { ok: false, error: 'Please attach your resume (PDF or Word).' };
  }
  if (!RESUME_TYPES.has(resume.type)) return { ok: false, error: 'Please upload a PDF or Word document.' };
  if (resume.size > MAX_UPLOAD_BYTES) return { ok: false, error: `Resume must be under ${MAX_UPLOAD_LABEL}.` };

  const coverLetter = text(form, GUEST_FIELDS.coverLetter).slice(0, MAX_COVER_LETTER_LENGTH) || null;

  return {
    ok: true,
    value: {
      firstName,
      lastName,
      email,
      jobId,
      coverLetter,
      screeningAnswers: answersOf(text(form, GUEST_FIELDS.screeningAnswers)),
      resume,
      resumeName: (resume.name || 'resume').slice(-LONGEST_FILE_NAME),
    },
  };
}

export type GuestAccount =
  | { kind: 'none' }
  | { kind: 'unclaimed'; userId: string }
  | { kind: 'claimed' };

export function classifyGuestAccount(
  rows: readonly AuthAccountRow[],
  profile: AccountProfileRow | null,
): GuestAccount {
  if (rows.length === 0) return profile ? { kind: 'claimed' } : { kind: 'none' };
  if (rows.length > 1) return { kind: 'claimed' };
  const [row] = rows;
  const unclaimed =
    madeByEasyApply(row.raw_app_meta_data) &&
    row.last_sign_in_at === null &&
    !row.email_confirmed;
  if (!unclaimed) return { kind: 'claimed' };
  if (profile && (profile.supabaseId !== row.id || profile.role !== 'job_seeker' || profile.deletedAt !== null)) {
    return { kind: 'claimed' };
  }
  return { kind: 'unclaimed', userId: row.id };
}

export async function guestAccountFor(email: string): Promise<GuestAccount> {
  const { rows, profile } = await accountAtAddress(email);
  return classifyGuestAccount(rows, profile);
}

export async function emailLeadExists(email: string): Promise<boolean> {
  const lead = await prisma.emailLead.findUnique({ where: { email }, select: { id: true } });
  return lead !== null;
}

export async function hasApplication(userId: string, jobId: string): Promise<boolean> {
  const row = await prisma.jobApplication.findUnique({
    where: { userId_jobId: { userId, jobId } },
    select: { id: true },
  });
  return row !== null;
}

function isAddressTaken(error: unknown): boolean {
  const e = (error ?? {}) as { code?: unknown; status?: unknown; message?: unknown };
  if (e.code === 'email_exists' || e.code === 'user_already_exists') return true;
  return (
    e.status === 422 &&
    typeof e.message === 'string' &&
    /already (been )?registered|already exists/i.test(e.message)
  );
}

function errorKind(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === 'string' && code) return code;
  return error instanceof Error ? error.name : typeof error;
}

export type GuestAccountCreation =
  | { ok: true; user: User }
  | { ok: false; taken: boolean };

export async function createGuestAccount(person: {
  email: string;
  firstName: string;
  lastName: string;
}): Promise<GuestAccountCreation> {
  const { data, error } = await createAdminClient().auth.admin.createUser({
    email: person.email,
    email_confirm: false,
    user_metadata: { first_name: person.firstName, last_name: person.lastName, role: 'job_seeker' },
    app_metadata: { created_via: EASY_APPLY_ACCOUNT, [REVEAL_ON_CLAIM]: true },
  });
  if (error || !data?.user) {
    const taken = isAddressTaken(error);
    if (!taken) {
      const e = (error ?? {}) as { code?: unknown; status?: unknown };
      logger.error('apply-guest: could not create the account', { code: e.code ?? null, status: e.status ?? null });
    }
    return { ok: false, taken };
  }
  return { ok: true, user: data.user };
}

export async function loadGuestUser(userId: string): Promise<User | null> {
  const { data, error } = await createAdminClient().auth.admin.getUserById(userId);
  if (error || !data?.user) {
    logger.error('apply-guest: could not read the account', { userId });
    return null;
  }
  return data.user;
}

export async function guestProfileFor(user: User): Promise<{ id: string } | null> {
  return ensureProfileFromAuth(prisma, user, { logSource: 'apply-guest' });
}

export async function hideNewGuestProfile(userId: string): Promise<void> {
  await prisma.userProfile.update({ where: { supabaseId: userId }, data: { profileVisible: false } });
}

export async function keepNewGuestResume(userId: string, resumePath: string): Promise<void> {
  await prisma.userProfile.update({ where: { supabaseId: userId }, data: { resumeUrl: resumePath } });
}

export async function fillGuestResumeIfEmpty(userId: string, resumePath: string): Promise<void> {
  await bestEffort('filling in the profile resume', () =>
    prisma.userProfile.updateMany({ where: { supabaseId: userId, resumeUrl: null }, data: { resumeUrl: resumePath } }),
  );
}

async function bestEffort(label: string, task: () => Promise<unknown>): Promise<boolean> {
  try {
    await task();
    return true;
  } catch (error) {
    logger.warn(`apply-guest: ${label} failed`, { error: errorKind(error) });
    return false;
  }
}

export async function removeGuestFile(path: string): Promise<void> {
  await bestEffort('removing the uploaded resume', () => deleteFile(path, 'resume'));
}

export async function removeNewGuestAccount(
  userId: string,
  made: { email: string; uploadedPath: string | null; leadExisted: boolean },
): Promise<void> {
  if (made.uploadedPath) await removeGuestFile(made.uploadedPath);
  const profileGone = await bestEffort('removing the profile', () =>
    prisma.userProfile.deleteMany({ where: { supabaseId: userId } }),
  );
  if (!profileGone) return;
  if (!made.leadExisted) {
    await bestEffort('removing the mailing-list row', () =>
      // The entry this attempt made: 'easy_apply' (created unsubscribed), or
      // 'signup' from before guest entries had their own source.
      prisma.emailLead.deleteMany({ where: { email: made.email, source: { in: [EASY_APPLY_LEAD_SOURCE, 'signup'] } } }),
    );
  }
  await bestEffort('removing the auth user', () => createAdminClient().auth.admin.deleteUser(userId));
}

export async function setPasswordLinkFor(email: string, linkOrigin: string): Promise<string | null> {
  const { data, error } = await createAdminClient().auth.admin.generateLink({
    type: 'recovery',
    email,
    options: { redirectTo: recoveryLandingFor(linkOrigin) },
  });
  if (error || !data?.properties?.action_link) {
    logger.error('apply-guest: could not make the set-password link', {
      code: (error as { code?: unknown } | null)?.code ?? null,
    });
    return null;
  }
  return data.properties.action_link;
}
