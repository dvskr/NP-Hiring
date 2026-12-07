import { User, Building2 } from 'lucide-react';

/*
 * Controls the sign in and sign up forms share, in Berry Editorial
 * (components/auth/auth-pages.css): the Job Seeker / Employer switch and
 * the "or" rule between Google and the email form.
 */

export type AuthRole = 'seeker' | 'employer';

/** Two halves of one cream pill; the chosen half is a white pill with berry words. */
export function RoleSwitch({ role, onChange }: { role: AuthRole; onChange: (next: AuthRole) => void }) {
    return (
        <div role="group" aria-label="I am a" className="nb-roles">
            <button type="button" className="nb-role" aria-pressed={role === 'seeker'} onClick={() => onChange('seeker')}>
                <User size={16} strokeWidth={2.4} aria-hidden="true" />
                Job Seeker
            </button>
            <button type="button" className="nb-role" aria-pressed={role === 'employer'} onClick={() => onChange('employer')}>
                <Building2 size={16} strokeWidth={2.4} aria-hidden="true" />
                Employer
            </button>
        </div>
    );
}

export function OrDivider() {
    return (
        <div className="nb-or">
            <span className="nb-or__line" aria-hidden="true" />
            or
            <span className="nb-or__line" aria-hidden="true" />
        </div>
    );
}
