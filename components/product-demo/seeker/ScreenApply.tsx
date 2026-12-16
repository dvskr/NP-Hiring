'use client';

import { useState } from 'react';
import { CheckCircle2, FileText, ShieldCheck, UserCheck, Zap } from 'lucide-react';
import type { SeekerScreenProps } from './types';

export function ScreenApply({ sample, onGo, onPath }: SeekerScreenProps) {
  const leadJob = sample.jobs[0];
  const [mode, setMode] = useState<'guest' | 'account'>('guest');
  const [answers, setAnswers] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(sample.screeningQuestions.map((q) => [q.id, q.defaultYes])),
  );
  const [consent, setConsent] = useState(true);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    setSubmitted(true);
    onPath?.('/jobs/sample-role?applied=1');
  };

  return (
    <div className="sd-screen">
      <div className="sd-topbar">
        <div>
          <h3 className="sd-title">Easy Apply in under a minute</h3>
          <p className="sd-sub">
            Apply with your saved profile or submit directly with your name, email, and resume.
          </p>
        </div>
        <div className="sd-row" role="group" aria-label="Application mode">
          <button
            type="button"
            className="sd-pill"
            data-active={mode === 'guest'}
            onClick={() => {
              setMode('guest');
              setSubmitted(false);
            }}
          >
            Without signing in
          </button>
          <button
            type="button"
            className="sd-pill"
            data-active={mode === 'account'}
            onClick={() => {
              setMode('account');
              setSubmitted(false);
            }}
          >
            Signed-in profile
          </button>
        </div>
      </div>

      <div className="sd-grid-2">
        <div className="sd-card sd-card--soft" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="sd-row" style={{ justifyContent: 'space-between' }}>
            <span className="sd-badge">
              <Zap size={12} aria-hidden="true" /> Easy Apply listing
            </span>
            <span className="sd-badge sd-badge--muted">{leadJob.postedLabel}</span>
          </div>
          <div>
            <h4 className="sd-job-title" style={{ fontSize: 16 }}>{leadJob.title}</h4>
            <p className="sd-job-meta">
              {leadJob.employer} &middot; {leadJob.location} &middot; {leadJob.mode}
            </p>
          </div>
          <div className="sd-card" style={{ padding: '10px 12px' }}>
            <p className="sd-label" style={{ margin: 0 }}>Advertised pay</p>
            <p style={{ margin: '3px 0 0', fontSize: 16, fontWeight: 800, color: 'var(--sd-ink)' }}>
              {leadJob.payLabel}
            </p>
          </div>
          <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13 }}>
            {leadJob.highlights.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="sd-card" style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          {submitted ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '8px 0' }}>
              <span className="sd-badge sd-badge--ok" style={{ alignSelf: 'flex-start' }}>
                <CheckCircle2 size={14} aria-hidden="true" /> Application delivered
              </span>
              <h4 className="sd-job-title" style={{ fontSize: 16 }}>
                Sent to {leadJob.employer}
              </h4>
              <p className="sd-sub" style={{ margin: 0 }}>
                {mode === 'guest'
                  ? `We emailed ${sample.persona.email} a confirmation plus an optional link to set a password and track replies.`
                  : 'Your saved resume and answers are in the employer inbox. If they write back, we notify you by email.'}
              </p>
              <div className="sd-row" style={{ marginTop: 4 }}>
                <button type="button" className="sd-btn sd-btn--sm" onClick={() => onGo('dashboard')}>
                  Open application tracker
                </button>
                <button
                  type="button"
                  className="sd-btn sd-btn--ghost sd-btn--sm"
                  onClick={() => setSubmitted(false)}
                >
                  Edit answers
                </button>
              </div>
            </div>
          ) : (
            <>
              {mode === 'guest' ? (
                <div className="sd-grid-equal" style={{ gap: 8 }}>
                  <div className="sd-field">
                    <span className="sd-label">Name</span>
                    <div className="sd-input" style={{ background: 'var(--sd-subtle)' }}>
                      {sample.persona.firstName} {sample.persona.lastName}
                    </div>
                  </div>
                  <div className="sd-field">
                    <span className="sd-label">Email</span>
                    <div className="sd-input" style={{ background: 'var(--sd-subtle)' }}>
                      {sample.persona.email}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="sd-row" style={{ justifyContent: 'space-between', padding: '8px 10px', borderRadius: 10, background: 'var(--sd-subtle)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 13 }}>
                    <UserCheck size={15} aria-hidden="true" />
                    {sample.persona.firstName} {sample.persona.lastName}, {sample.persona.credentials}
                  </span>
                  <span className="sd-badge sd-badge--ok">Profile ready</span>
                </div>
              )}

              <div className="sd-row" style={{ justifyContent: 'space-between', padding: '8px 10px', borderRadius: 10, border: '1px solid var(--sd-border)' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 600 }}>
                  <FileText size={15} aria-hidden="true" />
                  {sample.persona.resumeFileName}
                </span>
                <span className="sd-badge sd-badge--ok">Scanned clean</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {sample.screeningQuestions.map((q) => {
                  const val = answers[q.id] ?? true;
                  return (
                    <div key={q.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, fontSize: 12.5 }}>
                      <span>{q.prompt}</span>
                      <div className="sd-row" style={{ flexWrap: 'nowrap', gap: 4 }}>
                        <button
                          type="button"
                          className="sd-pill"
                          data-active={val}
                          style={{ padding: '4px 10px' }}
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: true }))}
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          className="sd-pill"
                          data-active={!val}
                          style={{ padding: '4px 10px' }}
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: false }))}
                        >
                          No
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                <span>Share my resume and screening answers with {leadJob.employer}.</span>
              </label>

              <button
                type="button"
                className="sd-btn"
                disabled={!consent}
                onClick={handleSubmit}
                style={{ opacity: consent ? 1 : 0.55 }}
              >
                <ShieldCheck size={15} aria-hidden="true" />
                <span>Submit application</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
