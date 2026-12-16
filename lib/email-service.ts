import { Resend } from 'resend';
import { slugify } from '@/lib/utils';
import { brand } from '@/config/brand';
import {
  employerDashboardUrl,
  applicantReviewUrl,
  employerConversationUrl,
  postChecklistUrl,
} from '@/lib/email/employer-deep-links';
export { employerDashboardUrl, applicantReviewUrl, employerConversationUrl, postChecklistUrl };
import { config } from '@/lib/config';
import { logger } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import {
  emailShellV2, headerBlockV2,
  primaryButtonV2, spacerV2, closeContentV2,
  unsubscribeFooterV2, contactFooterV2, bodyRowV2,
  sectionLabelV2, infoCardV2, mutedTextV2,
  V2, SANS as SANS_V2, SERIF as SERIF_V2,
} from '@/lib/email-templates-v2';
import { employerViewsNote } from '@/lib/admin/job-views-context';
import { formatCount } from '@/lib/display-text';
// Every subject and body line that names a job prints the title as a reader
// sees it (no feed breadcrumb, no separator dash); slugs, logs and the send
// log keep the stored title.
import { displayJobTitle } from '@/lib/display-job-title';
import { resolveRenewalOffer, renewalSavingsLabel, type RenewalOffer } from '@/lib/pricing';
import { LADDER_HEADLINE, PROMO_HEADLINE, PROMO_SUB, ladderLine, packUseByLabel } from '@/lib/pricing-copy';
import { buildListUnsubscribeHeaders } from '@/lib/email/list-unsubscribe';
import { SALARY_GUIDE_EDITION_YEAR } from '@/app/api/salary-guide/pdf-availability';
import { isOutboundPaused, OUTBOUND_PAUSED_MESSAGE } from '@/lib/outbound-kill-switch';

const resend = new Resend(process.env.RESEND_API_KEY);

// Use env var for email links (falls back to the brand's canonical URL)
const BASE_URL = (process.env.NEXT_PUBLIC_BASE_URL || brand.baseUrl).replace(/\/$/, '');
const SITE_URL = BASE_URL; // alias for backward compatibility
/**
 * Email art base â€” ALWAYS this app's own `public/images/email/`, prefixed with
 * the absolute BASE_URL because mail clients cannot resolve root-relative
 * paths (P2 #24).
 *
 * Deliberately does NOT read EMAIL_ASSETS_URL â€” same reasoning as
 * lib/email-templates-v2.ts. That var pointed at a Supabase `email-assets`
 * bucket that was never created (every object 400s), and because `.env` set
 * it, the fallback below never ran: the six step icons in the employer and
 * seeker welcome emails rendered as broken boxes in every real send even
 * after the header logo was fixed.
 *
 * Every file referenced by stepBlock()/heroBlock() below exists on disk â€”
 * pinned by tests/regressions/p2-seo-ops-email-assets.test.ts.
 */
const IMG = `${BASE_URL}/images/email`;

/** Body text block â€” keeps the iconFile param for API compat but renders text only.
 *  The heading â†’ text â†’ CTA pattern is cleaner without a sandwiched image. */
function simpleBlock(_iconFile: string, bodyHtml: string): string {
  return `<tr><td class="content-pad" style="padding:0 40px;">
  <p style="margin:0;font-family:${SERIF_V2};font-size:17px;color:${V2.textBody};line-height:1.7;text-align:center;">${bodyHtml}</p>
</td></tr>`;
}

/** Step row â€” icon + title + description (matches v2 step pattern) */
function stepBlock(iconFile: string, title: string, desc: string): string {
  return `<tr><td class="content-pad" style="padding:0 40px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td width="80" height="80" valign="middle" style="padding-right:16px;width:80px;min-width:80px;height:80px;overflow:hidden;" bgcolor="${V2.bgCardAlt}"><img src="${IMG}/${iconFile}" alt="${title}" width="80" height="80" style="width:80px;min-width:80px;height:80px;min-height:80px;max-height:80px;border-radius:12px;display:block;border:0;background-color:${V2.bgCardAlt};color:${V2.teal};font-family:${SANS_V2};font-size:11px;font-weight:700;text-align:center;line-height:80px;" /></td><td valign="middle"><p style="margin:0 0 4px;font-family:${SANS_V2};font-size:15px;font-weight:700;color:${V2.textHeading};">${title}</p><p style="margin:0;font-family:${SANS_V2};font-size:14px;color:${V2.textMuted};line-height:1.5;">${desc}</p></td></tr></table></td></tr>`;
}

/** Section heading â€” matches v2 sectionHead */
function sectionHeadV2(text: string): string {
  return `<tr><td class="content-pad" style="padding:0 40px;"><p style="margin:0;font-family:${SERIF_V2};font-size:26px;font-weight:700;color:${V2.textHeading};text-align:center;">${text}</p></td></tr>`;
}

/** Stat card â€” matches v2 stat. `width` is the cell's share of the row (three cards by default). */
function statBlockV2(value: string, label: string, width: string = '33%'): string {
  return `<td width="${width}" style="padding:16px 12px;background:#ffffff;text-align:center;border-radius:12px;border:1px solid #E8ECE9;box-shadow:0 2px 6px rgba(0,0,0,0.04);"><div style="font-family:${SANS_V2};font-size:30px;font-weight:800;color:${V2.teal};letter-spacing:-0.5px;">${value}</div><div style="font-family:${SANS_V2};font-size:10px;font-weight:700;color:#9CA3AF;text-transform:uppercase;letter-spacing:1.5px;margin-top:6px;">${label}</div></td>`;
}

/** One figure in an employer mail: the value as printed, and its label. */
type StatV2 = readonly [value: string, label: string];

/** Figures sharing one row: three at 33%, two at 50%, one at 100%. */
function statsRowV2(stats: readonly StatV2[]): string {
  const width = `${Math.floor(100 / stats.length)}%`;
  return `<tr><td class="content-pad" style="padding:0 40px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>${stats
    .map(([value, label]) => statBlockV2(value, label, width))
    .join('<td width="8"></td>')}</tr></table></td></tr>`;
}

/**
 * The Views figure, only when a person viewed the posting. Views count
 * people only since people-only counting began, so a quiet posting can have
 * none, and a zero reads as a failure it is not (owner, 2026-12-16: "hide
 * views when 0"). The employer pages show the real figure, zero included.
 */
function viewsStatV2(views: number): StatV2[] {
  return views > 0 ? [[views.toLocaleString(), 'Views']] : [];
}

/**
 * A posting's figures in an employer mail: apply clicks always, views and
 * applications only when there are some. Most applicants apply on the
 * employer's own site, which the apply clicks count, so a zero applications
 * figure reads as a failure it is not, and so does a zero views figure.
 */
function employerStatsRowV2(views: number, applyClicks: number, applications: number): string {
  return statsRowV2([
    ...viewsStatV2(views),
    [applyClicks.toLocaleString(), 'Apply Clicks'],
    ...(applications > 0 ? [[applications.toLocaleString(), 'Applications'] as const] : []),
  ]);
}

/**
 * Under a posting's figures, with the space above it: what Views count,
 * people who scrolled, tapped or typed on a job page, since people-only
 * counting began (lib/admin/job-views-context.ts has the words and the date).
 * Nothing when the Views figure is left out (viewsStatV2), so a mail never
 * explains a figure it does not show.
 */
function viewsNoteRowsV2(views: number): string {
  if (views <= 0) return '';
  return `${spacerV2(10)}
      <tr><td class="content-pad" style="padding:0 40px;text-align:center;">${mutedTextV2(employerViewsNote())}</td></tr>`;
}
const SALARY_GUIDE_URL = process.env.SALARY_GUIDE_URL || brand.assets.salaryGuidePdf;

// â”€â”€ Sender addresses â€” separate transactional from marketing â”€â”€
// Fallbacks read config/brand.ts (the single source of truth) so an
// unset env can never send as another board's domain; runtime values
// come from env (validated in lib/env.ts).
const EMAIL_FROM_TRANSACTIONAL = process.env.EMAIL_FROM || brand.email.transactionalFrom;
const EMAIL_FROM_MARKETING = process.env.EMAIL_FROM_MARKETING || brand.email.marketingFrom;
const EMAIL_FROM = EMAIL_FROM_TRANSACTIONAL; // backward compat
const EMAIL_REPLY_TO = process.env.EMAIL_REPLY_TO || brand.email.replyTo;

// â”€â”€ Canonical pricing copy (2026-09-12 launch promo + 2027 ladder) â”€â”€
//
// The promo and ladder sentences (PROMO_HEADLINE, PROMO_SUB, ladderLine,
// LADDER_HEADLINE) are imported from lib/pricing-copy.ts, the SAME wording
// the pricing pages, wizard and success page use; the regression suite pins
// them, so they are never redefined here and always token-driven, never a
// literal price or date. Which one an email shows is decided at SEND time via
// config.isPromoActive(now) / ladderLine(now): a welcome email sent on
// 2026-12-30 promises the free launch period, one sent on 2027-01-02
// states the ladder as today's price (no "From January 1, 2027" once that
// date has passed). Nothing here claims audience size (subscribers,
// visitors, applicants) â€” that rule is absolute across every email.
const FEATURES_LINE = `Featured badge Â· Top placement Â· ${config.limits.candidateUnlocksPerPosting} candidate unlocks Â· ${config.limits.inmailsPerPosting} InMails Â· Applicant analytics`;
/** The renewal limit lib/expires-at.ts#renewalExpiresAt applies, in the /pricing wording. */
const RENEWAL_CAP_LINE = `Renewals can extend a post to at most ${config.renewalCapDays} days after it was first posted.`;
/**
 * How long an unlocked profile stays reachable: the employer candidate
 * routes (app/api/employer/candidates) only serve profiles that are visible
 * and open to offers, so "forever" was never true.
 */
const UNLOCKED_ACCESS_CLAUSE = 'for as long as they keep their profile visible and open to opportunities';

/**
 * The pricing sentence an employer-facing email should carry right now:
 * the promo pitch while the launch period runs, the ladder afterwards.
 * Evaluated per send (not at module load) so the switch-over on
 * config.promoEndsAt needs no deploy. The ladder body is ladderLine(now),
 * which is already present tense on this branch: the old LADDER_LINE
 * constant kept announcing "From January 1, 2027" in emails sent after it.
 */
function pricingCopyForNow(now: Date = new Date()): { label: string; headline: string; body: string } {
  return config.isPromoActive(now)
    ? { label: 'Launch offer', headline: PROMO_HEADLINE, body: PROMO_SUB }
    : { label: 'Pricing', headline: LADDER_HEADLINE, body: ladderLine(now) };
}

/**
 * How a post was placed â€” drives the confirmation email's wording. 'pack'
 * (a 5-post pack credit) names the pack and the credits the post left, with
 * no invoice block: the pack itself was invoiced when it was bought.
 */
export type ConfirmationMode = 'promo' | 'pack' | 'paid';

/** What a pack post left on the account (POST /api/jobs/post-free reads it in its transaction). */
export interface PackPostCredits {
  /** Credits left across the account's current packs. */
  remaining: number;
  /** When the pack the next post spends from expires; null when none is left. */
  expiresAt: Date | null;
}

/**
 * The confirmation email's pack sentence (plan section 3.9): "Posted with
 * your 5-post pack. 3 posts left, to use by February 29, 2028." The date is
 * the "Use by" date every pack surface prints (packUseByLabel).
 */
function packConfirmationSentence(pack: PackPostCredits | undefined): string {
  const name = `${config.packPosts}-post pack`;
  if (!pack) return `Posted with your ${name}.`;
  if (pack.remaining <= 0) return `Posted with the last post in your ${name}.`;
  const left = `${pack.remaining} post${pack.remaining === 1 ? '' : 's'} left`;
  return pack.expiresAt
    ? `Posted with your ${name}. ${left}, to use by ${packUseByLabel(pack.expiresAt)}.`
    : `Posted with your ${name}. ${left}.`;
}

// Canonical EmailType union â€” every value the platform sends should be in this list.
// Drives MARKETING_EMAIL_TYPES below and is the type for `sendAndLog`'s emailType param,
// so a typo or new type added without thinking gets caught at compile time.
export type EmailType =
  | 'welcome_alert'
  | 'welcome_signup'
  | 'job_confirmation'
  | 'job_alert'
  | 'renewal_confirmation'
  | 'refund_confirmation'
  | 'expiry_warning'
  | 'password_reset'
  | 'employer_message'
  | 'candidate_inquiry'
  | 'candidate_alert'
  | 'broadcast'
  | 'application_notification'
  | 'application_confirmation'
  | 'status_update'
  | 'performance_report'
  | 'salary_guide'
  | 'contact_confirmation'
  | 'contact_internal'
  | 'employer_outreach'
  | 'auth_confirm'
  | 'auth_sign_in_code'
  | 'guest_application_confirmation'
  | 'account_purge_warning'
  // 5-post pack bought (Stripe webhook, app/api/webhooks/stripe/post-pack-checkout.ts).
  | 'post_pack_purchased'
  // Delivery of guides from the guides store, bought or claimed during the
  // launch promo (lib/guides/email.ts): the only way back to the downloads,
  // so transactional and never suppressible.
  | 'guide_purchase';

// Marketing email types â€” these use the marketing sender address
const MARKETING_EMAIL_TYPES = new Set<EmailType>([
  'welcome_alert', 'job_alert', 'salary_guide', 'broadcast',
  'performance_report',
  'candidate_alert',
]);

/**
 * Marketing mail a person asked for seconds ago and is waiting on: the
 * confirmation of the alert they just created and the guide they just
 * requested. The emergency brake (lib/outbound-kill-switch.ts) does not hold
 * these back; every other marketing type stops while it is engaged.
 */
const USER_REQUESTED_EMAIL_TYPES = new Set<EmailType>(['welcome_alert', 'salary_guide']);

/** True when the emergency brake holds this kind of mail back right now. */
function heldByOutboundPause(emailType: EmailType): boolean {
  return MARKETING_EMAIL_TYPES.has(emailType)
    && !USER_REQUESTED_EMAIL_TYPES.has(emailType)
    && isOutboundPaused();
}

// â”€â”€ HTML sanitization â€” prevents XSS in user-supplied content â”€â”€
export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// â”€â”€ Strip HTML to plain text for multipart emails â”€â”€
function htmlToPlainText(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<\/td>/gi, ' | ')
    .replace(/<a[^>]+href="([^"]*)"[^>]*>([^<]*)<\/a>/gi, '$2 ($1)')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&middot;/gi, 'Â·')
    .replace(/&copy;/gi, 'Â©')
    .replace(/&mdash;/gi, 'â€”')
    .replace(/&zwnj;/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// â”€â”€ Email send wrapper â€” logs every email to EmailSend table â”€â”€
//
// Every send across the platform should go through this wrapper so we get:
//   â€¢ NOTE: this wrapper does NOT check suppression. Callers that send marketing/
//     bulk mail MUST gate with isEmailSuppressed(to) themselves before calling it
//     (job-alerts and candidate-alerts already do). Transactional mail is exempt.
//   â€¢ Sender-domain selection (transactional vs marketing, based on emailType)
//   â€¢ List-Unsubscribe header injection (Gmail/Yahoo bulk-sender rule)
//   â€¢ EmailSend row in the DB for analytics + webhook status updates
//   â€¢ Plain-text fallback computed from HTML
//   â€¢ The emergency brake (OUTBOUND_MESSAGING_PAUSED) for automated
//     marketing mail, checked before anything is built or handed over
export async function sendAndLog(
  params: { from: string; to: string; subject: string; html: string },
  emailType: EmailType,
  metadata?: Record<string, unknown>,
  unsubscribeUrl?: string
) {
  // Checked where marketing mail leaves, so a sender that forgets its own
  // check still stops. Nothing reaches the provider and no EmailSend row is
  // written; the throw lands in the caller's catch, which reports
  // { success: false } like any send that did not go out.
  if (heldByOutboundPause(emailType)) {
    logger.warn('sendAndLog: automated sending is paused, refusing', { emailType });
    throw new Error(`Email not sent (${emailType}): ${OUTBOUND_PAUSED_MESSAGE}`);
  }

  // Marketing mail (job alerts, broadcasts, candidate alerts) goes out from
  // the brand's marketing address; everything else from the transactional one.
  const from = MARKETING_EMAIL_TYPES.has(emailType) ? EMAIL_FROM_MARKETING : EMAIL_FROM_TRANSACTIONAL;

  const sendParams: Parameters<typeof resend.emails.send>[0] = {
    ...params,
    from,
    replyTo: EMAIL_REPLY_TO,
    text: htmlToPlainText(params.html),
    headers: {},
  };

  // Add List-Unsubscribe headers for compliance (required by Gmail/Yahoo).
  // E1: the machine-POST URL points at the real /api/one-click-unsubscribe
  // endpoint (not the client-only page that 405s), with the human page as a
  // second fallback. No token in the URL â†’ plain unsubscribe link, no false
  // one-click claim.
  const unsubHeaders = buildListUnsubscribeHeaders(unsubscribeUrl, BASE_URL);
  if (unsubHeaders) {
    sendParams.headers = unsubHeaders;
  }

  const result = await resend.emails.send(sendParams);

  // The Resend SDK does NOT throw on API-level failures â€” it resolves with
  // { data: null, error }. Treating that as success is how failed sends
  // (including GDPR purge warnings that then stamp idempotency markers) get
  // silently lost. Log the failure as status='failed' and throw so every
  // caller's try/catch reports { success: false } instead of a false success.
  if (result?.error) {
    const errMsg = result.error.message || 'unknown Resend error';
    try {
      await prisma.emailSend.create({
        data: {
          resendId: null,
          to: params.to,
          subject: params.subject,
          emailType,
          status: 'failed',
          metadata: {
            ...(metadata ?? {}),
            error: errMsg,
            errorName: result.error.name ?? null,
          } as Prisma.InputJsonValue,
        },
      });
    } catch (e) {
      logger.error('Failed to log failed email send', e, { emailType, to: params.to });
    }
    logger.error('Resend send failed', result.error, { emailType, to: params.to });
    // resendErrorName lets a caller tell a refusal no retry can fix
    // (validation_error) from a provider outage (lib/guides/email.ts).
    // resendStatusCode is the HTTP status the provider answered with, null
    // when none came back: only a 4xx proves it kept nothing
    // (lib/promo-end-notice/mailer.ts).
    throw Object.assign(new Error(`Email send failed (${emailType}): ${errMsg}`), {
      resendErrorName: result.error.name ?? null,
      resendStatusCode: typeof result.error.statusCode === 'number' ? result.error.statusCode : null,
    });
  }

  // Non-blocking log â€” don't let logging failure break email sending
  try {
    await prisma.emailSend.create({
      data: {
        resendId: result?.data?.id ?? null,
        to: params.to,
        subject: params.subject,
        emailType,
        metadata: metadata ? (metadata as Prisma.InputJsonValue) : Prisma.JsonNull,
      },
    });
  } catch (e) {
    logger.error('Failed to log email send', e, { emailType, to: params.to });
  }
  return result;
}

// â”€â”€ Suppression check â€” returns true if email should NOT be sent â”€â”€
export async function isEmailSuppressed(email: string): Promise<boolean> {
  const [emailLead, userProfile] = await Promise.all([
    prisma.emailLead.findUnique({ where: { email }, select: { isSuppressed: true } }),
    prisma.userProfile.findUnique({ where: { email }, select: { emailSuppressed: true } }),
  ]);
  return !!(emailLead?.isSuppressed || userProfile?.emailSuppressed);
}

interface EmailResult {
  success: boolean;
  error?: string;
}

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// V1 DESIGN SYSTEM REMOVED â€” All emails now use V2 "Warm Diorama"
// See: lib/email-templates-v2.ts for the active design system
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

// Get or create an unsubscribe token for any email address
export async function getOrCreateUnsubToken(email: string): Promise<string> {
  const existing = await prisma.emailLead.findUnique({
    where: { email },
    select: { unsubscribeToken: true },
  });
  if (existing) return existing.unsubscribeToken;

  // Create an EmailLead entry for this user so they can manage preferences
  const created = await prisma.emailLead.create({
    data: { email, isSubscribed: true, source: 'auto' },
    select: { unsubscribeToken: true },
  });
  return created.unsubscribeToken;
}



// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// 1. WELCOME EMAIL (Job Alert Subscription)
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

/**
 * The "alerts are live" email for a new job alert. It takes the address
 * only: its footer links and List-Unsubscribe header resolve
 * EmailLead.unsubscribeToken alone (the /unsubscribe and /email-preferences
 * pages and /api/one-click-unsubscribe look up nothing else), and
 * POST /api/job-alerts used to hand in the JobAlert token, so every opt-out
 * in this email answered "Invalid token". The address's own EmailLead token
 * is looked up here, as the digest does for its one-click link, so no caller
 * can pass the wrong kind and the JobAlert token never travels in this
 * email. tests/lib/welcome-email-unsubscribe-token.test.ts
 */
export async function sendWelcomeEmail(email: string): Promise<EmailResult> {
  try {
    // Mint the token first so the footer links and the List-Unsubscribe
    // header carry the same real token.
    const unsubscribeToken = await getOrCreateUnsubToken(email);
    const html = emailShellV2(`
      ${headerBlockV2('Your Alerts Are Live', '')}
      ${spacerV2(12)}
      ${simpleBlock('hero-alert-subscription.png', `Your job alerts are now active. We scan thousands of ${brand.niche.short} positions daily and deliver matches straight to your inbox, so you never miss the right opportunity.`)}
      ${spacerV2(32)}
      <tr><td class="content-pad" style="padding:0 40px;text-align:center;">
        ${primaryButtonV2('Browse Open Positions', `${BASE_URL}/jobs`)}
      </td></tr>
      ${spacerV2(48)}
      ${closeContentV2()}`,
      unsubscribeFooterV2(unsubscribeToken),
      `Your ${brand.niche.short} job alerts are active.`
    );

    await sendAndLog({
      from: EMAIL_FROM,
      to: email,
      subject: 'Welcome! Your Job Alerts Are Active',
      html,
    }, 'welcome_alert', undefined, `${BASE_URL}/unsubscribe?token=${unsubscribeToken}`);

    logger.info('Welcome email sent', { email });
    return { success: true };
  } catch (error) {
    logger.error('Error sending welcome email', error, { email });
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send welcome email',
    };
  }
}

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// 2. SIGNUP WELCOME (Account Creation)
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

export async function sendSignupWelcomeEmail(
  email: string,
  firstName: string,
  role: string
): Promise<EmailResult> {
  try {
    const isEmployer = role === 'employer';
    // Pricing pitch is resolved at send time (promo vs ladder) \u2014 see
    // pricingCopyForNow. The old "first post is free / no credit card"
    // card was a fixed promise that would have gone false on
    // config.promoEndsAt without a deploy. One instant decides both the
    // card and the preheader, so a send that straddles the boundary can
    // never mix the promo with the ladder.
    const now = new Date();
    const pricing = pricingCopyForNow(now);

    let html: string;
    if (isEmployer) {
      html = emailShellV2(`
      ${headerBlockV2('Your Employer Account Is Ready', '')}
      ${spacerV2(12)}
      ${bodyRowV2(`Post positions, track engagement, and connect with qualified ${brand.niche.long}s, all from one dashboard.`)}
      ${spacerV2(20)}
      <tr><td class="content-pad" style="padding:0 40px;">
        <div style="background:#FDF2F8;border:1px solid rgba(190,24,93,0.15);border-radius:12px;padding:16px 20px;text-align:center;">
          <p style="margin:0 0 4px;font-family:${SANS_V2};font-size:13px;font-weight:700;color:${V2.teal};text-transform:uppercase;letter-spacing:0.05em;">${pricing.label}</p>
          <p style="margin:0 0 6px;font-family:${SERIF_V2};font-size:20px;font-weight:700;color:${V2.textHeading};line-height:1.3;">${pricing.headline}</p>
          <p style="margin:0;font-family:${SANS_V2};font-size:15px;color:${V2.textPrimary};line-height:1.5;">${pricing.body}</p>
        </div>
      </td></tr>
      ${spacerV2(28)}
      ${sectionHeadV2('Three steps to your first hire')}
      ${spacerV2(20)}
      ${stepBlock('icon-emp-megaphone.png', 'Publish your listing', `Our guided form takes under five minutes. ${config.durationDays}-day listing with Featured badge, ${config.limits.candidateUnlocksPerPosting} unlocks, ${config.limits.inmailsPerPosting} InMails included.`)}
      ${spacerV2(16)}
      ${stepBlock('icon-emp-analytics.png', 'Track engagement', 'Monitor views, apply clicks, and applicant quality in real time.')}
      ${spacerV2(16)}
      ${stepBlock('icon-emp-handshake.png', 'Connect with candidates', `Message qualified ${brand.niche.short}s directly through the platform. Candidates you unlock stay in your dashboard ${UNLOCKED_ACCESS_CLAUSE}.`)}
      ${spacerV2(32)}
      <tr><td class="content-pad" style="padding:0 40px;text-align:center;">
        ${primaryButtonV2('Post Your First Job', `${SITE_URL}/post-job`)}
      </td></tr>
      ${spacerV2(48)}
      ${closeContentV2()}`,
        unsubscribeFooterV2('sample'),
        config.isPromoActive(now)
          ? `Your employer account is ready. Every post is free through ${config.promoEndsLabel}.`
          : 'Your employer account is ready. Post your first job today.'
      );
    } else {
      html = emailShellV2(`
            ${headerBlockV2(`Welcome to ${brand.name}`, '')}
            ${spacerV2(20)}
            <tr><td class="content-pad" style="padding:0 40px;"><p style="margin:0;font-family:${SERIF_V2};font-size:17px;color:${V2.textBody};line-height:1.7;text-align:center;">You have unlocked a new way to find your perfect role. Search curated positions, get matched by AI, and connect directly with hiring managers. No recruiters, no middlemen.</p></td></tr>
            ${spacerV2(36)}
            <tr><td class="content-pad" style="padding:0 40px;"><p style="margin:0;font-family:${SERIF_V2};font-size:26px;font-weight:700;color:${V2.textHeading};text-align:center;">Here is how to get started</p></td></tr>
            ${spacerV2(20)}
            ${stepBlock('step-build-profile.png', 'Build your profile', 'Take 60 seconds to add your credentials, specialties, and location preferences.')}
            ${spacerV2(16)}
            ${stepBlock('step-ai-alerts.png', 'Turn on AI alerts', 'Get notified the exact minute a perfectly matched role lands on the board.')}
            ${spacerV2(16)}
            ${stepBlock('step-connect.png', 'Connect directly', 'Connect to hiring managers directly, no recruiters involved.')}
            ${spacerV2(32)}
            <tr><td class="content-pad" style="padding:0 40px;text-align:center;">${primaryButtonV2('Explore Your Dashboard', `${BASE_URL}/dashboard`)}</td></tr>
            ${spacerV2(16)}
            <tr><td class="content-pad" style="padding:0 40px;text-align:center;"><p style="margin:0;font-family:${SANS_V2};font-size:14px;color:${V2.textMuted};line-height:1.6;">Want the data first? <a href="${BASE_URL}/salary-guide" style="color:${V2.teal};text-decoration:underline;">Download the ${SALARY_GUIDE_EDITION_YEAR} Salary Guide</a>.</p></td></tr>
            ${spacerV2(48)}
            ${closeContentV2()}`,
          unsubscribeFooterV2('sample'),
          // SECURITY: the preheader is HTML (emailShellV2 writes it into a
          // hidden div as given), and firstName is account-written: sign-up
          // metadata or the profile, stored through sanitizeText, which is no
          // HTML escape. A name like `</div><a href=...>Confirm account</a>`
          // closed the div and showed the caller's link in this email, which
          // goes to the address the account was opened under. The subject is a
          // plain-text header and takes the name as typed.
          // tests/lib/signup-welcome-email-escaping.test.ts
          `Welcome${firstName ? `, ${escapeHtml(firstName)}` : ''}! Find your perfect ${brand.niche.short} role.`
      );
    }

    const unsubToken = await getOrCreateUnsubToken(email);
    await sendAndLog({
      from: EMAIL_FROM,
      to: email,
      subject: isEmployer
        ? `Welcome to ${brand.name}: Start Hiring Today`
        : `Welcome to ${brand.name}, ${firstName || 'there'}!`,
      html,
    }, 'welcome_signup', { role }, `${BASE_URL}/unsubscribe?token=${unsubToken}`);

    logger.info('Signup welcome email sent', { email, role });
    return { success: true };
  } catch (error) {
    logger.error('Error sending signup welcome email', error, { email });
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send signup welcome email',
    };
  }
}

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// 3. JOB CONFIRMATION EMAIL (Employer)
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

export interface InvoiceLinks {
  invoicePdfUrl?: string | null;
  hostedInvoiceUrl?: string | null;
  invoiceNumber?: string | null;
}

/**
 * Job-live confirmation for every posting path.
 *
 * `mode` (2026-09-12 pricing change) selects the one sentence that differs:
 *   'promo' â†’ free during our launch period through config.promoEndsLabel
 *   'pack'  â†’ posted with the 5-post pack, the credits it left (`pack`, slot
 *             9) and the date to use them by, then today's wording
 *   'paid' / undefined â†’ today's wording, with `durationDays`
 *
 * Positional compatibility: slot 7 has always been `invoice` (the paid
 * webhook passes InvoiceLinks there), so `mode` is the true trailing slot 8.
 * A caller following the design doc's short form and passing the mode
 * string in slot 7 is accepted too â€” a string there can only be a mode.
 */
export async function sendConfirmationEmail(
  employerEmail: string,
  jobTitle: string,
  jobId: string,
  dashboardToken?: string,
  unsubscribeToken?: string,
  // Audit #30: confirmation email duration must match the actual expiry
  // written to the DB. Every path now runs config.durationDays; the
  // parameter is kept so a caller can still pass what it actually wrote.
  durationDays: number = config.durationDays,
  invoiceOrMode?: InvoiceLinks | ConfirmationMode,
  modeArg?: ConfirmationMode,
  pack?: PackPostCredits,
): Promise<EmailResult> {
  const mode: ConfirmationMode = typeof invoiceOrMode === 'string' ? invoiceOrMode : (modeArg ?? 'paid');
  const invoice: InvoiceLinks | undefined =
    invoiceOrMode && typeof invoiceOrMode === 'object' ? invoiceOrMode : undefined;
  try {
    const jobSlug = slugify(jobTitle, jobId);
    // The token dashboard (/employer/dashboard/[token]) is deprecated â€” it
    // unconditionally redirects to the employer login, so token deep links
    // just add a redirect hop. Link the real dashboard instead; logged-out
    // employers get bounced through /login?next=/employer/dashboard and land
    // back where the email pointed. (dashboardToken param retained for
    // caller compatibility; no longer used in links.)
    const dashboardUrl = `${BASE_URL}/employer/dashboard`;

    const featuresLine = `${durationDays}-day listing Â· Featured badge Â· ${config.limits.candidateUnlocksPerPosting} candidate unlocks Â· ${config.limits.inmailsPerPosting} InMails Â· Full analytics`;

    // No audience-size claims ("thousands of NPs") anywhere â€” the lede
    // states visibility, the mode sentence states the commercial terms.
    const visibilityLede = `Your posting is now visible to ${brand.niche.short}s actively searching for their next role.`;
    const modeSentence =
      mode === 'promo'
        ? `It is free during our launch period through ${config.promoEndsLabel} and will remain active for ${durationDays} days.`
        : mode === 'pack'
          ? `${packConfirmationSentence(pack)} The listing will remain active for ${durationDays} days.`
          : `The listing will remain active for ${durationDays} days.`;
    const modeNote =
      mode === 'promo'
        ? `<p style="margin:8px 0 0;font-family:${SANS_V2};font-size:12px;color:${V2.textMuted};line-height:1.5;">Launch offer: every post is free through ${config.promoEndsLabel}. No credit card required.</p>`
        : '';

    const invoiceBlock = (invoice?.invoicePdfUrl || invoice?.hostedInvoiceUrl)
      ? `
        ${spacerV2(16)}
        <tr><td class="content-pad" style="padding:0 40px;">
          <div style="background:#F8FAFC;border:1px solid rgba(0,0,0,0.06);border-radius:12px;padding:16px 20px;">
            <p style="margin:0 0 6px;font-family:${SANS_V2};font-size:13px;font-weight:700;color:${V2.textPrimary};text-transform:uppercase;letter-spacing:0.05em;">Receipt &amp; Invoice</p>
            <p style="margin:0 0 8px;font-family:${SANS_V2};font-size:14px;color:${V2.textPrimary};line-height:1.6;">${invoice.invoiceNumber ? `Invoice #${invoice.invoiceNumber}` : 'Your payment receipt is ready.'}</p>
            ${invoice.invoicePdfUrl ? `<a href="${invoice.invoicePdfUrl}" style="display:inline-block;margin-right:12px;font-family:${SANS_V2};font-size:14px;color:${V2.teal};text-decoration:underline;">Download PDF</a>` : ''}
            ${invoice.hostedInvoiceUrl ? `<a href="${invoice.hostedInvoiceUrl}" style="display:inline-block;font-family:${SANS_V2};font-size:14px;color:${V2.teal};text-decoration:underline;">View online</a>` : ''}
          </div>
        </td></tr>`
      : '';

    const html = emailShellV2(`
      ${headerBlockV2('Your Listing Is Live', '')}
      ${spacerV2(12)}
      ${simpleBlock('hero-job-post.png', `${visibilityLede} ${modeSentence}`)}
      ${spacerV2(20)}
      <tr><td class="content-pad" style="padding:0 40px;">
        <div style="background:#FDF2F8;border:1px solid rgba(190,24,93,0.15);border-radius:12px;padding:16px 20px;">
          <p style="margin:0 0 6px;font-family:${SANS_V2};font-size:13px;font-weight:700;color:${V2.teal};text-transform:uppercase;letter-spacing:0.05em;">What's Included</p>
          <p style="margin:0;font-family:${SANS_V2};font-size:14px;color:${V2.textPrimary};line-height:1.6;">${featuresLine}</p>
          <p style="margin:8px 0 0;font-family:${SANS_V2};font-size:12px;color:${V2.textMuted};line-height:1.5;">Candidates you unlock stay in your dashboard after this posting expires, ${UNLOCKED_ACCESS_CLAUSE}.</p>${modeNote}
        </div>
      </td></tr>${invoiceBlock}
      ${spacerV2(28)}
      <tr><td class="content-pad" style="padding:0 40px;text-align:center;">
        ${primaryButtonV2('View Your Listing', `${BASE_URL}/jobs/${jobSlug}`)}
      </td></tr>
      ${spacerV2(16)}
      <tr><td class="content-pad" style="padding:0 40px;text-align:center;"><p style="margin:0;font-family:${SANS_V2};font-size:14px;color:${V2.textMuted};line-height:1.6;">Manage your posting from your <a href="${dashboardUrl}" style="color:${V2.teal};text-decoration:underline;">dashboard</a>.</p></td></tr>
      ${spacerV2(48)}
      ${closeContentV2()}`,
      unsubscribeFooterV2('sample'),
      'Your job posting is now live.'
    );

    const unsubToken = await getOrCreateUnsubToken(employerEmail);
    await sendAndLog({
      from: EMAIL_FROM,
      to: employerEmail,
      subject: `Your ${brand.niche.short} job post is live: "${displayJobTitle(jobTitle)}"`,
      html,
    }, 'job_confirmation', { jobId, mode }, `${BASE_URL}/unsubscribe?token=${unsubToken}`);

    logger.info('Confirmation email sent', { email: employerEmail, jobId, mode });
    return { success: true };
  } catch (error) {
    logger.error('Error sending confirmation email', error, { email: employerEmail });
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send confirmation email',
    };
  }
}

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// 4. JOB ALERT EMAIL â€” moved to lib/job-alerts-service.ts
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// The previous `sendJobAlertEmail` here was an orphan (no callers). The actual
// production sender is `sendJobAlerts()` in lib/job-alerts-service.ts which is
// invoked by /api/cron/send-alerts. Removed 2026-04-30 â€” see audit issue 10.


// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// 5. RENEWAL CONFIRMATION EMAIL
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

/**
 * What the renewal confirmation's receipt card prints: the amount charged and
 * the invoice links. A renewal costs a different amount for different posts
 * (lib/renewal-price.ts), so the email prints the charge it is handed (the
 * Checkout total the webhook recorded on the ledger) and never a list price.
 * The amount is required so that no caller can leave it out.
 */
export interface RenewalReceipt extends InvoiceLinks {
  /** What Stripe charged, in cents. */
  amountCents: number;
}

export async function sendRenewalConfirmationEmail(
  email: string,
  jobTitle: string,
  newExpiresAt: Date,
  dashboardToken: string,
  unsubscribeToken: string,
  receipt: RenewalReceipt,
): Promise<EmailResult> {
  try {
    const expiryStr = newExpiresAt.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    // Deprecated token dashboard just redirects to login â€” link the real
    // dashboard (dashboardToken param retained for caller compatibility).
    const dashboardUrl = `${BASE_URL}/employer/dashboard`;

    const invoiceLine = receipt.invoicePdfUrl || receipt.hostedInvoiceUrl
      ? `${receipt.invoiceNumber ? `Invoice #${receipt.invoiceNumber} Â· ` : ''}${receipt.invoicePdfUrl ? `<a href="${receipt.invoicePdfUrl}" style="color:${V2.teal};text-decoration:underline;">Download PDF</a>` : ''}${receipt.invoicePdfUrl && receipt.hostedInvoiceUrl ? ' Â· ' : ''}${receipt.hostedInvoiceUrl ? `<a href="${receipt.hostedInvoiceUrl}" style="color:${V2.teal};text-decoration:underline;">View online</a>` : ''}`
      : 'A formal invoice is available from your dashboard.';
    const charged = `$${(receipt.amountCents / 100).toFixed(2)}`;

    const html = emailShellV2(`
      ${headerBlockV2('Listing Renewed Successfully', '')}
      ${spacerV2(12)}
      ${simpleBlock('hero-renewal.png', `Your posting for <strong>${escapeHtml(displayJobTitle(jobTitle))}</strong> has been renewed and will remain active until ${expiryStr}.`)}
      ${spacerV2(20)}
      <tr><td class="content-pad" style="padding:0 40px;">
        <div style="background:#FDF2F8;border:1px solid rgba(190,24,93,0.15);border-radius:12px;padding:16px 20px;">
          <p style="margin:0 0 6px;font-family:${SANS_V2};font-size:13px;font-weight:700;color:${V2.teal};text-transform:uppercase;letter-spacing:0.05em;">Receipt</p>
          <p style="margin:0;font-family:${SANS_V2};font-size:14px;color:${V2.textPrimary};line-height:1.6;">Renewal: ${charged} Â· ${invoiceLine}</p>
          <p style="margin:8px 0 0;font-family:${SANS_V2};font-size:12px;color:${V2.textMuted};line-height:1.5;">A renewal adds days only. This posting keeps its applicants, stats, and remaining unlocks and InMails, but gets no new ones.</p>
        </div>
      </td></tr>
      ${spacerV2(28)}
      <tr><td class="content-pad" style="padding:0 40px;text-align:center;">
        ${primaryButtonV2('View Your Dashboard', dashboardUrl)}
      </td></tr>
      ${spacerV2(48)}
      ${closeContentV2()}`,
      unsubscribeFooterV2(unsubscribeToken),
      'Your job listing has been renewed.'
    );

    await sendAndLog({
      from: EMAIL_FROM,
      to: email,
      subject: `Job renewed: "${displayJobTitle(jobTitle)}" is live again`,
      html,
    }, 'renewal_confirmation', { jobTitle }, `${BASE_URL}/unsubscribe?token=${unsubscribeToken}`);

    logger.info('Renewal confirmation email sent', { email, jobTitle });
    return { success: true };
  } catch (error) {
    logger.error('Error sending renewal confirmation email', error, { email });
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send renewal email',
    };
  }
}

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// 6. EXPIRY WARNING EMAIL
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

interface ExpiryWarningContext {
  /**
   * EmployerJob.paymentStatus of the expiring row. The renewal checkout
   * refuses legacy 'plan' rows (the plan they were posted under is retired)
   * and legacy 'free' rows, so neither is ever offered a renewal here: they
   * get the repost offers instead.
   */
  paymentStatus?: string;
  /**
   * True only when a NEW post can be bought right now: the same paid-posting
   * check, before the row's own renewability narrows it to
   * renewalPurchasable. Once the promo is over, a row that cannot be renewed
   * (a legacy free row) is offered a paid repost at the ladder price instead
   * of no offer at all. Omitted means false, for the same reason as below.
   */
  postingPurchasable?: boolean;
  /**
   * The employer's own next new-post price in dollars
   * (lib/pricing#nextNewPostPrice), when the caller resolved it. Unknown
   * compares the renewal with config.postingPrice and says so.
   */
  nextPostPrice?: number | null;
  /** Send time; decides whether the launch promo is running. */
  now?: Date;
}

/**
 * `renewalPurchasable` is true only when a renewal can be bought right now:
 * paid posting enabled and Stripe configured (lib/env#getPaidPostingStatus,
 * the check behind /api/create-checkout/availability). Omitted means false,
 * so the email never offers a renewal nobody confirmed can be bought: the
 * checkout answers 503 while paid posting is off.
 *
 * `renewalPrice` is what the expiring row pays to renew, in dollars
 * (lib/renewal-price.ts): a post bought at the posting price renews for more
 * than the others, and both the price the email names and the saving it
 * claims use it. It is required whenever the renewal can be bought (review
 * 2.28 M1), so no warning names the base price for a row that pays more.
 */
export type ExpiryWarningOptions = ExpiryWarningContext & (
  | { renewalPurchasable: true; renewalPrice: number }
  | { renewalPurchasable?: false; renewalPrice?: number }
);

/** Statuses the renewal checkout refuses (app/api/create-renewal-checkout). */
const NOT_RENEWABLE_STATUSES = new Set(['plan', 'free', 'pending', 'refunded', 'disputed']);

/** Which offer an expiry warning carries: see expiryWarningCopy. */
export type ExpiryWarningOffer = 'renew' | 'promo_repost' | 'paid_repost' | 'none';

interface ExpiryWarningCopy {
  offer: ExpiryWarningOffer;
  subject: string;
  preheader: string;
  lead: string;
  cardLabel: string;
  cardBody: string;
  ctaLabel: string;
  ctaUrl: string;
}

const dayCount = (n: number): string => `${n} day${n === 1 ? '' : 's'}`;

/** What every expiry-warning variant is written from. */
interface ExpiryCopyContext {
  /** Escaped job title, already bold. */
  title: string;
  expiryDateStr: string;
  days: number;
  dashboardUrl: string;
  /** "a fresh 25 unlocks and 25 InMails", from config.limits. */
  fresh: string;
  /** Send time: the instant every phase-dependent sentence is decided at. */
  now: Date;
}

/**
 * Every job post is free through the promo end: the sentence all promo
 * offers share. A constant is safe because it is only ever chosen at send
 * time, on the offer.promoActive branches below; never print it elsewhere.
 */
const PROMO_REPOST_LINE = `Every job post is free through ${config.promoEndsLabel}, so you can post this role again as a fresh listing at no charge.`;

function renewExpiryCopy(c: ExpiryCopyContext, offer: RenewalOffer): ExpiryWarningCopy {
  const saving = offer.savings ? renewalSavingsLabel(offer.savings) : null;
  const savingClause = saving ? ` and ${saving.charAt(0).toLowerCase()}${saving.slice(1)}` : '';
  const promoAlternative = offer.promoActive
    ? ` Or post this role again as a fresh listing, free through ${config.promoEndsLabel}.`
    : '';
  return {
    offer: 'renew',
    subject: `Your job posting expires in ${dayCount(c.days)}: renew now`,
    preheader: `Your listing expires in ${dayCount(c.days)}. Renew for $${offer.price}${savingClause}.`,
    lead: `Your posting for ${c.title} will expire on ${c.expiryDateStr}. Renew now to keep it visible and continue receiving applications.`,
    cardLabel: `Renew for $${offer.price}${saving ? ` (${saving})` : ''}`,
    // What apply-renewal.ts does: it moves the end date (renewalExpiresAt,
    // capped at config.renewalCapDays after creation) and nothing else.
    cardBody: `Adds ${config.durationDays} days to your current expiration, so renewing early doesn't lose any remaining days. It does not add unlocks or InMails. ${RENEWAL_CAP_LINE}${promoAlternative}`,
    ctaLabel: 'Renew Your Listing',
    ctaUrl: c.dashboardUrl,
  };
}

function promoRepostExpiryCopy(c: ExpiryCopyContext): ExpiryWarningCopy {
  return {
    offer: 'promo_repost',
    subject: `Your job posting expires in ${dayCount(c.days)}`,
    preheader: `Your listing expires in ${dayCount(c.days)}. ${PROMO_REPOST_LINE}`,
    lead: `Your posting for ${c.title} will expire on ${c.expiryDateStr}.`,
    cardLabel: 'Post it again for free',
    cardBody: `${PROMO_REPOST_LINE} It runs ${config.durationDays} days with ${c.fresh}.`,
    ctaLabel: 'Post a New Job for Free',
    ctaUrl: `${BASE_URL}/post-job`,
  };
}

/** After the promo, for a row that cannot be renewed: post it again at today's ladder price. */
function paidRepostExpiryCopy(c: ExpiryCopyContext): ExpiryWarningCopy {
  return {
    offer: 'paid_repost',
    subject: `Your job posting expires in ${dayCount(c.days)}`,
    preheader: `Your listing expires in ${dayCount(c.days)}. You can post this role again as a fresh listing.`,
    lead: `Your posting for ${c.title} will expire on ${c.expiryDateStr}.`,
    cardLabel: 'Post it again',
    // ladderLine(now) is the present-tense price on this branch (it is only
    // reached once the promo is over).
    cardBody: `You can post this role again as a fresh listing. It runs ${config.durationDays} days with ${c.fresh}. ${ladderLine(c.now)}`,
    ctaLabel: 'Post a New Job',
    ctaUrl: `${BASE_URL}/post-job`,
  };
}

function noOfferExpiryCopy(c: ExpiryCopyContext): ExpiryWarningCopy {
  return {
    offer: 'none',
    subject: `Your job posting expires in ${dayCount(c.days)}`,
    preheader: `Your listing expires in ${dayCount(c.days)}.`,
    lead: `Your posting for ${c.title} will expire on ${c.expiryDateStr}.`,
    cardLabel: 'After it expires',
    cardBody: 'The posting leaves the job board. Its applicants and stats stay in your dashboard.',
    ctaLabel: 'Go to Your Dashboard',
    ctaUrl: c.dashboardUrl,
  };
}

/**
 * The words of an expiry warning, decided from what the employer can
 * actually do next:
 *   renew        â€” a renewal can be bought; a saving is named only when it is
 *                  true for this reader (lib/pricing#resolveRenewalOffer)
 *   promo_repost â€” no renewal on sale, launch promo running: post it again free
 *   paid_repost  â€” no renewal on sale, promo over, a new post can be bought:
 *                  post it again at the ladder price
 *   none         â€” promo over and nothing confirmed on sale (paid posting
 *                  off): no offer at all
 * The promo is judged at options.now, so the free wording stops on
 * config.promoEndsAt with no deploy.
 */
function expiryWarningCopy(jobTitle: string, expiryDateStr: string, days: number, options: ExpiryWarningOptions): ExpiryWarningCopy {
  const now = options.now ?? new Date();
  const context: ExpiryCopyContext = {
    title: `<strong>${escapeHtml(displayJobTitle(jobTitle))}</strong>`,
    expiryDateStr,
    days,
    dashboardUrl: `${BASE_URL}/employer/dashboard`,
    fresh: `a fresh ${config.limits.candidateUnlocksPerPosting} unlocks and ${config.limits.inmailsPerPosting} InMails`,
    now,
  };
  const renewable = !NOT_RENEWABLE_STATUSES.has(options.paymentStatus ?? '');
  const offer = renewable && options.renewalPurchasable === true
    ? resolveRenewalOffer({ purchasable: true, renewalPrice: options.renewalPrice, nextPostPrice: options.nextPostPrice, now })
    : resolveRenewalOffer({ purchasable: false, renewalPrice: options.renewalPrice, nextPostPrice: options.nextPostPrice, now });
  if (offer.purchasable) return renewExpiryCopy(context, offer);
  if (offer.promoActive) return promoRepostExpiryCopy(context);
  return options.postingPurchasable === true ? paidRepostExpiryCopy(context) : noOfferExpiryCopy(context);
}

export async function sendExpiryWarningEmail(
  email: string,
  jobTitle: string,
  expiresAt: Date,
  /** People's views (jobs.human_view_count). */
  humanViews: number,
  applyClickCount: number,
  dashboardToken: string,
  unsubscribeToken: string | null,
  options: ExpiryWarningOptions = {},
): Promise<EmailResult> {
  try {
    const now = options.now ?? new Date();
    const timeDiff = expiresAt.getTime() - now.getTime();
    const daysUntilExpiry = Math.ceil(timeDiff / (1000 * 60 * 60 * 24));
    const expiryDateStr = expiresAt.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    // Links go to the real dashboard: the deprecated token dashboard only
    // redirects to login (dashboardToken is kept for caller compatibility).
    const copy = expiryWarningCopy(jobTitle, expiryDateStr, daysUntilExpiry, { ...options, now });
    // Mint the token first so the footer link and the List-Unsubscribe
    // header carry the same real token.
    const unsubToken = unsubscribeToken ?? await getOrCreateUnsubToken(email);

    const html = emailShellV2(`
      ${headerBlockV2(`Your Listing Expires in ${daysUntilExpiry} Day${daysUntilExpiry === 1 ? '' : 's'}`, '')}
      ${spacerV2(12)}
      ${bodyRowV2(copy.lead)}
      ${spacerV2(24)}
      ${statsRowV2([...viewsStatV2(humanViews), [applyClickCount.toLocaleString(), 'Applies']])}
      ${viewsNoteRowsV2(humanViews)}
      ${spacerV2(20)}
      <tr><td class="content-pad" style="padding:0 40px;">
        <div style="background:#FDF2F8;border:1px solid rgba(190,24,93,0.15);border-radius:12px;padding:16px 20px;">
          <p style="margin:0 0 6px;font-family:${SANS_V2};font-size:13px;font-weight:700;color:${V2.teal};text-transform:uppercase;letter-spacing:0.05em;">${copy.cardLabel}</p>
          <p style="margin:0;font-family:${SANS_V2};font-size:14px;color:${V2.textPrimary};line-height:1.6;">${copy.cardBody}</p>
          <p style="margin:8px 0 0;font-family:${SANS_V2};font-size:12px;color:${V2.textMuted};line-height:1.5;">Heads up: candidates you've already unlocked stay in your dashboard after expiry, ${UNLOCKED_ACCESS_CLAUSE}.</p>
        </div>
      </td></tr>
      ${spacerV2(24)}
      <tr><td class="content-pad" style="padding:0 40px;text-align:center;">
        ${primaryButtonV2(copy.ctaLabel, copy.ctaUrl)}
      </td></tr>
      ${spacerV2(48)}
      ${closeContentV2()}`,
      unsubscribeFooterV2(unsubToken),
      copy.preheader
    );

    await sendAndLog({
      from: EMAIL_FROM,
      to: email,
      subject: copy.subject,
      html,
    }, 'expiry_warning', { jobTitle, daysUntilExpiry, paymentStatus: options.paymentStatus ?? null, offer: copy.offer }, `${BASE_URL}/unsubscribe?token=${unsubToken}`);

    logger.info('Expiry warning email sent', { email, offer: copy.offer });
    return { success: true };
  } catch (error) {
    logger.error('Error sending expiry warning email', error, { email });
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send expiry warning email',
    };
  }
}

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// 6b. REFUND CONFIRMATION EMAIL (audit #28)
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

export async function sendRefundConfirmationEmail(
  email: string,
  jobTitle: string,
  amountCents: number,
  isPartial: boolean,
  unsubscribeToken: string | null,
): Promise<EmailResult> {
  try {
    const formattedAmount = `$${(amountCents / 100).toFixed(2)}`;
    const refundType = isPartial ? 'Partial refund' : 'Refund';

    const html = emailShellV2(
      `
      ${headerBlockV2('Refund processed', '')}
      ${spacerV2(12)}
      ${bodyRowV2(`We've processed a ${refundType.toLowerCase()} of <strong>${formattedAmount}</strong> for your job posting <strong>${escapeHtml(displayJobTitle(jobTitle))}</strong>.`)}
      ${spacerV2(20)}
      <tr><td class="content-pad" style="padding:0 40px;">
        <div style="background:#FDF2F8;border:1px solid rgba(190,24,93,0.15);border-radius:12px;padding:16px 20px;">
          <p style="margin:0 0 6px;font-family:${SANS_V2};font-size:13px;font-weight:700;color:${V2.teal};text-transform:uppercase;letter-spacing:0.05em;">${refundType}</p>
          <p style="margin:0;font-family:${SANS_V2};font-size:14px;color:${V2.textPrimary};line-height:1.6;">${formattedAmount} will appear on the original payment method within <strong>5 to 10 business days</strong>, depending on your bank or card issuer.</p>
          <p style="margin:8px 0 0;font-family:${SANS_V2};font-size:12px;color:${V2.textMuted};line-height:1.5;">Reference for your records: this refund relates to the posting "${escapeHtml(displayJobTitle(jobTitle))}".</p>
        </div>
      </td></tr>
      ${spacerV2(28)}
      <tr><td class="content-pad" style="padding:0 40px;text-align:center;"><p style="margin:0;font-family:${SANS_V2};font-size:14px;color:${V2.textMuted};line-height:1.6;">Questions? Reply to this email or contact <a href="mailto:${brand.email.support}" style="color:${V2.teal};text-decoration:underline;">${brand.email.support}</a>.</p></td></tr>
      ${spacerV2(48)}
      ${closeContentV2()}`,
      unsubscribeFooterV2(unsubscribeToken || 'sample'),
      `${refundType} of ${formattedAmount} processed. It appears in 5 to 10 business days.`,
    );

    const unsubToken = unsubscribeToken ?? await getOrCreateUnsubToken(email);
    await sendAndLog(
      {
        from: EMAIL_FROM,
        to: email,
        subject: `${refundType} processed: ${formattedAmount} for "${displayJobTitle(jobTitle)}"`,
        html,
      },
      'refund_confirmation',
      { jobTitle, amountCents, isPartial },
      `${BASE_URL}/unsubscribe?token=${unsubToken}`,
    );

    logger.info('Refund confirmation email sent', { email, jobTitle, amountCents, isPartial });
    return { success: true };
  } catch (error) {
    logger.error('Error sending refund confirmation email', error, { email });
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send refund email',
    };
  }
}

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// 6b2. 5-POST PACK PURCHASED (Stripe webhook)
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

export interface PostPackPurchasedEmailOptions {
  /** Credits the pack carries (config.packPosts when it was sold). */
  posts: number;
  /** When its unused credits expire (lib/post-packs.ts#packExpiresAt). */
  expiresAt: Date;
  hostedInvoiceUrl?: string | null;
  invoiceNumber?: string | null;
}

/**
 * The notice a 5-post pack purchase sends once the webhook has recorded it:
 * how many posts, the date to use them by, what each post includes, the
 * invoice when Stripe issued one, and where to post and manage them. No
 * price: Stripe's receipt and invoice carry the amount charged.
 * Transactional, like the confirmation and renewal emails: it ignores
 * marketing suppression and mints a real unsubscribe token for the footer
 * and the List-Unsubscribe header. The date is the "Use by" date every pack
 * surface prints (lib/pricing-copy.ts#packUseByLabel: the last day the
 * credits last in every US time zone; the UTC date would overstate it by a
 * day for a purchase made on a US evening).
 */
export async function sendPostPackPurchasedEmail(to: string, opts: PostPackPurchasedEmailOptions): Promise<EmailResult> {
  try {
    const useBy = packUseByLabel(opts.expiresAt);
    const lead = `You have ${opts.posts} job posts to use by ${useBy}.`;
    // Stripe's hosted invoice page, https only, escaped as an attribute value.
    const invoiceUrl = opts.hostedInvoiceUrl?.startsWith('https://') ? opts.hostedInvoiceUrl : null;
    const invoiceCard = invoiceUrl
      ? `
      ${spacerV2(12)}
      ${infoCardV2(`
          ${sectionLabelV2('Receipt and invoice', V2.teal)}
          <p style="margin:0;font-family:${SANS_V2};font-size:14px;color:${V2.textPrimary};line-height:1.6;">${opts.invoiceNumber ? `Invoice #${escapeHtml(opts.invoiceNumber)} Â· ` : ''}<a href="${escapeHtml(invoiceUrl)}" style="color:${V2.teal};text-decoration:underline;">View your invoice</a></p>`)}`
      : '';
    const unsubToken = await getOrCreateUnsubToken(to);
    const html = emailShellV2(`
      ${headerBlockV2(`Your ${opts.posts}-Post Pack Is Ready`, '')}
      ${spacerV2(12)}
      ${bodyRowV2(`You have <strong>${opts.posts} job posts</strong> to use by <strong>${useBy}</strong>.`)}
      ${spacerV2(20)}
      ${infoCardV2(`
          ${sectionLabelV2('Every post includes', V2.teal)}
          <p style="margin:0;font-family:${SANS_V2};font-size:14px;color:${V2.textPrimary};line-height:1.6;">Each is a ${config.durationDays}-day listing with the full package: ${FEATURES_LINE}.</p>
          <p style="margin:8px 0 0;font-family:${SANS_V2};font-size:12px;color:${V2.textMuted};line-height:1.5;">The posts belong to this account.</p>`)}${invoiceCard}
      ${spacerV2(28)}
      <tr><td class="content-pad" style="padding:0 40px;text-align:center;">
        ${primaryButtonV2('Post a Job', `${BASE_URL}/post-job`)}
      </td></tr>
      ${spacerV2(16)}
      <tr><td class="content-pad" style="padding:0 40px;text-align:center;"><p style="margin:0;font-family:${SANS_V2};font-size:14px;color:${V2.textMuted};line-height:1.6;">See the posts left from your <a href="${BASE_URL}/employer/dashboard" style="color:${V2.teal};text-decoration:underline;">dashboard</a>. Questions? Reply to this email or contact <a href="mailto:${brand.email.support}" style="color:${V2.teal};text-decoration:underline;">${brand.email.support}</a>.</p></td></tr>
      ${spacerV2(48)}
      ${closeContentV2()}`,
      unsubscribeFooterV2(unsubToken),
      lead,
    );

    await sendAndLog(
      { from: EMAIL_FROM, to, subject: `Your ${opts.posts}-post pack is ready`, html },
      'post_pack_purchased',
      { posts: opts.posts, expiresAt: opts.expiresAt.toISOString() },
      `${BASE_URL}/unsubscribe?token=${unsubToken}`,
    );
    // No address in these log lines (security review L9): the webhook logs
    // the Checkout Session the email belongs to.
    logger.info('5-post pack purchase email sent', { posts: opts.posts });
    return { success: true };
  } catch (error) {
    logger.error('Error sending 5-post pack purchase email', error, { posts: opts.posts });
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send the 5-post pack purchase email',
    };
  }
}

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// 6c. RETIRED-PLAN EMAILS â€” removed
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// The four billing notices of the retired monthly subscription (activated,
// paused, payment failed, payment received but not linked) and their
// EmailTypes were deleted with its code on 2026-10-27 (phase 4 of the 2027
// re-price). Historical EmailSend rows keep their emailType strings; nothing
// sends them any more.

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// 7. DRAFT SAVED EMAIL â€” removed
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// `sendDraftSavedEmail` was a dead export: its only caller was retired in the
// 2026-05-14 draft-flow cutover and no production code imported it since.
// Removed 2026-07-18 (audit backlog B21). The 'draft_saved' EmailType was
// retired from the union at the same time â€” historical EmailSend rows keep
// the string value; nothing sends it anymore.

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// 8. CONTACT FORM CONFIRMATION (User-facing)
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

export function buildContactConfirmationHtml(name: string, subject: string): string {
  return emailShellV2(`
    ${headerBlockV2('We Received Your Message', '')}
    ${spacerV2(12)}
    <tr><td class="content-pad" style="padding:0 40px;text-align:center;">
      <div style="display:inline-block;padding:10px 24px;border-radius:30px;background:#ECFDF5;border:1px solid #A7F3D0;">
        <span style="font-family:${SANS_V2};font-size:14px;font-weight:600;color:#065F46;">&#10003; Message received</span>
      </div>
    </td></tr>
    ${spacerV2(24)}
    ${bodyRowV2(`Thank you for reaching out, ${escapeHtml(name)}. We will respond within <strong>one business day</strong>.`)}
    ${spacerV2(20)}
    <tr><td style="padding:0 40px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#ffffff;border:1px solid #E8ECE9;border-radius:12px;box-shadow:0 2px 6px rgba(0,0,0,0.04);">
        <tr><td style="padding:16px 20px;border-bottom:1px solid #F0F3F1;">
          <p style="margin:0 0 2px;font-family:${SANS_V2};font-size:10px;font-weight:700;color:#9CA3AF;text-transform:uppercase;letter-spacing:1.5px;">Your Subject</p>
          <p style="margin:0;font-family:${SERIF_V2};font-size:16px;font-weight:600;color:${V2.textHeading};">${escapeHtml(subject)}</p>
        </td></tr>
        <tr><td style="padding:16px 20px;">
          <p style="margin:0 0 2px;font-family:${SANS_V2};font-size:10px;font-weight:700;color:#9CA3AF;text-transform:uppercase;letter-spacing:1.5px;">Expected Response</p>
          <p style="margin:0;font-family:${SANS_V2};font-size:14px;color:${V2.textBody};">Within 24 hours &middot; Monday to Friday, 9AM to 5PM CT</p>
        </td></tr>
      </table>
    </td></tr>
    ${spacerV2(28)}
    <tr><td class="content-pad" style="padding:0 40px;text-align:center;">
      ${primaryButtonV2('Browse Jobs While You Wait', `${BASE_URL}/jobs`)}
    </td></tr>
    ${spacerV2(48)}
    ${closeContentV2()}`,
    unsubscribeFooterV2('sample'),
    'We received your message.'
  );
}

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// 9. CONTACT FORM NOTIFICATION (Internal / Support Team)
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

export function buildContactNotificationHtml(name: string, email: string, subject: string, message: string): string {
  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeSubject = escapeHtml(subject);
  const safeMessage = escapeHtml(message);
  const field = (label: string, value: string, isLast = false) =>
    `<tr><td style="padding:14px 20px;${isLast ? '' : 'border-bottom:1px solid #F0F3F1;'}">
      <p style="margin:0 0 3px;font-family:${SANS_V2};font-size:10px;font-weight:700;color:#9CA3AF;text-transform:uppercase;letter-spacing:1.5px;">${label}</p>
      <p style="margin:0;font-family:${SANS_V2};font-size:14px;color:${V2.textBody};line-height:1.5;">${value}</p>
    </td></tr>`;
  return emailShellV2(`
    ${headerBlockV2('New Contact Submission', '')}
    ${spacerV2(12)}
    <tr><td class="content-pad" style="padding:0 40px;text-align:center;">
      <table role="presentation" cellspacing="0" cellpadding="0"><tr>
        <td style="padding-right:10px;">
          <span style="display:inline-block;padding:6px 14px;border-radius:20px;background:#FEF3C7;border:1px solid #FDE68A;font-family:${SANS_V2};font-size:11px;font-weight:700;color:#92400E;">â— New Lead</span>
        </td>
        <td>
          <span style="font-family:${SANS_V2};font-size:12px;color:#9CA3AF;">${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
        </td>
      </tr></table>
    </td></tr>
    ${spacerV2(20)}
    <tr><td style="padding:0 40px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#ffffff;border:1px solid #E8ECE9;border-radius:12px;box-shadow:0 2px 6px rgba(0,0,0,0.04);">
        ${field('From', `<strong style="color:${V2.textHeading};">${safeName}</strong>`)}
        ${field('Email', `<a href="mailto:${safeEmail}" style="color:${V2.teal};text-decoration:none;">${safeEmail}</a>`)}
        ${field('Subject', `<strong style="color:${V2.textHeading};">${safeSubject}</strong>`)}
        ${field('Message', safeMessage, true)}
      </table>
    </td></tr>
    ${spacerV2(24)}
    <tr><td class="content-pad" style="padding:0 40px;text-align:center;">
      <table role="presentation" cellspacing="0" cellpadding="0"><tr>
        <td style="padding-right:10px;">
          ${primaryButtonV2('Reply to Sender', `mailto:${safeEmail}`)}
        </td>
        <td>
          <a href="${BASE_URL}/admin" style="display:inline-block;padding:10px 24px;border-radius:10px;font-family:${SANS_V2};font-size:14px;font-weight:600;color:#374151;background:#F3F6F4;border:1px solid #E0E5E1;text-decoration:none;">View in Admin</a>
        </td>
      </tr></table>
    </td></tr>
    ${spacerV2(48)}
    ${closeContentV2()}`,
    unsubscribeFooterV2('sample'),
    `New contact form submission from ${safeName}.`
  );
}

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// 10. SALARY GUIDE DELIVERY EMAIL
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

/**
 * Delivery email for the salary-guide lead magnet.
 *
 * The body must describe the PDF that is actually attached behind
 * `pdfUrl` â€” the artifact generated by scripts/generate-salary-pdf.ts.
 * That guide deliberately prints NO state-by-state wage table and no
 * remote-vs-in-person differential (the disclosed-salary pool mixes
 * annualized locum hourly rates and physician postings with W-2
 * salaries, so freezing it into a permanent document would overstate
 * typical pay â€” see the note above fetchLiveInventory in the generator).
 * The copy below mirrors the PDF's own cover lede.
 *
 * Overpromising here is exactly the P0 #6 failure mode in reverse: the
 * link resolves, but the description does not. Do not re-add a claim
 * without adding the corresponding section to the PDF first;
 * tests/regressions/p1-salary-pdf-copy-truth.test.ts guards this string.
 */
export function buildSalaryGuideHtml(pdfUrl: string, unsubscribeToken: string): string {
  return emailShellV2(`
    ${headerBlockV2(`Your ${SALARY_GUIDE_EDITION_YEAR} Salary Guide`, '')}
    ${spacerV2(12)}
    ${simpleBlock('hero-salary-guide.png', `Your ${brand.niche.short} compensation report is ready. It covers the federal national wage benchmark, pay by experience level, practice setting and specialty premium, and what to check before you negotiate.`)}
    ${spacerV2(32)}
    <tr><td class="content-pad" style="padding:0 40px;text-align:center;">
      ${primaryButtonV2('Download Salary Guide (PDF)', pdfUrl)}
    </td></tr>
    ${spacerV2(16)}
    <tr><td class="content-pad" style="padding:0 40px;text-align:center;"><p style="margin:0;font-family:${SANS_V2};font-size:14px;color:${V2.textMuted};line-height:1.6;">Want pay by state? See the <a href="${BASE_URL}/salary-guide" style="color:${V2.teal};text-decoration:underline;">daily-updated state table</a>. Looking for opportunities? <a href="${BASE_URL}/jobs" style="color:${V2.teal};text-decoration:underline;">Browse open positions</a>.</p></td></tr>
    ${spacerV2(48)}
    ${closeContentV2()}`,
    unsubscribeFooterV2(unsubscribeToken),
    `Your ${SALARY_GUIDE_EDITION_YEAR} ${brand.niche.short} Salary Guide is ready.`
  );
}


// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// 11. EMPLOYER MESSAGE NOTIFICATION
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

export async function sendEmployerMessageNotification(
  recipientEmail: string,
  recipientFirstName: string | null,
  senderName: string,
  senderCompany: string | null,
  subject: string,
  messageBody: string,
  jobTitle: string | null
): Promise<EmailResult> {
  try {
    const greeting = recipientFirstName ? `Hi ${escapeHtml(recipientFirstName)},` : 'Hi there,';
    // The subject is a plain-text header and takes the names as typed;
    // fromLine is the escaped form for the HTML.
    const fromText = senderCompany ? `${senderName} from ${senderCompany}` : senderName;
    const fromLine = escapeHtml(fromText);
    const preview = messageBody.length > 200 ? escapeHtml(messageBody.substring(0, 200)) + 'â€¦' : escapeHtml(messageBody);

    const initial = escapeHtml(senderName.charAt(0).toUpperCase());

    const html = emailShellV2(`
      ${headerBlockV2('New Message Received', '')}
      ${spacerV2(12)}
      ${bodyRowV2(`${greeting} an employer has reached out about a potential opportunity. Respond within 24 hours for the best results.`)}
      ${spacerV2(20)}
      <tr><td style="padding:0 40px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#ffffff;border:1px solid #E8ECE9;border-radius:14px;box-shadow:0 2px 8px rgba(0,0,0,0.04);">
          <tr><td style="padding:20px 24px;border-bottom:1px solid #F0F3F1;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
              <td width="44" valign="top" style="padding-right:14px;">
                <div style="width:44px;height:44px;border-radius:50%;background:#7C8CF5;color:#fff;font-size:18px;font-weight:700;text-align:center;line-height:44px;">${initial}</div>
              </td>
              <td valign="middle" style="width:100%;">
                <p style="margin:0;font-family:${SANS_V2};font-size:15px;font-weight:700;color:${V2.textHeading};">${fromLine}</p>
              </td>
            </tr></table>
          </td></tr>
          <tr><td style="padding:16px 24px;${jobTitle ? 'border-bottom:1px solid #F0F3F1;' : ''}">
            <p style="margin:0;font-family:${SANS_V2};font-size:14px;color:${V2.textBody};line-height:1.6;"><em>&ldquo;${preview}&rdquo;</em></p>
          </td></tr>
          ${jobTitle ? `<tr><td style="padding:14px 24px;background:#FAFBFA;">
            <p style="margin:0;font-family:${SANS_V2};font-size:11px;font-weight:600;color:#9CA3AF;text-transform:uppercase;letter-spacing:1px;">Regarding</p>
            <p style="margin:3px 0 0;font-family:${SERIF_V2};font-size:14px;font-weight:600;color:${V2.textHeading};">${escapeHtml(displayJobTitle(jobTitle))}</p>
          </td></tr>` : ''}
        </table>
      </td></tr>
      ${spacerV2(24)}
      <tr><td class="content-pad" style="padding:0 40px;text-align:center;">
        <table role="presentation" cellspacing="0" cellpadding="0"><tr>
          <td style="padding-right:10px;">
            ${primaryButtonV2('Reply Now', `${BASE_URL}/messages`)}
          </td>
          <td>
            <a href="${BASE_URL}/employer/dashboard" style="display:inline-block;padding:12px 24px;border-radius:10px;font-family:${SANS_V2};font-size:14px;font-weight:600;color:#374151;background:#F3F6F4;border:1px solid #E0E5E1;text-decoration:none;">View Profile</a>
          </td>
        </tr></table>
      </td></tr>
      ${spacerV2(48)}
      ${closeContentV2()}`,
      unsubscribeFooterV2('sample'),
      `${fromLine} sent you a message${jobTitle ? ` about "${escapeHtml(displayJobTitle(jobTitle))}"` : ''}. View it now.`
    );

    await sendAndLog({
      from: EMAIL_FROM,
      to: recipientEmail,
      subject: `New message from ${fromText}${jobTitle ? ` about ${displayJobTitle(jobTitle)}` : ''}`,
      html,
    }, 'employer_message', { senderName, jobTitle });

    logger.info('Employer message notification sent', { recipientEmail, senderName });
    return { success: true };
  } catch (error) {
    logger.error('Error sending employer message notification', error, { recipientEmail });
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send message notification',
    };
  }
}

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// CANDIDATE INQUIRY NOTIFICATION (candidate â†’ employer)
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

export async function sendCandidateInquiryNotification(
  recipientEmail: string,
  recipientFirstName: string | null,
  candidateName: string,
  subject: string,
  messageBody: string,
  jobTitle: string | null
): Promise<EmailResult> {
  try {
    const greeting = recipientFirstName ? `Hi ${escapeHtml(recipientFirstName)},` : 'Hi there,';
    const preview = messageBody.length > 200 ? escapeHtml(messageBody.substring(0, 200)) + 'â€¦' : escapeHtml(messageBody);

    const initial = escapeHtml(candidateName.charAt(0).toUpperCase());

    const html = emailShellV2(`
      ${headerBlockV2('New Inquiry from a Candidate', '')}
      ${spacerV2(12)}
      ${bodyRowV2(`${greeting} a candidate has reached out about your job posting. Review their message and respond at your convenience.`)}
      ${spacerV2(20)}
      <tr><td style="padding:0 40px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#ffffff;border:1px solid #E8ECE9;border-radius:14px;box-shadow:0 2px 8px rgba(0,0,0,0.04);">
          <tr><td style="padding:20px 24px;border-bottom:1px solid #F0F3F1;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
              <td width="44" valign="top" style="padding-right:14px;">
                <div style="width:44px;height:44px;border-radius:12px;background:#E8937A;color:#fff;font-size:18px;font-weight:700;text-align:center;line-height:44px;">${initial}</div>
              </td>
              <td valign="middle" style="width:100%;">
                <p style="margin:0;font-family:${SANS_V2};font-size:15px;font-weight:700;color:${V2.textHeading};">${escapeHtml(candidateName)}</p>
              </td>
            </tr></table>
          </td></tr>
          <tr><td style="padding:16px 24px;${jobTitle ? 'border-bottom:1px solid #F0F3F1;' : ''}">
            <p style="margin:0;font-family:${SANS_V2};font-size:14px;color:${V2.textBody};line-height:1.6;"><em>&ldquo;${preview}&rdquo;</em></p>
          </td></tr>
          ${jobTitle ? `<tr><td style="padding:14px 24px;background:#FAFBFA;">
            <p style="margin:0;font-family:${SANS_V2};font-size:11px;font-weight:600;color:#9CA3AF;text-transform:uppercase;letter-spacing:1px;">Regarding</p>
            <p style="margin:3px 0 0;font-family:${SERIF_V2};font-size:14px;font-weight:600;color:${V2.textHeading};">${escapeHtml(displayJobTitle(jobTitle))}</p>
          </td></tr>` : ''}
        </table>
      </td></tr>
      ${spacerV2(24)}
      <tr><td class="content-pad" style="padding:0 40px;text-align:center;">
        <table role="presentation" cellspacing="0" cellpadding="0"><tr>
          <td style="padding-right:10px;">
            ${primaryButtonV2('View & Reply', `${BASE_URL}/employer/messages`)}
          </td>
          <td>
            <a href="${BASE_URL}/employer/dashboard" style="display:inline-block;padding:12px 24px;border-radius:10px;font-family:${SANS_V2};font-size:14px;font-weight:600;color:#374151;background:#F3F6F4;border:1px solid #E0E5E1;text-decoration:none;">View Listing</a>
          </td>
        </tr></table>
      </td></tr>
      ${spacerV2(48)}
      ${closeContentV2()}`,
      unsubscribeFooterV2('sample'),
      `${escapeHtml(candidateName)} has a question about your "${escapeHtml(jobTitle ? displayJobTitle(jobTitle) : 'job')}" posting. Reply now.`
    );

    await sendAndLog({
      from: EMAIL_FROM,
      to: recipientEmail,
      subject: `${candidateName} has a question about your "${jobTitle ? displayJobTitle(jobTitle) : 'job posting'}"`,
      html,
    }, 'candidate_inquiry', { candidateName, jobTitle });

    logger.info('Candidate inquiry notification sent', { recipientEmail, candidateName });
    return { success: true };
  } catch (error) {
    logger.error('Error sending candidate inquiry notification', error, { recipientEmail });
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send candidate inquiry notification',
    };
  }
}

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// NEW CANDIDATE ALERT (DIGEST)
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

interface CandidateDigest {
  name: string;
  headline: string | null;
  profileUrl: string;
  specialties: string[];
  states: string[];
  experience: number | null;
}

export async function sendNewCandidateAlertEmail(
  recipientEmail: string,
  employerName: string,
  candidates: CandidateDigest[]
): Promise<EmailResult> {
  try {
    // E3: gate on suppression so we never mail bounced/complained/unsubscribed
    // employer addresses (this path previously skipped the check entirely).
    if (await isEmailSuppressed(recipientEmail)) {
      logger.info('Candidate alert suppressed', { recipientEmail });
      return { success: false, error: 'suppressed' };
    }

    // E3: thread a REAL per-recipient unsubscribe token (was the literal 'sample')
    // so the footer link works and sendAndLog can attach the List-Unsubscribe header.
    const unsubToken = await getOrCreateUnsubToken(recipientEmail);
    const unsubscribeUrl = `${BASE_URL}/unsubscribe?token=${unsubToken}`;

    // B70: the digest previously discarded every candidate detail the cron
    // built (name/headline/specialties/states/experience) and sent a generic
    // "a new candidate joined" body. Render a card per candidate so the
    // employer can judge relevance from the inbox. All fields are
    // user-supplied profile content â†’ escape everything.
    const count = candidates.length;
    const candidateCardsHtml = candidates.slice(0, 10).map((c) => {
      const metaParts = [
        c.specialties.length > 0 ? escapeHtml(c.specialties.slice(0, 4).join(', ')) : null,
        c.states.length > 0 ? `Licensed: ${escapeHtml(c.states.slice(0, 6).join(', '))}` : null,
        typeof c.experience === 'number' && c.experience > 0
          ? `${c.experience} yr${c.experience === 1 ? '' : 's'} experience`
          : null,
      ].filter(Boolean).join(' &middot; ');
      return `<tr><td class="content-pad" style="padding:0 40px 12px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#ffffff;border:1px solid #E8ECE9;border-radius:12px;box-shadow:0 2px 6px rgba(0,0,0,0.04);">
          <tr><td style="padding:16px 20px;">
            <p style="margin:0 0 3px;font-family:${SANS_V2};font-size:15px;font-weight:700;color:${V2.textHeading};"><a href="${c.profileUrl}" style="color:${V2.textHeading};text-decoration:none;">${escapeHtml(c.name)}</a></p>
            ${c.headline ? `<p style="margin:0 0 6px;font-family:${SANS_V2};font-size:13px;color:${V2.textBody};line-height:1.5;">${escapeHtml(c.headline)}</p>` : ''}
            ${metaParts ? `<p style="margin:0 0 8px;font-family:${SANS_V2};font-size:12px;color:${V2.textMuted};line-height:1.5;">${metaParts}</p>` : ''}
            <a href="${c.profileUrl}" style="font-family:${SANS_V2};font-size:13px;font-weight:600;color:${V2.teal};text-decoration:underline;">View profile &rarr;</a>
          </td></tr>
        </table>
      </td></tr>`;
    }).join('');

    const introText = count === 1
      ? `A new candidate matching your hiring criteria has joined the platform and is open to new positions.`
      : `${count} new candidates matching your hiring criteria have joined the platform and are open to new positions.`;

    const html = emailShellV2(`
      ${headerBlockV2(count === 1 ? 'New Candidate Match' : `${count} New Candidate Matches`, '')}
      ${spacerV2(12)}
      ${simpleBlock('hero-new-candidate.png', introText)}
      ${spacerV2(24)}
      ${candidateCardsHtml}
      ${spacerV2(20)}
      <tr><td class="content-pad" style="padding:0 40px;text-align:center;">
        ${primaryButtonV2(count === 1 ? 'View Candidate Profile' : 'View All Candidates', `${SITE_URL}/employer/candidates`)}
      </td></tr>
      ${spacerV2(48)}
      ${closeContentV2()}`,
      unsubscribeFooterV2(unsubToken),
      count === 1
        ? `A new candidate matching your criteria just joined.`
        : `${count} new candidates matching your criteria just joined.`
    );

    await sendAndLog({
      from: EMAIL_FROM,
      to: recipientEmail,
      subject: `${candidates.length} new ${candidates.length === 1 ? 'candidate matches' : 'candidates match'} your criteria`,
      html,
    }, 'candidate_alert', { candidateCount: candidates.length }, unsubscribeUrl);

    logger.info('New candidate alert sent', { recipientEmail, count: candidates.length });
    return { success: true };
  } catch (error) {
    logger.error('Error sending new candidate alert', error, { recipientEmail });
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send candidate alert',
    };
  }
}

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// ADMIN BROADCAST EMAIL
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

export function buildBroadcastHtml(body: string, preheaderText: string = '', unsubscribeToken?: string): string {
  return emailShellV2(`
    ${headerBlockV2(brand.name, '')}
    ${spacerV2(12)}
    ${bodyRowV2(body)}
    ${spacerV2(32)}
    <tr><td class="content-pad" style="padding:0 40px;text-align:center;">
      ${primaryButtonV2(`Visit ${brand.name}`, `${BASE_URL}`)}
    </td></tr>
    ${spacerV2(48)}
    ${closeContentV2()}`,
    unsubscribeFooterV2(unsubscribeToken || 'sample'),
    preheaderText || `A message from ${brand.name}`
  );
}

export async function sendBroadcastEmail(
  to: string,
  subject: string,
  htmlBody: string
): Promise<EmailResult> {
  try {
    const unsubToken = await getOrCreateUnsubToken(to);
    await sendAndLog({
      from: EMAIL_FROM,
      to,
      subject,
      html: htmlBody,
    }, 'broadcast', undefined, `${BASE_URL}/unsubscribe?token=${unsubToken}`);
    return { success: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Failed to send broadcast';
    return { success: false, error: msg };
  }
}

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// NEW APPLICATION NOTIFICATION (Employer â€” Platform Apply)
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

interface NewApplicationEmailParams {
  applicationId?: string;
  employerEmail: string;
  employerName: string;
  jobTitle: string;
  candidateName: string;
  candidateHeadline?: string;
  candidateExperience?: number | null;
  hasResume: boolean;
  hasCoverLetter: boolean;
}

export async function sendNewApplicationEmail(params: NewApplicationEmailParams): Promise<EmailResult> {
  const {
    employerEmail,
    employerName,
    jobTitle,
    candidateName,
    candidateHeadline,
    candidateExperience,
    hasResume,
    hasCoverLetter,
  } = params;

  try {
    const greeting = employerName ? `Hi ${employerName.split(' ')[0]},` : 'Hi there,';
    const initial = candidateName.charAt(0).toUpperCase();

    const html = emailShellV2(`
      ${headerBlockV2('New Application Received', '')}
      ${spacerV2(12)}
      ${simpleBlock('hero-new-application.png', `A new application has been submitted for <strong>${escapeHtml(displayJobTitle(jobTitle))}</strong>.${candidateHeadline ? ` The candidate ${escapeHtml(candidateHeadline)}.` : ''}${candidateExperience ? ` ${candidateExperience}+ years of experience.` : ''}`)}
      ${spacerV2(32)}
      <tr><td class="content-pad" style="padding:0 40px;text-align:center;">
        ${primaryButtonV2('Review Application', applicantReviewUrl(params.applicationId, BASE_URL))}
      </td></tr>
      ${spacerV2(48)}
      ${closeContentV2()}`,
      unsubscribeFooterV2('sample'),
      `New application received for your job posting.`
    );

    await sendAndLog({
      from: EMAIL_FROM,
      to: employerEmail,
      subject: `New application for "${displayJobTitle(jobTitle)}" from ${candidateName}`,
      html,
    }, 'application_notification', { jobTitle, candidateName });

    logger.info('New application notification sent', { employerEmail, jobTitle, candidateName });
    return { success: true };
  } catch (error) {
    logger.error('Error sending new application notification', error, { employerEmail });
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send application notification',
    };
  }
}


// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// APPLICATION CONFIRMATION â€” sent to the CANDIDATE after they apply
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

interface ApplicationConfirmationEmailParams {
  candidateEmail: string;
  candidateName: string;
  jobTitle: string;
  employerName: string;
  hasResume: boolean;
  hasCoverLetter: boolean;
}

export async function sendApplicationConfirmationEmail(params: ApplicationConfirmationEmailParams): Promise<EmailResult> {
  const {
    candidateEmail,
    candidateName,
    jobTitle,
    employerName,
    hasResume,
    hasCoverLetter,
  } = params;

  try {
    const greeting = candidateName ? `Hi ${candidateName.split(' ')[0]},` : 'Hi there,';

    const html = emailShellV2(`
      ${headerBlockV2('Application Submitted', '')}
      ${spacerV2(12)}
      ${simpleBlock('hero-app-confirm.png', `Your application for <strong>${escapeHtml(displayJobTitle(jobTitle))}</strong> at ${escapeHtml(employerName)} has been submitted successfully. The employer will review your profile and respond if there is a match.`)}
      ${spacerV2(32)}
      <tr><td class="content-pad" style="padding:0 40px;text-align:center;">
        ${primaryButtonV2('Track Your Applications', `${BASE_URL}/my-applications`)}
      </td></tr>
      ${spacerV2(48)}
      ${closeContentV2()}`,
      unsubscribeFooterV2('sample'),
      `Your application has been submitted successfully.`
    );

    await sendAndLog({
      from: EMAIL_FROM,
      to: candidateEmail,
      subject: `Application received: ${displayJobTitle(jobTitle)} at ${employerName}`,
      html,
    }, 'application_confirmation', { jobTitle, employerName });

    logger.info('Application confirmation sent to candidate', { candidateEmail, jobTitle });
    return { success: true };
  } catch (error) {
    logger.error('Error sending application confirmation', error, { candidateEmail });
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send confirmation',
    };
  }
}

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// STATUS UPDATE â€” sent to the CANDIDATE when their application status changes
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

const STATUS_LABELS: Record<string, { label: string; message: string }> = {
  screening: { label: 'Under Review', message: 'Your application is being reviewed.' },
  interview: { label: 'Interview', message: 'Great news! The employer would like to move forward with an interview.' },
  offered: { label: 'Offer Extended', message: 'Congratulations! An offer has been extended for this position.' },
  hired: { label: 'Hired', message: 'Congratulations! You have been hired for this position.' },
  rejected: { label: 'Not Selected', message: 'After careful consideration, the employer has decided to move forward with other candidates.' },
};

interface StatusUpdateEmailParams {
  candidateEmail: string;
  candidateName: string;
  jobTitle: string;
  employerName: string;
  newStatus: string;
}

export async function sendStatusUpdateEmail(params: StatusUpdateEmailParams): Promise<EmailResult> {
  const { candidateEmail, candidateName, jobTitle, employerName, newStatus } = params;

  const statusInfo = STATUS_LABELS[newStatus];
  if (!statusInfo) return { success: true }; // Don't email for statuses like 'applied'

  try {
    const greeting = candidateName ? `Hi ${candidateName.split(' ')[0]},` : 'Hi there,';

    const statusColors: Record<string, { bg: string; fg: string; border: string }> = {
      screening: { bg: '#EFF6FF', fg: '#1E40AF', border: '#BFDBFE' },
      interview: { bg: '#ECFDF5', fg: '#065F46', border: '#A7F3D0' },
      offered: { bg: '#ECFDF5', fg: '#065F46', border: '#A7F3D0' },
      hired: { bg: '#ECFDF5', fg: '#065F46', border: '#A7F3D0' },
      rejected: { bg: '#FEF2F2', fg: '#991B1B', border: '#FECACA' },
    };
    const sc = statusColors[newStatus] || statusColors.screening;

    const html = emailShellV2(`
      ${headerBlockV2('Application Status Update', '')}
      ${spacerV2(12)}
      ${simpleBlock('hero-status-update.png', `There is an update on your application for <strong>${escapeHtml(displayJobTitle(jobTitle))}</strong> at <strong>${escapeHtml(employerName)}</strong>. Your application has moved to the <strong>${statusInfo.label.toLowerCase()}</strong> stage. ${statusInfo.message}`)}
      ${spacerV2(32)}
      <tr><td class="content-pad" style="padding:0 40px;text-align:center;">
        ${primaryButtonV2('View Application Details', `${BASE_URL}/my-applications`)}
      </td></tr>
      ${spacerV2(48)}
      ${closeContentV2()}`,
      unsubscribeFooterV2('sample'),
      `Your application moved to the ${statusInfo.label.toLowerCase()} stage.`
    );

    await sendAndLog({
      from: EMAIL_FROM,
      to: candidateEmail,
      subject: `Application update: ${displayJobTitle(jobTitle)} at ${employerName}`,
      html,
    }, 'status_update', { jobTitle, newStatus });

    logger.info('Status update email sent', { candidateEmail, jobTitle, newStatus });
    return { success: true };
  } catch (error) {
    logger.error('Error sending status update email', error, { candidateEmail });
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send status update',
    };
  }
}

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// I8. EMPLOYER PERFORMANCE REPORT EMAIL
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

interface JobPerformance {
  title: string;
  views: number;
  applyClicks: number;
  applications: number;
  dashboardToken: string;
}

export async function sendPerformanceReportEmail(
  email: string,
  employerName: string,
  jobs: JobPerformance[],
  periodLabel: string
): Promise<EmailResult> {
  try {
    const totalViews = jobs.reduce((s, j) => s + j.views, 0);
    const totalClicks = jobs.reduce((s, j) => s + j.applyClicks, 0);
    const totalApps = jobs.reduce((s, j) => s + j.applications, 0);
    // Views and applications only when there are some, in the figures, the
    // preview line and the subject (employerStatsRowV2); apply clicks always.
    const viewsPart = totalViews > 0 ? [formatCount(totalViews, 'view')] : [];
    const showApps = totalApps > 0;
    const preview = [...viewsPart, formatCount(totalClicks, 'click'), ...(showApps ? [formatCount(totalApps, 'application')] : [])].join(', ');
    const subjectFigures = [...viewsPart, showApps ? formatCount(totalApps, 'application') : formatCount(totalClicks, 'apply click')].join(', ');
    const unsubToken = await getOrCreateUnsubToken(email);
    // Convert adverb form to noun for "this {period}" prose. "Monthly"
    // â†’ "month" reads natural ("performed this month"), avoids the
    // awkward "performed this monthly" the previous template produced.
    const periodNoun: string =
      ({ Monthly: 'month', Weekly: 'week', Daily: 'day', Quarterly: 'quarter' } as Record<string, string>)[periodLabel]
      ?? periodLabel.toLowerCase().replace(/ly$/, '');

    const html = emailShellV2(`
      ${headerBlockV2(`Your ${periodLabel} Hiring Report`, '')}
      ${spacerV2(12)}
      ${simpleBlock('hero-performance.png', `Here is how your listings performed this ${periodNoun}. Use these insights to optimize your postings and attract stronger candidates.`)}
      ${spacerV2(24)}
      ${employerStatsRowV2(totalViews, totalClicks, totalApps)}
      ${viewsNoteRowsV2(totalViews)}
      ${spacerV2(28)}
      <tr><td class="content-pad" style="padding:0 40px;text-align:center;">
        ${primaryButtonV2('View Full Report', `${BASE_URL}/employer/dashboard`)}
      </td></tr>
      ${spacerV2(48)}
      ${closeContentV2()}`,
      unsubscribeFooterV2(unsubToken),
      `Your ${periodLabel.toLowerCase()} report: ${preview}`
    );

    await sendAndLog({
      from: EMAIL_FROM,
      to: email,
      subject: `${periodLabel} Report for ${employerName}: ${subjectFigures}`,
      html,
    }, 'performance_report', { employerName, totalViews, totalApps }, `${BASE_URL}/unsubscribe?token=${unsubToken}`);

    logger.info('Performance report sent', { email, employerName, periodLabel });
    return { success: true };
  } catch (error) {
    logger.error('Error sending performance report', error, { email });
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send performance report',
    };
  }
}

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// I5. SAVED JOB REMINDER EMAIL: removed
// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
// The twice-weekly reminder about saved jobs was deleted with its cron on
// 2026-12-10: it reached few people, and the same reminder on another site
// led to no applications. Saved jobs stay. Historical EmailSend rows keep the
// 'saved_job_reminder' string; nothing sends it, and no page renders rows by
// type.

/**
 * GDPR "your dormant account will be deleted" warning. Sent by the
 * purge-inactive-users cron. The cron only advances an account toward
 * soft-deletion AFTER this email is successfully delivered â€” so a failure
 * here must surface as success:false (it does) and the caller must not stamp
 * the warning marker on failure. This is a transactional compliance notice,
 * not marketing, so it intentionally does not honor marketing suppression.
 */
export async function sendInactivityPurgeWarningEmail(
  email: string,
  graceDays: number
): Promise<EmailResult> {
  try {
    const unsubToken = await getOrCreateUnsubToken(email);
    const html = emailShellV2(`
      ${headerBlockV2(`Your ${brand.name} account is scheduled for deletion`, '')}
      ${spacerV2(12)}
      ${bodyRowV2(`We noticed you haven't used your ${brand.name} account in a while. To respect your privacy, accounts that stay inactive are automatically removed.`)}
      ${spacerV2(8)}
      ${bodyRowV2(`<strong>If you do nothing, your account and data will be deleted in ${graceDays} days.</strong> To keep it, sign in once.`)}
      ${spacerV2(24)}
      <tr><td class="content-pad" style="padding:0 40px;text-align:center;">
        ${primaryButtonV2('Keep my account â†’', `${BASE_URL}/login`)}
      </td></tr>
      ${spacerV2(48)}
      ${closeContentV2()}`,
      contactFooterV2(),
      `Your inactive ${brand.name} account will be deleted in ${graceDays} days unless you sign in.`
    );

    await sendAndLog({
      from: EMAIL_FROM_TRANSACTIONAL,
      to: email,
      subject: `Action needed: your ${brand.name} account will be deleted in ${graceDays} days`,
      html,
    }, 'account_purge_warning', { graceDays }, `${BASE_URL}/unsubscribe?token=${unsubToken}`);

    logger.info('Inactivity purge warning sent', { email, graceDays });
    return { success: true };
  } catch (error) {
    logger.error('Error sending inactivity purge warning', error, { email });
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send inactivity purge warning',
    };
  }
}

export interface GuestApplicationEmailParams {
  candidateEmail: string;
  candidateName: string;
  jobTitle: string;
  employerName: string;
  setPasswordUrl: string | null;
  autoRejected?: boolean;
}

export async function sendGuestApplicationEmail(params: GuestApplicationEmailParams): Promise<EmailResult> {
  try {
    const safeName = escapeHtml(params.candidateName || 'there');
    const safeTitle = escapeHtml(params.jobTitle);
    const safeEmployer = escapeHtml(params.employerName);
    const headline = params.autoRejected
      ? 'Application received'
      : 'Your application was sent';
    const lead = params.autoRejected
      ? `Your application for ${safeTitle} at ${safeEmployer} was received, though one of the employer's required screening questions was not met.`
      : `Hi ${safeName}, we sent your resume and answers for ${safeTitle} to ${safeEmployer}. If they write back, we will let you know by email.`;
    const passwordBlock = params.setPasswordUrl
      ? `${bodyRowV2(`We created a free ${brand.name} account for this email so you can track this application and manage replies. Set a password whenever you are ready:`)}${spacerV2(12)}<tr><td class="content-pad" style="padding:0 40px;">${primaryButtonV2('Set your password', params.setPasswordUrl)}</td></tr>`
      : '';

    const html = emailShellV2(
      `${headerBlockV2(headline, `${safeTitle} · ${safeEmployer}`)}
      ${spacerV2(12)}
      ${bodyRowV2(lead)}
      ${spacerV2(16)}
      ${passwordBlock}
      ${spacerV2(32)}
      ${closeContentV2()}`,
      contactFooterV2(),
      `Your application for ${params.jobTitle} at ${params.employerName} has been submitted.`
    );

    await sendAndLog(
      {
        from: EMAIL_FROM_TRANSACTIONAL,
        to: params.candidateEmail,
        subject: `Application sent: ${params.jobTitle} at ${params.employerName}`,
        html,
      },
      'guest_application_confirmation',
    );
    return { success: true };
  } catch (error) {
    logger.error('Error sending guest application email', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send guest application email',
    };
  }
}
