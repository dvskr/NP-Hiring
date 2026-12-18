'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

interface ToolUsageRow {
    key: string;
    name: string;
    group: string;
    counts: string;
    uses: number | null;
    signedInUses: number | null;
    href: string | null;
}

interface ToolsUsageResponse {
    period: { key: string; label: string };
    rows: ToolUsageRow[];
}

const PERIODS = [
    { key: '1', label: 'Today' },
    { key: '7', label: 'Last 7 days' },
    { key: '30', label: 'Last 30 days' },
    { key: '90', label: 'Last 90 days' },
] as const;

export default function AdminToolsUsagePage() {
    const [period, setPeriod] = useState<'1' | '7' | '30' | '90'>('30');
    const [data, setData] = useState<ToolsUsageResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch(`/api/admin/tools-usage?period=${period}`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            setData(await res.json());
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load tool usage');
        } finally {
            setLoading(false);
        }
    }, [period]);

    useEffect(() => {
        void load();
    }, [load]);

    const rows = data?.rows ?? [];
    const totalUses = rows.reduce((sum, r) => sum + (r.uses ?? 0), 0);
    const groups = Array.from(new Set(rows.map((r) => r.group)));

    return (
        <div style={{ maxWidth: 1120, margin: '0 auto', padding: '28px 16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 24 }}>
                <div>
                    <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, color: '#3A1626' }}>Tools Usage</h1>
                    <p style={{ margin: '4px 0 0', fontSize: 13.5, color: '#6B4655' }}>
                        Live adoption across free calculators, alerts, Easy Apply, and AI assistant connectors.
                    </p>
                </div>
                <div className="adm-wrap" style={{ display: 'flex', gap: 8 }} role="group" aria-label="Period">
                    {PERIODS.map((p) => {
                        const active = period === p.key;
                        return (
                            <button
                                key={p.key}
                                type="button"
                                aria-pressed={active}
                                onClick={() => setPeriod(p.key)}
                                style={{
                                    padding: '8px 14px',
                                    borderRadius: 999,
                                    fontSize: 13,
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    background: active ? '#B8185F' : '#FFFFFF',
                                    color: active ? '#FFFFFF' : '#3A1626',
                                    border: active ? '1px solid #B8185F' : '1px solid rgba(184, 24, 95, 0.22)',
                                }}
                            >
                                {p.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {error ? (
                <p role="alert" style={{ color: '#B91C1C', fontSize: 14, fontWeight: 600 }}>{error}</p>
            ) : null}

            {loading && !data ? (
                <p style={{ color: '#6B4655', fontSize: 14 }}>Loading tool usage figures…</p>
            ) : (
                <>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14, marginBottom: 24 }}>
                        <div style={{ padding: '18px 20px', borderRadius: 16, background: '#FFFFFF', border: '1px solid rgba(184, 24, 95, 0.22)' }}>
                            <div style={{ fontSize: 26, fontWeight: 800, color: '#3A1626' }}>{totalUses.toLocaleString()}</div>
                            <div style={{ fontSize: 12.5, color: '#6B4655' }}>Total recorded uses ({data?.period.label})</div>
                        </div>
                        <div style={{ padding: '18px 20px', borderRadius: 16, background: '#FFFFFF', border: '1px solid rgba(184, 24, 95, 0.22)' }}>
                            <div style={{ fontSize: 26, fontWeight: 800, color: '#3A1626' }}>{rows.length}</div>
                            <div style={{ fontSize: 12.5, color: '#6B4655' }}>Tracked tools and surfaces</div>
                        </div>
                    </div>

                    {groups.map((group) => (
                        <section key={group} style={{ marginBottom: 24, background: '#FFFFFF', borderRadius: 18, border: '1px solid rgba(184, 24, 95, 0.22)', overflow: 'hidden' }}>
                            <div style={{ padding: '14px 20px', background: '#FDEEF4', borderBottom: '1px solid rgba(184, 24, 95, 0.22)', fontWeight: 800, fontSize: 14, color: '#3A1626' }}>
                                {group}
                            </div>
                            <div className="adm-scroll"><table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <thead>
                                    <tr style={{ textAlign: 'left', fontSize: 12, color: '#6B4655', borderBottom: '1px solid rgba(15,23,42,0.06)' }}>
                                        <th style={{ padding: '10px 20px' }}>Tool</th>
                                        <th style={{ padding: '10px 16px' }}>What is counted</th>
                                        <th style={{ padding: '10px 16px', textAlign: 'right' }}>Uses</th>
                                        <th style={{ padding: '10px 20px', textAlign: 'right' }}>Signed in</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.filter((r) => r.group === group).map((row) => (
                                        <tr key={row.key} style={{ borderBottom: '1px solid rgba(15,23,42,0.05)', fontSize: 13.5 }}>
                                            <td className="adm-cell" style={{ padding: '12px 20px', fontWeight: 700, color: '#3A1626' }}>
                                                {row.href ? <Link href={row.href} style={{ color: '#B8185F', textDecoration: 'none' }}>{row.name}</Link> : row.name}
                                            </td>
                                            <td style={{ padding: '12px 16px', color: '#6B4655' }}>{row.counts}</td>
                                            <td style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 700, color: '#3A1626' }}>
                                                {row.uses === null ? 'Could not read' : row.uses.toLocaleString()}
                                            </td>
                                            <td style={{ padding: '12px 20px', textAlign: 'right', color: '#6B4655' }}>
                                                {row.signedInUses === null ? '—' : row.signedInUses.toLocaleString()}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table></div>
                        </section>
                    ))}
                </>
            )}
        </div>
    );
}
