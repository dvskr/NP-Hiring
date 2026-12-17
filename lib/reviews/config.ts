export const REVIEW_PLATFORMS = ['g2', 'capterra', 'trustpilot'] as const;
export type ReviewPlatform = (typeof REVIEW_PLATFORMS)[number];

export interface ReviewSettings {
  readonly mainPlatform: 'g2' | 'capterra';
  readonly mainSiteName: string;
  readonly g2Url: string | null;
  readonly capterraUrl: string | null;
  readonly trustpilotUrl: string | null;
  readonly asksApproved: boolean;
}

function validHttpsUrl(raw: string | undefined): string | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function isReviewPlatform(value: string | null): value is ReviewPlatform {
  return value !== null && (REVIEW_PLATFORMS as readonly string[]).includes(value);
}

export function readReviewSettings(): ReviewSettings {
  const mainPlatform = process.env.REVIEW_MAIN_PLATFORM === 'capterra' ? 'capterra' : 'g2';
  const mainSiteName = mainPlatform === 'capterra' ? 'Capterra' : 'G2';
  return {
    mainPlatform,
    mainSiteName,
    g2Url: validHttpsUrl(process.env.REVIEW_G2_URL),
    capterraUrl: validHttpsUrl(process.env.REVIEW_CAPTERRA_URL),
    trustpilotUrl: validHttpsUrl(process.env.REVIEW_TRUSTPILOT_URL),
    asksApproved: process.env.REVIEW_ASKS_APPROVED === 'true',
  };
}

export function reviewLinkFor(
  platform: ReviewPlatform,
  settings: ReviewSettings = readReviewSettings(),
): { name: string; url: string } | null {
  if (platform === 'g2' && settings.g2Url) return { name: 'G2', url: settings.g2Url };
  if (platform === 'capterra' && settings.capterraUrl) return { name: 'Capterra', url: settings.capterraUrl };
  if (platform === 'trustpilot' && settings.trustpilotUrl) return { name: 'Trustpilot', url: settings.trustpilotUrl };
  return null;
}

export function isTeamMember(input: { email?: string | null; role?: string | null }): boolean {
  if (input.role === 'admin') return true;
  const email = (input.email ?? '').trim().toLowerCase();
  return email.endsWith('@nphiring.com') || email.endsWith('@akarilabs.com');
}
