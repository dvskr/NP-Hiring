'use client';

/**
 * NP Hiring — Berry Editorial Interactive 7-Screen Job Seeker Folio.
 * Uses NP's own Deep Plum #3A1626 left vertical chapter spine (01..07)
 * paired with a Warm Cream #FFF8F2 folio plate running all 7 interactive screens.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { Lock, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import type { SeekerPlace, SeekerScreenProps } from '@/components/product-demo/seeker/types';
import { NP_SEEKER_CHAPTERS, NP_SEEKER_SAMPLE } from '@/components/product-demo/seeker/sample';
import { ScreenSearch } from '@/components/product-demo/seeker/ScreenSearch';
import { ScreenApply } from '@/components/product-demo/seeker/ScreenApply';
import { ScreenDashboard } from '@/components/product-demo/seeker/ScreenDashboard';
import { ScreenAlerts } from '@/components/product-demo/seeker/ScreenAlerts';
import { ScreenProfile } from '@/components/product-demo/seeker/ScreenProfile';
import { ScreenResume } from '@/components/product-demo/seeker/ScreenResume';
import { ScreenPay } from '@/components/product-demo/seeker/ScreenPay';
import '@/components/product-demo/seeker/seeker-demo.css';
import '@/components/employer/marketing/berry-editorial.css';

const SCREENS: Readonly<Record<SeekerPlace, (props: SeekerScreenProps) => React.ReactNode>> = {
  search: ScreenSearch,
  apply: ScreenApply,
  dashboard: ScreenDashboard,
  alerts: ScreenAlerts,
  profile: ScreenProfile,
  resume: ScreenResume,
  pay: ScreenPay,
};

const BERRY_SEEKER_VARS = {
  '--sd-accent': '#8F235D',
  '--sd-accent-ink': '#FFFFFF',
  '--sd-accent-soft': '#FCECF4',
  '--sd-accent-tint': '#6D1846',
  '--sd-ink': '#3A1626',
  '--sd-muted': '#6B4655',
  '--sd-bg': '#FFF8F2',
  '--sd-surface': '#FFFFFF',
  '--sd-subtle': '#FBEFE7',
  '--sd-border': 'rgba(58, 22, 38, 0.13)',
  '--sd-font-display': 'var(--font-lora), Georgia, serif',
} as React.CSSProperties;

export function BerrySeekerDemo({ host }: { host: string }) {
  const [active, setActive] = useState<SeekerPlace>('search');
  const [playing, setPlaying] = useState(true);
  const [paths, setPaths] = useState<Readonly<Partial<Record<SeekerPlace, string>>>>({});
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const chapterIdx = Math.max(0, NP_SEEKER_CHAPTERS.findIndex((c) => c.id === active));
  const chapter = NP_SEEKER_CHAPTERS[chapterIdx];
  const displayPath = paths[active] ?? chapter.path;

  useEffect(() => {
    if (!playing) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => {
      setActive((prev) => {
        const i = NP_SEEKER_CHAPTERS.findIndex((c) => c.id === prev);
        return NP_SEEKER_CHAPTERS[(i + 1) % NP_SEEKER_CHAPTERS.length].id;
      });
    }, 8000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [playing]);

  const onSelect = useCallback((id: SeekerPlace) => {
    setPlaying(false);
    setActive(id);
  }, []);

  const onStep = useCallback((delta: number) => {
    setPlaying(false);
    setActive((prev) => {
      const i = NP_SEEKER_CHAPTERS.findIndex((c) => c.id === prev);
      return NP_SEEKER_CHAPTERS[(i + delta + NP_SEEKER_CHAPTERS.length) % NP_SEEKER_CHAPTERS.length].id;
    });
  }, []);

  const onPath = useCallback(
    (path: string | null) => {
      setPaths((was) => {
        if ((was[active] ?? null) === path) return was;
        const next = { ...was };
        if (path) next[active] = path;
        else delete next[active];
        return next;
      });
    },
    [active],
  );

  const Screen = SCREENS[active];
  const screenProps: SeekerScreenProps = useMemo(
    () => ({
      sample: NP_SEEKER_SAMPLE,
      onGo: (next: SeekerPlace) => {
        setPlaying(false);
        setActive(next);
      },
      onPath,
    }),
    [onPath],
  );

  return (
    <section aria-labelledby="np-seeker-folio-heading" className="np-ed np-ed-folio-band" data-nosnippet="">
      <div className="np-ed-container-wide">
        <div className="np-ed-folio-top">
          <div>
            <p className="np-ed-eyebrow" style={{ textTransform: 'none', letterSpacing: '0.02em' }}>
              Interactive walkthrough &middot; 7 job seeker views
            </p>
            <h2 id="np-seeker-folio-heading" className="sk-h2" style={{ margin: '6px 0 0', color: '#FFF8F2' }}>
              Inside the Nurse Practitioner workspace
            </h2>
            <p className="np-ed-lede">
              Try job search filters, Easy Apply, application tracking, custom alerts, resume import, and offer benchmarking.
            </p>
          </div>
          <div className="np-ed-folio-controls" role="group" aria-label="Walkthrough controls">
            <button type="button" className="np-ed-ctrl-btn" onClick={() => onStep(-1)} aria-label="Previous view">
              <SkipBack size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="np-ed-ctrl-btn np-ed-ctrl-main"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? 'Pause walkthrough' : 'Play walkthrough'}
            >
              {playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
              <span>{playing ? 'Pause' : 'Play'}</span>
            </button>
            <button type="button" className="np-ed-ctrl-btn" onClick={() => onStep(1)} aria-label="Next view">
              <SkipForward size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="np-ed-folio-grid">
          <div className="np-ed-spine">
            <div className="np-ed-spine-vignette">
              <div className="np-ed-spine-arch" aria-hidden="true">
                <Image src={chapter.art} alt="" width={56} height={56} unoptimized />
              </div>
              <div>
                <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: '#FFDCC6' }}>
                  {String(chapterIdx + 1).padStart(2, '0')} of 07
                </p>
                <p style={{ margin: '4px 0 0', fontFamily: 'var(--npe-serif)', fontSize: 18, lineHeight: 1.2, color: '#FFF8F2' }}>
                  {chapter.headline}
                </p>
              </div>
            </div>

            <div role="tablist" aria-label="Job seeker workspace views" aria-orientation="vertical" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {NP_SEEKER_CHAPTERS.map((item, idx) => {
                const selected = item.id === active;
                return (
                  <button
                    key={item.id}
                    id={`sdemo-tab-${item.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    className="np-ed-chapter"
                    onClick={() => onSelect(item.id)}
                  >
                    <span className="np-ed-chapter-row">
                      <span className="np-ed-chapter-num">{String(idx + 1).padStart(2, '0')}</span>
                      <span className="np-ed-chapter-title">{item.label}</span>
                    </span>
                    {selected ? <p className="np-ed-chapter-desc">{item.caption}</p> : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="np-ed-plate">
            <div className="np-ed-plate-bar">
              <div>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#3A1626' }}>
                  {NP_SEEKER_SAMPLE.persona.firstName} {NP_SEEKER_SAMPLE.persona.lastName}, {NP_SEEKER_SAMPLE.persona.credentials}
                </p>
                <p style={{ margin: 0, fontSize: 12, color: '#6B4655' }}>
                  {NP_SEEKER_SAMPLE.persona.headline}
                </p>
              </div>

              <div className="np-ed-plate-route">
                <Lock size={12} aria-hidden="true" />
                <span>
                  {host}
                  <strong style={{ color: '#3A1626' }}>{displayPath}</strong>
                </span>
                <span className="np-ed-plate-pill">Interactive sample</span>
              </div>
            </div>

            <div className="np-ed-plate-screen sd-root" style={BERRY_SEEKER_VARS} onClick={() => setPlaying(false)}>
              <Screen {...screenProps} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
