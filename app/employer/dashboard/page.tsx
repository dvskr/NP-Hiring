import { brand } from '@/config/brand';
import { createClient } from '@/lib/supabase/server';
import { prisma } from '@/lib/prisma';
import { config } from '@/lib/config';
import { NEW_POST_CHARGE_SELECT } from '@/lib/pricing';
import { renewalRungForRow } from '@/lib/renewal-price';
import { redirect } from 'next/navigation';
import { Metadata } from 'next';
import { requireEmployer } from '@/lib/auth/protect';
import { employerJobOwnershipBranches } from '@/lib/employer-ownership';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import EmployerDashboardClient from '@/components/employer/EmployerDashboardClient';
import UnfinishedPostBanner from '@/components/employer/UnfinishedPostBanner';

export const metadata: Metadata = {
    title: 'Employer Dashboard',
    description: `Manage your ${brand.niche.short} job postings, track applicants, and view analytics.`,
    robots: { index: false, follow: false },
};

export default async function EmployerDashboardPage() {
    // Require employer or admin role — redirects to /unauthorized otherwise
    await requireEmployer('/employer/dashboard');

    const supabase = await createClient();

    // 1. Check Authentication
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error || !user || !user.email) {
        redirect('/login?next=/employer/dashboard');
    }

    // 2. Query Jobs: the employer's claimed rows, plus unclaimed legacy rows
    // under their email. A row another account claimed stays off this page
    // even when it carries the same contact email (P5.A): every action route
    // already refuses it, and listing it here handed out its edit token.
    const employerJobs = await prisma.employerJob.findMany({
        where: {
            OR: employerJobOwnershipBranches(user),
        },
        include: {
            job: {
                include: {
                    _count: {
                        select: { jobApplications: true }
                    }
                }
            },
            // Each row's 'new' charge, which sets the renewal price it pays.
            ...NEW_POST_CHARGE_SELECT,
        },
        orderBy: {
            createdAt: 'desc',
        },
    });

    // 3. Map to UI format
    const jobs = employerJobs.map(record => ({
        id: record.job.id,
        title: record.job.title,
        isPublished: record.job.isPublished,
        isFeatured: record.job.isFeatured,
        // People's views only (lib/people-counting.ts).
        viewCount: record.job.humanViewCount,
        applyClickCount: record.job.applyClickCount,
        applicantCount: record.job._count.jobApplications,
        createdAt: record.job.createdAt.toISOString(),
        expiresAt: record.job.expiresAt ? record.job.expiresAt.toISOString() : null,
        archivedAt: record.job.archivedAt ? record.job.archivedAt.toISOString() : null,
        // Taken down by an admin (lib/admin/job-hold.ts): the row says so and
        // offers no way back up.
        adminHoldAt: record.job.adminHoldAt ? record.job.adminHoldAt.toISOString() : null,
        editToken: record.editToken,
        paymentStatus: record.paymentStatus,
        pricingTier: record.pricingTier || 'pro',
        // What this post pays to renew: the client cannot work it out, since
        // it has neither the ledger nor lib/renewal-price.ts.
        renewalPrice: config.renewalPriceDollarsFor(renewalRungForRow(record)),
        slug: record.job.slug,
    }));

    // 4. Get Profiler info for header
    let employerName = user.user_metadata?.company || user.user_metadata?.full_name || user.email;

    // Try to get company name from first job if metadata is empty
    if ((!employerName || employerName === user.email) && employerJobs.length > 0) {
        employerName = employerJobs[0].employerName;
    }

    return (
        <>
            <BreadcrumbSchema items={[
                { name: 'Home', url: brand.baseUrl },
                { name: 'Employer Dashboard', url: `${brand.baseUrl}/employer/dashboard` },
            ]} />
            {/* Unfinished-post banner — fetches the auth-anchored draft
                client-side and renders a Resume + Discard pair when one
                exists. Quiet when no draft (no flash on most visits). */}
            <div style={{ maxWidth: 1200, margin: '0 auto', padding: '16px 24px 0' }}>
                <UnfinishedPostBanner />
            </div>
            <EmployerDashboardClient
                employerEmail={user.email}
                employerName={employerName}
                jobs={jobs}
            />
        </>
    );
}
