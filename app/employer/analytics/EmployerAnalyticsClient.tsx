'use client';

import { useEffect, useState } from 'react';
import { Loader2, Download, BarChart3, Eye, ExternalLink } from 'lucide-react';
import { employerViewsNote } from '@/lib/admin/job-views-context';
import { brand } from '@/config/brand';

/**
 * A rate (ctr) is null where there is none: a post that went live before
 * people-only counting, a post with no views yet, or a summary with no such
 * post (lib/admin/job-views-context.ts). Where there is no number the page
 * says nothing.
 */
interface JobSummary {
  id: string;
  title: string;
  views: number;
  clicks: number;
  ctr: number | null;
}

interface AnalyticsResponse {
  tier: string;
  summary: { totalViews: number; totalClicks: number; ctr: number | null };
  jobs?: JobSummary[];
  upgradeHint?: string;
}

/**
 * The per-job breakdown as a CSV download, named for this site: a post with
 * no rate has an empty CTR cell.
 */
export function perJobCsv(jobs: readonly JobSummary[], today: Date): { csv: string; fileName: string } {
  const rows = [
    ['Job ID', 'Title', 'Views', 'Clicks', 'CTR %'],
    ...jobs.map((j) => [j.id, j.title, String(j.views), String(j.clicks), j.ctr === null ? '' : String(j.ctr)]),
  ];
  return {
    csv: rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n'),
    fileName: `${brand.domain.split('.')[0]}-job-analytics-${today.toISOString().slice(0, 10)}.csv`,
  };
}

/** Highest first; a post with no rate sorts last. */
function byKeyDescending(key: 'views' | 'clicks' | 'ctr'): (a: JobSummary, b: JobSummary) => number {
  return (a, b) => {
    const av = a[key] ?? Number.NEGATIVE_INFINITY;
    const bv = b[key] ?? Number.NEGATIVE_INFINITY;
    return av === bv ? 0 : bv > av ? 1 : -1;
  };
}

const card: React.CSSProperties = {
  background: '#FFFFFF',
  borderRadius: '20px',
  border: '1px solid rgba(0,0,0,0.06)',
  boxShadow: '6px 6px 16px rgba(0,0,0,0.06), inset 1px 1px 2px rgba(255,255,255,0.6)',
  padding: '24px',
};

const statTile: React.CSSProperties = {
  ...card,
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
  padding: '20px 22px',
};

export default function EmployerAnalyticsClient() {
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [days, setDays] = useState(30);
  const [sortKey, setSortKey] = useState<'views' | 'clicks' | 'ctr'>('views');

  useEffect(() => {
    let cancelled = false;
    // Deferred a tick: on first mount the initial state already covers
    // loading=true, and on `days` changes flipping the spinner one macrotask
    // later avoids a cascading synchronous re-render. The fetch below always
    // outlasts a 0ms timer, and `finally` clears it defensively so a fast
    // resolution can never leave the spinner stuck on.
    const arm = setTimeout(() => setLoading(true), 0);
    fetch(`/api/employer/analytics?days=${days}`, { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((body: AnalyticsResponse) => {
        if (!cancelled) {
          setData(body);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Request failed');
      })
      .finally(() => {
        clearTimeout(arm);
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      clearTimeout(arm);
    };
  }, [days]);

  const sortedJobs = (data?.jobs ?? []).slice().sort(byKeyDescending(sortKey));

  const exportCsv = () => {
    if (!data?.jobs) return;
    const { csv, fileName } = perJobCsv(data.jobs, new Date());
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '24px 20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <h1 style={{ fontFamily: 'var(--font-lora), Georgia, serif', fontSize: 24, fontWeight: 700, color: '#1A2E35', margin: 0 }}>
          <BarChart3 size={22} style={{ display: 'inline', marginRight: 8, color: '#BE185D' }} />
          Job Analytics
        </h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            style={{
              padding: '6px 12px', borderRadius: 10, fontSize: 13,
              border: '1px solid rgba(0,0,0,0.08)', background: '#F5F6F8',
            }}
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
          <button
            type="button"
            onClick={exportCsv}
            disabled={!data?.jobs?.length}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              padding: '7px 14px', borderRadius: 10, fontSize: 13, fontWeight: 600,
              background: 'linear-gradient(145deg, #BE185D, #9D174D)', color: '#fff',
              border: 'none', cursor: data?.jobs?.length ? 'pointer' : 'not-allowed',
              opacity: data?.jobs?.length ? 1 : 0.5,
            }}
          >
            <Download size={14} />
            Export CSV
          </button>
        </div>
      </div>

      {loading && (
        <div style={{ ...card, display: 'flex', alignItems: 'center', gap: 10 }}>
          <Loader2 className="animate-spin" size={18} />
          <span>Loading analytics…</span>
        </div>
      )}

      {error && (
        <div style={{ ...card, color: '#EF4444' }}>Failed to load analytics: {error}</div>
      )}

      {!loading && !error && data && (
        <>
          <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', marginBottom: 8 }}>
            <div style={statTile}>
              <span style={{ fontSize: 12, color: '#8A9BA6', fontWeight: 600 }}>Total views</span>
              <span style={{ fontSize: 28, fontWeight: 700, color: '#1A2E35' }}>{data.summary.totalViews.toLocaleString()}</span>
            </div>
            <div style={statTile}>
              <span style={{ fontSize: 12, color: '#8A9BA6', fontWeight: 600 }}>Apply clicks</span>
              <span style={{ fontSize: 28, fontWeight: 700, color: '#1A2E35' }}>{data.summary.totalClicks.toLocaleString()}</span>
            </div>
            {data.summary.ctr !== null && (
              <div style={statTile}>
                <span style={{ fontSize: 12, color: '#8A9BA6', fontWeight: 600 }}>CTR</span>
                <span style={{ fontSize: 28, fontWeight: 700, color: '#9D174D' }}>{data.summary.ctr}%</span>
              </div>
            )}
          </div>
          {/* What Total views counts (lib/admin/job-views-context.ts). */}
          <p style={{ fontSize: 12, color: '#6B7F8A', margin: '0 0 18px', lineHeight: 1.5 }}>{employerViewsNote()}</p>

          {data.upgradeHint && (
            <div style={{ ...card, background: '#FFFBEB', borderColor: '#FCD34D', marginBottom: 18 }}>
              {data.upgradeHint}
            </div>
          )}

          {data.jobs && data.jobs.length > 0 && (
            <div style={card}>
              <div className="phone-wrap" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 8 }}>
                <h2 style={{ fontSize: 16, fontWeight: 700, color: '#1A2E35', margin: 0 }}>Per-job breakdown</h2>
                <div style={{ display: 'inline-flex', gap: 6 }}>
                  {(['views', 'clicks', 'ctr'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setSortKey(k)}
                      style={{
                        padding: '4px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600,
                        background: sortKey === k ? '#FCE7F3' : '#F5F6F8',
                        color: sortKey === k ? '#9D174D' : '#475569',
                        border: 'none', cursor: 'pointer',
                      }}
                    >
                      {k === 'ctr' ? 'CTR' : k[0].toUpperCase() + k.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table className="phone-split phone-split-4" style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 6px', fontSize: 13 }}>
                  <thead>
                    <tr style={{ color: '#8A9BA6', textAlign: 'left', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                      <th style={{ padding: '6px 8px' }}>Job</th>
                      <th style={{ padding: '6px 8px', textAlign: 'right' }}>Views</th>
                      <th style={{ padding: '6px 8px', textAlign: 'right' }}>Clicks</th>
                      <th style={{ padding: '6px 8px', textAlign: 'right' }}>CTR</th>
                      <th style={{ padding: '6px 8px' }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedJobs.map((j) => (
                      <tr key={j.id} style={{ background: '#F9FAFB', borderRadius: 10 }}>
                        <td style={{ padding: '10px 12px', fontWeight: 600, color: '#1A2E35' }}>{j.title}</td>
                        <td style={{ padding: '10px 12px', textAlign: 'right' }}>{j.views.toLocaleString()}</td>
                        <td style={{ padding: '10px 12px', textAlign: 'right' }}>{j.clicks.toLocaleString()}</td>
                        <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 600, color: '#9D174D' }}>{j.ctr !== null && `${j.ctr}%`}</td>
                        <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                          <a href={`/jobs/${j.id}`} style={{ color: '#BE185D', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 600 }}>
                            View <ExternalLink size={12} />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {data.jobs && data.jobs.length === 0 && (
            <div style={{ ...card, color: '#8A9BA6', textAlign: 'center' }}>
              <Eye size={20} style={{ display: 'block', margin: '0 auto 8px' }} />
              No job activity yet.
            </div>
          )}
        </>
      )}
    </div>
  );
}
