'use client';

/**
 * NP Hiring — Blush #FBE3EC Editorial Placement Folio ("Where your post appears").
 * Replaces the inherited 5-spoke hub-and-spoke SVG diagram with NP's signature
 * ranked editorial index (01..05) paired with an oversized Cream gallery plate.
 */
import { useEffect, useState } from 'react';
import { MapPin, Pause, Play, Zap } from 'lucide-react';
import { ClayIcon, type EmployerIconName } from './ClayIcon';
import { WHERE_EYEBROW, WHERE_HEADING, WHERE_ITEMS, whereLede, type WhereItemId } from './copy';
import { SAMPLE_LABEL, SAMPLE_POST } from './samples';
import { placeScreen } from './where-screens';
import './where-screens.css';
import './berry-editorial.css';

const CLAY: Record<WhereItemId, EmployerIconName> = {
  order: 'first-in-order',
  featured: 'featured-grid',
  alerts: 'alert-email',
  closed: 'closed-job-signpost',
  search: 'job-search',
};

export function BerryWhereEditorial() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setActiveIdx((i) => (i + 1) % WHERE_ITEMS.length), 4200);
    return () => clearInterval(t);
  }, [playing]);

  const active = WHERE_ITEMS[activeIdx];

  return (
    <section id="where-your-post-appears" aria-labelledby="where-your-post-appears-heading" className="np-ed np-ed-blush-band">
      <div className="np-ed-container">
        <p className="np-ed-eyebrow">{WHERE_EYEBROW}</p>
        <h2 id="where-your-post-appears-heading" className="np-ed-h2">
          {WHERE_HEADING}
        </h2>
        <p className="np-ed-lede">{whereLede()}</p>

        <div className="np-ed-where-grid">
          <ol className="np-ed-where-list" role="tablist" aria-label="Where your job post appears">
            {WHERE_ITEMS.map((item, idx) => {
              const selected = idx === activeIdx;
              return (
                <li key={item.id} className="np-ed-where-row">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    className="np-ed-where-btn"
                    onClick={() => {
                      setPlaying(false);
                      setActiveIdx(idx);
                    }}
                  >
                    <span className="np-ed-where-num">{String(idx + 1).padStart(2, '0')}</span>
                    <span className="np-ed-medallion" style={{ width: 52, height: 56, flex: 'none' }} aria-hidden="true">
                      <ClayIcon name={CLAY[item.id]} size={40} />
                    </span>
                    <p className="np-ed-where-text">
                      <strong>{item.lead}</strong>
                      {item.text.slice(item.lead.length)}
                    </p>
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="np-ed-gallery-plate emk">
            <div className="np-ed-gallery-header">
              <div>
                <p style={{ margin: 0, fontSize: 11.5, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#9C134F' }}>
                  Placement {String(activeIdx + 1).padStart(2, '0')} of 05
                </p>
                <p style={{ margin: '4px 0 0', fontFamily: 'var(--npe-serif)', fontSize: 22, color: '#3A1626' }}>
                  {active.lead}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="np-ed-btn np-ed-btn-outline"
                style={{ minHeight: 38, padding: '0 16px', fontSize: 13 }}
                aria-label={playing ? 'Pause placement preview' : 'Play placement preview'}
              >
                {playing ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
                <span>{playing ? 'Pause' : 'Autoplay'}</span>
              </button>
            </div>

            <div className="np-ed-gallery-stage" aria-hidden="true">
              <div style={{ width: '100%', maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 18 }}>
                <span className="emk-mini" data-screen={active.id} style={{ width: '100%' }}>
                  {placeScreen(active.id)}
                </span>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 16,
                    padding: '14px 16px',
                    borderRadius: 18,
                    background: '#FFFFFF',
                    border: '1px solid #EADBD3',
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#9C134F' }}>
                        Your post &middot; {SAMPLE_LABEL}
                      </span>
                      <span style={{ padding: '2px 8px', borderRadius: 999, background: '#FBE3EC', color: '#9C134F', fontSize: 11, fontWeight: 700 }}>
                        Featured
                      </span>
                    </div>
                    <p style={{ margin: 0, fontFamily: 'var(--npe-serif)', fontSize: 16, color: '#3A1626' }}>
                      {SAMPLE_POST.title}
                    </p>
                    <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#6B4655', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span>{SAMPLE_POST.employer}</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <MapPin size={11} /> {SAMPLE_POST.place}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#23704E', fontWeight: 700 }}>
                        <Zap size={11} /> Easy Apply
                      </span>
                    </p>
                  </div>
                  <span className="np-ed-medallion" style={{ width: 58, height: 64, flex: 'none' }}>
                    <ClayIcon name={CLAY[active.id]} size={46} />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
