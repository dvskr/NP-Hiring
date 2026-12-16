import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { prisma } from '@/lib/prisma';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { employerJobOwnershipBranches } from '@/lib/employer-ownership';
import { buildPostChecklist } from '@/lib/employer/post-checklist';
import { config } from '@/lib/config';

/**
 * GET /api/employer/post-checklist?employerJobId=<id> (or ?jobId=<id>)
 * Returns live per-post checklist progress & next-step actions for an owned post.
 */
export async function GET(req: NextRequest) {
    const rateLimitRes = await rateLimit(req, 'employer:post-checklist', RATE_LIMITS.employer);
    if (rateLimitRes) return rateLimitRes;

    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const profile = await prisma.userProfile.findUnique({
        where: { supabaseId: user.id },
        select: { id: true, role: true },
    });
    if (!profile || !['employer', 'admin'].includes(profile.role)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const employerJobId = req.nextUrl.searchParams.get('employerJobId');
    const jobId = req.nextUrl.searchParams.get('jobId');
    if (!employerJobId && !jobId) {
        return NextResponse.json({ error: 'employerJobId or jobId is required' }, { status: 400 });
    }

    const lookupId = employerJobId || jobId!;
    const isAdmin = profile.role === 'admin';
    const row = await prisma.employerJob.findFirst({
        where: {
            AND: [
                { OR: [{ id: lookupId }, { jobId: lookupId }] },
                ...(isAdmin ? [] : [{ OR: employerJobOwnershipBranches(user) }]),
            ],
        },
        include: {
            job: {
                select: {
                    id: true,
                    title: true,
                    slug: true,
                    location: true,
                    isPublished: true,
                    archivedAt: true,
                    expiresAt: true,
                    applyOnPlatform: true,
                    minSalary: true,
                    maxSalary: true,
                    displaySalary: true,
                    _count: {
                        select: {
                            screeningQuestions: true,
                            jobApplications: true,
                            conversations: true,
                        },
                    },
                },
            },
            _count: {
                select: { profileViews: true },
            },
        },
    });

    if (!row) {
        return NextResponse.json({ error: 'Posting not found' }, { status: 404 });
    }

    const checklist = buildPostChecklist({
        employerJobId: row.id,
        jobId: row.job.id,
        title: row.job.title,
        employerName: row.employerName,
        location: row.job.location,
        slug: row.job.slug,
        editToken: row.editToken,
        isPublished: row.job.isPublished,
        isArchived: row.job.archivedAt !== null,
        expiresAt: row.job.expiresAt,
        applyOnPlatform: row.job.applyOnPlatform,
        hasPay: Boolean(row.job.minSalary || row.job.maxSalary || row.job.displaySalary),
        screeningCount: row.job._count.screeningQuestions,
        applicantsCount: row.job._count.jobApplications,
        unlocksUsed: row._count.profileViews,
        unlocksLimit: config.limits.candidateUnlocksPerPosting,
        inmailsUsed: row.job._count.conversations,
        inmailsLimit: config.limits.inmailsPerPosting,
        hasCompanyLogo: Boolean(row.companyLogoUrl),
    });

    return NextResponse.json({ checklist });
}
