'use client';

import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { adminFetch } from '@/lib/admin/admin-fetch';
import type { ReviewAdminFigures } from '@/lib/reviews/clicks';

export function ReviewsSection({ days = 30 }: { days?: number }) {
  const [figures, setFigures] = useState<ReviewAdminFigures | null>(null);

  useEffect(() => {
    let active = true;
    void adminFetch<ReviewAdminFigures>(`/api/admin/reviews?days=${days}`).then((res) => {
      if (active && res.ok) setFigures(res.data);
    });
    return () => { active = false; };
  }, [days]);

  if (!figures) return null;

  const setupNote = [
    figures.setup.mainSet ? `${figures.setup.mainSite} link set` : `${figures.setup.mainSite} link not set`,
    figures.setup.trustpilotSet ? 'Trustpilot link set' : 'Trustpilot link not set',
    figures.setup.asksOn ? 'review ask emails are on' : 'review ask emails are off until approved',
  ].join(' · ');

  return (
    <section
      aria-labelledby="admin-reviews-heading"
      style={{
        backgroundColor: '#FAFBF9',
        border: '1px solid #E2E8F0',
        borderRadius: 18,
        padding: 20,
        marginTop: 20,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <Star size={18} style={{ color: '#B8185F' }} aria-hidden="true" />
        <h2 id="admin-reviews-heading" style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#3A1626' }}>
          Reviews (Last {days} days)
        </h2>
      </div>
      <p style={{ margin: '0 0 14px', fontSize: 13, color: '#64748B' }}>{setupNote}</p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
        <div style={{ background: '#FFFFFF', borderRadius: 12, padding: 14, border: '1px solid #E2E8F0' }}>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#B8185F' }}>{figures.totals.asks.toLocaleString()}</div>
          <div style={{ fontSize: 12.5, color: '#64748B', marginTop: 2 }}>Review asks sent</div>
        </div>
        <div style={{ background: '#FFFFFF', borderRadius: 12, padding: 14, border: '1px solid #E2E8F0' }}>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#3A1626' }}>{figures.totals.clicks.toLocaleString()}</div>
          <div style={{ fontSize: 12.5, color: '#64748B', marginTop: 2 }}>Write a review clicks</div>
        </div>
        {figures.platforms.map((row) => (
          <div key={row.platform} style={{ background: '#FFFFFF', borderRadius: 12, padding: 14, border: '1px solid #E2E8F0' }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#3A1626' }}>{row.clicks.toLocaleString()}</div>
            <div style={{ fontSize: 12.5, color: '#64748B', marginTop: 2 }}>{row.name} clicks ({row.asks} asks)</div>
          </div>
        ))}
      </div>
    </section>
  );
}
