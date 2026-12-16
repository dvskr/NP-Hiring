'use client';

import { PersonToken } from '@/components/employer/desk';
import '@/components/employer/applicants/desk-band.css';
import '@/components/employer/applicants/desk-list.css';
import '@/components/employer/applicants/desk-motion.css';

export interface PipelineApplicantBrief {
  readonly id: string;
  readonly status: string;
  readonly candidate: {
    readonly id: string;
    readonly name: string;
    readonly avatarUrl: string | null;
  };
}

const STAGES = [
  { id: 'applied', label: 'Applied', tone: 'applied' },
  { id: 'screening', label: 'Screening', tone: 'screening' },
  { id: 'interview', label: 'Interview', tone: 'interview' },
  { id: 'offered', label: 'Offered', tone: 'offered' },
  { id: 'hired', label: 'Hired', tone: 'hired' },
] as const;

export function ApplicantsPipelineStrip({
  applicants,
  activeStatus,
  onSelectStatus,
}: {
  applicants: readonly PipelineApplicantBrief[];
  activeStatus: string;
  onSelectStatus: (status: string) => void;
}) {
  return (
    <section
      className="dk-sheet"
      aria-label="Hiring pipeline stages"
      style={{ marginBottom: 20, padding: '22px 20px 26px' }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(132px, 1fr))',
          gap: 12,
          alignItems: 'start',
        }}
      >
        {STAGES.map((stage) => {
          const members = applicants.filter((a) => a.status === stage.id);
          const selected = activeStatus === stage.id;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => onSelectStatus(selected ? 'all' : stage.id)}
              aria-pressed={selected}
              className="ap-stop"
              data-stage={stage.tone}
              data-active={selected ? 'true' : undefined}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                padding: '14px 10px',
                borderRadius: 20,
                border: selected
                  ? '1.5px solid var(--emp-action)'
                  : '1px solid var(--dk-line)',
                background: selected ? 'var(--emp-teal-tint)' : 'var(--dk-hover)',
                cursor: 'pointer',
                transition: 'transform 180ms ease, background-color 180ms ease, border-color 180ms ease',
              }}
            >
              <span
                style={{
                  display: 'grid',
                  placeItems: 'center',
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  background: selected ? 'var(--emp-action)' : '#ffffff',
                  color: selected ? '#ffffff' : 'var(--emp-ink)',
                  border: '1px solid var(--dk-line-strong)',
                  fontFamily: 'var(--dk-heading)',
                  fontSize: 18,
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                  boxShadow: '0 8px 16px -10px rgba(0,0,0,0.28)',
                }}
              >
                {members.length}
              </span>
              <span
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: selected ? 'var(--emp-teal-text)' : 'var(--emp-ink)',
                }}
              >
                {stage.label}
              </span>
              {members.length > 0 ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', marginTop: 2 }}>
                  {members.slice(0, 4).map((m, idx) => (
                    <span key={m.id} style={{ marginLeft: idx === 0 ? 0 : -8 }}>
                      <PersonToken id={m.candidate.id} avatarUrl={m.candidate.avatarUrl} size="xs" />
                    </span>
                  ))}
                  {members.length > 4 ? (
                    <span
                      style={{
                        marginLeft: 4,
                        fontSize: 11,
                        fontWeight: 700,
                        color: 'var(--emp-ink-soft)',
                      }}
                    >
                      +{members.length - 4}
                    </span>
                  ) : null}
                </span>
              ) : (
                <span style={{ fontSize: 11.5, color: 'var(--emp-ink-faint)' }}>None yet</span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
