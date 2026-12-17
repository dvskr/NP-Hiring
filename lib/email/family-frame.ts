import { SANS, SERIF, V2 } from '@/lib/email-templates-v2';
import { brand } from '@/config/brand';

export type EmailWorldKey = 'primary' | 'secondary' | 'calm' | 'warm';

export const EMAIL_WORLDS: Readonly<Record<EmailWorldKey, { bg: string; ink: string; eyebrow: string }>> = {
  "primary": {
    "bg": "#FCE7F0",
    "ink": "#3A1626",
    "eyebrow": "#9D174D"
  },
  "secondary": {
    "bg": "#FFF4E8",
    "ink": "#3A1626",
    "eyebrow": "#9A3412"
  },
  "calm": {
    "bg": "#F4F0FA",
    "ink": "#3A1626",
    "eyebrow": "#6B21A8"
  },
  "warm": {
    "bg": "#FDF2EC",
    "ink": "#3A1626",
    "eyebrow": "#9A3412"
  }
};

export const MAIL_FAMILIES = {
  employerAccount: { world: 'primary' as EmailWorldKey, eyebrow: 'Employer account' },
  employerPost: { world: 'primary' as EmailWorldKey, eyebrow: 'Your post' },
  employerExpiry: { world: 'secondary' as EmailWorldKey, eyebrow: 'Your post' },
  employerReport: { world: 'calm' as EmailWorldKey, eyebrow: 'Hiring report' },
  employerCheckin: { world: 'primary' as EmailWorldKey, eyebrow: 'Post check-in' },
  employerApplicants: { world: 'calm' as EmailWorldKey, eyebrow: 'New application' },
  employerMessages: { world: 'warm' as EmailWorldKey, eyebrow: 'New message' },
  employerBilling: { world: 'secondary' as EmailWorldKey, eyebrow: 'Billing' },
  seekerAlert: { world: 'primary' as EmailWorldKey, eyebrow: 'Job alert' },
  invitation: { world: 'calm' as EmailWorldKey, eyebrow: 'Job invitation' },
  reviewAsk: { world: 'warm' as EmailWorldKey, eyebrow: 'Quick question' },
} as const;

export type MailFamily = keyof typeof MAIL_FAMILIES;

/**
 * Brand-native email header band in this board's own color world.
 * Caller passes already-escaped HTML for title and lede.
 */
export function familyHeaderV2(
  title: string,
  lede: string,
  family: MailFamily,
  options: { eyebrow?: string } = {},
): string {
  const look = MAIL_FAMILIES[family];
  const world = EMAIL_WORLDS[look.world];
  const eyebrow = options.eyebrow ?? look.eyebrow;

  return `<tr>
    <td style="background-color:${world.bg};padding:34px 36px 28px;border-radius:16px 16px 0 0;">
      <p style="margin:0 0 12px;font-family:${SANS};font-size:11px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:${world.eyebrow};">
        ${brand.name} &middot; ${eyebrow}
      </p>
      <h1 style="margin:0;font-family:${SERIF};font-size:26px;font-weight:700;line-height:1.22;color:${world.ink};">
        ${title}
      </h1>
      ${lede ? `<p style="margin:10px 0 0;font-family:${SANS};font-size:15px;line-height:1.55;color:${world.ink};opacity:0.86;">${lede}</p>` : ''}
    </td>
  </tr>
  <tr>
    <td style="background-color:#FFFFFF;padding:28px 36px 12px;color:${V2.textBody};font-family:${SANS};font-size:15px;line-height:1.6;">`;
}
