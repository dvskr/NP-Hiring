/**
 * Every row of the /jobs filter panel selects something a visitor can name
 * (2026-12-01):
 *
 *   - a locum posting has a row of its own and a PRN posting is per diem work;
 *     both were listed under no row. A posting whose source names no job type
 *     is under "Not stated";
 *   - the "I have N+ years" rows compare with the least experience a posting
 *     states, which ingest now stores and a renewal fills in; where none of
 *     the postings in view states any, the rows are left out.
 *
 * Every posting here is fictional.
 */
import { describe, expect, it } from 'vitest';
import { JOB_TYPE_ROWS, jobTypeClause } from '@/lib/filters';
import { buildRenewalEnrichmentDelta } from '@/lib/ingestion-service';
import { canonicalizeJobType, normalizeJobWithReason } from '@/lib/job-normalizer';
import { jobTypeRowLabel, showsYourExperience } from '@/components/jobs/filter-panel-rows';

describe('the job type rows', () => {
  it('a row selects every stored type it reads', () => {
    expect(jobTypeClause(['Per Diem'])).toEqual({ jobType: { in: ['Per Diem', 'PRN'] } });
    expect(jobTypeClause(['Locum Tenens'])).toEqual({ jobType: { in: ['Locum Tenens'] } });
    expect(jobTypeClause(['Full-Time', 'Other'])).toEqual({ OR: [{ jobType: { in: ['Full-Time'] } }, { jobType: null }] });
    expect(jobTypeClause(['Other'])).toEqual({ jobType: null });
    expect(jobTypeClause([])).toBeNull();
  });

  it('a stored type asked for by itself (a link made before the rows) still selects it', () => {
    expect(jobTypeClause(['PRN'])).toEqual({ jobType: { in: ['PRN'] } });
  });

  it('every type ingest stores for a listed posting is read by one row', () => {
    const read = new Set(JOB_TYPE_ROWS.flatMap((row) => row.reads));
    for (const raw of ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'PER_DIEM', 'PRN', 'LOCUM_TENENS']) {
      const stored = canonicalizeJobType(raw);
      expect(stored, raw).not.toBeNull();
      expect(read.has(stored as string), `${raw} is stored ${stored}`).toBe(true);
    }
  });

  it('the row of postings with no type says so; its value in the URL stays "Other"', () => {
    expect(jobTypeRowLabel('Other')).toBe('Not stated');
    expect(jobTypeRowLabel('Locum Tenens')).toBe('Locum Tenens');
  });
});

describe('the "I have N+ years" rows', () => {
  const counts = (one: number, two: number, five: number, total: number) => ({ minYears: { 1: one, 2: two, 5: five }, total });

  it('are shown while a row narrows the list, before the counts load, and while one is ticked', () => {
    expect(showsYourExperience(counts(90, 97, 100, 100), false)).toBe(true);
    expect(showsYourExperience(null, false)).toBe(true);
    expect(showsYourExperience(counts(100, 100, 100, 100), true)).toBe(true);
  });

  it('are left out where every row lists every job', () => {
    expect(showsYourExperience(counts(100, 100, 100, 100), false)).toBe(false);
  });
});

const FILLER =
  'Fixture Clinic is hiring a nurse practitioner for its outpatient team. The nurse practitioner sees patients, orders tests, '
  + 'prescribes and documents each visit. Duties, supervision and the caseload are described at interview. ';

const normalized = (description: string) =>
  normalizeJobWithReason({
    title: 'Nurse Practitioner',
    company: 'Fixture Clinic',
    location: 'Dover, DE',
    description: `${FILLER}${description}`,
    applyLink: 'https://careers.fixture-clinic.example/jobs/9',
    externalId: 'fixture-years-1',
  }, 'greenhouse').job;

describe('ingest stores the years a posting states', () => {
  it('with the label that says them', () => {
    const job = normalized('At least 2 years of experience in primary care is required.');
    expect(job).not.toBeNull();
    expect({ min: job?.minYearsExperience, max: job?.maxYearsExperience }).toEqual({ min: 2, max: null });
    expect(job?.experienceLabel).toContain('2+');
  });

  it('and none for a posting that states none, or only a preference', () => {
    expect(normalized('We welcome every applicant.')?.minYearsExperience).toBeNull();
    expect(normalized('2 years of experience preferred.')?.minYearsExperience).toBeNull();
  });
});

describe('a renewal fills the years a stored posting lacks', () => {
  const stored = {
    description: 'Stored text.', descriptionSummary: null, minSalary: null, maxSalary: null, salaryPeriod: null, salaryRange: null,
    displaySalary: null, normalizedMinSalary: null, normalizedMaxSalary: null, city: 'Dover', state: 'Delaware', stateCode: 'DE',
    jobType: 'Full-Time', mode: null, experienceLevel: null, setting: null, population: null, benefits: [] as string[],
    minYearsExperience: null as number | null, experienceLabel: null as string | null, newGradFriendly: false,
  };

  it('as one group, and never over a figure or a label the row holds', () => {
    const delta = buildRenewalEnrichmentDelta(stored, { minYearsExperience: 2, maxYearsExperience: 4 });
    expect(delta).toMatchObject({ minYearsExperience: 2, maxYearsExperience: 4 });
    expect(delta.experienceLabel).toContain('2');
    expect(buildRenewalEnrichmentDelta({ ...stored, minYearsExperience: 5 }, { minYearsExperience: 2 })).toEqual({});
    expect(buildRenewalEnrichmentDelta({ ...stored, experienceLabel: '5+ yrs' }, { minYearsExperience: 2 })).toEqual({});
    expect(buildRenewalEnrichmentDelta(stored, { minYearsExperience: null })).toEqual({});
  });
});
