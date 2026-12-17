import { emailShellV2, closeContentV2, primaryButtonV2, SANS, V2, contactFooterV2 } from '@/lib/email-templates-v2';
import { familyHeaderV2, type MailFamily } from '@/lib/email/family-frame';
import { escapeHtml } from '@/lib/sanitize';

export interface BroadcastJobCard {
  readonly title: string;
  readonly employer: string;
  readonly location: string;
  readonly salary?: string | null;
  readonly url: string;
}

export function renderCampaignJobCards(jobs: readonly BroadcastJobCard[]): string {
  if (jobs.length === 0) return '';
  return jobs
    .map(
      (job) => `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 12px;border:1px solid #F7C6DB;border-radius:12px;background:#FFFFFF;">
      <tr>
        <td style="padding:14px 16px;">
          <a href="${escapeHtml(job.url)}" style="font-family:${SANS};font-size:15px;font-weight:700;color:#3A1626;text-decoration:none;">
            ${escapeHtml(job.title)}
          </a>
          <p style="margin:4px 0 0;font-family:${SANS};font-size:13px;color:#6B4254;">
            ${escapeHtml(job.employer)} &middot; ${escapeHtml(job.location)}${job.salary ? ` &middot; <strong style="color:#B8185F;">${escapeHtml(job.salary)}</strong>` : ''}
          </p>
        </td>
      </tr>
    </table>`,
    )
    .join('');
}

export function renderBroadcastEmail(input: {
  family: MailFamily;
  eyebrow?: string;
  preheader: string;
  heading: string;
  lede: string;
  paragraphs: readonly string[];
  jobs?: readonly BroadcastJobCard[];
  ctaText?: string;
  ctaUrl?: string;
  footerHtml?: string;
}): string {
  const bodyHtml = input.paragraphs
    .map((p) => `<p style="margin:0 0 14px;font-family:${SANS};font-size:15px;line-height:1.6;color:${V2.textBody};">${escapeHtml(p)}</p>`)
    .join('');
  const jobsHtml = input.jobs && input.jobs.length > 0 ? `<div style="margin:18px 0;">${renderCampaignJobCards(input.jobs)}</div>` : '';
  const ctaHtml = input.ctaText && input.ctaUrl ? `<div style="margin:22px 0 8px;">${primaryButtonV2(escapeHtml(input.ctaText), input.ctaUrl)}</div>` : '';

  const content = [
    familyHeaderV2(escapeHtml(input.heading), escapeHtml(input.lede), input.family, { eyebrow: input.eyebrow }),
    bodyHtml,
    jobsHtml,
    ctaHtml,
    closeContentV2(),
  ].join('');

  return emailShellV2(content, input.footerHtml ?? contactFooterV2(), input.preheader);
}

export function markSupportCopySubject(campaignName: string, subject: string): string {
  return `[First wave copy · ${campaignName}] ${subject}`;
}

export function areScheduledCampaignsApproved(): boolean {
  return process.env.SCHEDULED_CAMPAIGNS_APPROVED === 'true';
}
