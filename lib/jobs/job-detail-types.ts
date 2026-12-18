import type { EmployerFacts } from '@/app/jobs/[slug]/employer-facts';
import type { JobLocationContextModel } from '@/components/JobLocationContext';

export interface SerializedCompanyInfo {
  id: string;
  name: string;
  description: string | null;
  website: string | null;
  logoUrl: string | null;
  jobCount: number;
  isVerified: boolean;
  claimVerifiedAt?: string | null;
}

export interface SerializedExpiryStatus {
  isExpired: boolean;
  isUrgent: boolean;
  text: string | null;
}

export interface SerializedJobDetail {
  id: string;
  slug: string;
  title: string;
  displayTitle: string;
  employer: string;
  displayEmployer: string;
  location: string;
  heroLocation: string;
  city: string | null;
  state: string | null;
  stateCode: string | null;
  jobType: string | null;
  jobTypeLabel: string | null;
  workModeLabel: string | null;
  isRemote: boolean;
  isHybrid: boolean;
  isFeatured: boolean;
  isVerifiedEmployer: boolean;
  salary: string;
  normalizedMinSalary: number | null;
  normalizedMaxSalary: number | null;
  experienceLabel: string | null;
  newGradFriendly: boolean;
  freshness: string;
  expiryStatus: SerializedExpiryStatus;
  contentChangedAt: string | null;
  description: string;
  applyLink: string | null;
  applyOnPlatform: boolean;
  sourceType: string | null;
  sourceProvider: string | null;
  companyLogoUrl: string | null;
  companyWebsite: string | null;
  employerUserId: string | null;
  canonicalJobUrl: string;
  canonicalJobPath: string;
}

export interface JobDetailPayload {
  job: SerializedJobDetail;
  stateMedianSalaryK: number;
  locationContext: JobLocationContextModel | null;
  companyInfo: SerializedCompanyInfo | null;
  employerFacts: EmployerFacts | null;
  otherJobsCount: number;
  companyPath: string | null;
}
