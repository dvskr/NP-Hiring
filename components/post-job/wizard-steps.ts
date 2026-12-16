/**
 * The post-job wizard's steps and the fixed choices its steps offer: three
 * steps on /post-job and a fourth, Review and pay, which is the preview page
 * and the checkout page.
 *
 * Step 5 ('Plan') was removed 2026-07-08: pricingTier is hardcoded 'pro' in
 * the form's defaults and the step only rendered a read-only feature card,
 * so it was an empty click for the employer.
 *
 * The answers are spread over the three steps (employer journey W1): the role,
 * work mode first, with the company under it on an account's first post; then
 * pay and applying, before the description, so a template opens with the pay
 * and the deadline written in; then experience, setting and patients beside
 * the description they fill in. The step names and their number stay: the
 * demo on /for-employers reads them from here.
 */
import { Briefcase, ClipboardCheck, DollarSign, FileText } from 'lucide-react';
import { EMPLOYMENT_CLASSES, EMPLOYMENT_CLASS_LABELS } from '@/lib/posting-options';

/** The company fields: shown on an account's first post, behind "Change" after that. */
export const COMPANY_FIELDS = ['companyName', 'contactEmail'];

/**
 * Fields the form no longer asks. Settings, the edit form and the page after
 * payment ask them now; a draft's answer still travels with the post, so an
 * answer that fails the form's rules is dropped rather than left to stop a
 * post over a field nobody can see.
 */
export const UNASKED_FIELDS = ['companyWebsite', 'heardAbout', 'heardAboutDetail'];

/**
 * Fields no step checks on Continue: the unasked ones, those set beside
 * another answer (the experience range, the new graduate box, the close and
 * start choices, "must live in one of these states", "no benefits"), and
 * those the form carries (the tier, the logo, an old draft's pay flag).
 */
export const CARRIED_FIELDS = [
  ...UNASKED_FIELDS,
  'companyLogoUrl', 'pricingTier', 'salaryCompetitive', 'maxYearsExperience', 'newGradFriendly',
  'applicantMustReside', 'noBenefits', 'applyByChoice', 'startChoice',
];

/**
 * Places a step holds that are not answers of the form: Review's link for the
 * screening questions (/post-job?fix=screeningQuestions) opens step 2 on the
 * builder, whose id this is. No step checks them on Continue.
 */
export const ANCHOR_FIELDS = ['screeningQuestions'];

export const STEPS = [
  {
    id: 1, label: 'The role', icon: Briefcase,
    fields: ['mode', 'location', 'licenseStates', 'title', 'jobType', 'employmentClass', 'workHours', ...COMPANY_FIELDS],
  },
  // applyOnPlatform is always valid; it is listed so the review step's Change
  // link (/post-job?fix=applyOnPlatform) opens this step on the choice.
  { id: 2, label: 'Pay and applying', icon: DollarSign, fields: ['salaryPeriod', 'salaryMin', 'salaryMax', 'benefits', 'applyOnPlatform', 'applyUrl', ...ANCHOR_FIELDS, 'applyBy', 'startDate'] },
  { id: 3, label: 'Description', icon: FileText, fields: ['minYearsExperience', 'experienceQualifier', 'setting', 'population', 'description'] },
  { id: 4, label: 'Review and pay', icon: ClipboardCheck, fields: [] as string[] },
];

/** The last step of the form page: the review and the payment are pages of their own. */
export const LAST_FORM_STEP = 3;

/** A step named with its place: "Step 2 of 4: Pay and applying". */
export function stepLine(id: number): string {
  const step = STEPS.find((s) => s.id === id) ?? STEPS[0];
  return `Step ${step.id} of ${STEPS.length}: ${step.label}`;
}

/** The stored work mode values, in the words the form shows them in. */
export const WORK_MODES = [
  { value: 'Remote', label: 'Remote (telehealth)' },
  { value: 'Hybrid', label: 'Hybrid' },
  { value: 'In-Person', label: 'In person' },
] as const;

export const JOB_TYPES = ['Full-Time', 'Part-Time', 'Contract', 'Per Diem'] as const;

export const EMPLOYMENT_CLASS_OPTIONS = EMPLOYMENT_CLASSES.map((value) => ({ value, label: EMPLOYMENT_CLASS_LABELS[value] }));

export const SALARY_PERIODS = [
  { value: 'hourly', label: 'Hourly' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'annual', label: 'Annual' },
] as const;
