/**
 * The fixed vocabularies a job posting's setting, patient population and
 * benefits are stored in. The post-job and edit forms offer exactly these,
 * and the employer AI connector accepts only these, so a posting made in
 * any of them round-trips through the edit page unchanged.
 */

export const BENEFIT_OPTIONS = [
  'Health Insurance', 'Dental & Vision', 'PTO / Vacation',
  'CME Allowance', 'Malpractice Coverage', '401k / Retirement',
  'Loan Repayment', 'Flexible Schedule', 'Sign-on Bonus',
  'Relocation Assistance', 'Tuition Reimbursement', 'Life Insurance',
] as const;

export const SETTING_OPTIONS = [
  'Outpatient', 'Inpatient', 'Community Health', 'Telehealth',
  'Private Practice', 'Corrections', 'VA / Military', 'Academic',
  'Emergency / Crisis', 'Residential',
] as const;

export const POPULATION_OPTIONS = [
  'Adults', 'Child & Adolescent', 'Geriatric', 'All Ages',
  'Substance Use / Dual Diagnosis', 'Forensic',
] as const;

/** How the clinician is paid, as stored in jobs.employment_class. */
export const EMPLOYMENT_CLASSES = ['w2', '1099'] as const;
export type EmploymentClass = (typeof EMPLOYMENT_CLASSES)[number];

/** The words each class is shown in, on the forms and the job page. */
export const EMPLOYMENT_CLASS_LABELS: Readonly<Record<EmploymentClass, string>> = {
  w2: 'W-2 employee',
  '1099': '1099 contractor',
};

/** True for a stored or submitted value that names one of the classes. */
export function isEmploymentClass(value: unknown): value is EmploymentClass {
  return typeof value === 'string' && (EMPLOYMENT_CLASSES as readonly string[]).includes(value);
}

/** The benefits answer of a role that offers none, stored as jobs.no_benefits. */
export const NO_BENEFITS_LABEL = 'No benefits for this role';

/** The schedule line's length on a new post (jobs.work_hours is 120 characters). */
export const WORK_HOURS_MIN = 5;
export const WORK_HOURS_MAX = 120;

/** One-click pieces of a schedule line. */
export const SCHEDULE_CHIPS = [
  'Monday to Friday',
  '8 a.m. to 5 p.m.',
  'Four 10-hour days',
  'Evenings available',
  'No call',
  'No weekends',
] as const;

/** A piece that opens on a day's name keeps its capital inside a sentence. */
const OPENS_ON_A_DAY = /^(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/;

/**
 * The line without its trailing comma, space or full stop, so a piece joins
 * after one comma. The stop of "a.m." and "p.m." is part of the word and stays.
 */
function lineBeforePiece(line: string): string {
  const trimmed = line.replace(/[,\s]+$/, '');
  if (!trimmed.endsWith('.') || /\b[a-z]\.[a-z]\.$/i.test(trimmed)) return trimmed;
  return trimmed.slice(0, -1).replace(/[,\s]+$/, '');
}

/**
 * The schedule line with one more piece, as one sentence: "Monday to Friday,
 * 8 a.m. to 5 p.m., no call". The first piece keeps its capital; a later one
 * loses it unless it opens on a day's name. A piece the line already says is
 * not added again, and the line never passes its stored length.
 */
export function appendSchedulePiece(line: string, piece: string): string {
  const current = line.trim();
  if (!current) return piece.slice(0, WORK_HOURS_MAX);
  if (current.toLowerCase().includes(piece.toLowerCase())) return current;
  const inSentence = OPENS_ON_A_DAY.test(piece) ? piece : piece.charAt(0).toLowerCase() + piece.slice(1);
  return `${lineBeforePiece(current)}, ${inSentence}`.slice(0, WORK_HOURS_MAX);
}
