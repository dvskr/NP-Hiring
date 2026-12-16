/**
 * Shared client + server helpers for emailed sign-in and verification codes.
 */

export const EMAIL_CODE_TYPE = 'email' as const;
export const CODE_MIN_DIGITS = 6;
export const CODE_MAX_DIGITS = 10;

const CODE_SHAPE = /^\d{6,10}$/;

export function isCodeShaped(value: unknown): value is string {
  return typeof value === 'string' && CODE_SHAPE.test(value);
}

export function codeDigits(typed: string): string {
  return typed.replace(/\D/g, '').slice(0, CODE_MAX_DIGITS);
}

export function codeAddress(email: string): string {
  return email.trim().toLowerCase();
}

export const CODE_INCOMPLETE = 'Enter the full code from the email.';
export const CODE_WRONG_OR_EXPIRED = 'That code is not right, or it has expired. Check it, or send a new code.';
export const CODE_TOO_MANY_TRIES = 'Too many tries for now. Wait a few minutes, then try again.';
export const CODE_UNREACHABLE = 'We could not reach the sign-in service. Check your connection, then try again.';
export const CODE_NOT_CHECKED = 'We could not check that code. Try again in a moment.';

export interface CodeErrorLike {
  readonly name?: string;
  readonly status?: number;
  readonly code?: string;
}

export function codeRefusalMessage(error: CodeErrorLike): string {
  const code = error.code ?? '';
  if (code === 'otp_expired' || error.status === 403) return CODE_WRONG_OR_EXPIRED;
  if (error.status === 429 || code.startsWith('over_')) return CODE_TOO_MANY_TRIES;
  if (error.name === 'AuthRetryableFetchError' || error.status === 0) return CODE_UNREACHABLE;
  return CODE_NOT_CHECKED;
}
