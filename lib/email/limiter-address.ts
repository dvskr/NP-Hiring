/**
 * Normalizes an email address for rate limiting (one mailbox regardless of +tag or Gmail dots).
 * Never used for account lookup or sending mail.
 */
export function limiterAddress(email: string): string {
  const [local, domain] = email.trim().toLowerCase().split('@');
  if (!local || !domain) return email.trim().toLowerCase();
  const gmail = domain === 'gmail.com' || domain === 'googlemail.com';
  const base = local.split('+')[0];
  return `${gmail ? base.replace(/\./g, '') : base}@${gmail ? 'gmail.com' : domain}`;
}
