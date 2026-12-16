'use client';

import { useState } from 'react';
import { Check, CheckCircle2, FileCheck2 } from 'lucide-react';
import type { SeekerScreenProps } from './types';

type TemplateKey = 'classic' | 'modern' | 'minimal' | 'clinical' | 'executive';

const TEMPLATES: readonly { readonly id: TemplateKey; readonly label: string }[] = [
  { id: 'classic', label: 'Classic' },
  { id: 'modern', label: 'Modern' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'clinical', label: 'Clinical' },
  { id: 'executive', label: 'Executive' },
];

export function ScreenResume({ sample }: SeekerScreenProps) {
  const [template, setTemplate] = useState<TemplateKey>('modern');
  const [checked, setChecked] = useState(true);

  return (
    <div className="sd-screen">
      <div className="sd-topbar">
        <div>
          <h3 className="sd-title">Resume Studio built for {sample.rolePlural}</h3>
          <p className="sd-sub">Switch clean ATS-safe templates and run a 100 point clinical review.</p>
        </div>
        <button type="button" className="sd-btn sd-btn--sm" onClick={() => setChecked((v) => !v)}>
          <FileCheck2 size={14} aria-hidden="true" />
          <span>{checked ? 'Hide check breakdown' : 'Run 100 point check'}</span>
        </button>
      </div>

      <div className="sd-row" role="group" aria-label="Resume templates">
        {TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            className="sd-pill"
            data-active={template === tpl.id}
            onClick={() => setTemplate(tpl.id)}
          >
            {tpl.label}
          </button>
        ))}
      </div>

      <div className="sd-grid-2">
        <div className="sd-resume-sheet" data-tpl={template}>
          <div className="sd-resume-head">
            <h4 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
              {sample.persona.firstName} {sample.persona.lastName}, {sample.persona.credentials}
            </h4>
            <p className="sd-job-meta" style={{ marginTop: 3 }}>
              {sample.persona.stateName} &middot; {sample.persona.email} &middot; {template} layout
            </p>
          </div>
          <p style={{ margin: '12px 0 10px', fontSize: 12.5, lineHeight: 1.5 }}>
            {sample.resumeSummary}
          </p>
          <p className="sd-label" style={{ margin: '0 0 6px' }}>Clinical experience highlights</p>
          <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
            {sample.resumeBullets.map((bullet) => (
              <li key={bullet}>{bullet}</li>
            ))}
          </ul>
        </div>

        <div className="sd-card sd-card--soft" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="sd-row" style={{ justifyContent: 'space-between' }}>
            <h4 className="sd-job-title">Clinical resume score</h4>
            <span className="sd-badge sd-badge--ok">
              <CheckCircle2 size={13} aria-hidden="true" /> {sample.resumeScore} / 100
            </span>
          </div>
          <div className="sd-meter-track">
            <div className="sd-meter-fill" style={{ width: `${sample.resumeScore}%` }} />
          </div>
          {checked && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {sample.resumeChecks.map((item) => (
                <div key={item.label} className="sd-card" style={{ padding: '9px 11px', display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                  <span
                    className={item.passed ? 'sd-badge sd-badge--ok' : 'sd-badge sd-badge--warn'}
                    style={{ padding: '3px 6px', marginTop: 1 }}
                  >
                    <Check size={11} aria-hidden="true" />
                  </span>
                  <div>
                    <p style={{ margin: 0, fontWeight: 700, fontSize: 12.5 }}>{item.label}</p>
                    <p className="sd-job-meta">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
