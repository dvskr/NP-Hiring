/**
 * Postings that are never this board's job, whatever credential their title
 * carries (2026-12-01): an aide to a provider, a placement for an enrolled
 * student, the psychiatrist hired to supervise nurse practitioners, and an
 * employer outside the United States a feed places in an American town of the
 * same name. Both gates refuse the titles; the listings also hide the
 * employers, whose rows were stored before the rule.
 */
import { describe, expect, it } from 'vitest';
import { GLOBAL_EXCLUSIONS } from '@/lib/filters';
import { classifyRelevance } from '@/lib/utils/job-filter';
import { matchesWhere } from '@/app/api/jobs/filter-counts/where-evaluator';

const hidden = (title: string, employer = 'Fixture Health System'): boolean =>
  GLOBAL_EXCLUSIONS.some((exclusion) =>
    matchesWhere(exclusion, { id: 'fixture', title, employer, professionClass: 'np_eligible', sourceType: 'external' }));

const TEXT = 'Works beside our nurse practitioners and APRN team. Nurse practitioner license welcome.';

describe('titles that are never listed', () => {
  it.each([
    'Psychiatric Provider Aide',
    'Advanced Practice Student, CNS Track, Trauma Services',
    'Supervising Psychiatrist Outpatient PMHNP Supervision',
  ])('%s is hidden from the listings and refused at ingest', (title) => {
    expect(hidden(title)).toBe(true);
    expect(classifyRelevance(title, TEXT, 'Fixture Health System').passes).toBe(false);
  });

  it.each([
    'Psychiatric Mental Health Nurse Practitioner',
    'Advanced Practice Provider, Trauma Services',
    'Psychiatric Provider (PMHNP)',
    'Clinical Nurse Specialist, Trauma Services',
  ])('%s stays', (title) => {
    expect(hidden(title)).toBe(false);
  });
});

describe('employers outside the United States', () => {
  it('are hidden whatever town the feed gives them', () => {
    expect(hidden('Clinical Nurse Specialist Grade 2', 'NSW Health')).toBe(true);
    expect(hidden('Clinical Nurse Specialist', 'HSE Mid West')).toBe(true);
  });

  it('an American employer with a similar name stays', () => {
    expect(hidden('Nurse Practitioner', 'NHS Management')).toBe(false);
    expect(hidden('Nurse Practitioner', 'Midwest Health')).toBe(false);
  });
});
