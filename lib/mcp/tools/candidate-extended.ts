import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { brand } from '@/config/brand';
import type { McpToolSpec, ToolContext, ToolOutcome } from '@/lib/mcp/server/types';
import { getEmailPreferencesByEmail, writeEmailPreferencesByEmail } from '@/lib/email/email-preferences';

function requireSeeker(ctx: ToolContext): { ok: true; userId: string } | { ok: false; outcome: ToolOutcome } {
  if (!ctx.access) {
    return { ok: false, outcome: { text: `Sign in to a ${brand.name} account to access this tool.`, isError: true } };
  }
  return { ok: true, userId: ctx.access.userId };
}

export const getEmailPreferences: McpToolSpec<Record<string, never>> = {
  name: 'get_email_preferences',
  title: 'Get email preferences',
  description: 'Read current job alert email and newsletter subscription settings for the signed-in account.',
  input: {},
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(_args, ctx) {
    const auth = requireSeeker(ctx);
    if (!auth.ok) return auth.outcome;
    const profile = await prisma.userProfile.findUnique({ where: { supabaseId: auth.userId }, select: { email: true } });
    if (!profile?.email) return { text: 'No email address found on the account.', isError: true };
    const prefs = await getEmailPreferencesByEmail(profile.email);
    return {
      text: `Email preferences for ${profile.email}: job alerts ${prefs?.isSubscribed ? 'on' : 'off'}, newsletter ${prefs?.newsletterOptIn ? 'on' : 'off'}.`,
      structured: { email: prefs?.email ?? profile.email, isSubscribed: prefs?.isSubscribed ?? false, newsletterOptIn: prefs?.newsletterOptIn ?? false },
    };
  },
};

export const updateEmailPreferences: McpToolSpec<{
  job_alerts_enabled: z.ZodOptional<z.ZodBoolean>;
  newsletter_enabled: z.ZodOptional<z.ZodBoolean>;
}> = {
  name: 'update_email_preferences',
  title: 'Update email preferences',
  description: 'Turn job alert emails or newsletter emails on or off for the signed-in account email address.',
  input: {
    job_alerts_enabled: z.boolean().optional().describe('True to receive job alert emails, false to pause them'),
    newsletter_enabled: z.boolean().optional().describe('True to receive newsletter emails, false to opt out'),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireSeeker(ctx);
    if (!auth.ok) return auth.outcome;
    const profile = await prisma.userProfile.findUnique({ where: { supabaseId: auth.userId }, select: { email: true } });
    if (!profile?.email) return { text: 'No email address found on the account.', isError: true };
    const res = await writeEmailPreferencesByEmail(profile.email, {
      ...(typeof args.job_alerts_enabled === 'boolean' ? { isSubscribed: args.job_alerts_enabled } : {}),
      ...(typeof args.newsletter_enabled === 'boolean' ? { newsletterOptIn: args.newsletter_enabled } : {}),
    });
    if (!res.ok) return { text: res.message, isError: true };
    return {
      text: `Saved email preferences: job alerts ${res.lead.isSubscribed ? 'on' : 'off'}, newsletter ${res.lead.newsletterOptIn ? 'on' : 'off'}.`,
      structured: { email: res.lead.email, isSubscribed: res.lead.isSubscribed, newsletterOptIn: res.lead.newsletterOptIn },
    };
  },
};

export const updateMyProfile: McpToolSpec<{
  headline: z.ZodOptional<z.ZodString>;
  bio: z.ZodOptional<z.ZodString>;
  preferred_work_mode: z.ZodOptional<z.ZodString>;
  years_experience: z.ZodOptional<z.ZodNumber>;
}> = {
  name: 'update_my_profile',
  title: 'Update candidate profile details',
  description: 'Update clinical headline, summary bio, preferred work mode, or years of experience on the signed-in job seeker profile.',
  input: {
    headline: z.string().min(4).max(160).optional().describe('Short professional headline'),
    bio: z.string().min(10).max(1000).optional().describe('Professional summary text'),
    preferred_work_mode: z.string().max(40).optional().describe('Work arrangement preference such as remote, hybrid, or onsite'),
    years_experience: z.number().int().min(0).max(60).optional().describe('Total years of clinical practice experience'),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireSeeker(ctx);
    if (!auth.ok) return auth.outcome;
    const data: Record<string, unknown> = {};
    if (args.headline !== undefined) data.headline = args.headline.trim();
    if (args.bio !== undefined) data.bio = args.bio.trim();
    if (args.preferred_work_mode !== undefined) data.preferredWorkMode = args.preferred_work_mode.trim();
    if (args.years_experience !== undefined) data.yearsExperience = args.years_experience;
    if (Object.keys(data).length === 0) return { text: 'No profile fields provided to update.', isError: true };
    await prisma.userProfile.update({ where: { supabaseId: auth.userId }, data });
    return { text: `Updated profile fields: ${Object.keys(data).join(', ')}.`, structured: { updated: Object.keys(data) } };
  },
};

export const setProfileVisibility: McpToolSpec<{
  profile_visible: z.ZodOptional<z.ZodBoolean>;
  open_to_offers: z.ZodOptional<z.ZodBoolean>;
}> = {
  name: 'set_profile_visibility',
  title: 'Set talent pool visibility',
  description: 'Control whether the signed-in job seeker profile appears in employer talent pool searches and accepts outreach.',
  input: {
    profile_visible: z.boolean().optional().describe('True to allow employers to discover the profile'),
    open_to_offers: z.boolean().optional().describe('True to indicate openness to direct employer outreach'),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireSeeker(ctx);
    if (!auth.ok) return auth.outcome;
    const data: Record<string, boolean> = {};
    if (typeof args.profile_visible === 'boolean') data.profileVisible = args.profile_visible;
    if (typeof args.open_to_offers === 'boolean') data.openToOffers = args.open_to_offers;
    if (Object.keys(data).length === 0) return { text: 'No visibility flags provided.', isError: true };
    const updated = await prisma.userProfile.update({
      where: { supabaseId: auth.userId },
      data,
      select: { profileVisible: true, openToOffers: true },
    });
    return {
      text: `Profile visibility saved: discoverable=${updated.profileVisible}, open_to_offers=${updated.openToOffers}.`,
      structured: updated,
    };
  },
};

const ALERT_FREQ_SCHEMA = z.enum(['daily', 'weekly']);

export const updateJobAlert: McpToolSpec<{
  alert_id: z.ZodString;
  is_active: z.ZodOptional<z.ZodBoolean>;
  frequency: z.ZodOptional<typeof ALERT_FREQ_SCHEMA>;
}> = {
  name: 'update_job_alert',
  title: 'Pause, resume, or reschedule a job alert',
  description: 'Pause, resume, or switch delivery frequency between daily and weekly for an existing job alert on the signed-in account.',
  input: {
    alert_id: z.string().min(1).describe('Existing job alert ID'),
    is_active: z.boolean().optional().describe('True to resume the alert, false to pause it'),
    frequency: ALERT_FREQ_SCHEMA.optional().describe('Delivery cadence: daily or weekly'),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireSeeker(ctx);
    if (!auth.ok) return auth.outcome;
    const profile = await prisma.userProfile.findUnique({ where: { supabaseId: auth.userId }, select: { email: true } });
    if (!profile?.email) return { text: 'Account email not found.', isError: true };
    const data: Record<string, unknown> = {};
    if (typeof args.is_active === 'boolean') data.isActive = args.is_active;
    if (args.frequency) data.frequency = args.frequency;
    if (Object.keys(data).length === 0) return { text: 'Specify is_active or frequency to update.', isError: true };
    const res = await prisma.jobAlert.updateMany({
      where: { id: args.alert_id, email: { equals: profile.email, mode: 'insensitive' } },
      data,
    });
    if (res.count === 0) return { text: 'Job alert not found for this account.', isError: true };
    return { text: 'Updated job alert settings.', structured: { alertId: args.alert_id, ...data } };
  },
};

export const compareCostOfLiving: McpToolSpec<{
  salary_a: z.ZodNumber;
  index_a: z.ZodNumber;
  salary_b: z.ZodNumber;
  index_b: z.ZodNumber;
}> = {
  name: 'compare_cost_of_living',
  title: 'Compare cost of living adjusted pay',
  description: 'Compare two annual clinical salaries adjusted by local cost-of-living index values (where 100 is the national baseline).',
  input: {
    salary_a: z.number().positive().describe('Annual salary in location A in USD'),
    index_a: z.number().positive().describe('Cost-of-living index for location A (100 = US average)'),
    salary_b: z.number().positive().describe('Annual salary in location B in USD'),
    index_b: z.number().positive().describe('Cost-of-living index for location B (100 = US average)'),
  },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'none',
  async run(args, ctx) {
    const equivalentB = Math.round(args.salary_a * (args.index_b / args.index_a));
    const delta = Math.round(args.salary_b - equivalentB);
    return {
      text: `$${Math.round(args.salary_a).toLocaleString()} at index ${args.index_a} equals $${equivalentB.toLocaleString()} at index ${args.index_b}. Offer B ($${Math.round(args.salary_b).toLocaleString()}) differs by ${delta >= 0 ? '+' : '-'}$${Math.abs(delta).toLocaleString()} in real purchasing power.`,
      structured: { equivalentB, delta, toolUrl: `${ctx.baseUrl}/tools/cost-of-living-comparator` },
    };
  },
};

export const compareLoanRepayment: McpToolSpec<{
  loan_balance: z.ZodNumber;
  interest_rate: z.ZodNumber;
  years: z.ZodNumber;
}> = {
  name: 'compare_loan_repayment',
  title: 'Estimate student loan repayment',
  description: 'Calculate monthly payment and total interest paid over a fixed repayment term for clinical student loans.',
  input: {
    loan_balance: z.number().positive().describe('Current student loan principal in USD'),
    interest_rate: z.number().min(0).max(25).describe('Annual interest percentage such as 6.5'),
    years: z.number().int().min(1).max(30).describe('Repayment term in years'),
  },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'none',
  async run(args, ctx) {
    const months = args.years * 12;
    const r = args.interest_rate / 100 / 12;
    const monthly = r === 0
      ? args.loan_balance / months
      : (args.loan_balance * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
    const totalPaid = monthly * months;
    const totalInterest = totalPaid - args.loan_balance;
    return {
      text: `Estimated monthly payment: $${Math.round(monthly).toLocaleString()}/mo over ${args.years} years (total interest $${Math.round(totalInterest).toLocaleString()}).`,
      structured: { monthlyPayment: Math.round(monthly), totalInterest: Math.round(totalInterest), totalPaid: Math.round(totalPaid), toolUrl: `${ctx.baseUrl}/tools/loan-repayment-calculator` },
    };
  },
};

export const estimateMalpracticeTail: McpToolSpec<{
  annual_premium: z.ZodNumber;
  tail_multiplier: z.ZodOptional<z.ZodNumber>;
}> = {
  name: 'estimate_malpractice_tail',
  title: 'Estimate malpractice tail coverage',
  description: 'Estimate one-time claims-made malpractice tail insurance cost from mature annual premium and carrier multiplier.',
  input: {
    annual_premium: z.number().positive().describe('Mature annual malpractice premium in USD'),
    tail_multiplier: z.number().min(1).max(3).optional().describe('Carrier tail multiplier, commonly between 1.5 and 2.2 (defaults to 1.8)'),
  },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'none',
  async run(args, ctx) {
    const mult = args.tail_multiplier ?? 1.8;
    const estimated = Math.round(args.annual_premium * mult);
    return {
      text: `Estimated malpractice tail cost at ${mult}x mature premium ($${Math.round(args.annual_premium).toLocaleString()}): $${estimated.toLocaleString()}.`,
      structured: { annualPremium: args.annual_premium, tailMultiplier: mult, estimatedTailCost: estimated, toolUrl: `${ctx.baseUrl}/tools/tail-coverage-calculator` },
    };
  },
};

export const compareTotalComp: McpToolSpec<{
  base_salary: z.ZodNumber;
  bonus: z.ZodOptional<z.ZodNumber>;
  retirement_match: z.ZodOptional<z.ZodNumber>;
  cme_and_stipends: z.ZodOptional<z.ZodNumber>;
  employer_benefits_value: z.ZodOptional<z.ZodNumber>;
}> = {
  name: 'compare_total_comp',
  title: 'Sum total clinical compensation',
  description: 'Combine base salary, annual bonus, retirement match, CME stipends, and employer medical and benefit value into total annual compensation.',
  input: {
    base_salary: z.number().positive().describe('Annual base salary in USD'),
    bonus: z.number().min(0).optional().describe('Expected annual sign-on or productivity bonus in USD'),
    retirement_match: z.number().min(0).optional().describe('Annual employer 401k or 403b contribution in USD'),
    cme_and_stipends: z.number().min(0).optional().describe('Annual CME, license, and DEA stipend total in USD'),
    employer_benefits_value: z.number().min(0).optional().describe('Annual employer-paid medical and insurance benefits value in USD'),
  },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'none',
  async run(args, ctx) {
    const total = Math.round(
      args.base_salary
      + (args.bonus ?? 0)
      + (args.retirement_match ?? 0)
      + (args.cme_and_stipends ?? 0)
      + (args.employer_benefits_value ?? 0),
    );
    return {
      text: `Total annual compensation package: $${total.toLocaleString()} (base $${Math.round(args.base_salary).toLocaleString()} plus $${(total - Math.round(args.base_salary)).toLocaleString()} in bonus and benefits).`,
      structured: { totalCompensation: total, baseSalary: Math.round(args.base_salary), toolUrl: `${ctx.baseUrl}/tools/total-compensation-calculator` },
    };
  },
};

export const calculateWrvuPay: McpToolSpec<{
  annual_wrvus: z.ZodNumber;
  conversion_factor: z.ZodNumber;
  base_salary: z.ZodOptional<z.ZodNumber>;
  threshold_wrvus: z.ZodOptional<z.ZodNumber>;
}> = {
  name: 'calculate_wrvu_pay',
  title: 'Calculate wRVU productivity pay',
  description: 'Compute clinical productivity pay from annual wRVU volume, dollar conversion factor, base salary, and optional wRVU threshold.',
  input: {
    annual_wrvus: z.number().min(0).describe('Projected annual work RVUs'),
    conversion_factor: z.number().positive().describe('Dollar rate paid per wRVU'),
    base_salary: z.number().min(0).optional().describe('Guaranteed base salary in USD'),
    threshold_wrvus: z.number().min(0).optional().describe('Annual wRVU threshold before bonus applies'),
  },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'none',
  async run(args, ctx) {
    const threshold = args.threshold_wrvus ?? 0;
    const eligible = Math.max(0, args.annual_wrvus - threshold);
    const bonus = Math.round(eligible * args.conversion_factor);
    const total = Math.round((args.base_salary ?? 0) + bonus);
    return {
      text: `wRVU bonus on ${eligible.toLocaleString()} wRVUs above threshold at $${args.conversion_factor}/wRVU: $${bonus.toLocaleString()}. Total compensation: $${total.toLocaleString()}.`,
      structured: { eligibleWrvus: eligible, productivityBonus: bonus, totalCompensation: total, toolUrl: `${ctx.baseUrl}/tools/wrvu-calculator` },
    };
  },
};

export const CANDIDATE_EXTENDED_TOOLS: readonly McpToolSpec<any>[] = [
  getEmailPreferences,
  updateEmailPreferences,
  updateMyProfile,
  setProfileVisibility,
  updateJobAlert,
  compareCostOfLiving,
  compareLoanRepayment,
  estimateMalpracticeTail,
  compareTotalComp,
  calculateWrvuPay,
];
