/**
 * New-jobs sitemap: the job postings this board first listed in the last
 * NEW_JOBS_WINDOW_HOURS, newest first (app/api/sitemaps/job-batches.ts
 * explains why it exists). Listed in /api/sitemaps/index beside the batches.
 *
 * Same rules as /api/sitemaps/jobs/[batch]:
 *   - only jobs activeIndexableJobWhere() selects, computed per request (B28);
 *   - no stub-description job (GFJ-04), read through readNewJobsSitemap;
 *   - lastmod is the content date (GFJ-10), never updatedAt;
 *   - each <loc> is the job page's canonical exactly:
 *     `job.slug || slugify(job.title, job.id)` (app/jobs/[slug]/page.tsx).
 *
 * A failed database read answers 503 with Retry-After and no-store, so no
 * cache keeps an error and Google simply asks again later.
 */
import { NextResponse } from 'next/server';
import { activeIndexableJobWhere } from '@/lib/active-job-filter';
import { brand } from '@/config/brand';
import { slugify } from '@/lib/utils';
import { jobContentDate, lastmodTag } from '@/app/api/sitemaps/lastmod';
import { readNewJobsSitemap, type JobSitemapRow } from '@/app/api/sitemaps/job-batches';
import { SITEMAP_CACHE_CONTROL } from '@/app/api/sitemaps/cache-control';

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || brand.baseUrl;

// Read per request: a copy rendered at build time would list the jobs that
// were new on build day (and a build without a database would bake a 503).
export const dynamic = 'force-dynamic';

export async function GET() {
    let jobs: JobSitemapRow[];
    try {
        jobs = await readNewJobsSitemap(activeIndexableJobWhere());
    } catch (error) {
        console.error('[sitemaps/jobs-new] database read failed; answering 503:', error);
        return new NextResponse('Sitemap temporarily unavailable. Please retry.', {
            status: 503,
            headers: {
                'Content-Type': 'text/plain',
                'Retry-After': '300',
                'Cache-Control': 'no-store',
            },
        });
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${jobs.map((j) => `  <url>
    <loc>${BASE_URL}/jobs/${j.slug || slugify(j.title, j.id)}</loc>${lastmodTag(jobContentDate(j))}
  </url>`).join('\n')}
</urlset>`;

    return new NextResponse(xml, {
        headers: {
            'Content-Type': 'application/xml',
            'Cache-Control': SITEMAP_CACHE_CONTROL,
        },
    });
}
