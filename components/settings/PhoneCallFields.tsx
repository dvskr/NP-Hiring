'use client';

/**
 * "Let employers call me about jobs" (2026-12-16): the job seeker's own switch, a whole row under the
 * phone and email in Settings, Personal Info. The owner's answers: reuse the optional Phone field, add
 * a separate switch that is off by default, and let the job seeker remove the number at any time.
 *
 * The switch only changes the form. Save Changes (app/settings/page.tsx) sends it beside the phone,
 * and the server decides (lib/candidate-phone/consent.ts): a US number is stored as E.164, the switch
 * stays on only with one, and removing the number turns it off. While the switch is on without a
 * valid US number, the row says so before the save does; a save the server refuses shows the
 * server's own sentence (saveRefusalSentence, below).
 */
import { Phone } from 'lucide-react';
import { normalizeUsPhone } from '@/lib/candidate-phone/normalize';
import ToggleRow from './ToggleRow';

export const CALLS_SWITCH_LABEL = 'Let employers call me about jobs';
export const CALLS_SWITCH_DETAIL =
    'Off until you turn it on. Only an employer who unlocked your profile or got your application can see your number, '
    + 'with one tap, to call you about jobs. We never text your number or use it for marketing. Turn this off or remove '
    + 'the number at any time.';
export const CALLS_NEED_US_NUMBER = 'Calls need a US phone number with its area code.';

export interface PhoneCallSwitchProps {
    /** The account's role. The switch is a job seeker's only: the server refuses it for anyone else. */
    accountRole: string;
    /** The phone as the form holds it: the stored number, or what was typed since. */
    phone: string | null;
    /** The switch as the form holds it. Absent from an older answer, and read as off. */
    checked: boolean | undefined;
    onChange: (value: boolean) => void;
}

/** "Let employers call me about jobs", for a job seeker; nothing for any other account. */
export function PhoneCallSwitch({ accountRole, phone, checked, onChange }: PhoneCallSwitchProps) {
    if (accountRole !== 'job_seeker') return null;
    const on = checked === true;
    const needsUsNumber = on && normalizeUsPhone(phone) === null;
    return (
        <div style={{ gridColumn: '1 / -1' }}>
            <ToggleRow
                label={CALLS_SWITCH_LABEL}
                description={CALLS_SWITCH_DETAIL}
                icon={<Phone size={16} aria-hidden="true" style={{ color: '#818CF8' }} />}
                checked={on}
                onChange={onChange}
            />
            {/* Always in the page, so the sentence is announced when it appears. */}
            <div role="status">
                {needsUsNumber ? (
                    <p style={{ margin: '8px 0 0', fontSize: '13px', fontWeight: 600, color: '#B91C1C' }}>
                        {CALLS_NEED_US_NUMBER}
                    </p>
                ) : null}
            </div>
        </div>
    );
}

/**
 * The sentence a refused profile save carries, or null. PATCH /api/auth/profile answers 400 or 403
 * with { error, code } when the call switch cannot be saved (PHONE_CALL_REFUSALS in
 * lib/candidate-phone/consent.ts); the page shows that sentence instead of "try again", since the
 * same save would be refused again. Any other answer, or one without a sentence, gives null and the
 * page keeps its own message.
 */
export async function saveRefusalSentence(res: Response): Promise<string | null> {
    if (res.status !== 400 && res.status !== 403) return null;
    const body: unknown = await res.json().catch(() => null);
    if (body === null || typeof body !== 'object') return null;
    const { error } = body as { error?: unknown };
    return typeof error === 'string' && error.trim() !== '' ? error : null;
}
