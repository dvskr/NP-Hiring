'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, Download, ExternalLink, Plus, CheckCircle2 } from 'lucide-react';
import {
  DeskBody,
  DeskEmpty,
  DeskRing,
  DeskSheet,
  DeskStage,
} from '@/components/employer/desk/EmployerDeskKit';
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

function nextStepHint(j: JobSummary): string {
  if (j.views === 0) return 'Share your job link or check live status';
  if (j.clicks === 0) return 'Add clear pay & setting to lift clicks';
  if (j.ctr !== null && j.ctr >= 5) return 'Strong click rate. Review your applicants';
  return 'Refresh title or add screening questions';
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

export default function EmployerAnalyticsClient() {
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [days, setDays] = useState(30);
  const [sortKey, setSortKey] = useState<'views' | 'clicks' | 'ctr'>('views');

  useEffect(() => {
    let cancelled = false;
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
    <>
      <DeskStage
        wide
        eyebrow="Employer Analytics"
        title="Job Analytics"
        lede="Track posting views, apply clicks, and clear next steps for every role."
        artSrc="/illustrations/analytics/analytics-band.webp"
        backHref="/employer/dashboard"
        actions={
          <>
            <select
              aria-label="Analytics timeframe"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="dk-btn dk-btn-secondary"
              style={{ paddingRight: 28 }}
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </select>
            <button
              type="button"
              onClick={exportCsv}
              disabled={!data?.jobs?.length}
              className="dk-btn dk-btn-primary"
              style={{ opacity: data?.jobs?.length ? 1 : 0.55 }}
            >
              <Download size={15} aria-hidden />
              <span>Export CSV</span>
            </button>
          </>
        }
        console={
          data && !loading && !error ? (
            <>
              <DeskRing value={data.summary.totalViews} max={0} label="Total views" tone="primary" />
              <DeskRing value={data.summary.totalClicks} max={0} label="Apply clicks" tone="leaf" />
              {data.summary.ctr !== null && (
                <DeskRing value={Math.round(data.summary.ctr)} max={100} label="Click rate (%)" tone="warm" />
              )}
            </>
          ) : undefined
        }
      />

      <DeskBody wide>
        {loading && (
          <DeskSheet>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '32px 0', color: 'var(--dk-muted)' }}>
              <Loader2 className="animate-spin" size={20} />
              <span>Loading analytics…</span>
            </div>
          </DeskSheet>
        )}

        {error && (
          <DeskSheet>
            <p style={{ margin: 0, color: '#B91C1C', fontWeight: 600 }}>Failed to load analytics: {error}</p>
          </DeskSheet>
        )}

        {!loading && !error && data && (
          <>
            <p style={{ fontSize: 12.5, color: 'var(--dk-muted)', margin: '0 0 14px', lineHeight: 1.5 }}>
              {employerViewsNote()}
            </p>

            {data.upgradeHint && (
              <DeskSheet>
                <div style={{ background: 'var(--dk-apricot-tint)', border: '1px solid var(--dk-apricot-line)', borderRadius: 14, padding: '12px 16px', color: 'var(--dk-apricot-ink)', fontSize: 14, fontWeight: 600 }}>
                  {data.upgradeHint}
                </div>
              </DeskSheet>
            )}

            {data.jobs && data.jobs.length > 0 ? (
              <DeskSheet>
                <div className="phone-wrap" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 10, flexWrap: 'wrap' }}>
                  <div>
                    <h2 style={{ fontFamily: 'var(--dk-font-heading)', fontSize: 19, fontWeight: 700, color: 'var(--dk-ink)', margin: 0 }}>
                      Per-job breakdown
                    </h2>
                    <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--dk-muted)' }}>
                      Showing last {days} days across {data.jobs.length} {data.jobs.length === 1 ? 'posting' : 'postings'}
                    </p>
                  </div>
                  <div style={{ display: 'inline-flex', gap: 6 }}>
                    {(['views', 'clicks', 'ctr'] as const).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setSortKey(k)}
                        className="dk-btn dk-btn-secondary"
                        style={{
                          padding: '6px 12px',
                          fontSize: 12.5,
                          background: sortKey === k ? 'var(--dk-blush-tint)' : 'var(--dk-paper)',
                          borderColor: sortKey === k ? 'var(--dk-blush-line)' : 'var(--dk-line-strong)',
                          color: sortKey === k ? 'var(--dk-band-eyebrow)' : 'var(--dk-ink-soft)',
                        }}
                      >
                        {k === 'ctr' ? 'CTR' : k[0].toUpperCase() + k.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table className="phone-split phone-split-4" style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 8px', fontSize: 13.5 }}>
                    <thead>
                      <tr style={{ color: 'var(--dk-muted)', textAlign: 'left', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.6 }}>
                        <th style={{ padding: '6px 10px' }}>Job</th>
                        <th style={{ padding: '6px 10px', textAlign: 'right' }}>Views</th>
                        <th style={{ padding: '6px 10px', textAlign: 'right' }}>Clicks</th>
                        <th style={{ padding: '6px 10px', textAlign: 'right' }}>CTR</th>
                        <th style={{ padding: '6px 10px' }}>Next step</th>
                        <th style={{ padding: '6px 10px', textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedJobs.map((j) => (
                        <tr key={j.id} style={{ background: 'var(--dk-paper-soft)' }}>
                          <td style={{ padding: '12px', fontWeight: 700, color: 'var(--dk-ink)', borderRadius: '12px 0 0 12px' }}>{j.title}</td>
                          <td style={{ padding: '12px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{j.views.toLocaleString()}</td>
                          <td style={{ padding: '12px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{j.clicks.toLocaleString()}</td>
                          <td style={{ padding: '12px', textAlign: 'right', fontWeight: 700, color: 'var(--dk-action)', fontVariantNumeric: 'tabular-nums' }}>{j.ctr !== null && `${j.ctr}%`}</td>
                          <td style={{ padding: '12px', fontSize: 12.5, color: 'var(--dk-ink-soft)' }}>{nextStepHint(j)}</td>
                          <td style={{ padding: '12px', textAlign: 'right', borderRadius: '0 12px 12px 0', whiteSpace: 'nowrap' }}>
                            <Link href={`/employer/jobs/${j.id}`} style={{ color: 'var(--dk-leaf)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12.5, fontWeight: 700, marginRight: 12 }}>
                              <CheckCircle2 size={13} /> Checklist
                            </Link>
                            <a href={`/jobs/${j.id}`} style={{ color: 'var(--dk-action)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12.5, fontWeight: 700 }}>
                              View <ExternalLink size={12} />
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </DeskSheet>
            ) : (
              <DeskEmpty
                artSrc="/illustrations/analytics/no-posts.webp"
                title="No job activity yet"
                description="Once you publish your first role, views, apply clicks, and per-post guidance appear right here."
                action={
                  <Link href="/post-job" className="dk-btn dk-btn-primary">
                    <Plus size={15} aria-hidden />
                    <span>Post a Job</span>
                  </Link>
                }
              />
            )}
          </>
        )}
      </DeskBody>
    </>
  );
}
