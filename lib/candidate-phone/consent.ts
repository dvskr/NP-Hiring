/**
 * "Let employers call me about jobs": the job seeker's switch in Settings (2026-12-16), and every
 * way it goes off.
 *
 * The owner's answers: reuse the optional Phone field (UserProfile.phone, which also feeds the
 * autofill extension and which a resume upload can fill), add a separate switch that is off by
 * default, normalize the number to US E.164 on save, and let the job seeker remove the number at any
 * time. The switch is the only consent: a phone being present never is, because resume-filled
 * numbers and employers' own numbers sit in the same column without it.
 *
 * planPhoneSave is every save of the number or the switch: the Settings save (PATCH
 * /api/auth/profile), and the writes that fill the number without the switch (sign-up, the resume
 * fill). Its rules:
 *   - a US number is stored as E.164 however it was typed; any other number is kept as typed (the
 *     autofill extension still fills it), and is never shown to an employer;
 *   - only a job seeker with a valid US number can turn the switch on; the date it went on is kept
 *     until the switch goes off or the number beside it changes;
 *   - removing the number always works, and turns the switch off;
 *   - a number changed by a save that does not carry the switch turns it off: the job seeker said
 *     yes beside the number they saw, not to whatever a resume fills in later.
 *
 * PHONE_CALLS_OFF is the write that switches it off, spread into every lifecycle write that ends
 * calls: account deletion, a deletion request, the inactive purge, an admin deactivation or role
 * change, and Clear profile. A restore never turns it back on (app/api/auth/restore-account puts back
 * visibility only).
 *
 * Pure: no database, no logging. The caller reads the stored row and writes the fields.
 */
import { normalizeUsPhone } from './normalize';

/** The write that turns calls off. Frozen, so no caller can change what another spreads. */
export const PHONE_CALLS_OFF: Readonly<{ phoneCallConsent: false; phoneCallConsentAt: null }> = Object.freeze({
    phoneCallConsent: false,
    phoneCallConsentAt: null,
});

/** The stored values a save starts from. */
export interface StoredCallSettings {
    readonly role: string;
    readonly phone: string | null;
    readonly phoneCallConsent: boolean;
    readonly phoneCallConsentAt: Date | null;
}

/** What a save sends. A key left undefined was not in the request. */
export interface PhoneSaveRequest {
    /** The number as sanitized text: undefined leaves it, null or '' removes it. */
    readonly phone?: string | null;
    /** The switch: undefined leaves it (see the number rule above), true or false sets it. */
    readonly consent?: boolean;
}

/** The columns a save writes; a key that is absent is not touched. */
export interface PhoneSaveFields {
    phone?: string | null;
    phoneCallConsent?: boolean;
    phoneCallConsentAt?: Date | null;
}

export type PhoneSaveRefusalCode = 'PHONE_CALLS_NEED_US_NUMBER' | 'PHONE_CALLS_JOB_SEEKERS_ONLY';

export type PhoneSave =
    | { readonly ok: true; readonly data: PhoneSaveFields }
    | { readonly ok: false; readonly status: 400 | 403; readonly body: { readonly error: string; readonly code: PhoneSaveRefusalCode } };

/** What the Settings page says when a save is refused. Plain words, no number in them. */
export const PHONE_CALL_REFUSALS: Readonly<Record<PhoneSaveRefusalCode, string>> = {
    PHONE_CALLS_NEED_US_NUMBER: 'To let employers call you, enter a US phone number with its area code.',
    PHONE_CALLS_JOB_SEEKERS_ONLY: 'Only job seeker accounts can let employers call them.',
};

/** A number as it is stored: E.164 when it is a US number, otherwise as it was typed. */
export function storedPhoneOf(text: string): string {
    return normalizeUsPhone(text) ?? text;
}

/** One number however it is written, to tell a change from the same number saved again. */
function sameNumberKey(phone: string | null | undefined): string | null {
    if (typeof phone !== 'string' || phone.trim() === '') return null;
    return normalizeUsPhone(phone) ?? phone.trim();
}

function refusal(status: 400 | 403, code: PhoneSaveRefusalCode): PhoneSave {
    return { ok: false, status, body: { error: PHONE_CALL_REFUSALS[code], code } };
}

/** The phone and switch columns a save writes, or why it is refused. Nothing is written on a refusal. */
export function planPhoneSave(stored: StoredCallSettings, request: PhoneSaveRequest, now: Date): PhoneSave {
    const touchesPhone = request.phone !== undefined;
    if (!touchesPhone && request.consent === undefined) return { ok: true, data: {} };

    const typed = touchesPhone && typeof request.phone === 'string' ? request.phone.trim() : '';
    const nextPhone = touchesPhone ? (typed === '' ? null : storedPhoneOf(typed)) : stored.phone;
    const phoneField: PhoneSaveFields = touchesPhone ? { phone: nextPhone } : {};
    const numberChanged = sameNumberKey(stored.phone) !== sameNumberKey(nextPhone);

    // Removing the number always works, whatever the switch says.
    if (touchesPhone && nextPhone === null) return { ok: true, data: { ...phoneField, ...PHONE_CALLS_OFF } };

    if (request.consent === true) {
        if (stored.role !== 'job_seeker') return refusal(403, 'PHONE_CALLS_JOB_SEEKERS_ONLY');
        if (normalizeUsPhone(nextPhone) === null) return refusal(400, 'PHONE_CALLS_NEED_US_NUMBER');
        const keptDate = stored.phoneCallConsent && !numberChanged ? stored.phoneCallConsentAt : null;
        return { ok: true, data: { ...phoneField, phoneCallConsent: true, phoneCallConsentAt: keptDate ?? now } };
    }

    if (request.consent === false || numberChanged) return { ok: true, data: { ...phoneField, ...PHONE_CALLS_OFF } };
    return { ok: true, data: phoneField };
}
