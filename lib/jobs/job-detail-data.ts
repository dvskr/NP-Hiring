import { brand } from '@/config/brand';
import { prisma } from '@/lib/prisma';
import { PUBLISHED_LISTING_WHERE } from '@/lib/pseo/listing-where';
import { DEAD_LINK_MISS_THRESHOLD } from '@/lib/active-job-filter';
import { formatSalary, slugify, getJobFreshness, getExpiryStatus } from '@/lib/utils';
import { normalizeDisplaySalary } from '@/lib/salary-display';
import { effectiveExperienceLabel, effectiveNewGradFriendly } from '@/lib/experience-label';
import { displayText } from '@/lib/display-text';
import { displayJobTitle } from '@/lib/display-job-title';
import { classifyProfession, type ProfessionClass } from '@/lib/profession-classifier';
import {
  buildJobLocationContext,
  resolveJobCityRecord,
} from '@/components/JobLocationContext';
import {
  employmentTypeLabel,
  jobPostedAt,
  resolveEmploymentTypes,
  resolveWorkModeLabel,
} from '@/app/jobs/[slug]/job-posting-facts';
import { resolveHeroLocation } from '@/app/jobs/[slug]/job-page-meta';
import {
  getCachedCityJobCount,
  getCachedStateSalaryMedianK,
} from '@/app/jobs/[slug]/place-cache';
import {
  getCachedCompanyMatch,
  getCachedEmployerFacts,
  getCachedEmployerJobCount,
} from '@/app/jobs/[slug]/employer-cache';
import type { Job, Company } from '@/lib/types';
import type { EmployerFacts } from '@/app/jobs/[slug]/employer-facts';
import type { JobDetailPayload, SerializedCompanyInfo } from './job-detail-types';

const UUID_TAIL_RE = /([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i;

export function extractJobIdFromSlugOrId(idOrSlug: string): string | null {
  const trimmed = idOrSlug.trim();
  if (!trimmed) return null;
  const match = trimmed.match(UUID_TAIL_RE);
  return match ? match[1] : null;
}

interface EmployerJobProfile {
  companyLogoUrl: string | null;
  companyWebsite: string | null;
  companyDescription: string | null;
  employerName: string | null;
}

async function resolveCompanyInfo(
  companyId: string | null,
  employerName: string,
  jobId: string,
  employerJobRow: EmployerJobProfile | null,
): Promise<Company | null> {
  const normalizedName = employerName.toLowerCase().trim();
  const company = await getCachedCompanyMatch(companyId, employerName);
  if (company) {
    if (!company.logoUrl && employerJobRow?.companyLogoUrl) {
      return { ...company, logoUrl: employerJobRow.companyLogoUrl } as Company;
    }
    return company as Company;
  }

  if (employerJobRow && (employerJobRow.companyLogoUrl || employerJobRow.companyDescription)) {
    const jobCount = await getCachedEmployerJobCount(employerName);
    return {
      id: 'employer-' + jobId,
      name: employerJobRow.employerName || employerName,
      description: employerJobRow.companyDescription,
      website: employerJobRow.companyWebsite,
      logoUrl: employerJobRow.companyLogoUrl,
      jobCount,
      isVerified: false,
      normalizedName,
    } as Company;
  }

  return null;
}

function serializeCompanyInfo(company: Company | null): SerializedCompanyInfo | null {
  if (!company) return null;
  const rawClaim = (company as Company & { claimVerifiedAt?: Date | string | null }).claimVerifiedAt ?? null;
  return {
    id: company.id,
    name: company.name,
    description: company.description ?? null,
    website: company.website ?? null,
    logoUrl: company.logoUrl ?? null,
    jobCount: company.jobCount ?? 0,
    isVerified: Boolean(company.isVerified),
    claimVerifiedAt: rawClaim instanceof Date ? rawClaim.toISOString() : rawClaim,
  };
}

/**
 * Assemble a serialized JobDetailPayload from an already-fetched Job row
 * (used by both app/jobs/[slug]/page.tsx and loadJobDetailPayload below).
 */
export function buildJobDetailPayload(params: {
  job: Job;
  stateMedianSalaryK: number;
  locationCityJobCount: number;
  companyInfo: Company | null;
  employerFacts: EmployerFacts | null;
}): JobDetailPayload {
  const { job, stateMedianSalaryK, locationCityJobCount, companyInfo, employerFacts } = params;
  const displayTitle = displayJobTitle(job.title);
  const displayEmployer = displayText(job.employer);
  const heroLocation = resolveHeroLocation(job);
  const slug = job.slug || slugify(job.title, job.id);
  const canonicalJobUrl = `${brand.baseUrl}/jobs/${slug}`;
  const canonicalJobPath = `/jobs/${slug}`;

  const workModeLabel = resolveWorkModeLabel(job);
  const employmentTypes = resolveEmploymentTypes(job);
  const jobTypeLabel = employmentTypeLabel(employmentTypes);
  const salary = normalizeDisplaySalary(formatSalary(job.minSalary, job.maxSalary, job.salaryPeriod)) ?? '';
  const freshness = getJobFreshness(jobPostedAt(job));
  const rawExpiry = getExpiryStatus(job.expiresAt);

  const storedProfessionClass =
    ((job as unknown as { professionClass?: ProfessionClass | null }).professionClass) ?? null;
  const effectiveProfessionClass: ProfessionClass | null =
    storedProfessionClass ?? classifyProfession(job.title, job.description).professionClass;

  const locationContext = buildJobLocationContext(
    {
      city: job.city,
      state: job.state,
      stateCode: job.stateCode,
      normalizedMinSalary: job.normalizedMinSalary,
      normalizedMaxSalary: job.normalizedMaxSalary,
      salaryIsEstimated: job.salaryIsEstimated,
      professionClass: effectiveProfessionClass,
    },
    locationCityJobCount,
  );

  const employerUserId =
    ((job as unknown as { employerUserId?: string | null }).employerUserId) ?? null;
  const contentChangedAt = job.contentChangedAt
    ? (job.contentChangedAt instanceof Date ? job.contentChangedAt.toISOString() : String(job.contentChangedAt))
    : null;

  return {
    job: {
      id: job.id,
      slug,
      title: job.title,
      displayTitle,
      employer: job.employer,
      displayEmployer,
      location: job.location,
      heroLocation,
      city: job.city ?? null,
      state: job.state ?? null,
      stateCode: job.stateCode ?? null,
      jobType: job.jobType ?? null,
      jobTypeLabel: jobTypeLabel ?? null,
      workModeLabel: workModeLabel ?? null,
      isRemote: Boolean(job.isRemote),
      isHybrid: Boolean(job.isHybrid),
      isFeatured: Boolean(job.isFeatured),
      isVerifiedEmployer: Boolean(job.isVerifiedEmployer),
      salary,
      normalizedMinSalary: job.normalizedMinSalary ?? null,
      normalizedMaxSalary: job.normalizedMaxSalary ?? null,
      experienceLabel: effectiveExperienceLabel(job) ?? null,
      newGradFriendly: effectiveNewGradFriendly(job),
      freshness,
      expiryStatus: {
        isExpired: rawExpiry.isExpired,
        isUrgent: rawExpiry.isUrgent,
        text: rawExpiry.text ?? null,
      },
      contentChangedAt,
      description: job.description ?? '',
      applyLink: job.applyLink ?? null,
      applyOnPlatform: Boolean(job.applyOnPlatform),
      sourceType: job.sourceType ?? null,
      sourceProvider: job.sourceProvider ?? null,
      companyLogoUrl: job.companyLogoUrl ?? null,
      companyWebsite: job.companyWebsite ?? null,
      employerUserId,
      canonicalJobUrl,
      canonicalJobPath,
    },
    stateMedianSalaryK,
    locationContext,
    companyInfo: serializeCompanyInfo(companyInfo),
    employerFacts,
    otherJobsCount: employerFacts ? Math.max(0, employerFacts.openRoles - 1) : 0,
    companyPath: employerFacts?.companyPath ?? null,
  };
}

/**
 * Load a live, published, unexpired job by ID or slug for the /jobs split-pane
 * initial SSR selection and GET /api/jobs/[id]?detail=1.
 */
export async function loadJobDetailPayload(idOrSlug: string): Promise<JobDetailPayload | null> {
  const id = extractJobIdFromSlugOrId(idOrSlug);
  const whereClause = id
    ? { id, ...PUBLISHED_LISTING_WHERE }
    : { slug: idOrSlug.trim(), ...PUBLISHED_LISTING_WHERE };

  const row = await prisma.job.findFirst({
    where: whereClause,
    include: {
      employerJobs: {
        select: {
          companyLogoUrl: true,
          companyWebsite: true,
          companyDescription: true,
          employerName: true,
          userId: true,
        },
      },
    },
  });

  if (!row) return null;
  if (!row.isPublished) return null;
  if (row.expiresAt && row.expiresAt.getTime() < Date.now()) return null;
  if ((row.healthConsecutiveMissing ?? 0) >= DEAD_LINK_MISS_THRESHOLD) return null;

  const employerJobProfile: EmployerJobProfile | null = row.employerJobs
    ? {
        companyLogoUrl: row.employerJobs.companyLogoUrl ?? null,
        companyWebsite: row.employerJobs.companyWebsite ?? null,
        companyDescription: row.employerJobs.companyDescription ?? null,
        employerName: row.employerJobs.employerName ?? null,
      }
    : null;

  const jobData = {
    ...row,
    companyLogoUrl: row.employerJobs?.companyLogoUrl || null,
    companyWebsite: row.employerJobs?.companyWebsite || null,
    employerUserId: row.employerJobs?.userId || null,
  } as unknown as Job;

  const locationCityRecord = resolveJobCityRecord(jobData.city, jobData.stateCode, jobData.state);
  const companyInfoPromise = resolveCompanyInfo(
    jobData.companyId,
    jobData.employer,
    jobData.id,
    employerJobProfile,
  );

  const [companyInfo, employerFacts, stateMedianSalaryK, locationCityJobCount] = await Promise.all([
    companyInfoPromise,
    companyInfoPromise.then((company) =>
      getCachedEmployerFacts(jobData, company).catch(() => null),
    ),
    getCachedStateSalaryMedianK(jobData.state, jobData.stateCode).catch(() => 0),
    locationCityRecord && jobData.city
      ? getCachedCityJobCount(jobData.city, locationCityRecord.state, locationCityRecord.stateCode).catch(() => 0)
      : Promise.resolve(0),
  ]);

  return buildJobDetailPayload({
    job: jobData,
    stateMedianSalaryK,
    locationCityJobCount,
    companyInfo,
    employerFacts,
  });
}
