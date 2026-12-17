import { NextResponse } from 'next/server';
import { brand } from '@/config/brand';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { slugify } from '@/lib/utils';
import { activeIndexableJobWhere } from '@/lib/active-job-filter';

export const revalidate = 3600;

const BASE_URL = brand.baseUrl;
const MAX_FEED_JOBS = 5000;
const INVALID_XML_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

function cdata(value: string): string {
  return `<![CDATA[${value.replace(INVALID_XML_CHARS, '').replace(/\]\]>/g, ']]]]><![CDATA[>')}]]>`;
}

function xmlEscape(value: string): string {
  return value
    .replace(INVALID_XML_CHARS, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function GET() {
  try {
    const jobs = await prisma.job.findMany({
      where: activeIndexableJobWhere(),
      orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
      take: MAX_FEED_JOBS,
      select: {
        id: true,
        title: true,
        slug: true,
        employer: true,
        city: true,
        state: true,
        isRemote: true,
        descriptionSummary: true,
        description: true,
        normalizedMinSalary: true,
        normalizedMaxSalary: true,
        createdAt: true,
        sourceType: true,
      },
    });

    const items = jobs
      .map((job) => {
        const slug = job.slug || slugify(job.title, job.id);
        const url = `${BASE_URL}/jobs/${slug}`;
        const desc = (job.descriptionSummary || job.description || '').slice(0, 600);
        const salary = job.normalizedMinSalary && job.normalizedMaxSalary
          ? `$${job.normalizedMinSalary.toLocaleString()}-$${job.normalizedMaxSalary.toLocaleString()}/year`
          : '';
        return `  <job>
    <referencenumber>${xmlEscape(job.id)}</referencenumber>
    <title>${cdata(job.title)}</title>
    <company>${cdata(job.employer || brand.name)}</company>
    <url>${xmlEscape(url)}</url>
    <city>${cdata(job.city || '')}</city>
    <state>${cdata(job.state || '')}</state>
    <remote>${job.isRemote ? 'true' : 'false'}</remote>
    <employer_posted>${job.sourceType === 'employer' ? 'true' : 'false'}</employer_posted>
    <salary>${cdata(salary)}</salary>
    <date>${xmlEscape(job.createdAt.toUTCString())}</date>
    <description>${cdata(desc)}</description>
  </job>`;
      })
      .join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<source>
  <publisher>${xmlEscape(brand.name)}</publisher>
  <publisherurl>${xmlEscape(BASE_URL)}</publisherurl>
  <lastBuildDate>${xmlEscape(new Date().toUTCString())}</lastBuildDate>
${items}
</source>`;

    return new NextResponse(xml, {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600, s-maxage=3600',
      },
    });
  } catch (err) {
    logger.error('NP /feeds/jobs.xml failed', err);
    return new NextResponse('<?xml version="1.0" encoding="UTF-8"?><source/>', {
      status: 500,
      headers: { 'Content-Type': 'application/xml; charset=utf-8' },
    });
  }
}
