/**
 * Server-only app_metadata marks for unclaimed Easy Apply guest accounts.
 */
export const EASY_APPLY_ACCOUNT = 'easy_apply';
export const REVEAL_ON_CLAIM = 'reveal_profile_on_claim';
/**
 * The source of the mailing list entry an Easy Apply guest's new account
 * gets. The entry is created unsubscribed: the guest agreed only to share
 * their application with that employer, not to any mail from the board
 * (lib/auth/ensure-profile.ts completeSignupOptIns).
 */
export const EASY_APPLY_LEAD_SOURCE = 'easy_apply';

export function madeByEasyApply(appMetadata: unknown): boolean {
  return (
    !!appMetadata &&
    typeof appMetadata === 'object' &&
    (appMetadata as { created_via?: unknown }).created_via === EASY_APPLY_ACCOUNT
  );
}

export function waitsForClaimReveal(appMetadata: unknown): boolean {
  return (
    madeByEasyApply(appMetadata) &&
    (appMetadata as Record<string, unknown>)[REVEAL_ON_CLAIM] === true
  );
}
