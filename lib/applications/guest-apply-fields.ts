/**
 * Contract between InPlatformApplyForm (guest mode) and POST /api/applications/apply-guest.
 */
export const GUEST_APPLY_ENDPOINT = '/api/applications/apply-guest';

export const GUEST_FIELDS = {
  firstName: 'firstName',
  lastName: 'lastName',
  email: 'email',
  jobId: 'jobId',
  consent: 'consent',
  resume: 'resume',
  coverLetter: 'coverLetter',
  screeningAnswers: 'screeningAnswers',
  honeypot: 'website',
} as const;

export const ACCOUNT_EXISTS_CODE = 'account_exists';
