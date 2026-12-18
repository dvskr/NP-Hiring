import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { brand } from '@/config/brand';
import type { McpToolSpec, ToolContext, ToolOutcome } from '@/lib/mcp/server/types';
import { queuePaidPostEditAlert } from '@/lib/employer/paid-post-edit-alert';

function requireEmployer(ctx: ToolContext): { ok: true; userId: string } | { ok: false; outcome: ToolOutcome } {
  if (!ctx.access) {
    return { ok: false, outcome: { text: 'Sign in with an employer account to use this tool.', isError: true } };
  }
  if (ctx.access.role !== 'employer' && ctx.access.role !== 'admin') {
    return { ok: false, outcome: { text: `This connector is for employer accounts on ${brand.name}.`, isError: true } };
  }
  return { ok: true, userId: ctx.access.userId };
}

const PAY_TRANSPARENCY_STATES: Readonly<Record<string, { required: boolean; summary: string }>> = {
  CA: { required: true, summary: 'California requires salary ranges on postings for employers with 15 or more employees.' },
  CO: { required: true, summary: 'Colorado requires pay range and general benefits description on all postings.' },
  CT: { required: true, summary: 'Connecticut requires disclosing wage ranges upon request or by offer.' },
  DC: { required: true, summary: 'Washington, DC requires projected minimum and maximum pay on all job listings.' },
  HI: { required: true, summary: 'Hawaii requires hourly or salary range disclosure for employers with 50 or more employees.' },
  IL: { required: true, summary: 'Illinois requires pay scale and benefits on postings for employers with 15 or more employees.' },
  MD: { required: true, summary: 'Maryland requires wage range and benefits description on all public job postings.' },
  MA: { required: true, summary: 'Massachusetts requires salary ranges on postings for employers with 25 or more employees.' },
  MN: { required: true, summary: 'Minnesota requires starting pay range and benefits for employers with 30 or more employees.' },
  NJ: { required: true, summary: 'New Jersey requires hourly or salary range and benefits for employers with 10 or more employees.' },
  NV: { required: true, summary: 'Nevada requires disclosing wage range after an initial interview.' },
  NY: { required: true, summary: 'New York requires good-faith salary ranges on job ads for employers with 4 or more employees.' },
  RI: { required: true, summary: 'Rhode Island requires wage range disclosure upon request or prior to discussing pay.' },
  VT: { required: true, summary: 'Vermont requires salary ranges on postings for employers with 5 or more employees.' },
  WA: { required: true, summary: 'Washington requires wage scale or salary range and benefits on postings for employers with 15 or more employees.' },
};

export const previewJobPosting: McpToolSpec<{
  title: z.ZodString;
  location: z.ZodString;
  min_salary: z.ZodOptional<z.ZodNumber>;
  max_salary: z.ZodOptional<z.ZodNumber>;
  job_type: z.ZodOptional<z.ZodString>;
  description: z.ZodString;
}> = {
  name: 'preview_job_posting',
  title: 'Preview a job posting',
  description: 'Validate a draft NP job posting structure, title quality, pay range presence, and description completeness before posting on the website.',
  input: {
    title: z.string().min(4).max(140).describe('Role title'),
    location: z.string().min(2).max(120).describe('City, state, or Remote'),
    min_salary: z.number().positive().optional().describe('Minimum annual salary in USD'),
    max_salary: z.number().positive().optional().describe('Maximum annual salary in USD'),
    job_type: z.string().optional().describe('Employment type such as Full-Time, Part-Time, Contract, Temporary, or Locum Tenens'),
    description: z.string().min(40).max(12000).describe('Full job description text'),
  },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;

    const checks: string[] = [];
    if (!args.min_salary || !args.max_salary) {
      checks.push('Adding a transparent pay range increases qualified clinical applies and satisfies state pay-transparency laws.');
    } else if (args.max_salary < args.min_salary) {
      checks.push('Maximum salary is lower than minimum salary; adjust the range before publishing.');
    }
    if (args.description.trim().length < 250) {
      checks.push('Consider adding schedule, setting, and clinical responsibilities so candidates can evaluate fit.');
    }
    const ready = checks.length === 0;
    return {
      text: [
        `Preview for "${args.title}" (${args.location}): ${ready ? 'Ready to post' : 'Needs review'}`,
        ...(checks.length > 0 ? checks.map((c) => `- ${c}`) : ['- All core posting fields look complete.']),
        `Complete publishing at ${ctx.baseUrl}/post-job.`,
      ].join('\n'),
      structured: { ready, checks, postUrl: `${ctx.baseUrl}/post-job` },
    };
  },
};

export const getPostingStatus: McpToolSpec<{ posting_id: z.ZodString }> = {
  name: 'get_posting_status',
  title: 'Get posting status',
  description: 'Return payment state, live visibility, expiry date, and review status for one employer job posting.',
  input: {
    posting_id: z.string().min(1).describe('EmployerJob ID or Job ID'),
  },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;

    const row = await prisma.employerJob.findFirst({
      where: { userId: auth.userId, OR: [{ id: args.posting_id }, { jobId: args.posting_id }] },
      include: { job: { select: { id: true, slug: true, title: true, isPublished: true, expiresAt: true, adminHoldAt: true } } },
    });
    if (!row) return { text: 'Posting not found for this employer account.', isError: true };

    const status = {
      employerJobId: row.id,
      jobId: row.job.id,
      title: row.job.title,
      isPublished: row.job.isPublished,
      paymentStatus: row.paymentStatus,
      adminHold: row.job.adminHoldAt !== null,
      expiresAt: row.job.expiresAt?.toISOString() ?? null,
      publicUrl: `${ctx.baseUrl}/jobs/${row.job.slug || row.job.id}`,
    };
    return {
      text: `${status.title}: ${status.isPublished ? 'Live' : 'Not live'} | Payment: ${status.paymentStatus} | Expires: ${status.expiresAt ?? 'none'}`,
      structured: status,
    };
  },
};

export const updateJobPosting: McpToolSpec<{
  posting_id: z.ZodString;
  title: z.ZodOptional<z.ZodString>;
  description: z.ZodOptional<z.ZodString>;
  job_type: z.ZodOptional<z.ZodString>;
}> = {
  name: 'update_job_posting',
  title: 'Update a job posting',
  description: 'Update the title, description, or employment type on one of an employer account own postings.',
  input: {
    posting_id: z.string().min(1).describe('EmployerJob ID or Job ID'),
    title: z.string().min(4).max(140).optional().describe('Updated role title'),
    description: z.string().min(40).max(12000).optional().describe('Updated job description'),
    job_type: z.string().max(40).optional().describe('Updated job type'),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;

    const row = await prisma.employerJob.findFirst({
      where: { userId: auth.userId, OR: [{ id: args.posting_id }, { jobId: args.posting_id }] },
      include: { job: { select: { id: true, title: true, employer: true, isPublished: true } } },
    });
    if (!row) return { text: 'Posting not found for this employer account.', isError: true };

    const data: Record<string, string> = {};
    const changed: string[] = [];
    if (args.title) { data.title = args.title.trim(); changed.push('title'); }
    if (args.description) { data.description = args.description.trim(); changed.push('description'); }
    if (args.job_type) { data.jobType = args.job_type.trim(); changed.push('jobType'); }
    if (changed.length === 0) return { text: 'No fields provided to update.', isError: true };

    await prisma.job.update({ where: { id: row.job.id }, data });
    if (row.job.isPublished) {
      await queuePaidPostEditAlert({
        jobId: row.job.id,
        title: data.title || row.job.title,
        employer: row.job.employer,
        editedAt: new Date().toISOString(),
        changedFields: changed,
      });
    }
    return {
      text: `Updated "${data.title || row.job.title}" (${changed.join(', ')}).`,
      structured: { jobId: row.job.id, changed },
    };
  },
};

export const archiveJobPosting: McpToolSpec<{ posting_id: z.ZodString }> = {
  name: 'archive_job_posting',
  title: 'Archive a job posting',
  description: 'Archive one employer posting: it is unpublished and moved to your archived postings, as the dashboard does.',
  input: { posting_id: z.string().min(1).describe('EmployerJob ID or Job ID') },
  annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;
    const row = await prisma.employerJob.findFirst({
      where: { userId: auth.userId, OR: [{ id: args.posting_id }, { jobId: args.posting_id }] },
      include: { job: { select: { id: true, title: true } } },
    });
    if (!row) return { text: 'Posting not found for this employer account.', isError: true };
    // As the dashboard archives (app/api/employer/jobs/[jobId]/archive): marked
    // archived as well as unpublished, so going live again needs a restore and
    // then the publish gate.
    await prisma.job.update({
      where: { id: row.job.id },
      data: { archivedAt: new Date(), isPublished: false, isManuallyUnpublished: true },
    });
    return { text: `Archived "${row.job.title}".`, structured: { jobId: row.job.id, isPublished: false, archived: true } };
  },
};

export const unarchiveJobPosting: McpToolSpec<{ posting_id: z.ZodString }> = {
  name: 'unarchive_job_posting',
  title: 'Restore an archived posting',
  description: 'Restore an archived employer posting to your paused postings, as the dashboard does. It stays paused: publish it with set_posting_live, which checks its payment.',
  input: { posting_id: z.string().min(1).describe('EmployerJob ID or Job ID') },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;
    const row = await prisma.employerJob.findFirst({
      where: { userId: auth.userId, OR: [{ id: args.posting_id }, { jobId: args.posting_id }] },
      include: { job: { select: { id: true, title: true, adminHoldAt: true, archivedAt: true } } },
    });
    if (!row) return { text: 'Posting not found for this employer account.', isError: true };
    if (row.job.adminHoldAt) return { text: 'This posting is under moderation hold and cannot be restored.', isError: true };
    if (!row.job.archivedAt) return { text: `"${row.job.title}" is not archived.`, structured: { jobId: row.job.id, archived: false } };
    // A restore only takes the posting out of the archive, as the dashboard's
    // restore does; it stays paused. Before 2026-12-17 this tool published it
    // directly, past the payment and archive checks the website applies.
    await prisma.job.update({ where: { id: row.job.id }, data: { archivedAt: null } });
    return {
      text: `Restored "${row.job.title}" to your paused postings. To publish it, ask to set it live (${ctx.baseUrl}/employer/dashboard).`,
      structured: { jobId: row.job.id, archived: false, isPublished: false },
    };
  },
};

export const repostJobPosting: McpToolSpec<{ posting_id: z.ZodString }> = {
  name: 'repost_job_posting',
  title: 'Get repost link for a job',
  description: 'Prepare a direct repost link pre-filled from an earlier employer job posting.',
  input: { posting_id: z.string().min(1).describe('EmployerJob ID or Job ID') },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;
    const row = await prisma.employerJob.findFirst({
      where: { userId: auth.userId, OR: [{ id: args.posting_id }, { jobId: args.posting_id }] },
      include: { job: { select: { id: true, title: true } } },
    });
    if (!row) return { text: 'Posting not found for this employer account.', isError: true };
    const repostUrl = `${ctx.baseUrl}/post-job?repost=${encodeURIComponent(row.job.id)}`;
    return {
      text: `Repost "${row.job.title}" at ${repostUrl}`,
      structured: { jobId: row.job.id, repostUrl },
    };
  },
};

export const editApplicantNote: McpToolSpec<{ application_id: z.ZodString; note: z.ZodString }> = {
  name: 'edit_applicant_note',
  title: 'Edit applicant note',
  description: 'Replace the internal employer note stored on a specific application for an owned posting.',
  input: {
    application_id: z.string().min(1).describe('Application ID'),
    note: z.string().min(1).max(2000).describe('Replacement internal note text'),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;
    const app = await prisma.jobApplication.findFirst({
      where: { id: args.application_id, job: { employerJobs: { userId: auth.userId } } },
      select: { id: true },
    });
    if (!app) return { text: 'Application not found for this employer account.', isError: true };
    await prisma.jobApplication.update({ where: { id: app.id }, data: { notes: args.note.trim() } });
    return { text: 'Updated internal applicant note.', structured: { applicationId: app.id } };
  },
};

export const deleteApplicantNote: McpToolSpec<{ application_id: z.ZodString }> = {
  name: 'delete_applicant_note',
  title: 'Delete applicant note',
  description: 'Clear the internal employer note stored on a specific application for an owned posting.',
  input: { application_id: z.string().min(1).describe('Application ID') },
  annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;
    const app = await prisma.jobApplication.findFirst({
      where: { id: args.application_id, job: { employerJobs: { userId: auth.userId } } },
      select: { id: true },
    });
    if (!app) return { text: 'Application not found for this employer account.', isError: true };
    await prisma.jobApplication.update({ where: { id: app.id }, data: { notes: null } });
    return { text: 'Cleared internal applicant note.', structured: { applicationId: app.id } };
  },
};

export const getTalentProfile: McpToolSpec<{ candidate_id: z.ZodString }> = {
  name: 'get_talent_profile',
  title: 'Get talent pool profile summary',
  description: 'Read a visible talent pool candidate profile summary, omitting contact details unless already unlocked by this employer.',
  input: { candidate_id: z.string().min(1).describe('Candidate profile ID or user ID') },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;
    const cand = await prisma.userProfile.findFirst({
      where: {
        role: 'job_seeker',
        openToOffers: true,
        profileVisible: true,
        OR: [{ id: args.candidate_id }, { supabaseId: args.candidate_id }],
      },
      select: {
        id: true,
        supabaseId: true,
        firstName: true,
        lastName: true,
        email: true,
        headline: true,
        yearsExperience: true,
        licenseStates: true,
        specialties: true,
        preferredWorkMode: true,
      },
    });
    if (!cand) return { text: 'Visible talent pool profile not found.', isError: true };

    const unlocked = await prisma.profileView.findFirst({
      where: { viewerId: auth.userId, OR: [{ candidateId: cand.id }, { candidateId: cand.supabaseId }] },
      select: { id: true },
    });
    const result = {
      candidateId: cand.id,
      displayName: unlocked ? [cand.firstName, cand.lastName].filter(Boolean).join(' ') : `${cand.firstName || 'Clinician'} (Locked)`,
      unlocked: unlocked !== null,
      email: unlocked ? cand.email : null,
      headline: cand.headline,
      yearsExperience: cand.yearsExperience,
      licenseStates: cand.licenseStates,
      specialties: cand.specialties,
      preferredWorkMode: cand.preferredWorkMode,
      profileUrl: `${ctx.baseUrl}/employer/candidates/${cand.id}`,
    };
    return {
      text: `${result.displayName} | ${result.headline || 'Nurse Practitioner'} | ${result.unlocked ? 'Unlocked' : 'Unlock on website to view contact'}`,
      structured: result,
    };
  },
};

export const listJdTemplates: McpToolSpec<Record<string, never>> = {
  name: 'list_jd_templates',
  title: 'List saved JD templates',
  description: 'List saved reusable job description templates owned by this employer account.',
  input: {},
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(_args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;
    const rows = await prisma.jdTemplate.findMany({
      where: { userId: auth.userId },
      orderBy: { updatedAt: 'desc' },
      take: 30,
      select: { id: true, label: true, summary: true, updatedAt: true },
    });
    return {
      text: rows.length === 0 ? 'No saved JD templates yet.' : rows.map((r) => `- ${r.label} (${r.id})`).join('\n'),
      structured: { templates: rows.map((r) => ({ id: r.id, label: r.label, summary: r.summary, updatedAt: r.updatedAt.toISOString() })) },
    };
  },
};

export const getJdTemplate: McpToolSpec<{ template_id: z.ZodString }> = {
  name: 'get_jd_template',
  title: 'Get saved JD template',
  description: 'Read the full text of one saved job description template owned by this employer account.',
  input: { template_id: z.string().min(1).describe('Template ID') },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;
    const row = await prisma.jdTemplate.findFirst({ where: { id: args.template_id, userId: auth.userId } });
    if (!row) return { text: 'JD template not found.', isError: true };
    return {
      text: `${row.label}\n\n${row.body}`,
      structured: { id: row.id, label: row.label, summary: row.summary, body: row.body },
    };
  },
};

export const saveJdTemplate: McpToolSpec<{
  label: z.ZodString;
  body: z.ZodString;
  summary: z.ZodOptional<z.ZodString>;
}> = {
  name: 'save_jd_template',
  title: 'Save a JD template',
  description: 'Save a reusable job description template to this employer account.',
  input: {
    label: z.string().min(2).max(120).describe('Template label'),
    body: z.string().min(20).max(15000).describe('Template description text'),
    summary: z.string().max(300).optional().describe('Optional short summary'),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;
    const created = await prisma.jdTemplate.create({
      data: { userId: auth.userId, label: args.label.trim(), body: args.body.trim(), summary: args.summary?.trim() || null },
      select: { id: true, label: true },
    });
    return { text: `Saved JD template "${created.label}" (${created.id}).`, structured: created };
  },
};

export const renameJdTemplate: McpToolSpec<{ template_id: z.ZodString; label: z.ZodString }> = {
  name: 'rename_jd_template',
  title: 'Rename a JD template',
  description: 'Rename an existing saved job description template owned by this employer account.',
  input: {
    template_id: z.string().min(1).describe('Template ID'),
    label: z.string().min(2).max(120).describe('New template label'),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;
    const res = await prisma.jdTemplate.updateMany({
      where: { id: args.template_id, userId: auth.userId },
      data: { label: args.label.trim() },
    });
    if (res.count === 0) return { text: 'JD template not found.', isError: true };
    return { text: `Renamed template to "${args.label.trim()}".`, structured: { id: args.template_id, label: args.label.trim() } };
  },
};

export const deleteJdTemplate: McpToolSpec<{ template_id: z.ZodString }> = {
  name: 'delete_jd_template',
  title: 'Delete a JD template',
  description: 'Delete a saved job description template owned by this employer account.',
  input: { template_id: z.string().min(1).describe('Template ID') },
  annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;
    const res = await prisma.jdTemplate.deleteMany({ where: { id: args.template_id, userId: auth.userId } });
    if (res.count === 0) return { text: 'JD template not found.', isError: true };
    return { text: 'Deleted JD template.', structured: { id: args.template_id, deleted: true } };
  },
};

export const calculateCostPerHire: McpToolSpec<{
  job_board_spend: z.ZodNumber;
  agency_fees: z.ZodOptional<z.ZodNumber>;
  internal_recruiting_cost: z.ZodOptional<z.ZodNumber>;
  hires: z.ZodNumber;
}> = {
  name: 'calculate_cost_per_hire',
  title: 'Calculate cost per hire',
  description: 'Calculate total hiring cost and average cost per clinical hire from job board spend, agency fees, and internal recruiting hours.',
  input: {
    job_board_spend: z.number().min(0).describe('Direct job board spend in USD'),
    agency_fees: z.number().min(0).optional().describe('External agency or placement fees in USD'),
    internal_recruiting_cost: z.number().min(0).optional().describe('Internal interview and HR staff cost in USD'),
    hires: z.number().int().min(1).describe('Number of completed hires'),
  },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;
    const total = args.job_board_spend + (args.agency_fees ?? 0) + (args.internal_recruiting_cost ?? 0);
    const perHire = Math.round(total / args.hires);
    return {
      text: `Total hiring cost: $${Math.round(total).toLocaleString()} across ${args.hires} hire(s) = $${perHire.toLocaleString()} per hire. Calculator: ${ctx.baseUrl}/tools/cost-per-hire-calculator`,
      structured: { totalCost: Math.round(total), hires: args.hires, costPerHire: perHire },
    };
  },
};

export const gradeSalaryRange: McpToolSpec<{
  min_salary: z.ZodNumber;
  max_salary: z.ZodNumber;
  market_median: z.ZodNumber;
}> = {
  name: 'grade_salary_range',
  title: 'Grade a salary range',
  description: 'Compare an employer pay range midpoint and spread against a clinical market median.',
  input: {
    min_salary: z.number().positive().describe('Minimum annual salary in USD'),
    max_salary: z.number().positive().describe('Maximum annual salary in USD'),
    market_median: z.number().positive().describe('Benchmark annual median in USD'),
  },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;
    const midpoint = Math.round((args.min_salary + args.max_salary) / 2);
    const diffPct = Math.round(((midpoint - args.market_median) / args.market_median) * 1000) / 10;
    const spreadPct = Math.round(((args.max_salary - args.min_salary) / args.min_salary) * 100);
    const grade = diffPct >= 5 ? 'Strong (above median)' : diffPct >= -5 ? 'Competitive (near median)' : 'Below market median';
    return {
      text: `Range midpoint $${midpoint.toLocaleString()} is ${diffPct >= 0 ? '+' : ''}${diffPct}% vs median ($${args.market_median.toLocaleString()}), spread ${spreadPct}%: ${grade}.`,
      structured: { midpoint, diffPct, spreadPct, grade, toolUrl: `${ctx.baseUrl}/tools/salary-benchmark` },
    };
  },
};

export const calculateCostOfVacancy: McpToolSpec<{
  daily_revenue_per_clinician: z.ZodNumber;
  days_open: z.ZodNumber;
  daily_salary_savings: z.ZodOptional<z.ZodNumber>;
}> = {
  name: 'calculate_cost_of_vacancy',
  title: 'Calculate cost of vacancy',
  description: 'Estimate net revenue lost while a clinical position remains unfilled over a number of working days.',
  input: {
    daily_revenue_per_clinician: z.number().positive().describe('Expected gross daily billing revenue in USD'),
    days_open: z.number().int().min(1).describe('Estimated business days the role stays vacant'),
    daily_salary_savings: z.number().min(0).optional().describe('Unspent daily wages and benefits in USD'),
  },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;
    const grossLost = Math.round(args.daily_revenue_per_clinician * args.days_open);
    const saved = Math.round((args.daily_salary_savings ?? 0) * args.days_open);
    const netCost = Math.max(0, grossLost - saved);
    return {
      text: `Vacancy over ${args.days_open} days: gross revenue gap $${grossLost.toLocaleString()}, wage offset $${saved.toLocaleString()}, net cost $${netCost.toLocaleString()}.`,
      structured: { grossLost, saved, netCost, toolUrl: `${ctx.baseUrl}/tools/cost-of-vacancy-calculator` },
    };
  },
};

export const modelClinicProfitability: McpToolSpec<{
  annual_collections: z.ZodNumber;
  annual_salary: z.ZodNumber;
  benefits_percent: z.ZodOptional<z.ZodNumber>;
  annual_overhead: z.ZodOptional<z.ZodNumber>;
}> = {
  name: 'model_clinic_profitability',
  title: 'Model clinician profitability',
  description: 'Estimate annual net contribution margin for one clinician role from expected collections, compensation, benefits load, and overhead.',
  input: {
    annual_collections: z.number().positive().describe('Expected annual clinical collections in USD'),
    annual_salary: z.number().positive().describe('Base annual clinician salary in USD'),
    benefits_percent: z.number().min(0).max(60).optional().describe('Benefits and payroll tax percentage (defaults to 22)'),
    annual_overhead: z.number().min(0).optional().describe('Allocated annual clinic overhead in USD'),
  },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;
    const benPct = args.benefits_percent ?? 22;
    const loadedComp = Math.round(args.annual_salary * (1 + benPct / 100));
    const overhead = Math.round(args.annual_overhead ?? 0);
    const netMargin = Math.round(args.annual_collections - loadedComp - overhead);
    const marginPct = Math.round((netMargin / args.annual_collections) * 1000) / 10;
    return {
      text: `Loaded comp $${loadedComp.toLocaleString()} + overhead $${overhead.toLocaleString()} vs collections $${Math.round(args.annual_collections).toLocaleString()} = net contribution $${netMargin.toLocaleString()} (${marginPct}%).`,
      structured: { loadedComp, overhead, netMargin, marginPct },
    };
  },
};

export const checkPayTransparency: McpToolSpec<{ state: z.ZodString }> = {
  name: 'check_pay_transparency',
  title: 'Check state pay transparency rules',
  description: 'Check whether a US state requires salary range disclosure on clinical job postings.',
  input: { state: z.string().min(2).max(2).describe('Two-letter US state code such as CA, NY, CO, WA, TX') },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;
    const code = args.state.trim().toUpperCase();
    const rule = PAY_TRANSPARENCY_STATES[code];
    const summary = rule
      ? rule.summary
      : `${code} does not currently mandate statewide salary disclosure on all public postings, though local rules or remote roles open to transparent states may still apply.`;
    return {
      text: `Pay transparency (${code}): ${summary} Tool: ${ctx.baseUrl}/tools/pay-transparency-checker`,
      structured: { state: code, required: rule?.required ?? false, summary },
    };
  },
};

export const planCredentialingTimeline: McpToolSpec<{
  start_date: z.ZodString;
  needs_state_license: z.ZodOptional<z.ZodBoolean>;
  commercial_payers: z.ZodOptional<z.ZodBoolean>;
}> = {
  name: 'plan_credentialing_timeline',
  title: 'Plan clinician credentialing timeline',
  description: 'Build a milestone schedule backwards from a target clinical start date covering licensure, CAQH, Medicare, and commercial payer enrollment.',
  input: {
    start_date: z.string().min(8).max(20).describe('Target start date in YYYY-MM-DD format'),
    needs_state_license: z.boolean().optional().describe('True if clinician still needs a new state license'),
    commercial_payers: z.boolean().optional().describe('True if commercial insurance credentialing is needed'),
  },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;
    const totalWeeks = 12 + (args.needs_state_license ? 6 : 0) + (args.commercial_payers !== false ? 4 : 0);
    const milestones = [
      { step: 'Offer signed & CAQH/NPI documentation packet collected', weeksBeforeStart: totalWeeks },
      ...(args.needs_state_license ? [{ step: 'State licensing board application submitted', weeksBeforeStart: totalWeeks }] : []),
      { step: 'Medicare PECOS & Medicaid applications submitted', weeksBeforeStart: Math.max(10, totalWeeks - 2) },
      ...(args.commercial_payers !== false ? [{ step: 'Commercial payer credentialing packets filed', weeksBeforeStart: Math.max(10, totalWeeks - 2) }] : []),
      { step: 'Malpractice certificate & EHR access finalized', weeksBeforeStart: 2 },
    ];
    return {
      text: `Recommended lead time before ${args.start_date}: ${totalWeeks} weeks.\n${milestones.map((m) => `- T-${m.weeksBeforeStart}w: ${m.step}`).join('\n')}`,
      structured: { startDate: args.start_date, recommendedWeeks: totalWeeks, milestones, toolUrl: `${ctx.baseUrl}/tools/credentialing-timeline-planner` },
    };
  },
};

export const buildInterviewScorecard: McpToolSpec<{
  setting: z.ZodString;
  role_level: z.ZodOptional<z.ZodString>;
}> = {
  name: 'build_interview_scorecard',
  title: 'Build clinical interview scorecard',
  description: 'Generate a structured competency interview scorecard for evaluating Nurse Practitioner candidates consistently across interviewers.',
  input: {
    setting: z.string().min(2).max(120).describe('Practice setting such as outpatient clinic, hospital, telehealth, or school'),
    role_level: z.string().optional().describe('Experience level such as new graduate, mid-career, or lead clinician'),
  },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;
    const competencies = [
      { area: 'Clinical judgment & safety', weight: 30, focus: `Case complexity and evidence-based care in ${args.setting}` },
      { area: 'Documentation & compliance', weight: 20, focus: 'Timely charting, billing accuracy, and regulatory awareness' },
      { area: 'Team collaboration', weight: 25, focus: 'Communication with collaborating providers, support staff, and patients' },
      { area: 'Caseload & schedule fit', weight: 25, focus: `Sustainable pace and reliability for ${args.role_level || 'the role'}` },
    ];
    return {
      text: `Interview scorecard for ${args.setting} (NP):\n${competencies.map((c) => `- ${c.area} (${c.weight}%): ${c.focus}`).join('\n')}`,
      structured: { setting: args.setting, competencies, toolUrl: `${ctx.baseUrl}/tools/interview-scorecard-builder` },
    };
  },
};

export const getStateHiringRules: McpToolSpec<{ state: z.ZodString }> = {
  name: 'get_state_hiring_rules',
  title: 'Get state hiring overview',
  description: 'Return state hiring overview links covering pay transparency, licensure, and active market benchmarks for a US state.',
  input: { state: z.string().min(2).max(2).describe('Two-letter US state code') },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployer(ctx);
    if (!auth.ok) return auth.outcome;
    const code = args.state.trim().toUpperCase();
    const payRule = PAY_TRANSPARENCY_STATES[code];
    return {
      text: [
        `Hiring overview for ${code} on ${brand.name}:`,
        `- Pay transparency: ${payRule ? payRule.summary : 'No universal statewide job-ad salary disclosure law; verify local ordinances.'}`,
        `- Salary guide: ${ctx.baseUrl}/salary-guide`,
        `- Employer resources: ${ctx.baseUrl}/for-employers`,
      ].join('\n'),
      structured: { state: code, payTransparencyRequired: payRule?.required ?? false, salaryGuideUrl: `${ctx.baseUrl}/salary-guide` },
    };
  },
};

export const EMPLOYER_EXTENDED_TOOLS: readonly McpToolSpec<any>[] = [
  previewJobPosting,
  getPostingStatus,
  updateJobPosting,
  archiveJobPosting,
  unarchiveJobPosting,
  repostJobPosting,
  editApplicantNote,
  deleteApplicantNote,
  getTalentProfile,
  listJdTemplates,
  getJdTemplate,
  saveJdTemplate,
  renameJdTemplate,
  deleteJdTemplate,
  calculateCostPerHire,
  gradeSalaryRange,
  calculateCostOfVacancy,
  modelClinicProfitability,
  checkPayTransparency,
  planCredentialingTimeline,
  buildInterviewScorecard,
  getStateHiringRules,
];
