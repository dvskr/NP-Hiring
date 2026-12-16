import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { prisma } from '@/lib/prisma';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { employerJobOwnershipBranches } from '@/lib/employer-ownership';

/**
 * GET /api/employer/jobs/[jobId]/as-draft
 * Returns an owned posting's fields shaped to pre-fill /post-job ("Post this role again").
 */
export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ jobId: string }> },
) {
    const rateLimitRes = await rateLimit(req, 'employer:repost-draft', RATE_LIMITS.employer);
    if (rateLimitRes) return rateLimitRes;

    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const profile = await prisma.userProfile.findUnique({
        where: { supabaseId: user.id },
        select: { role: true },
    });
    if (!profile || !['employer', 'admin'].includes(profile.role)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { jobId } = await params;
    const isAdmin = profile.role === 'admin';
    const row = await prisma.employerJob.findFirst({
        where: {
            OR: [{ jobId }, { id: jobId }],
            ...(isAdmin ? {} : { AND: [{ OR: employerJobOwnershipBranches(user) }] }),
        },
        include: {
            job: {
                select: {
                    id: true,
                    title: true,
                    location: true,
                    mode: true,
                    jobType: true,
                    experienceLevel: true,
                    description: true,
                    minSalary: true,
                    maxSalary: true,
                    salaryPeriod: true,
                    applyLink: true,
                    applyOnPlatform: true,
                },
            },
        },
    });

    if (!row) {
        return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    return NextResponse.json({
        draft: {
            title: row.job.title,
            employer: row.employerName,
            location: row.job.location,
            mode: row.job.mode || 'In-Person',
            jobType: row.job.jobType || 'Full-Time',
            experienceLevel: row.job.experienceLevel || '',
            description: row.job.description,
            minSalary: row.job.minSalary ?? '',
            maxSalary: row.job.maxSalary ?? '',
            salaryPeriod: row.job.salaryPeriod || 'year',
            applyLink: row.job.applyLink || '',
            applyOnPlatform: row.job.applyOnPlatform,
            contactEmail: row.contactEmail,
            companyWebsite: row.companyWebsite || '',
            companyDescription: row.companyDescription || '',
            companyLogoUrl: row.companyLogoUrl || '',
        },
    });
}
