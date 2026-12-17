import { publicBrand } from '@/config/brand-public';

export const EXTENDED_JOB_TYPES = [
  'Full-Time',
  'Part-Time',
  'Contract',
  'Temporary',
  'Locum Tenens',
  'Per Diem',
] as const;

export type ExtendedJobType = (typeof EXTENDED_JOB_TYPES)[number];

export const CONTRACT_LENGTH_OPTIONS = [
  '13 weeks',
  '26 weeks',
  '3 months',
  '6 months',
  '12 months',
  'Ongoing',
] as const;

export const SOURCE_LABEL: Readonly<Record<string, string>> = {
  adzuna: 'Adzuna',
  doccafe: 'DocCafe',
  greenhouse: 'Greenhouse',
  lever: 'Lever',
  workday: 'Workday',
  smartrecruiters: 'SmartRecruiters',
  usajobs: 'USAJOBS',
  ashby: 'Ashby',
  bamboohr: 'BambooHR',
  jazzhr: 'JazzHR',
  workable: 'Workable',
};

const EMPLOYER_DIRECT_PROVIDERS = new Set([
  'greenhouse',
  'lever',
  'workday',
  'smartrecruiters',
  'usajobs',
  'ashby',
  'bamboohr',
  'jazzhr',
  'workable',
]);

export interface PostingFactsJob {
  employer: string;
  sourceType?: string | null;
  sourceProvider?: string | null;
  originalPostedAt?: Date | string | null;
  createdAt: Date | string;
  healthLastSeenAt?: Date | string | null;
  lastRenewedAt?: Date | string | null;
  expiresAt?: Date | string | null;
  minHoursPerWeek?: number | null;
  maxHoursPerWeek?: number | null;
  contractLength?: string | null;
}

export interface PostingFact {
  label: string;
  value: string;
}

function formatFactDate(value: Date | string): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatHoursPerWeek(min?: number | null, max?: number | null): string | null {
  const a = typeof min === 'number' && Number.isFinite(min) && min > 0 ? Math.round(min) : null;
  const b = typeof max === 'number' && Number.isFinite(max) && max > 0 ? Math.round(max) : null;
  if (a && b && a !== b) return `${Math.min(a, b)}–${Math.max(a, b)} hrs/wk`;
  if (a) return `${a} hrs/wk`;
  if (b) return `${b} hrs/wk`;
  return null;
}

export function formatContractLength(length?: string | null): string | null {
  const clean = typeof length === 'string' ? length.trim() : '';
  return clean.length > 0 ? clean : null;
}

export function postingSource(job: Pick<PostingFactsJob, 'employer' | 'sourceType' | 'sourceProvider'>): string | null {
  if (job.sourceType === 'employer') return `Posted directly by the employer on ${publicBrand.name}`;
  const provider = job.sourceProvider?.toLowerCase() ?? '';
  const label = SOURCE_LABEL[provider];
  if (!label) return null;
  if (provider === 'usajobs') return "USAJOBS, the federal government's job board";
  if (EMPLOYER_DIRECT_PROVIDERS.has(provider)) {
    const cleanEmployer = (job.employer || '').trim();
    const isPlaceholder = !cleanEmployer || /^confidential$/i.test(cleanEmployer);
    return isPlaceholder ? `The employer's hiring system on ${label}` : `${cleanEmployer}'s hiring system on ${label}`;
  }
  return `${label}, which relists postings from other sites`;
}

export function buildPostingFacts(job: PostingFactsJob): PostingFact[] {
  const facts: PostingFact[] = [];
  const posted = formatFactDate(job.originalPostedAt ?? job.createdAt);
  if (posted) facts.push({ label: 'Posted', value: posted });

  const source = postingSource(job);
  if (source) facts.push({ label: 'Source', value: source });

  const hrs = formatHoursPerWeek(job.minHoursPerWeek, job.maxHoursPerWeek);
  if (hrs) facts.push({ label: 'Hours', value: hrs });

  const contract = formatContractLength(job.contractLength);
  if (contract) facts.push({ label: 'Contract length', value: contract });

  if (job.sourceType !== 'employer' && job.healthLastSeenAt) {
    const seen = formatFactDate(job.healthLastSeenAt);
    if (seen) facts.push({ label: 'Last seen at the source', value: seen });
  }
  if (job.lastRenewedAt) {
    const renewed = formatFactDate(job.lastRenewedAt);
    if (renewed) facts.push({ label: 'Renewed', value: renewed });
  }
  if (job.sourceType === 'employer' && job.expiresAt) {
    const until = formatFactDate(job.expiresAt);
    if (until) facts.push({ label: 'Listed until', value: until });
  }
  return facts;
}

/** Schema.org JobPosting workHours string when hours are specified. */
export function schemaWorkHours(min?: number | null, max?: number | null): string | undefined {
  const formatted = formatHoursPerWeek(min, max);
  return formatted ? formatted.replace('hrs/wk', 'hours per week') : undefined;
}
