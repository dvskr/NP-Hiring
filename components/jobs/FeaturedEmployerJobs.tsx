import { Suspense } from 'react';
import { prisma } from '@/lib/prisma';
import FeaturedJobTiles, { type FeaturedTileJob } from '@/components/jobs/FeaturedJobTiles';

import { activeIndexableJobWhere } from '@/lib/active-job-filter';

export const FEATURED_JOBS_SUBTITLE = 'Posted directly on NP Hiring by the employers hiring for them.';

interface FeaturedEmployerJobsProps {
  readonly excludeIds?: Iterable<string>;
  readonly state?: string | null;
  readonly limit?: number;
  readonly title?: string;
}

async function FeaturedEmployerJobsInner({
  excludeIds,
  state = null,
  limit = 6,
  title = 'Featured NP jobs',
}: FeaturedEmployerJobsProps) {
  const exclude = excludeIds ? Array.from(excludeIds) : [];
  let jobs: FeaturedTileJob[] = [];
  try {
    const rows = await prisma.job.findMany({
      where: {
        ...activeIndexableJobWhere(),
        isFeatured: true,
        ...(exclude.length > 0 ? { id: { notIn: exclude } } : {}),
      },
      orderBy: [{ createdAt: 'desc' }],
      take: Math.max(limit * 2, 12),
      select: {
        id: true,
        title: true,
        slug: true,
        employer: true,
        city: true,
        state: true,
        isRemote: true,
        jobType: true,
        displaySalary: true,
        normalizedMinSalary: true,
        normalizedMaxSalary: true,
      },
    });
    if (state) {
      const target = state.trim().toLowerCase();
      rows.sort((a, bRow) => {
        const aHit = (a.state || '').toLowerCase() === target ? 0 : 1;
        const bHit = (bRow.state || '').toLowerCase() === target ? 0 : 1;
        return aHit - bHit;
      });
    }
    jobs = rows.slice(0, limit);
  } catch {
    jobs = [];
  }

  if (jobs.length === 0) return null;
  return <FeaturedJobTiles jobs={jobs} title={title} subtitle={FEATURED_JOBS_SUBTITLE} />;
}

export default function FeaturedEmployerJobs(props: FeaturedEmployerJobsProps) {
  return (
    <Suspense fallback={null}>
      <FeaturedEmployerJobsInner {...props} />
    </Suspense>
  );
}
