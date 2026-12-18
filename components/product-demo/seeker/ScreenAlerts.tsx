'use client';

import { useState } from 'react';
import { Bell, Check, Pause, Play } from 'lucide-react';
import { jobAlertHref } from '@/lib/job-alerts/alert-link';
import type { SeekerSampleAlert, SeekerScreenProps } from './types';

export function ScreenAlerts({ sample, onPath }: SeekerScreenProps) {
  const [alerts, setAlerts] = useState<SeekerSampleAlert[]>(() => [...sample.alerts]);
  const [keyword, setKeyword] = useState(sample.defaultAlertKeyword);
  const [mode, setMode] = useState<'Remote' | 'Hybrid' | 'Any'>('Remote');
  const [frequency, setFrequency] = useState<'Daily' | 'Weekly'>('Daily');
  const [createdBanner, setCreatedBanner] = useState(false);

  const createAlert = () => {
    const cleanKeyword = keyword.trim() || sample.defaultAlertKeyword;
    setAlerts((prev) => [
      {
        id: `alert-new-${prev.length + 1}`,
        title: `${cleanKeyword} (${mode})`,
        criteria: `${sample.persona.stateName} · ${mode} · ${frequency}`,
        frequency,
        active: true,
      },
      ...prev,
    ]);
    setCreatedBanner(true);
    // The address bar shows the alert form with the new alert's filters, as
    // the real form reads them (lib/job-alerts/alert-link.ts).
    onPath?.(jobAlertHref({ location: sample.persona.stateName, mode: mode === 'Any' ? undefined : mode }));
  };

  const toggleAlert = (id: string) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, active: !a.active } : a)),
    );
  };

  return (
    <div className="sd-screen">
      <div className="sd-topbar">
        <div>
          <h3 className="sd-title">New {sample.roleShort} jobs by email</h3>
          <p className="sd-sub">Pick your cadence and pause or stop any alert in one click.</p>
        </div>
        {createdBanner && (
          <span className="sd-badge sd-badge--ok">
            <Check size={12} aria-hidden="true" /> Alert added to your schedule
          </span>
        )}
      </div>

      <div className="sd-grid-2">
        <div className="sd-card" style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          <h4 className="sd-job-title">Create a custom alert</h4>
          <div className="sd-field">
            <label className="sd-label" htmlFor="sd-alert-keyword">Keyword or specialty</label>
            <input
              id="sd-alert-keyword"
              type="text"
              className="sd-input"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
          </div>

          <div className="sd-grid-equal">
            <div className="sd-field">
              <label className="sd-label" htmlFor="sd-alert-mode">Work mode</label>
              <select
                id="sd-alert-mode"
                className="sd-select"
                value={mode}
                onChange={(e) => setMode(e.target.value as 'Remote' | 'Hybrid' | 'Any')}
              >
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
                <option value="Any">Any setting</option>
              </select>
            </div>

            <div className="sd-field">
              <span className="sd-label">Cadence</span>
              <div className="sd-row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="sd-pill"
                  data-active={frequency === 'Daily'}
                  onClick={() => setFrequency('Daily')}
                >
                  Daily
                </button>
                <button
                  type="button"
                  className="sd-pill"
                  data-active={frequency === 'Weekly'}
                  onClick={() => setFrequency('Weekly')}
                >
                  Weekly
                </button>
              </div>
            </div>
          </div>

          <button type="button" className="sd-btn" onClick={createAlert}>
            <Bell size={14} aria-hidden="true" />
            <span>Create job alert</span>
          </button>
        </div>

        <div className="sd-card sd-card--soft" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="sd-row" style={{ justifyContent: 'space-between' }}>
            <h4 className="sd-job-title">Active alerts ({alerts.filter((a) => a.active).length})</h4>
            <span className="sd-badge sd-badge--muted">One-click pause</span>
          </div>
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className="sd-card"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '11px 13px' }}
            >
              <div style={{ minWidth: 0 }}>
                <p style={{ margin: 0, fontWeight: 700, fontSize: 13.5 }}>{alert.title}</p>
                <p className="sd-job-meta">{alert.criteria}</p>
              </div>
              <button
                type="button"
                className="sd-btn sd-btn--ghost sd-btn--sm"
                onClick={() => toggleAlert(alert.id)}
              >
                {alert.active ? <Pause size={12} aria-hidden="true" /> : <Play size={12} aria-hidden="true" />}
                <span>{alert.active ? 'Pause' : 'Resume'}</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
