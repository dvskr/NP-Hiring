import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { config } from '@/lib/config';
import { brand } from '@/config/brand';
import type { McpToolSpec, ToolContext, ToolOutcome } from '@/lib/mcp/server/types';
import {
  OWNER_PUBLISH_REFUSAL_TEXT,
  isNoMatchingRow,
  ownerPublishRefusalOf,
  ownerPublishWhere,
} from '@/lib/employer/owner-publish-gate';

function requireEmployerAccess(ctx: ToolContext): { ok: true; userId: string } | { ok: false; outcome: ToolOutcome } {
  if (!ctx.access) {
    return { ok: false, outcome: { text: 'Sign in with your employer account to use this tool.', isError: true } };
  }
  if (ctx.access.role !== 'employer' && ctx.access.role !== 'admin') {
    return { ok: false, outcome: { text: `This connector is for employer accounts on ${brand.name}.`, isError: true } };
  }
  return { ok: true, userId: ctx.access.userId };
}

const VALID_STAGE_UPDATES = ['applied', 'screening', 'interview', 'offered', 'hired', 'rejected'] as const;
const STAGE_UPDATE_SCHEMA = z.enum(VALID_STAGE_UPDATES);

export const listMyPostings: McpToolSpec<Record<string, never>> = {
  name: 'list_my_postings',
  title: 'List my job postings',
  description: 'List your employer job postings on this board with live status, views, apply clicks, and applicant counts.',
  input: {},
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(_args, ctx) {
    const auth = requireEmployerAccess(ctx);
    if (!auth.ok) return auth.outcome;

    const rows = await prisma.employerJob.findMany({
      where: { userId: auth.userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: {
        job: {
          select: {
            id: true,
            slug: true,
            title: true,
            location: true,
            isPublished: true,
            expiresAt: true,
            viewCount: true,
            applyClickCount: true,
            adminHoldAt: true,
            _count: { select: { jobApplications: true } },
          },
        },
      },
    });

    if (rows.length === 0) {
      return {
        text: `You have no postings yet on ${brand.name}. Create one at ${ctx.baseUrl}/post-job.`,
        structured: { postings: [] },
      };
    }

    const postings = rows.map((r) => ({
      employerJobId: r.id,
      jobId: r.job.id,
      title: r.job.title,
      location: r.job.location,
      isPublished: r.job.isPublished,
      paymentStatus: r.paymentStatus,
      expiresAt: r.job.expiresAt?.toISOString() ?? null,
      views: r.job.viewCount,
      applyClicks: r.job.applyClickCount,
      applicants: r.job._count.jobApplications,
      checklistUrl: `${ctx.baseUrl}/employer/jobs/${r.id}`,
      publicUrl: `${ctx.baseUrl}/jobs/${r.job.slug || r.job.id}`,
    }));

    const lines = postings.map((p) =>
      `- ${p.title} (${p.location}) | ${p.isPublished ? 'Live' : 'Paused/Draft'} | ${p.views} views, ${p.applyClicks} clicks, ${p.applicants} applicants | Checklist: ${p.checklistUrl}`
    );
    return {
      text: `Your postings on ${brand.name} (${postings.length}):\n${lines.join('\n')}`,
      structured: { postings },
    };
  },
};

export const getPostingAnalytics: McpToolSpec<{ posting_id: z.ZodString }> = {
  name: 'get_posting_analytics',
  title: 'Get posting analytics',
  description: 'Check live views, apply clicks, applicant breakdown, and days remaining for one of your job postings.',
  input: {
    posting_id: z.string().min(1).describe('EmployerJob ID or Job ID of your posting'),
  },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployerAccess(ctx);
    if (!auth.ok) return auth.outcome;

    const row = await prisma.employerJob.findFirst({
      where: {
        userId: auth.userId,
        OR: [{ id: args.posting_id }, { jobId: args.posting_id }],
      },
      include: {
        job: {
          select: {
            id: true,
            slug: true,
            title: true,
            location: true,
            isPublished: true,
            expiresAt: true,
            viewCount: true,
            applyClickCount: true,
            jobApplications: { select: { status: true } },
          },
        },
      },
    });

    if (!row) return { text: 'Posting not found on your account.', isError: true };

    const stageCounts: Record<string, number> = {};
    for (const app of row.job.jobApplications) {
      stageCounts[app.status] = (stageCounts[app.status] ?? 0) + 1;
    }
    const daysLeft = row.job.expiresAt
      ? Math.max(0, Math.ceil((row.job.expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
      : null;

    const summary = {
      employerJobId: row.id,
      jobId: row.job.id,
      title: row.job.title,
      isPublished: row.job.isPublished,
      daysLeft,
      views: row.job.viewCount,
      applyClicks: row.job.applyClickCount,
      totalApplicants: row.job.jobApplications.length,
      stageCounts,
      checklistUrl: `${ctx.baseUrl}/employer/jobs/${row.id}`,
    };

    return {
      text: `${summary.title}: ${summary.views} views, ${summary.applyClicks} apply clicks, ${summary.totalApplicants} applicants${daysLeft !== null ? `, ${daysLeft} days remaining` : ''}. Checklist: ${summary.checklistUrl}`,
      structured: summary,
    };
  },
};

export const setPostingLive: McpToolSpec<{ posting_id: z.ZodString; live: z.ZodBoolean }> = {
  name: 'set_posting_live',
  title: 'Pause or unpause a job posting',
  description: 'Pause (live: false) or unpause (live: true) one of your active postings. Only call when the employer explicitly asks.',
  input: {
    posting_id: z.string().min(1),
    live: z.boolean().describe('true to publish/unpause, false to pause'),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false, idempotentHint: true },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployerAccess(ctx);
    if (!auth.ok) return auth.outcome;

    const row = await prisma.employerJob.findFirst({
      where: {
        userId: auth.userId,
        OR: [{ id: args.posting_id }, { jobId: args.posting_id }],
      },
      include: { job: { select: { id: true, title: true, expiresAt: true, adminHoldAt: true, archivedAt: true } } },
    });

    if (!row) return { text: 'Posting not found on your account.', isError: true };
    const now = new Date();

    if (!args.live) {
      // A pause, as the website writes one: kept off until the owner puts it back.
      await prisma.job.update({
        where: { id: row.job.id },
        data: { isPublished: false, isManuallyUnpublished: true, unpublishedAt: now },
      });
      return { text: `${row.job.title} is now paused.`, structured: { jobId: row.job.id, isPublished: false } };
    }

    // Going live passes the website's own gate (lib/employer/owner-publish-gate.ts):
    // moderation, the payment, archived, the end of the run. Before 2026-12-17
    // this tool checked only moderation and expiry, so an abandoned checkout or
    // a refunded or disputed posting could go live here without paying.
    const refusal = ownerPublishRefusalOf(row, now);
    if (refusal) return { text: OWNER_PUBLISH_REFUSAL_TEXT[refusal], isError: true };
    try {
      await prisma.job.update({
        where: ownerPublishWhere(row.job.id, now),
        data: { isPublished: true, isManuallyUnpublished: false, contentChangedAt: now },
      });
    } catch (error) {
      if (!isNoMatchingRow(error)) throw error;
      return { text: 'This posting changed while it was being updated. Check it on your employer dashboard and try again.', isError: true };
    }

    return {
      text: `${row.job.title} is now ${args.live ? 'live' : 'paused'}.`,
      structured: { jobId: row.job.id, isPublished: args.live },
    };
  },
};

export const listApplicants: McpToolSpec<{ posting_id: z.ZodOptional<z.ZodString>; status: z.ZodOptional<z.ZodString> }> = {
  name: 'list_applicants',
  title: 'List applicants',
  description: 'List applicants to your job postings in chronological order without ranking or scoring.',
  input: {
    posting_id: z.string().optional().describe('Optional EmployerJob ID or Job ID to filter by'),
    status: z.string().optional().describe('Optional pipeline stage filter (applied, screening, interview, offered, hired, rejected)'),
  },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployerAccess(ctx);
    if (!auth.ok) return auth.outcome;

    const employerJobs = await prisma.employerJob.findMany({
      where: {
        userId: auth.userId,
        ...(args.posting_id ? { OR: [{ id: args.posting_id }, { jobId: args.posting_id }] } : {}),
      },
      select: { jobId: true },
    });
    const jobIds = employerJobs.map((e) => e.jobId);
    if (jobIds.length === 0) {
      return { text: 'No matching postings found on your account.', structured: { applicants: [] } };
    }

    const apps = await prisma.jobApplication.findMany({
      where: {
        jobId: { in: jobIds },
        ...(args.status ? { status: args.status } : { status: { not: 'withdrawn' } }),
      },
      orderBy: { appliedAt: 'desc' },
      take: 50,
      include: {
        job: { select: { id: true, title: true } },
        user: { select: { firstName: true, lastName: true, headline: true, yearsExperience: true } },
      },
    });

    const applicants = apps.map((a) => ({
      applicationId: a.id,
      jobTitle: a.job.title,
      candidateName: [a.user?.firstName, a.user?.lastName].filter(Boolean).join(' ') || 'Applicant',
      headline: a.user?.headline ?? null,
      yearsExperience: a.user?.yearsExperience ?? null,
      status: a.status,
      appliedAt: a.appliedAt.toISOString(),
      reviewUrl: `${ctx.baseUrl}/employer/dashboard?tab=applicants&applicant=${a.id}`,
    }));

    if (applicants.length === 0) {
      return { text: 'No applicants found for those criteria.', structured: { applicants: [] } };
    }

    const lines = applicants.map((a) =>
      `- ${a.candidateName} | ${a.jobTitle} | Stage: ${a.status} | Review: ${a.reviewUrl}`
    );
    return {
      text: `Applicants (${applicants.length}):\n${lines.join('\n')}`,
      structured: { applicants },
    };
  },
};

export const updateApplicantStatus: McpToolSpec<{ application_id: z.ZodString; status: typeof STAGE_UPDATE_SCHEMA }> = {
  name: 'update_applicant_status',
  title: 'Update applicant stage',
  description: 'Move one applicant to a new hiring stage when the employer explicitly asks for that specific applicant.',
  input: {
    application_id: z.string().min(1),
    status: STAGE_UPDATE_SCHEMA,
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false, idempotentHint: true },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployerAccess(ctx);
    if (!auth.ok) return auth.outcome;

    const app = await prisma.jobApplication.findUnique({
      where: { id: args.application_id },
      include: { job: { include: { employerJobs: { select: { userId: true } } } } },
    });
    if (!app || app.job.employerJobs?.userId !== auth.userId) {
      return { text: 'Application not found on your account.', isError: true };
    }
    if (app.status === 'withdrawn') {
      return { text: 'This candidate withdrew their application, so the stage cannot be changed.', isError: true };
    }

    await prisma.jobApplication.update({
      where: { id: app.id },
      data: { status: args.status, statusUpdatedAt: new Date() },
    });

    return {
      text: `Updated application ${app.id} to stage "${args.status}".`,
      structured: { applicationId: app.id, status: args.status },
    };
  },
};

export const addApplicantNote: McpToolSpec<{ application_id: z.ZodString; note: z.ZodString }> = {
  name: 'add_applicant_note',
  title: 'Save employer note on an applicant',
  description: 'Store the employer own private note on an applicant record. Never add automated scoring or protected traits.',
  input: {
    application_id: z.string().min(1),
    note: z.string().min(1).max(2000),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployerAccess(ctx);
    if (!auth.ok) return auth.outcome;

    const app = await prisma.jobApplication.findUnique({
      where: { id: args.application_id },
      include: { job: { include: { employerJobs: { select: { userId: true } } } } },
    });
    if (!app || app.job.employerJobs?.userId !== auth.userId) {
      return { text: 'Application not found on your account.', isError: true };
    }

    await prisma.jobApplication.update({
      where: { id: app.id },
      data: { notes: args.note.trim() },
    });

    return {
      text: `Saved your note on application ${app.id}.`,
      structured: { applicationId: app.id, saved: true },
    };
  },
};

export const searchTalentPool: McpToolSpec<{ state: z.ZodOptional<z.ZodString>; keyword: z.ZodOptional<z.ZodString>; limit: z.ZodOptional<z.ZodNumber> }> = {
  name: 'search_talent_pool',
  title: 'Search visible talent pool',
  description: 'Browse job seekers who opted in to employer visibility. Last names and direct contact stay masked until unlocked on the website.',
  input: {
    state: z.string().max(32).optional().describe('Two-letter US state code filter'),
    keyword: z.string().max(100).optional().describe('Specialty or credential keyword'),
    limit: z.number().int().min(1).max(20).optional(),
  },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(args, ctx) {
    const auth = requireEmployerAccess(ctx);
    if (!auth.ok) return auth.outcome;

    const rows = await prisma.userProfile.findMany({
      where: {
        role: 'job_seeker',
        profileVisible: true,
        openToOffers: true,
        deletedAt: null,
        ...(args.state ? { licenseStates: { contains: args.state.trim().toUpperCase(), mode: 'insensitive' } } : {}),
        ...(args.keyword
          ? {
              OR: [
                { headline: { contains: args.keyword.trim(), mode: 'insensitive' } },
                { specialties: { contains: args.keyword.trim(), mode: 'insensitive' } },
                { certifications: { contains: args.keyword.trim(), mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { updatedAt: 'desc' },
      take: args.limit ?? 10,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        headline: true,
        yearsExperience: true,
        licenseStates: true,
        specialties: true,
        preferredWorkMode: true,
      },
    });

    const candidates = rows.map((c) => ({
      id: c.id,
      displayName: c.firstName ? `${c.firstName} ${c.lastName ? c.lastName[0] + '.' : ''}`.trim() : 'Clinician',
      headline: c.headline,
      yearsExperience: c.yearsExperience,
      licenseStates: c.licenseStates,
      specialties: c.specialties,
      preferredWorkMode: c.preferredWorkMode,
      profileUrl: `${ctx.baseUrl}/employer/candidates/${c.id}`,
    }));

    if (candidates.length === 0) {
      return { text: 'No visible candidates matched those filters.', structured: { candidates: [] } };
    }

    const lines = candidates.map((c) =>
      `- ${c.displayName} | ${c.headline || 'Clinician'} | States: ${c.licenseStates || 'Not listed'} | Profile: ${c.profileUrl}`
    );
    return {
      text: `Visible Talent Pool candidates (${candidates.length}):\n${lines.join('\n')}\nUnlock and contact candidates directly on ${ctx.baseUrl}/employer/candidates.`,
      structured: { candidates },
    };
  },
};

export const getPostingCredits: McpToolSpec<Record<string, never>> = {
  name: 'get_posting_credits',
  title: 'Get posting pricing and live count',
  description: 'Check current posting pricing and how many active postings your employer account currently has on this board.',
  input: {},
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(_args, ctx) {
    const auth = requireEmployerAccess(ctx);
    if (!auth.ok) return auth.outcome;

    const activeCount = await prisma.employerJob.count({
      where: {
        userId: auth.userId,
        job: { isPublished: true },
      },
    });

    const info = {
      activePostings: activeCount,
      durationDays: config.durationDays,
      pricingUrl: `${ctx.baseUrl}/pricing`,
      postJobUrl: `${ctx.baseUrl}/post-job`,
    };

    return {
      text: `You have ${activeCount} active posting(s) on ${brand.name}. Postings run ${info.durationDays} days. Current pricing and packs: ${info.pricingUrl}`,
      structured: info,
    };
  },
};
