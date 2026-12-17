import type { ReactNode } from 'react';
import { ACCOUNT_HEARD_ABOUT_DETAIL_MAX, ACCOUNT_HEARD_ABOUT_OPTIONS } from '@/lib/heard-about-account';
import { inputStyle, labelStyle } from './authTokens';

export const HEARD_ABOUT_SELECT_ID = 'signup-heard-about';
export const HEARD_ABOUT_DETAIL_ID = 'signup-heard-about-detail';

export function heardAboutField(input: {
  value: string;
  detail: string;
  onValue: (value: string) => void;
  onDetail: (detail: string) => void;
}): ReactNode {
  const { value, detail, onValue, onDetail } = input;
  return (
    <div style={{ marginTop: 12 }}>
      <label htmlFor={HEARD_ABOUT_SELECT_ID} style={labelStyle}>How did you hear about us?</label>
      <select
        id={HEARD_ABOUT_SELECT_ID}
        value={value}
        onChange={(e) => onValue(e.target.value)}
        style={{ ...inputStyle, color: value ? '#3A1626' : '#6B4254' }}
      >
        <option value="">Choose one (optional)</option>
        {ACCOUNT_HEARD_ABOUT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
      {value === 'other' && (
        <>
          <label htmlFor={HEARD_ABOUT_DETAIL_ID} className="sr-only">Where did you hear about us?</label>
          <input
            id={HEARD_ABOUT_DETAIL_ID}
            type="text"
            value={detail}
            onChange={(e) => onDetail(e.target.value)}
            maxLength={ACCOUNT_HEARD_ABOUT_DETAIL_MAX}
            style={{ ...inputStyle, marginTop: '8px' }}
            placeholder="Where? (optional)"
          />
        </>
      )}
    </div>
  );
}
