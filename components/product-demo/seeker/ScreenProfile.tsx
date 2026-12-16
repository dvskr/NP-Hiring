'use client';

import { useState } from 'react';
import { Check, FileUp, Sparkles } from 'lucide-react';
import type { SeekerScreenProps } from './types';

export function ScreenProfile({ sample }: SeekerScreenProps) {
  const [visibleToEmployers, setVisibleToEmployers] = useState(true);
  const [openToMessages, setOpenToMessages] = useState(true);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [parsedApplied, setParsedApplied] = useState(false);

  const completeness = parsedApplied
    ? sample.persona.parsedCompleteness
    : sample.persona.baseCompleteness;

  const shownFields = parsedApplied
    ? [...sample.persona.baseFields, ...sample.persona.parsedFields]
    : sample.persona.baseFields;

  return (
    <div className="sd-screen">
      <div className="sd-topbar">
        <div>
          <h3 className="sd-title">Profile filled in from your resume</h3>
          <p className="sd-sub">
            Review extracted credentials before saving. Two switches control employer visibility.
          </p>
        </div>
        <button
          type="button"
          className="sd-btn sd-btn--sm"
          onClick={() => {
            if (parsedApplied) {
              setParsedApplied(false);
              setReviewOpen(false);
            } else {
              setReviewOpen(true);
            }
          }}
        >
          <FileUp size={14} aria-hidden="true" />
          <span>{parsedApplied ? 'Reset preview' : 'Preview resume import'}</span>
        </button>
      </div>

      <div className="sd-grid-2">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="sd-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div className="sd-row" style={{ justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 700 }}>Profile completeness</span>
              <span className="sd-badge sd-badge--ok">{completeness}%</span>
            </div>
            <div className="sd-meter-track" role="progressbar" aria-valuenow={completeness} aria-valuemin={0} aria-valuemax={100}>
              <div className="sd-meter-fill" style={{ width: `${completeness}%` }} />
            </div>
            <p className="sd-sub" style={{ margin: 0 }}>
              {parsedApplied
                ? 'Credentials, state licenses, and clinical focus areas are saved after your review.'
                : 'Upload your resume to review suggested license and specialty fields before saving.'}
            </p>
          </div>

          <button
            type="button"
            className="sd-switch"
            aria-pressed={visibleToEmployers}
            onClick={() => setVisibleToEmployers((v) => !v)}
          >
            <div>
              <p style={{ margin: 0, fontWeight: 700, fontSize: 13.5 }}>Visible in employer directory</p>
              <p className="sd-job-meta">Hiring teams with active postings can discover your credentials.</p>
            </div>
            <span className="sd-toggle" data-on={visibleToEmployers}>
              <span className="sd-toggle-dot" />
            </span>
          </button>

          <button
            type="button"
            className="sd-switch"
            aria-pressed={openToMessages}
            onClick={() => setOpenToMessages((v) => !v)}
          >
            <div>
              <p style={{ margin: 0, fontWeight: 700, fontSize: 13.5 }}>Accept direct messages</p>
              <p className="sd-job-meta">Let clinical directors reach out about openings matching your state.</p>
            </div>
            <span className="sd-toggle" data-on={openToMessages}>
              <span className="sd-toggle-dot" />
            </span>
          </button>
        </div>

        <div className="sd-card sd-card--soft" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="sd-row" style={{ justifyContent: 'space-between' }}>
            <h4 className="sd-job-title">
              {sample.persona.firstName} {sample.persona.lastName}, {sample.persona.credentials}
            </h4>
            <span className="sd-badge">{sample.persona.stateCode}</span>
          </div>
          <p className="sd-sub" style={{ margin: 0 }}>{sample.persona.headline}</p>

          {reviewOpen && !parsedApplied && (
            <div className="sd-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span className="sd-badge">
                <Sparkles size={12} aria-hidden="true" /> Ready to review from {sample.persona.resumeFileName}
              </span>
              {sample.persona.parsedFields.map((f) => (
                <div key={f.label} style={{ fontSize: 12.5 }}>
                  <strong>{f.label}:</strong> {f.value}
                </div>
              ))}
              <button
                type="button"
                className="sd-btn sd-btn--sm"
                onClick={() => {
                  setParsedApplied(true);
                  setReviewOpen(false);
                }}
              >
                <Check size={13} aria-hidden="true" />
                <span>Fill empty fields</span>
              </button>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {shownFields.map((field) => (
              <div
                key={field.label}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 10,
                  fontSize: 12.5,
                  padding: '6px 0',
                  borderBottom: '1px solid var(--sd-border)',
                }}
              >
                <span style={{ color: 'var(--sd-muted)' }}>{field.label}</span>
                <strong style={{ textAlign: 'right' }}>{field.value}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
