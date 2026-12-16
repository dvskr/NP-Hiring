import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { rateLimit, checkRateLimit } from '@/lib/rate-limit';
import { logger } from '@/lib/logger';
import { runAfterResponse } from '@/lib/after-response';
import { isEmailSuppressed, sendAndLog } from '@/lib/email-service';
import { accountAtAddress } from '@/lib/auth/account-at-address';
import { SIGN_IN_CODE_SUBJECT, signInCodeMail } from '@/lib/auth/auth-code-mail';
import { isCodeShaped } from '@/lib/auth/email-code';

const PER_CALLER_LIMIT = { limit: 3, windowSeconds: 300 };
const PER_ADDRESS_LIMIT = { limit: 3, windowSeconds: 3600 };
const PER_CALLER_ADDRESS_LIMIT = { limit: 2, windowSeconds: 3600 };
const ACCEPTED = { success: true };
const LONGEST_ADDRESS = 254;
const ADDRESS_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function addressHash(email: string): string {
  return createHash('sha256').update(email).digest('hex').slice(0, 32);
}

async function requestedAddress(request: NextRequest): Promise<string | null> {
  const body = await request.json().catch(() => null);
  const typed: unknown = body?.email;
  if (typeof typed !== 'string') return null;
  const email = typed.trim().toLowerCase();
  return email.length <= LONGEST_ADDRESS && ADDRESS_SHAPE.test(email) ? email : null;
}

async function addressAllowance(email: string): Promise<NextResponse | null> {
  const perAddress = await checkRateLimit(`ratelimit:emailCode:addr:${addressHash(email)}`, PER_ADDRESS_LIMIT);
  if (perAddress.success) return null;
  const retryAfter = Math.max(1, Math.ceil((perAddress.reset - Date.now()) / 1000));
  return NextResponse.json(
    { error: 'Too many requests. Please wait and try again.' },
    { status: 429, headers: { 'Retry-After': String(retryAfter) } },
  );
}

/**
 * POST /api/auth/email-code
 * Mails a one-time numeric sign-in code to a confirmed, active account without
 * leaking whether an email address has an account.
 */
export async function POST(request: NextRequest) {
  try {
    const perCaller = await rateLimit(request, 'emailCode', PER_CALLER_LIMIT);
    if (perCaller) return perCaller;

    const email = await requestedAddress(request);
    if (!email) {
      return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    }

    const perCallerAddress = await rateLimit(request, `emailCode:callerAddr:${addressHash(email)}`, PER_CALLER_ADDRESS_LIMIT);
    if (perCallerAddress) return perCallerAddress;

    const perAddress = await addressAllowance(email);
    if (perAddress) return perAddress;

    runAfterResponse('email-code', () => sendCodeIfAccount(email));
    return NextResponse.json(ACCEPTED);
  } catch (error) {
    logger.error('Error in email-code', error);
    return NextResponse.json({ error: 'Could not send a code' }, { status: 500 });
  }
}

async function mayReceiveCode(email: string): Promise<boolean> {
  const found = await accountAtAddress(email);
  if (!found.rows.some((row) => row.email_confirmed)) return false;
  if (found.profile?.deletedAt) return false;
  return !(await isEmailSuppressed(email));
}

async function sendCodeIfAccount(email: string): Promise<void> {
  if (!(await mayReceiveCode(email))) return;
  const code = await signInCode(email);
  if (!code) return;

  const sent = await sendAndLog(
    {
      from: '',
      to: email,
      subject: SIGN_IN_CODE_SUBJECT,
      html: signInCodeMail(code),
    },
    'auth_sign_in_code',
  );
  if (sent?.error) return;
  logger.info('Sign-in code email sent');
}

async function signInCode(email: string): Promise<string | null> {
  const { data, error } = await createAdminClient().auth.admin.generateLink({ type: 'magiclink', email });
  if (error) {
    logger.error('Failed to generate a sign-in code', { status: error.status ?? null, code: error.code ?? null });
    return null;
  }
  const otp = data?.properties?.email_otp;
  if (!isCodeShaped(otp)) {
    logger.error('generateLink gave no usable sign-in code');
    return null;
  }
  return otp;
}
