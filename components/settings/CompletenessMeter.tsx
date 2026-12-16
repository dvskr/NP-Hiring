'use client';

import type { CSSProperties } from 'react';
import { calculateCompleteness, type ProfileData } from '@/lib/profile-completeness';
import type { TabKey } from './SettingsTabs';

const VALID_TABS = new Set<TabKey>([
    'personal',
    'credentials',
    'education',
    'experience',
    'screening',
    'responses',
    'references',
    'account',
]);

function targetTabForField(fieldId: string): TabKey | null {
    if (fieldId.startsWith('tab-')) {
        const candidate = fieldId.slice(4) as TabKey;
        return VALID_TABS.has(candidate) ? candidate : null;
    }
    if (fieldId.includes('license') || fieldId.includes('cert') || fieldId.includes('npi') || fieldId.includes('dea')) return 'credentials';
    if (fieldId.includes('education')) return 'education';
    if (fieldId.includes('experience') || fieldId.includes('work')) return 'experience';
    if (fieldId.includes('screen')) return 'screening';
    if (fieldId.includes('response')) return 'responses';
    if (fieldId.includes('reference')) return 'references';
    return 'personal';
}

export interface CompletenessMeterProps {
    profile: ProfileData;
    cardStyle: CSSProperties;
    onSelectTab: (tab: TabKey) => void;
}

export function CompletenessMeter({ profile, cardStyle, onSelectTab }: CompletenessMeterProps) {
    const { percentage, missingItems } = calculateCompleteness(profile);
    const clamped = Math.max(0, Math.min(100, percentage));
    const radius = 26;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference * (1 - clamped / 100);
    const ringColor = clamped >= 80 ? '#B8185F' : clamped >= 45 ? '#D97706' : '#B91C1C';

    const handleJump = (fieldId: string) => {
        const tab = targetTabForField(fieldId);
        if (tab) onSelectTab(tab);
        requestAnimationFrame(() => {
            setTimeout(() => {
                const el = document.getElementById(fieldId);
                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 60);
        });
    };

    return (
        <section
            aria-label="Profile completeness"
            style={{
                ...cardStyle,
                padding: '22px 24px',
                marginBottom: '24px',
                display: 'grid',
                gap: '16px',
            }}
        >
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', width: 64, height: 64, flexShrink: 0 }}>
                    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
                        <circle
                            cx="32"
                            cy="32"
                            r={radius}
                            fill="none"
                            stroke="#FDEEF4"
                            strokeWidth="6"
                        />
                        <circle
                            cx="32"
                            cy="32"
                            r={radius}
                            fill="none"
                            stroke={ringColor}
                            strokeWidth="6"
                            strokeLinecap="round"
                            strokeDasharray={circumference}
                            strokeDashoffset={dashOffset}
                            transform="rotate(-90 32 32)"
                            style={{ transition: 'stroke-dashoffset 400ms ease' }}
                        />
                    </svg>
                    <span
                        style={{
                            position: 'absolute',
                            inset: 0,
                            display: 'grid',
                            placeItems: 'center',
                            fontSize: '15px',
                            fontWeight: 800,
                            color: '#3A1626',
                            fontVariantNumeric: 'tabular-nums',
                        }}
                    >
                        {clamped}%
                    </span>
                </div>
                <div style={{ flex: 1, minWidth: 200 }}>
                    <p
                        style={{
                            margin: 0,
                            fontSize: '16px',
                            fontWeight: 800,
                            fontFamily: "var(--font-young-serif), var(--font-lora), Georgia, serif",
                            fontStyle: 'normal',
                            color: '#3A1626',
                        }}
                    >
                        Profile Completeness
                    </p>
                    <p style={{ margin: '4px 0 0', fontSize: '13.5px', color: '#6B4655' }}>
                        {clamped >= 100
                            ? 'Your profile is complete. Employers can now find you in the Talent Pool.'
                            : 'Select any item below to jump straight to that section and boost your visibility.'}
                    </p>
                </div>
            </div>

            {clamped < 100 && missingItems.length > 0 ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {missingItems.map((item) => (
                        <button
                            key={item.fieldId + item.label}
                            type="button"
                            onClick={() => handleJump(item.fieldId)}
                            style={{
                                padding: '6px 14px',
                                borderRadius: '999px',
                                fontSize: '12.5px',
                                fontWeight: 700,
                                background: '#FDEEF4',
                                color: '#8E1249',
                                border: '1px solid rgba(184, 24, 95, 0.22)',
                                cursor: 'pointer',
                                whiteSpace: 'nowrap',
                            }}
                        >
                            {item.label} (+{item.weight}%)
                        </button>
                    ))}
                </div>
            ) : null}
        </section>
    );
}
