/**
 * Shared helpers for recovery links and forgot-password return paths.
 */
export function recoveryLandingFor(origin: string): string {
  const base = origin.replace(/\/+$/, '');
  return `${base}/auth/confirm?type=recovery&next=${encodeURIComponent('/reset-password')}`;
}

export function forgotPasswordWithReturn(returnPath: string): string {
  if (!returnPath || !returnPath.startsWith('/') || returnPath.startsWith('//')) {
    return '/forgot-password';
  }
  return `/forgot-password?next=${encodeURIComponent(returnPath)}`;
}
