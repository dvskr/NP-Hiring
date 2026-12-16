'use client';

/**
 * A switch for a setting that Save Changes writes with the profile: the label on the left, the switch
 * on the right. Moved out of app/settings/page.tsx on 2026-12-16 so the call switch
 * (PhoneCallFields.tsx) is the same switch as the others.
 *
 * Open to offers and Profile visible to employers stay label only, with no description line under
 * them (owner call, 2026-10-12). A description is for a switch whose effect has to be said where it
 * is turned on, such as "Let employers call me about jobs".
 *
 * The switch is a button with role="switch" and aria-checked, named by the label and described by
 * the description, so a screen reader says what it is and whether it is on.
 */
import { useId, type ReactNode } from 'react';

export interface ToggleRowProps {
    label: string;
    icon: ReactNode;
    checked: boolean;
    onChange: (value: boolean) => void;
    /** What the switch does, in a line under the label. Left out, the row is label only. */
    description?: string;
}

export default function ToggleRow({ label, icon, checked, onChange, description }: ToggleRowProps) {
    const labelId = useId();
    const descriptionId = useId();
    const hasDescription = typeof description === 'string' && description.length > 0;
    // With a description the words run over several lines: the icon and the switch sit by the
    // label's line instead of the middle of the paragraph.
    const align = hasDescription ? 'flex-start' : 'center';
    return (
        <div style={{
            display: 'flex', alignItems: align, justifyContent: 'space-between', gap: '16px',
            padding: '12px 16px',
            borderRadius: '12px',
            background: 'var(--bg-primary)',
            border: '1px solid var(--border-color)',
        }}>
            <div style={{ display: 'flex', alignItems: align, gap: '12px', minWidth: 0 }}>
                {hasDescription ? <span style={{ display: 'inline-flex', marginTop: '2px', flexShrink: 0 }}>{icon}</span> : icon}
                <div style={{ minWidth: 0 }}>
                    <div id={labelId} style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>{label}</div>
                    {hasDescription ? (
                        <p id={descriptionId} style={{ fontSize: '13px', lineHeight: 1.5, color: 'var(--text-secondary)', margin: '4px 0 0' }}>
                            {description}
                        </p>
                    ) : null}
                </div>
            </div>
            <button
                type="button"
                role="switch"
                aria-checked={checked}
                aria-labelledby={labelId}
                aria-describedby={hasDescription ? descriptionId : undefined}
                onClick={() => onChange(!checked)}
                style={{
                    width: '44px', height: '24px',
                    borderRadius: '12px',
                    border: 'none',
                    cursor: 'pointer',
                    position: 'relative',
                    transition: 'background 0.3s',
                    background: checked ? '#F472B6' : 'var(--border-color)',
                    flexShrink: 0,
                }}
            >
                <span style={{
                    width: '18px', height: '18px',
                    borderRadius: '50%',
                    background: '#fff',
                    position: 'absolute',
                    top: '3px',
                    left: checked ? '23px' : '3px',
                    transition: 'left 0.3s',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                }} />
            </button>
        </div>
    );
}
