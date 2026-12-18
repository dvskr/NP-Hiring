import type { Metadata } from 'next';
import Link from 'next/link';
import { brand } from '@/config/brand';
import { prisma } from '@/lib/prisma';
import { activeIndexableJobWhere } from '@/lib/active-job-filter';
import { buildJobsOrderBy } from '@/lib/utils/job-sort';
import JobCard from '@/components/JobCard';
import { JobListViewTracker } from '@/components/analytics/ViewTrackers';
import { ArrowRight, Zap } from 'lucide-react';

export const revalidate = 3600;

/** One name for the list's impression and its cards' clicks, so GA4 can pair them. */
const EASY_APPLY_LIST_NAME = 'Easy Apply Jobs';

export const metadata: Metadata = {
  // The root layout's title template adds the brand once.
  title: 'Easy Apply Nurse Practitioner Jobs',
  description: `Apply directly on ${brand.name} in under a minute with zero recruiter hoops. Browse verified Easy Apply NP openings.`,
  alternates: { canonical: `${brand.baseUrl}/jobs/easy-apply` },
};

export default async function EasyApplyJobsPage() {
  let jobs: Array<Awaited<ReturnType<typeof prisma.job.findMany>>[number]> = [];
  try {
    jobs = await prisma.job.findMany({
      where: { ...activeIndexableJobWhere(), applyOnPlatform: true },
      // The board's one listing order (employer posts first), never an inlined copy.
      orderBy: buildJobsOrderBy('best'),
      take: 40,
    });
  } catch (error) {
    console.error('[jobs/easy-apply] listing query failed:', error);
    jobs = [];
  }

  return (
    <main style={{ background: '#FFF8F2', minHeight: '75vh', padding: '48px 20px 80px' }}>
      <div style={{ maxWidth: 1080, margin: '0 auto' }}>
        <div
          style={{
            background: '#FFFFFF',
            borderRadius: 24,
            border: '1px solid #EADBD3',
            padding: '32px clamp(20px, 4vw, 40px)',
            marginBottom: 28,
          }}
        >
          <p style={{ margin: '0 0 10px', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#B8185F' }}>
            <Zap size={14} aria-hidden="true" /> Direct platform apply
          </p>
          <h1 style={{ margin: '0 0 10px', fontFamily: 'var(--font-lora), Georgia, serif', fontSize: 'clamp(28px, 3.6vw, 42px)', color: '#3A1626', lineHeight: 1.12 }}>
            Easy Apply Nurse Practitioner Jobs
          </h1>
          <p style={{ margin: 0, maxWidth: '64ch', fontSize: 15.5, color: '#6B4254', lineHeight: 1.6 }}>
            Submit your application directly on {brand.name} with your profile or as a guest: no external portals or repetitive forms.
          </p>
        </div>

        {jobs.length > 0 ? (
          <div style={{ display: 'grid', gap: 14 }}>
            <JobListViewTracker jobs={jobs.map((j) => ({ id: j.id, title: j.title, employer: j.employer }))} listName={EASY_APPLY_LIST_NAME} />
            {jobs.map((job, i) => (
              <JobCard key={job.id} job={job} listName={EASY_APPLY_LIST_NAME} listIndex={i} />
            ))}
          </div>
        ) : (
          <div style={{ background: '#FFFFFF', borderRadius: 20, border: '1px solid #EADBD3', padding: '40px 24px', textAlign: 'center' }}>
            <p style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 600, color: '#3A1626' }}>
              No direct Easy Apply openings are active right now. Browse all live NP listings instead.
            </p>
            <Link
              href="/jobs"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '12px 22px',
                borderRadius: 999,
                background: '#B8185F',
                color: '#FFFFFF',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              Browse all NP jobs <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
