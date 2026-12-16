import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { brand } from '@/config/brand';
import type { McpToolSpec } from '@/lib/mcp/server/types';

export const getMyDashboard: McpToolSpec<Record<string, never>> = {
  name: 'get_my_dashboard',
  title: 'Get my job seeker dashboard summary',
  description: 'Returns active application count, active job alert count, and resume status for the signed-in profile.',
  input: {},
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'required',
  async run(_args, ctx) {
    if (!ctx.access) return { text: 'Sign in to view your dashboard.', isError: true };
    const profile = await prisma.userProfile.findUnique({
      where: { supabaseId: ctx.access.userId },
      select: { id: true, email: true, firstName: true, headline: true, resumeUrl: true, openToOffers: true },
    });
    if (!profile) return { text: 'Profile not found.', isError: true };

    const [applicationsCount, alertsCount] = await Promise.all([
      prisma.jobApplication.count({ where: { userId: ctx.access.userId, status: { not: 'withdrawn' } } }),
      prisma.jobAlert.count({ where: { email: profile.email, isActive: true } }),
    ]);

    const summary = {
      applicationsCount,
      alertsCount,
      hasResume: Boolean(profile.resumeUrl),
      openToOffers: profile.openToOffers,
      dashboardUrl: `${ctx.baseUrl}/dashboard`,
      settingsUrl: `${ctx.baseUrl}/settings`,
    };
    return {
      text: `${brand.name} dashboard: ${applicationsCount} active application(s), ${alertsCount} active alert(s), resume ${summary.hasResume ? 'on file' : 'not uploaded yet'}. Open: ${summary.dashboardUrl}`,
      structured: summary,
    };
  },
};

export const listBoardResources: McpToolSpec<Record<string, never>> = {
  name: 'list_board_resources',
  title: 'List free career tools and guides',
  description: 'Returns direct links to the salary guide, calculators, featured jobs page, job alerts, and career articles.',
  input: {},
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  auth: 'none',
  async run(_args, ctx) {
    const links = [
      { label: 'Browse all jobs', url: `${ctx.baseUrl}/jobs` },
      { label: 'Featured direct-employer roles', url: `${ctx.baseUrl}/featured` },
      { label: 'Salary guide', url: `${ctx.baseUrl}/salary-guide` },
      { label: 'Free career calculators & tools', url: `${ctx.baseUrl}/tools` },
      { label: 'Job alerts', url: `${ctx.baseUrl}/job-alerts` },
      { label: 'Career articles', url: `${ctx.baseUrl}/blog` },
    ];
    return {
      text: `Free resources on ${brand.name}:\n${links.map((l) => `- ${l.label}: ${l.url}`).join('\n')}`,
      structured: { links },
    };
  },
};

export const updateMyHeadline: McpToolSpec<{ headline: z.ZodString }> = {
  name: 'update_my_headline',
  title: 'Update my profile headline',
  description: 'Saves a new short professional headline on the signed-in job seeker profile.',
  input: {
    headline: z.string().min(4).max(160),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false, idempotentHint: true },
  auth: 'required',
  async run(args, ctx) {
    if (!ctx.access) return { text: 'Sign in to update your profile.', isError: true };
    const clean = args.headline.trim();
    await prisma.userProfile.update({
      where: { supabaseId: ctx.access.userId },
      data: { headline: clean },
    });
    return {
      text: `Updated your ${brand.name} profile headline to: "${clean}".`,
      structured: { headline: clean },
    };
  },
};
