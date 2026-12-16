import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import { brand } from '@/config/brand';
import { prisma } from '@/lib/prisma';
import { activeIndexableJobWhere as publicJobsWhere } from '@/lib/active-job-filter';
import { displayJobTitle } from '@/lib/display-job-title';
import './featured.css';

export const revalidate = 3600;

export const metadata: Metadata = {
    title: 'Featured NP Jobs',
    description: `Direct employer-posted Nurse Practitioner roles currently featured on ${brand.name}.`,
    alternates: { canonical: `${brand.baseUrl}/featured` },
};

export default async function FeaturedJobsPage() {
    let jobs: Array<{
        id: string;
        slug: string | null;
        title: string;
        employer: string;
        location: string;
        displaySalary: string | null;
        mode: string | null;
        jobType: string | null;
        isRemote: boolean;
    }> = [];

    try {
        jobs = await prisma.job.findMany({
            where: {
                AND: [
                    publicJobsWhere(),
                    { sourceType: 'employer' },
                    { employerJobs: { paymentStatus: 'paid' } },
                ],
            },
            orderBy: [{ createdAt: 'desc' }],
            take: 48,
            select: {
                id: true,
                slug: true,
                title: true,
                employer: true,
                location: true,
                displaySalary: true,
                mode: true,
                jobType: true,
                isRemote: true,
            },
        });
    } catch {
        jobs = [];
    }

    return (
        <div className="feat-page">
            <BreadcrumbSchema
                items={[
                    { name: 'Home', url: brand.baseUrl },
                    { name: 'Featured NP Jobs', url: `${brand.baseUrl}/featured` },
                ]}
            />
            <section className="feat-stage" aria-labelledby="featured-heading">
                <div className="feat-stage-inner">
                    <span className="feat-kicker">
                        <Sparkles size={13} aria-hidden /> Direct Employer Roles
                    </span>
                    <h1 id="featured-heading" className="feat-title">
                        Featured NP Jobs
                    </h1>
                    <p className="feat-lede">
                        Active openings posted directly by practices and healthcare teams hiring Nurse Practitioners on {brand.name}.
                    </p>
                    <p className="feat-disclosure">
                        Employers paid to feature these roles on {brand.name}.
                    </p>
                </div>
            </section>

            <div className="feat-body">
                {jobs.length > 0 ? (
                    <div className="feat-grid">
                        {jobs.map((job) => {
                            const href = `/jobs/${job.slug || job.id}`;
                            return (
                                <Link key={job.id} href={href} className="feat-card">
                                    <div>
                                        <div className="feat-card-top">
                                            <span className="feat-badge">Featured</span>
                                            {job.displaySalary ? (
                                                <span className="feat-salary">{job.displaySalary}</span>
                                            ) : null}
                                        </div>
                                        <h2 className="feat-job-title" style={{ marginTop: 12 }}>
                                            {displayJobTitle(job.title)}
                                        </h2>
                                        <p className="feat-meta">
                                            {job.employer} &middot; {job.location}
                                        </p>
                                    </div>
                                    <div className="feat-card-foot">
                                        <span>{[job.jobType, job.mode || (job.isRemote ? 'Remote' : null)].filter(Boolean).join(' · ') || 'Direct employer listing'}</span>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                            View role <ArrowRight size={14} aria-hidden />
                                        </span>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                ) : (
                    <div className="feat-empty">
                        <h2 className="feat-job-title">Browse all open NP roles</h2>
                        <p className="feat-meta" style={{ maxWidth: '44ch' }}>
                            Direct employer featured postings appear here as soon as they go live. You can explore every open role across the full board now.
                        </p>
                        <div className="feat-actions">
                            <Link href="/jobs" className="feat-btn-primary">
                                Browse all NP jobs
                            </Link>
                            <Link href="/post-job" className="feat-btn-secondary">
                                Post a featured role
                            </Link>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
