import { ACCOUNT_EXISTS_CODE, GUEST_APPLY_ENDPOINT, GUEST_FIELDS } from '@/lib/applications/guest-apply-fields';
import type { GuestIdentity } from './GuestIdentityFields';

export interface GuestApplicationPayload {
  identity: GuestIdentity;
  jobId: string;
  consent: boolean;
  resume: File;
  coverLetter: string;
  answers: readonly { questionId: string; answer: string }[];
}

export type GuestApplyOutcome =
  | { kind: 'applied'; data: { autoRejected?: unknown; isNew?: boolean } }
  | { kind: 'account_exists' }
  | { kind: 'refused'; error: string };

export function guestApplicationBody(app: GuestApplicationPayload): FormData {
  const body = new FormData();
  body.append(GUEST_FIELDS.firstName, app.identity.firstName.trim());
  body.append(GUEST_FIELDS.lastName, app.identity.lastName.trim());
  body.append(GUEST_FIELDS.email, app.identity.email.trim());
  body.append(GUEST_FIELDS.jobId, app.jobId);
  body.append(GUEST_FIELDS.consent, String(app.consent));
  body.append(GUEST_FIELDS.resume, app.resume);
  body.append(GUEST_FIELDS.coverLetter, app.coverLetter.trim());
  body.append(GUEST_FIELDS.screeningAnswers, JSON.stringify(app.answers));
  body.append(GUEST_FIELDS.honeypot, app.identity.website);
  return body;
}

export async function sendGuestApplication(app: GuestApplicationPayload): Promise<GuestApplyOutcome> {
  const res = await fetch(GUEST_APPLY_ENDPOINT, { method: 'POST', body: guestApplicationBody(app) });
  const data = await res.json().catch(() => ({}));
  if (res.status === 409 && data.code === ACCOUNT_EXISTS_CODE) return { kind: 'account_exists' };
  if (!res.ok) {
    const error = typeof data.error === 'string' && data.error ? data.error : 'Failed to submit application.';
    return { kind: 'refused', error };
  }
  return { kind: 'applied', data };
}
