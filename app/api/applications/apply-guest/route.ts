import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { brand } from '@/config/brand';
import { prisma } from '@/lib/prisma';
import { rateLimit, checkRateLimit } from '@/lib/rate-limit';
import { verifyCsrf } from '@/lib/csrf';
import { logger } from '@/lib/logger';
import { runAfterResponse } from '@/lib/after-response';
import { authLinkOrigin } from '@/lib/auth/link-origin';
import { declaresOversizedUpload, MAX_UPLOAD_LABEL } from '@/lib/upload-limits';
import { uploadResume, validateFile } from '@/lib/supabase-storage';
import { isEmailSuppressed, sendGuestApplicationEmail } from '@/lib/email-service';
import { submitDirectApplication } from '@/lib/applications/submit-direct-application';
import {
  createGuestAccount,
  emailLeadExists,
  fillGuestResumeIfEmpty,
  guestAccountFor,
  guestProfileFor,
  hasApplication,
  hideNewGuestProfile,
  isGuestHoneypotFilled,
  keepNewGuestResume,
  limiterAddress,
  loadGuestUser,
  parseGuestApplication,
  removeGuestFile,
  removeNewGuestAccount,
  setPasswordLinkFor,
  type GuestApplication,
} from '@/lib/applications/guest-apply';
import { ACCOUNT_EXISTS_CODE } from '@/lib/applications/guest-apply-fields';

export const maxDuration = 90;

const IP_LIMIT = { limit: 10, windowSeconds: 60 };
const PER_ADDRESS_LIMIT = { limit: 5, windowSeconds: 3600 };
const PER_CALLER_ADDRESS_LIMIT = { limit: 3, windowSeconds: 3600 };
const ACCOUNT_EXISTS_ANSWERS_LIMIT = { limit: 5, windowSeconds: 3600 };

const NOT_ACCEPTED = 'We could not submit this application. Please try again.';
const ALREADY_APPLIED = {
  code: 'already_applied',
  error: 'You already applied to this job with this email. Set your password from the email we sent you, then sign in.',
};

function addressHash(email: string): string {
  return createHash('sha256').update(limiterAddress(email)).digest('hex').slice(0, 32);
}

async function accountExistsResponse(request: NextRequest): Promise<NextResponse> {
  const limited = await rateLimit(request, 'applyGuest:exists', ACCOUNT_EXISTS_ANSWERS_LIMIT);
  return (
    limited ??
    NextResponse.json(
      {
        code: ACCOUNT_EXISTS_CODE,
        error: `This email already has a ${brand.name} account. Sign in to apply with it.`,
      },
      { status: 409 },
    )
  );
}

async function precheckJob(jobId: string): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    select: { id: true, applyOnPlatform: true, isPublished: true, expiresAt: true },
  });
  if (!job || !job.isPublished || (job.expiresAt && job.expiresAt.getTime() < Date.now())) {
    return { ok: false, status: 404, error: 'This job posting is no longer accepting applications.' };
  }
  if (!job.applyOnPlatform) {
    return { ok: false, status: 400, error: 'This job does not accept Easy Apply submissions.' };
  }
  return { ok: true };
}

async function submitForUser(app: GuestApplication, userId: string, resumePath: string) {
  return submitDirectApplication({
    userId,
    jobId: app.jobId,
    coverLetter: app.coverLetter,
    resumeUrl: resumePath,
    consent: true,
    screeningAnswers: app.screeningAnswers,
    requireResume: true,
  });
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'applyGuest', IP_LIMIT);
  if (limited) return limited;

  const csrfResult = verifyCsrf(request);
  if (csrfResult) return csrfResult;

  try {
    if (declaresOversizedUpload(request.headers.get('content-length'))) {
      return NextResponse.json({ error: `Resume must be under ${MAX_UPLOAD_LABEL}.` }, { status: 413 });
    }

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return NextResponse.json({ error: NOT_ACCEPTED }, { status: 400 });
    }

    if (isGuestHoneypotFilled(form)) {
      return NextResponse.json({ error: NOT_ACCEPTED }, { status: 400 });
    }

    const parsed = parseGuestApplication(form);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const app = parsed.value;

    const perCallerAddress = await rateLimit(request, `applyGuest:callerAddr:${addressHash(app.email)}`, PER_CALLER_ADDRESS_LIMIT);
    if (perCallerAddress) return perCallerAddress;

    const perAddress = await checkRateLimit(`ratelimit:applyGuest:addr:${addressHash(app.email)}`, PER_ADDRESS_LIMIT);
    if (!perAddress.success) {
      const retryAfter = Math.max(1, Math.ceil((perAddress.reset - Date.now()) / 1000));
      return NextResponse.json(
        { error: 'Too many applications from this email in the last hour. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(retryAfter) } },
      );
    }

    const file = Buffer.from(await app.resume.arrayBuffer());
    const validation = validateFile(file, app.resumeName, app.resume.type, 'resume');
    if (!validation.valid) {
      return NextResponse.json({ error: `Please upload a PDF or Word document under ${MAX_UPLOAD_LABEL}.` }, { status: 400 });
    }

    const jobCheck = await precheckJob(app.jobId);
    if (!jobCheck.ok) return NextResponse.json({ error: jobCheck.error }, { status: jobCheck.status });

    const account = await guestAccountFor(app.email);
    if (account.kind === 'claimed') return accountExistsResponse(request);

    if (await isEmailSuppressed(app.email)) {
      return NextResponse.json({ error: 'Please enter a valid email address you can receive mail at.' }, { status: 400 });
    }

    let finalOutcome: Extract<Awaited<ReturnType<typeof submitForUser>>, { ok: true }>;

    if (account.kind === 'none') {
      const leadExisted = await emailLeadExists(app.email);
      const created = await createGuestAccount(app);
      if (!created.ok) {
        return created.taken ? accountExistsResponse(request) : NextResponse.json({ error: NOT_ACCEPTED }, { status: 500 });
      }
      const userId = created.user.id;
      let uploadedPath: string | null = null;
      const undo = () => removeNewGuestAccount(userId, { email: app.email, uploadedPath, leadExisted });
      try {
        const profile = await guestProfileFor(created.user);
        if (!profile) {
          await undo();
          return accountExistsResponse(request);
        }
        await hideNewGuestProfile(userId);
        const stored = await uploadResume(file, app.resumeName, app.resume.type, userId);
        uploadedPath = stored.path;
        await keepNewGuestResume(userId, stored.path);
        const result = await submitForUser(app, userId, stored.path);
        if (!result.ok) {
          await undo();
          return NextResponse.json({ error: result.error }, { status: result.status });
        }
        finalOutcome = result;
      } catch (err) {
        await undo();
        throw err;
      }
    } else {
      const userId = account.userId;
      const user = await loadGuestUser(userId);
      if (!user) return NextResponse.json({ error: NOT_ACCEPTED }, { status: 500 });
      const profile = await guestProfileFor(user);
      if (!profile) return accountExistsResponse(request);
      if (await hasApplication(userId, app.jobId)) {
        return NextResponse.json(ALREADY_APPLIED, { status: 409 });
      }
      let uploadedPath: string | null = null;
      let submitted = false;
      try {
        const stored = await uploadResume(file, app.resumeName, app.resume.type, userId);
        uploadedPath = stored.path;
        const now = await guestAccountFor(app.email);
        if (now.kind !== 'unclaimed' || now.userId !== userId) {
          await removeGuestFile(stored.path);
          return accountExistsResponse(request);
        }
        const result = await submitForUser(app, userId, stored.path);
        if (!result.ok) {
          await removeGuestFile(stored.path);
          return NextResponse.json({ error: result.error }, { status: result.status });
        }
        submitted = true;
        await fillGuestResumeIfEmpty(userId, stored.path);
        finalOutcome = result;
      } catch (err) {
        if (uploadedPath && !submitted) await removeGuestFile(uploadedPath);
        throw err;
      }
    }

    const linkOrigin = authLinkOrigin(request.url);
    runAfterResponse('apply-guest mail', async () => {
      const setPasswordUrl = await setPasswordLinkFor(app.email, linkOrigin);
      await sendGuestApplicationEmail({
        candidateEmail: app.email,
        candidateName: app.firstName,
        jobTitle: finalOutcome.job.title,
        employerName: finalOutcome.job.employer,
        setPasswordUrl,
        autoRejected: finalOutcome.autoRejected,
      });
    });

    return NextResponse.json({
      success: true,
      applicationId: finalOutcome.applicationId,
      isNew: finalOutcome.isNew,
      ...(finalOutcome.autoRejected && {
        autoRejected: true,
        autoRejectReason: finalOutcome.autoRejectReason,
      }),
    });
  } catch (error) {
    logger.error('Error in apply-guest', error);
    return NextResponse.json({ error: 'Failed to submit application' }, { status: 500 });
  }
}
