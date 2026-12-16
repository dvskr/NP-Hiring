'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Users } from 'lucide-react';
import { PersonAvatar } from '@/components/avatars/PersonAvatar';
import { tokenTone } from '@/lib/avatars/catalog';
import { brand } from '@/config/brand';

interface PreviewCandidate {
    id: string;
    displayName: string;
    headline: string;
    yearsExperience: number | null;
    preferredWorkMode: string | null;
    states: string[];
    specialties: string[];
}

export function TalentPoolPreviewStrip() {
    const [data, setData] = useState<{ total: number; candidates: PreviewCandidate[] } | null>(null);

    useEffect(() => {
        let cancelled = false;
        fetch('/api/employer/talent-preview')
            .then((r) => (r.ok ? r.json() : null))
            .then((json) => {
                if (!cancelled && json && Array.isArray(json.candidates)) {
                    setData(json);
                }
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, []);

    if (!data || data.candidates.length === 0) return null;

    return (
        <section className="dk-sheet" style={{ marginBottom: 24 }} aria-label={`${brand.niche.short} Talent Pool preview`}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span
                        style={{
                            width: 38,
                            height: 38,
                            borderRadius: 12,
                            background: 'var(--dk-blush-tint)',
                            border: '1px solid var(--dk-blush-line)',
                            color: 'var(--dk-band-eyebrow)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Users size={19} aria-hidden />
                    </span>
                    <div>
                        <h2 style={{ margin: 0, fontFamily: 'var(--dk-font-heading)', fontSize: 19, fontWeight: 700, color: 'var(--dk-ink)' }}>
                            {brand.niche.short} Talent Pool
                        </h2>
                        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--dk-ink-soft)' }}>
                            {data.total > 0 ? `${data.total.toLocaleString('en-US')} opted-in clinicians open to outreach` : 'Opted-in clinicians open to outreach'}
                        </p>
                    </div>
                </div>
                <Link href="/employer/candidates" className="dk-btn dk-btn-secondary">
                    <span>Browse Talent Pool</span>
                    <ArrowRight size={15} aria-hidden />
                </Link>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
                {data.candidates.map((c) => (
                    <Link
                        key={c.id}
                        href={`/employer/candidates/${encodeURIComponent(c.id)}`}
                        data-tone={String(tokenTone(c.id))}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 12,
                            padding: '12px 14px',
                            borderRadius: 18,
                            background: 'var(--tok-bg, var(--dk-paper-soft))',
                            border: '1px solid var(--tok-border, var(--dk-line))',
                            textDecoration: 'none',
                            color: 'var(--dk-ink)',
                            transition: 'transform 140ms ease',
                        }}
                    >
                        <PersonAvatar seed={c.id} size="sm" />
                        <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: 14, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {c.displayName}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--dk-ink-soft)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {c.states.length > 0 ? c.states.join(', ') : c.headline}
                                {c.yearsExperience ? ` · ${c.yearsExperience}y` : ''}
                            </div>
                        </div>
                    </Link>
                ))}
            </div>
        </section>
    );
}
