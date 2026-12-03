import { brand } from '@/config/brand';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { slugify } from '@/lib/utils';
import { displayJobTitle } from '@/lib/display-job-title';
import { activeIndexableJobWhere } from '@/lib/active-job-filter';
import { getSiteStats } from '@/lib/site-stats';

const BASE_URL = brand.baseUrl;

/**
 * Feed text is visible copy in every reader, so it follows the site copy rule
 * (no em or en dashes; aggregated titles arrive as "Nurse Practitioner — Remote") and
 * can never close its CDATA section early. Not exported: a route module may
 * only export route handlers and segment config.
 */
function feedText(value: string): string {
  return value
    .replace(/\s*[–—―]\s*/g, ' - ')
    .replace(/\s{2,}/g, ' ')
    .replace(/]]>/g, ']] >')
    .trim();
}

/**
 * RSS Feed at /feed.xml
 *
 * Serves the 50 most recent active, indexable jobs as an RSS 2.0 feed.
 * Used by Google News, Feedly, AI systems, and job aggregators.
 */
export async function GET() {
  try {
    const [jobs, siteStats] = await Promise.all([
      prisma.job.findMany({
        // P0 #21: bare `isPublished: true` kept serving expired and
        // repeatedly-dead-link jobs to aggregators after they 410'd on the
        // site. activeIndexableJobWhere() is the shared indexable-surface
        // gate (published + not expired + not flagged as a dead link) that
        // the sitemaps already use.
        where: activeIndexableJobWhere(),
        select: {
          id: true,
          title: true,
          slug: true,
          employer: true,
          location: true,
          city: true,
          state: true,
          description: true,
          descriptionSummary: true,
          normalizedMinSalary: true,
          normalizedMaxSalary: true,
          createdAt: true,
          isRemote: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      getSiteStats(),
    ]);

    // P0 #5: the channel description previously hardcoded a fabricated
    // five-digit inventory count plus a "number one" superlative
    // (config/niche/copy.ts RULE: no hardcoded counts; wire
    // lib/site-stats.ts for live numbers). Same rounding pattern as the
    // homepage generateMetadata.
    const jobCountDisplay = siteStats.totalJobs > 1000
      ? `${(Math.floor(siteStats.totalJobs / 100) * 100).toLocaleString()}+`
      : siteStats.totalJobs.toLocaleString();

    const pubDate = jobs[0]?.createdAt
      ? new Date(jobs[0].createdAt).toUTCString()
      : new Date().toUTCString();

    const items = jobs.map(job => {
      // MUST match the job page's canonical exactly (app/jobs/[slug]/
      // page.tsx: `job.slug || slugify(job.title, job.id)`). A divergent
      // inline slug here previously published feed URLs whose rel=canonical
      // pointed elsewhere for titles with apostrophes/slashes/parens.
      const slug = job.slug || slugify(job.title, job.id);
      const salary = job.normalizedMinSalary && job.normalizedMaxSalary
        ? ` | $${Math.round(Number(job.normalizedMinSalary) / 1000)}K to $${Math.round(Number(job.normalizedMaxSalary) / 1000)}K`
        : '';
      const desc = job.descriptionSummary || job.description?.slice(0, 300) || '';
      
      return `    <item>
      <title><![CDATA[${feedText(`${displayJobTitle(job.title)} at ${job.employer}${salary}`)}]]></title>
      <link>${BASE_URL}/jobs/${slug}</link>
      <guid isPermaLink="true">${BASE_URL}/jobs/${slug}</guid>
      <description><![CDATA[${feedText(desc)}]]></description>
      <pubDate>${new Date(job.createdAt).toUTCString()}</pubDate>
      <category>${job.isRemote ? 'Remote' : (job.location || 'United States')}</category>
      <author>${brand.email.contact} (${brand.name})</author>
    </item>`;
    }).join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${brand.name}: Latest ${brand.niche.medium} Jobs</title>
    <link>${BASE_URL}</link>
    <description>The latest ${brand.niche.short} job listings from ${brand.name}, with ${jobCountDisplay} positions across the United States, updated daily.</description>
    <language>en-us</language>
    <lastBuildDate>${pubDate}</lastBuildDate>
    <atom:link href="${BASE_URL}/feed.xml" rel="self" type="application/rss+xml"/>
    <image>
      <url>${BASE_URL}/logo.png</url>
      <title>${brand.name}</title>
      <link>${BASE_URL}</link>
    </image>
    <ttl>60</ttl>
${items}
  </channel>
</rss>`;

    return new NextResponse(xml, {
      headers: {
        'Content-Type': 'application/rss+xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600, s-maxage=3600',
      },
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to generate feed' }, { status: 500 });
  }
}
