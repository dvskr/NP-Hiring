/**
 * Identity inputs rendered inside InPlatformApplyForm when applying without signing in.
 */
import type { CSSProperties, ReactNode } from 'react';
import { brand } from '@/config/brand';
import { GUEST_FIELDS } from '@/lib/applications/guest-apply-fields';

export interface GuestIdentity {
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
  readonly website: string;
}

export type GuestIdentityField = keyof GuestIdentity;

export const EMPTY_GUEST_IDENTITY: GuestIdentity = { firstName: '', lastName: '', email: '', website: '' };

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function guestIdentityError(identity: GuestIdentity): string | null {
  if (!identity.firstName.trim()) return 'Please enter your first name.';
  if (!identity.lastName.trim()) return 'Please enter your last name.';
  if (!EMAIL_SHAPE.test(identity.email.trim())) return 'Please enter a valid email address.';
  return null;
}

const INPUT_CLASS = 'w-full rounded-lg px-3 py-2 text-sm outline-none transition-all';
const INPUT_STYLE: CSSProperties = {
  backgroundColor: 'var(--bg-tertiary)',
  border: '1px solid var(--border-color)',
  color: 'var(--text-primary)',
};

interface GuestIdentityFieldsProps {
  value: GuestIdentity;
  onField: (field: GuestIdentityField, value: string) => void;
  autofill?: boolean;
}

export function renderGuestIdentityFields({ value, onField, autofill = true }: GuestIdentityFieldsProps): ReactNode {
  const field = (name: 'firstName' | 'lastName' | 'email', label: string, autoComplete: string) => (
    <label className="block">
      <span className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-primary)' }}>
        {label}
        <span className="text-red-500 ml-1" aria-hidden="true">*</span>
      </span>
      <input
        type={name === 'email' ? 'email' : 'text'}
        name={GUEST_FIELDS[name]}
        autoComplete={autofill ? autoComplete : 'off'}
        required
        value={value[name]}
        onChange={(e) => onField(name, e.target.value)}
        className={INPUT_CLASS}
        style={INPUT_STYLE}
      />
    </label>
  );

  return (
    <div className="space-y-3">
      <p
        className="text-sm p-3 rounded-xl"
        style={{
          backgroundColor: 'rgba(13,148,136,0.06)',
          border: '1px solid rgba(13,148,136,0.2)',
          color: 'var(--text-secondary)',
        }}
      >
        No account needed. Your application creates a free {brand.name} account, and we email you a link to set a password.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {field('firstName', 'First name', 'given-name')}
        {field('lastName', 'Last name', 'family-name')}
      </div>
      {field('email', 'Email', 'email')}
      <div className="sr-only" aria-hidden="true">
        <label>
          Leave this field empty
          <input
            type="text"
            name={GUEST_FIELDS.honeypot}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            data-1p-ignore="true"
            data-lpignore="true"
            data-bwignore="true"
            data-form-type="other"
            value={value.website}
            onChange={(e) => onField('website', e.target.value)}
          />
        </label>
      </div>
    </div>
  );
}
