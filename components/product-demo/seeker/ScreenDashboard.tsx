'use client';

import { useState } from 'react';
import { Bookmark, Mail, RefreshCw } from 'lucide-react';
import type { SeekerSampleApplication, SeekerScreenProps } from './types';

const STAGE_ORDER: readonly SeekerSampleApplication['stage'][] = ['Applied', 'Screening', 'Interview', 'Offer'];

export function ScreenDashboard({ sample, onGo }: SeekerScreenProps) {
  const [apps, setApps] = useState<SeekerSampleApplication[]>(() => [...sample.applications]);
  const [savedCount, setSavedCount] = useState(3);
  const [messageRead, setMessageRead] = useState(false);

  const advanceTopStage = () => {
    setApps((prev) =>
      prev.map((item, idx) => {
        if (idx !== 0) return item;
        const current = STAGE_ORDER.indexOf(item.stage);
        const nextStage = STAGE_ORDER[(current + 1) % STAGE_ORDER.length];
        return { ...item, stage: nextStage, updatedLabel: 'Updated just now' };
      }),
    );
  };

  return (
    <div className="sd-screen">
      <div className="sd-topbar">
        <div>
          <h3 className="sd-title">Your job search desk</h3>
          <p className="sd-sub">
            Applications, saved roles, and employer replies in one place.
          </p>
        </div>
        <button type="button" className="sd-pill" onClick={advanceTopStage}>
          <RefreshCw size={13} aria-hidden="true" />
          <span>Preview employer status update</span>
        </button>
      </div>

      <div className="sd-grid-4">
        <div className="sd-metric">
          <p className="sd-metric-val">{apps.length}</p>
          <p className="sd-metric-lbl">Applications</p>
        </div>
        <div className="sd-metric">
          <p className="sd-metric-val">{savedCount}</p>
          <p className="sd-metric-lbl">Saved roles</p>
        </div>
        <div className="sd-metric">
          <p className="sd-metric-val">{messageRead ? 0 : 1}</p>
          <p className="sd-metric-lbl">Unread replies</p>
        </div>
        <div className="sd-metric">
          <p className="sd-metric-val">{sample.persona.parsedCompleteness}%</p>
          <p className="sd-metric-lbl">Profile ready</p>
        </div>
      </div>

      <div className="sd-grid-2">
        <div className="sd-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="sd-row" style={{ justifyContent: 'space-between' }}>
            <h4 className="sd-job-title">Recent applications</h4>
            <span className="sd-badge sd-badge--muted">Employer updated</span>
          </div>
          {apps.map((app) => (
            <div
              key={app.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: '9px 0',
                borderBottom: '1px solid var(--sd-border)',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <p style={{ margin: 0, fontWeight: 700, fontSize: 13.5 }}>{app.title}</p>
                <p className="sd-job-meta">
                  {app.employer} &middot; {app.location} &middot; {app.updatedLabel}
                </p>
              </div>
              <span
                className={
                  app.stage === 'Interview' || app.stage === 'Offer'
                    ? 'sd-badge sd-badge--ok'
                    : app.stage === 'Screening'
                      ? 'sd-badge'
                      : 'sd-badge sd-badge--muted'
                }
              >
                {app.stage}
              </span>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="sd-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="sd-row" style={{ justifyContent: 'space-between' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13.5 }}>
                <Mail size={15} aria-hidden="true" /> Employer inbox
              </span>
              <span className={messageRead ? 'sd-badge sd-badge--muted' : 'sd-badge sd-badge--ok'}>
                {messageRead ? 'Read' : '1 unread'}
              </span>
            </div>
            <p style={{ margin: 0, fontWeight: 700, fontSize: 13 }}>
              {sample.unreadMessage.sender} &middot; {sample.unreadMessage.employer}
            </p>
            <p className="sd-sub" style={{ margin: 0 }}>
              &ldquo;{sample.unreadMessage.snippet}&rdquo;
            </p>
            <div className="sd-row" style={{ justifyContent: 'space-between', marginTop: 2 }}>
              <span className="sd-job-meta" style={{ margin: 0 }}>{sample.unreadMessage.sentLabel}</span>
              <button
                type="button"
                className="sd-btn sd-btn--ghost sd-btn--sm"
                onClick={() => setMessageRead((v) => !v)}
              >
                {messageRead ? 'Mark unread' : 'Mark read'}
              </button>
            </div>
          </div>

          <div className="sd-card sd-card--soft" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <p style={{ margin: 0, fontWeight: 700, fontSize: 13.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Bookmark size={14} aria-hidden="true" /> Saved jobs synced across devices
              </p>
              <p className="sd-job-meta">Keep roles shortlisted until you are ready to apply.</p>
            </div>
            <button
              type="button"
              className="sd-btn sd-btn--sm"
              onClick={() => {
                setSavedCount((c) => c + 1);
                onGo('alerts');
              }}
            >
              Set alert
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
