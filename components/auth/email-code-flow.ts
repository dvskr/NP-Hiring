import type { User } from '@supabase/supabase-js';
import {
  CODE_NOT_CHECKED,
  EMAIL_CODE_TYPE,
  codeAddress,
  codeRefusalMessage,
  type CodeErrorLike,
} from '@/lib/auth/email-code';

export type CodeRequestOutcome = 'sent' | 'limited' | 'error';

export async function requestSignInCode(email: string, fetchImpl: typeof fetch = fetch): Promise<CodeRequestOutcome> {
  let res: Response;
  try {
    res = await fetchImpl('/api/auth/email-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim() }),
    });
  } catch {
    return 'error';
  }
  if (res.status === 429) return 'limited';
  return res.ok ? 'sent' : 'error';
}

export interface CodeVerifier {
  verifyOtp(params: { email: string; token: string; type: typeof EMAIL_CODE_TYPE }): Promise<{
    data: { user: User | null; session: unknown };
    error: CodeErrorLike | null;
  }>;
}

export type CodeCheck =
  | { readonly kind: 'signed-in'; readonly user: User }
  | { readonly kind: 'refused'; readonly message: string };

export async function checkEmailCode(auth: CodeVerifier, email: string, code: string): Promise<CodeCheck> {
  const { data, error } = await auth.verifyOtp({ email: codeAddress(email), token: code, type: EMAIL_CODE_TYPE });
  if (error) return { kind: 'refused', message: codeRefusalMessage(error) };
  if (!data.user || !data.session) return { kind: 'refused', message: CODE_NOT_CHECKED };
  return { kind: 'signed-in', user: data.user };
}
