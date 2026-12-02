/**
 * The least experience a posting requires, read from its text
 * (lib/stated-years.ts). Every sentence here is the shape of one a live
 * posting wrote on 2026-12-01, with employers and places left out.
 */
import { describe, expect, it } from 'vitest';
import { statedMinimumYears } from '@/lib/stated-years';

describe('a figure stated as a requirement of the candidate is read', () => {
  it.each([
    ['At least 1 year of hands-on experience designing and implementing programs', 1, null],
    ['Minimum of one (1) year of recent clinical experience required.', 1, null],
    ['A minimum of 1-2 years of experience is required.', 1, 2],
    ['• 2+ years of primary care experience\n• Active license', 2, null],
    ['Must have at least two years of experience and an active license.', 2, null],
    ['Minimum 2 years’ recent acute care experience* State license', 2, null],
    ['Minimum 3 years professional clinical experience in labor and delivery is required', 3, null],
    ['Four to ten years related experience and/or training', 4, 10],
    ['The clinician should have 1 year of experience; new clinicians need not apply.', 1, null],
    ['Experience: 3 years', 3, null],
    ['Years of experience: 2', 2, null],
    ['<ul><li>5+ years of experience as a clinician</li><li>Active license</li></ul>', 5, null],
    ['MUST HAVE AT LEAST 1YR ACUTE CARE EXPERIENCE', 1, null],
    ['We are looking for a clinician with at least 3 years of experience.', 3, null],
  ])('%s', (text, min, max) => {
    expect(statedMinimumYears(text)).toEqual({ min, max });
  });

  it('the largest of several requirements is the one a candidate has to have', () => {
    expect(statedMinimumYears('• 1 year of full-time experience required\n• Minimum of 3 years of inpatient experience required')).toEqual({ min: 3, max: null });
  });

  it('a required figure beside a preferred one is the required one', () => {
    expect(statedMinimumYears('Minimum of 3 years of experience required; 5 years preferred.')).toEqual({ min: 3, max: null });
  });
});

describe('what is no requirement of the candidate is not read', () => {
  it.each([
    'At least 18 years old with reliable transportation',
    'Works with children 2 to 12 years of age',
    'With over 50 years of combined experience, our recruiters find the right contract.',
    'This comprehensive group, with over 15 years of patient care experience, is hiring.',
    'Current clinicians have over 55 years of experience and are willing to mentor.',
    '1-2 years of experience working with children highly preferred',
    '3 years of pediatric experience preferred.',
    'Two years of experience is a plus.',
    'Loan repayment after 2 years of service',
    'Must complete a 2 year residency program',
    'Requires 2 years of college coursework',
    'Commit to a minimum of 2 years',
    'In the past 5 years, practiced as a clinician',
    'Graduates with less than 1 year of work experience are welcome',
    'Tuition reimbursement every 3 years',
    'Two (2) years of experience as an RN in an acute care setting required',
    'Minimum 1 year nursing experience in a critical care setting',
    'A great place to work for 8 years by our own employees.',
    'No experience needed. We train you.',
    '',
  ])('%s', (text) => {
    expect(statedMinimumYears(text)).toBeNull();
  });

  it('a bullet under a heading of preferences says nothing, and one under the next heading does', () => {
    expect(statedMinimumYears('Preferred Criteria\n• At least 1 year of experience as a clinician')).toBeNull();
    expect(statedMinimumYears('Experience: Desired\n• 2 years previous work experience with the program')).toBeNull();
    expect(statedMinimumYears('Preferred Qualifications\n• 5 years of experience\nRequired Qualifications\n• 2 years of experience')).toEqual({ min: 2, max: null });
  });

  it('no text gives nothing', () => {
    expect(statedMinimumYears(null)).toBeNull();
    expect(statedMinimumYears(undefined)).toBeNull();
  });
});

it('a very long text with no requirement in it is read to its end', () => {
  expect(statedMinimumYears(`${'at least '.repeat(4000)}${'one two three years of '.repeat(4000)}`)).toBeNull();
});
