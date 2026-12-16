'use client';

import { useMemo, useState } from 'react';
import { Bookmark, Check, Search, Sparkles, Zap } from 'lucide-react';
import type { SeekerScreenProps } from './types';

export function ScreenSearch({ sample, onGo, onPath }: SeekerScreenProps) {
  const [query, setQuery] = useState('');
  const [aiApplied, setAiApplied] = useState(false);
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [easyApplyOnly, setEasyApplyOnly] = useState(false);
  const [newGradOnly, setNewGradOnly] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>([sample.jobs[0]?.id ?? '']);

  const runSampleSearch = () => {
    setQuery(sample.searchQuery);
    setAiApplied(true);
    setRemoteOnly(true);
    onPath?.('/jobs?mode=Remote&smart=1');
  };

  const resetFilters = () => {
    setQuery('');
    setAiApplied(false);
    setRemoteOnly(false);
    setEasyApplyOnly(false);
    setNewGradOnly(false);
    onPath?.('/jobs');
  };

  const toggleSave = (id: string) => {
    setSavedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sample.jobs.filter((job) => {
      if (remoteOnly && job.mode !== 'Remote') return false;
      if (easyApplyOnly && !job.easyApply) return false;
      if (newGradOnly && !job.newGrad) return false;
      if (!q || aiApplied) return true;
      return `${job.title} ${job.employer} ${job.location} ${job.setting}`.toLowerCase().includes(q);
    });
  }, [sample.jobs, query, aiApplied, remoteOnly, easyApplyOnly, newGradOnly]);

  return (
    <div className="sd-screen">
      <div className="sd-topbar">
        <div>
          <h3 className="sd-title">Browse {sample.roleShort} openings</h3>
          <p className="sd-sub">Filter by work mode, schedule, new grad support, and Easy Apply.</p>
        </div>
        <button type="button" className="sd-pill" onClick={aiApplied ? resetFilters : runSampleSearch}>
          <Sparkles size={14} aria-hidden="true" />
          <span>{aiApplied ? 'Reset sample search' : 'Try plain-English search'}</span>
        </button>
      </div>

      <div className="sd-search-bar">
        <Search size={16} aria-hidden="true" style={{ opacity: 0.65, flexShrink: 0 }} />
        <input
          type="text"
          className="sd-search-input"
          aria-label="Search sample roles"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setAiApplied(false);
          }}
          placeholder={`Try "${sample.searchQuery}"`}
        />
        <button type="button" className="sd-btn sd-btn--sm" onClick={runSampleSearch}>
          Search
        </button>
      </div>

      <div className="sd-row" role="group" aria-label="Filter sample roles">
        <button
          type="button"
          className="sd-pill"
          data-active={remoteOnly}
          onClick={() => setRemoteOnly((v) => !v)}
        >
          Remote / Telehealth
        </button>
        <button
          type="button"
          className="sd-pill"
          data-active={easyApplyOnly}
          onClick={() => setEasyApplyOnly((v) => !v)}
        >
          <Zap size={13} aria-hidden="true" />
          Easy Apply
        </button>
        <button
          type="button"
          className="sd-pill"
          data-active={newGradOnly}
          onClick={() => setNewGradOnly((v) => !v)}
        >
          New grad friendly
        </button>
        <span className="sd-badge sd-badge--muted" style={{ marginLeft: 'auto' }}>
          {filtered.length} {filtered.length === 1 ? 'opening' : 'openings'} shown
        </span>
      </div>

      {aiApplied && (
        <div className="sd-row" style={{ fontSize: 12.5 }}>
          <span className="sd-badge sd-badge--ok">
            <Check size={12} aria-hidden="true" /> Parsed filters:
          </span>
          {sample.searchChips.map((chip) => (
            <span key={chip} className="sd-badge">
              {chip}
            </span>
          ))}
        </div>
      )}

      <div className="sd-job-list">
        {filtered.slice(0, 4).map((job) => {
          const saved = savedIds.includes(job.id);
          return (
            <article key={job.id} className="sd-job-card">
              <div style={{ minWidth: 0 }}>
                <div className="sd-row" style={{ gap: 6, marginBottom: 3 }}>
                  <h4 className="sd-job-title">{job.title}</h4>
                  {job.easyApply && (
                    <span className="sd-badge">
                      <Zap size={11} aria-hidden="true" /> Easy Apply
                    </span>
                  )}
                  {job.newGrad && <span className="sd-badge sd-badge--ok">New grad ok</span>}
                </div>
                <p className="sd-job-meta">
                  {job.employer} &middot; {job.location} &middot; {job.mode} &middot;{' '}
                  <strong style={{ color: 'var(--sd-ink)' }}>{job.payLabel}</strong> &middot; {job.postedLabel}
                </p>
              </div>
              <div className="sd-row" style={{ flexShrink: 0 }}>
                <button
                  type="button"
                  className="sd-btn sd-btn--ghost sd-btn--sm"
                  aria-pressed={saved}
                  onClick={() => toggleSave(job.id)}
                >
                  <Bookmark size={13} aria-hidden="true" />
                  <span>{saved ? 'Saved' : 'Save'}</span>
                </button>
                <button
                  type="button"
                  className="sd-btn sd-btn--sm"
                  onClick={() => onGo('apply')}
                >
                  {job.easyApply ? 'Easy Apply' : 'View role'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
