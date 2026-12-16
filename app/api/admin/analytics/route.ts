import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireApiAdmin } from '@/lib/auth/require-api-admin';
import { ctDayBounds } from '@/lib/format-ct';
import { parsePagingParam } from '@/app/api/admin/jobs/_lib/job-input';
import { canonicalActiveJobWhere } from '@/lib/canonical-counts';
import { MAILING_LIST_LEADS, NEWSLETTER_LEADS } from '@/lib/admin/broadcast-audience';
import {
    GOOGLE_CLICKS_DAYS,
    googleClicksFromSnapshots,
    liveSincePeopleCounting,
    type GoogleClicks,
} from '@/lib/admin/job-views-context';
import { COUNTED_APPLY_CLICK_WHERE, PERSON_VIEW_EVENT_WHERE } from '@/lib/people-counting';

const DEFAULT_DAYS = 30;
const MAX_DAYS = 365;

/**
 * GET /api/admin/analytics
 * Comprehensive engagement analytics for the admin dashboard.
 *
 * Views and apply clicks count people only (lib/people-counting.ts): view
 * rows a person left since people-only counting began, jobs.human_view_count,
 * and every apply click row except a bot's.
 *
 * Query params:
 *  - days: lookback window (default 30, max 365)
 *  - section: optional filter (summary | funnel | views | jobs | users | feedback | reports)
 *  - jobId: drill into a specific job
 */
export async function GET(request: NextRequest) {
    const authError = await requireApiAdmin(request);
    if (authError) return authError;

    try {
        const { searchParams } = new URL(request.url);
        // Math.min/Math.max pass NaN through, so ?days=abc built an invalid
        // `since` and answered 500. Junk, zero and negatives now read the
        // default window (tests/regressions/admin-query-params.test.ts).
        const days = parsePagingParam(searchParams.get('days'), DEFAULT_DAYS, MAX_DAYS);
        const section = searchParams.get('section');
        const jobId = searchParams.get('jobId');

        // Anchor every "today / last N days" boundary on the CT calendar.
        // Previously these were derived from server-local midnight (UTC on
        // Vercel), which made "today" stats include up to 6h of the next
        // UTC day for admins watching from CT. Goal #5 alignment.
        const now = new Date();
        const { startUtc: todayStartCT } = ctDayBounds(now);
        const since = new Date(todayStartCT.getTime() - (days - 1) * 24 * 60 * 60 * 1000);

        // The "24h" fields below are the current CT calendar day (since CT
        // midnight), not a trailing 24 hours; the pages label them "today
        // (CT)". "Last 7 days" = since CT-midnight 6 calendar days ago (so a
        // Monday afternoon view includes Monday + the prior Tuesday onward,
        // 7 calendar days).
        const oneDayAgo = todayStartCT;
        const sevenDaysAgo = new Date(todayStartCT.getTime() - 6 * 24 * 60 * 60 * 1000);

        // ──────────────────────────────────────────
        // Per-job drill-down
        // ──────────────────────────────────────────
        if (jobId) {
            const [job, views, clicks, applications] = await Promise.all([
                prisma.job.findUnique({
                    where: { id: jobId },
                    select: {
                        id: true, title: true, employer: true, location: true,
                        humanViewCount: true, applyClickCount: true,
                        createdAt: true, isPublished: true, isFeatured: true,
                        sourceProvider: true,
                    },
                }),
                prisma.jobViewEvent.findMany({
                    where: { jobId, ...PERSON_VIEW_EVENT_WHERE, timestamp: { gte: since } },
                    select: { timestamp: true, referrer: true, sessionId: true },
                    orderBy: { timestamp: 'desc' },
                }),
                prisma.applyClick.findMany({
                    where: { jobId, ...COUNTED_APPLY_CLICK_WHERE, timestamp: { gte: since } },
                    select: { timestamp: true, source: true, sessionId: true },
                    orderBy: { timestamp: 'desc' },
                }),
                prisma.jobApplication.findMany({
                    where: { jobId, appliedAt: { gte: since } },
                    select: { appliedAt: true, userId: true, status: true },
                    orderBy: { appliedAt: 'desc' },
                }),
            ]);

            if (!job) {
                return NextResponse.json({ error: 'Job not found' }, { status: 404 });
            }

            // Views/clicks by day
            const viewsByDay = groupByDay(views.map(v => v.timestamp));
            const clicksByDay = groupByDay(clicks.map(c => c.timestamp));

            // Referrer breakdown
            const referrers: Record<string, number> = {};
            views.forEach(v => {
                const ref = referrerHost(v.referrer);
                referrers[ref] = (referrers[ref] || 0) + 1;
            });

            return NextResponse.json({
                job,
                period: { since: since.toISOString(), days },
                views: { total: views.length, byDay: viewsByDay, referrers },
                clicks: { total: clicks.length, byDay: clicksByDay },
                applications: {
                    total: applications.length,
                    byStatus: applications.reduce((acc, a) => {
                        acc[a.status] = (acc[a.status] || 0) + 1;
                        return acc;
                    }, {} as Record<string, number>),
                },
                conversionRates: {
                    viewToClick: views.length > 0 ? +(clicks.length / views.length * 100).toFixed(2) : 0,
                    clickToApply: clicks.length > 0 ? +(applications.length / clicks.length * 100).toFixed(2) : 0,
                    viewToApply: views.length > 0 ? +(applications.length / views.length * 100).toFixed(2) : 0,
                },
            });
        }

        // ──────────────────────────────────────────
        // Full dashboard analytics
        // ──────────────────────────────────────────
        const result: Record<string, unknown> = { period: { since: since.toISOString(), days } };

        // SUMMARY — always include
        if (!section || section === 'summary' || section === 'funnel') {
            const [
                totalViews, totalClicks, totalApplications,
                views24h, views7d, clicks24h, clicks7d,
                apps24h, apps7d,
                totalUsers, newUsers7d,
                totalSubscribers,
                newsletterOptIns,
                activeAlerts, dailyAlerts, weeklyAlerts,
                activeJobs, employerPostedJobs,
                totalEmployerLeads,
            ] = await Promise.all([
                prisma.jobViewEvent.count({ where: { ...PERSON_VIEW_EVENT_WHERE, timestamp: { gte: since } } }),
                prisma.applyClick.count({ where: { ...COUNTED_APPLY_CLICK_WHERE, timestamp: { gte: since } } }),
                prisma.jobApplication.count({ where: { appliedAt: { gte: since } } }),
                prisma.jobViewEvent.count({ where: { ...PERSON_VIEW_EVENT_WHERE, timestamp: { gte: oneDayAgo } } }),
                prisma.jobViewEvent.count({ where: { ...PERSON_VIEW_EVENT_WHERE, timestamp: { gte: sevenDaysAgo } } }),
                prisma.applyClick.count({ where: { ...COUNTED_APPLY_CLICK_WHERE, timestamp: { gte: oneDayAgo } } }),
                prisma.applyClick.count({ where: { ...COUNTED_APPLY_CLICK_WHERE, timestamp: { gte: sevenDaysAgo } } }),
                prisma.jobApplication.count({ where: { appliedAt: { gte: oneDayAgo } } }),
                prisma.jobApplication.count({ where: { appliedAt: { gte: sevenDaysAgo } } }),
                prisma.userProfile.count(),
                prisma.userProfile.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
                // The people a "subscribers" broadcast reaches, so this agrees
                // with the Compose tab. A bare isSubscribed also counted every
                // entry created only to hold an unsubscribe token.
                prisma.emailLead.count({ where: MAILING_LIST_LEADS }),
                // The people a "newsletter" broadcast reaches: an opt-in that
                // has since unsubscribed or bounced is not counted.
                prisma.emailLead.count({ where: NEWSLETTER_LEADS }),
                prisma.jobAlert.count({ where: { isActive: true } }),
                prisma.jobAlert.count({ where: { isActive: true, frequency: 'daily' } }),
                prisma.jobAlert.count({ where: { isActive: true, frequency: 'weekly' } }),
                // What /jobs shows (lib/canonical-counts.ts), so this agrees
                // with the public site, not every published row.
                prisma.job.count({ where: canonicalActiveJobWhere(now) }),
                prisma.employerJob.count(),
                prisma.employerLead.count(),
            ]);

            // User role breakdown
            const roleBreakdown = await prisma.userProfile.groupBy({
                by: ['role'],
                _count: true,
            });

            // Job source breakdown, over the same live jobs as activeJobs
            const jobSourceBreakdown = await prisma.job.groupBy({
                by: ['sourceProvider'],
                where: canonicalActiveJobWhere(now),
                _count: true,
            });

            // Employer lead status breakdown
            const employerLeadStatuses = await prisma.employerLead.groupBy({
                by: ['status'],
                _count: true,
            });

            result.summary = {
                totalViews, totalClicks, totalApplications,
                views24h, views7d, clicks24h, clicks7d,
                apps24h, apps7d,
                totalUsers, newUsers7d, totalSubscribers,
                newsletterOptIns,
                activeAlerts, dailyAlerts, weeklyAlerts,
                activeJobs, employerPostedJobs,
                totalEmployerLeads,
                roleBreakdown: Object.fromEntries(
                    roleBreakdown.map(r => [r.role, r._count])
                ),
                jobSourceBreakdown: Object.fromEntries(
                    jobSourceBreakdown.map(s => [s.sourceProvider || 'unknown', s._count])
                ),
                employerLeadStatuses: Object.fromEntries(
                    employerLeadStatuses.map(s => [s.status, s._count])
                ),
                conversionRates: {
                    viewToClick: totalViews > 0 ? +(totalClicks / totalViews * 100).toFixed(2) : 0,
                    clickToApply: totalClicks > 0 ? +(totalApplications / totalClicks * 100).toFixed(2) : 0,
                    viewToApply: totalViews > 0 ? +(totalApplications / totalViews * 100).toFixed(2) : 0,
                },
            };

            // Search Console's clicks, to read beside the Job Views total
            // (lib/admin/job-views-context.ts has the reason).
            result.googleClicks = await latestGoogleClicks();
        }

        // VIEWS BY DAY (sparkline data)
        if (!section || section === 'summary' || section === 'views') {
            const viewEvents = await prisma.jobViewEvent.findMany({
                where: { ...PERSON_VIEW_EVENT_WHERE, timestamp: { gte: sevenDaysAgo } },
                select: { timestamp: true },
            });
            const clickEvents = await prisma.applyClick.findMany({
                where: { ...COUNTED_APPLY_CLICK_WHERE, timestamp: { gte: sevenDaysAgo } },
                select: { timestamp: true },
            });
            const appEvents = await prisma.jobApplication.findMany({
                where: { appliedAt: { gte: sevenDaysAgo } },
                select: { appliedAt: true },
            });

            result.sparklines = {
                views: groupByDay(viewEvents.map(v => v.timestamp)),
                clicks: groupByDay(clickEvents.map(c => c.timestamp)),
                applications: groupByDay(appEvents.map(a => a.appliedAt)),
            };
        }

        // TOP PERFORMING JOBS
        if (!section || section === 'summary' || section === 'jobs') {
            const topViewedJobs = await prisma.job.findMany({
                where: { isPublished: true },
                orderBy: { humanViewCount: 'desc' },
                take: 10,
                select: {
                    id: true, title: true, employer: true,
                    humanViewCount: true, applyClickCount: true,
                    createdAt: true, sourceProvider: true,
                    _count: { select: { jobApplications: true } },
                },
            });

            result.topJobs = topViewedJobs.map(j => ({
                id: j.id,
                title: j.title,
                employer: j.employer,
                views: j.humanViewCount,
                clicks: j.applyClickCount,
                applications: j._count.jobApplications,
                // No rate for a job that went live before PEOPLE_RATES_FROM (its
                // clicks cover its whole run, its views only the days since the
                // release) or with no views: null, and the table says nothing.
                viewToClickRate: liveSincePeopleCounting(j.createdAt) && j.humanViewCount > 0
                    ? +(j.applyClickCount / j.humanViewCount * 100).toFixed(2)
                    : null,
                source: j.sourceProvider,
                createdAt: j.createdAt,
            }));
        }

        // RECENT ACTIVITY
        if (!section || section === 'summary') {
            const [recentApps, recentUsers, recentSubscribers] = await Promise.all([
                prisma.jobApplication.findMany({
                    orderBy: { appliedAt: 'desc' },
                    take: 5,
                    select: {
                        id: true, appliedAt: true, status: true,
                        user: { select: { email: true, firstName: true, lastName: true } },
                        job: { select: { title: true, employer: true } },
                    },
                }),
                prisma.userProfile.findMany({
                    orderBy: { createdAt: 'desc' },
                    take: 5,
                    select: { id: true, email: true, firstName: true, lastName: true, role: true, createdAt: true },
                }),
                // "New Subscribers": people who asked for mail, not entries
                // created only to hold an unsubscribe token.
                prisma.emailLead.findMany({
                    where: MAILING_LIST_LEADS,
                    orderBy: { createdAt: 'desc' },
                    take: 5,
                    select: { id: true, email: true, source: true, createdAt: true },
                }),
            ]);

            result.recentActivity = {
                applications: recentApps,
                newUsers: recentUsers,
                newSubscribers: recentSubscribers,
            };
        }

        // USER GROWTH
        if (!section || section === 'users') {
            const usersByDay = await prisma.userProfile.findMany({
                where: { createdAt: { gte: since } },
                select: { createdAt: true },
            });
            // The subscriber series counts what the subscriber total counts.
            const subscribersByDay = await prisma.emailLead.findMany({
                where: { ...MAILING_LIST_LEADS, createdAt: { gte: since } },
                select: { createdAt: true },
            });

            result.userGrowth = {
                users: groupByDay(usersByDay.map(u => u.createdAt)),
                subscribers: groupByDay(subscribersByDay.map(s => s.createdAt)),
            };
        }

        // AUTOFILL USAGE
        if (!section || section === 'summary') {
            const autofillCount = await prisma.autofillUsage.count({
                where: { createdAt: { gte: since } },
            });
            const autofillUsers = await prisma.autofillUsage.findMany({
                where: { createdAt: { gte: since } },
                select: { userId: true },
                distinct: ['userId'],
            });

            result.autofill = {
                totalUsage: autofillCount,
                uniqueUsers: autofillUsers.length,
            };
        }

        // FEEDBACK
        if (!section || section === 'feedback') {
            const feedback = await prisma.userFeedback.findMany({
                orderBy: { createdAt: 'desc' },
                take: 20,
                select: { id: true, rating: true, message: true, page: true, createdAt: true },
            });
            const avgRating = await prisma.userFeedback.aggregate({ _avg: { rating: true } });
            result.feedback = { items: feedback, avgRating: avgRating._avg.rating };
        }

        // JOB REPORTS
        if (!section || section === 'reports') {
            const reports = await prisma.jobReport.findMany({
                orderBy: { createdAt: 'desc' },
                take: 20,
                select: {
                    id: true, reason: true, details: true, createdAt: true,
                    reporterEmail: true, reporterName: true,
                    job: { select: { id: true, title: true, employer: true, isPublished: true, slug: true } },
                },
            });
            result.reports = reports;
        }

        return NextResponse.json(result);
    } catch (error) {
        console.error('[Admin Analytics] Error:', error);
        return NextResponse.json(
            { error: 'Failed to fetch analytics' },
            { status: 500 },
        );
    }
}

/* ─── Helpers ─── */

/**
 * Search Console's clicks over the newest seven final days the stored
 * snapshots hold (app/api/cron/gsc-health-check writes one a day). They sit
 * beside the page's own figures, so snapshots that cannot be read are logged
 * and left out rather than failing the page.
 */
async function latestGoogleClicks(): Promise<GoogleClicks | null> {
    try {
        const rows = await prisma.gscSnapshot.findMany({
            orderBy: { capturedOn: 'desc' },
            take: GOOGLE_CLICKS_DAYS,
            select: { capturedOn: true, raw: true },
        });
        return googleClicksFromSnapshots(rows);
    } catch (error) {
        console.error('[Admin Analytics] Search Console snapshots not read:', error);
        return null;
    }
}

/**
 * The referrer's hostname for the drill-down breakdown. Only GET
 * /api/jobs/[id] ever stored one, and it stopped writing view rows on
 * 2026-12-16; a person's view row stores none, so it reads 'direct'. A stored
 * referrer is the raw Referer header, so it need not be a URL:
 * new URL() threw on one forged value and the whole drill-down answered 500
 * (tests/regressions/admin-query-params.test.ts).
 */
function referrerHost(referrer: string | null): string {
    if (!referrer) return 'direct';
    try {
        return new URL(referrer).hostname;
    } catch {
        return 'unknown';
    }
}

/**
 * Bucket events by CT calendar day (Goal #5).
 * Previously used d.toISOString().split('T')[0] which buckets by UTC —
 * a 9pm-CT signup landed in the next UTC day's bucket, mis-attributing
 * evening activity to "tomorrow" on the chart. en-CA locale's
 * formatToParts gives YYYY-MM-DD natively.
 */
const ctDayKeyFmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Chicago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
});
function groupByDay(dates: Date[]): Array<{ date: string; count: number }> {
    const map = new Map<string, number>();
    dates.forEach(d => {
        const key = ctDayKeyFmt.format(d); // "2026-05-06"
        map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries())
        .map(([date, count]) => ({ date, count }))
        .sort((a, b) => a.date.localeCompare(b.date));
}
