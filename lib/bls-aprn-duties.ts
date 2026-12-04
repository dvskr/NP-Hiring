/**
 * The duties the Bureau of Labor Statistics lists for advanced practice
 * registered nurses (APRNs), the occupation group nurse practitioners belong
 * to, in the Occupational Outlook Handbook profile "Nurse Anesthetists, Nurse
 * Midwives, and Nurse Practitioners" (What They Do tab).
 *
 * The list is BLS's own words, in BLS's order, lead-in included: read on
 * DUTIES_READ_ON from the page BLS last modified on DUTIES_PAGE_MODIFIED.
 * Change it only after reading the page again, and move both dates when you
 * do. BLS revises the handbook about once a year.
 *
 * Plain data, no imports: the employer job description guide prints it under
 * its "Nurse Practitioner Duties" heading.
 */

export const BLS_APRN_DUTIES_URL =
    'https://www.bls.gov/ooh/healthcare/nurse-anesthetists-nurse-midwives-and-nurse-practitioners.htm#tab-2';

export const BLS_APRN_DUTIES_SOURCE =
    'BLS Occupational Outlook Handbook, Nurse Anesthetists, Nurse Midwives, and Nurse Practitioners';

/** The day BLS last modified the page, as the page states it. */
export const DUTIES_PAGE_MODIFIED = '2026-10-29';

/** The day the list below was read from the page. */
export const DUTIES_READ_ON = '2026-12-04';

/** BLS's sentence before the list. */
export const BLS_APRN_DUTIES_LEAD = 'Advanced practice registered nurses typically do the following:';

export const BLS_APRN_DUTIES: readonly string[] = [
    "Take and record patients' medical histories and symptoms",
    'Perform physical exams and observe patients',
    'Create patient care plans or contribute to existing plans',
    'Perform and order diagnostic tests',
    'Operate and monitor medical equipment',
    'Diagnose various health problems',
    "Analyze test results or changes in a patient's condition and alter treatment plans, as needed",
    'Give patients medicines and treatments',
    "Evaluate a patient's response to medicines and treatments",
    'Consult with doctors and other healthcare professionals, as needed',
    'Counsel and teach patients and their families how to stay healthy or manage their illnesses or injuries',
    'Conduct research',
];
