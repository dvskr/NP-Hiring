'use client';

/**
 * NP Hiring — Berry Editorial Interactive 7-Screen Employer Folio.
 * None of the inherited demo's browser chrome, dark felt stage or peeking mascot.
 * Uses NP's own Berry Editorial chapter spine (01..07) on Deep Plum #3A1626
 * paired with a warm Cream #FFF8F2 editorial folio canvas running all 7 live screens.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { Lock, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { config } from '@/lib/config';
import { instrumentWords, usageLabels } from '@/lib/employer/dashboard/copy';
import { BRIO_LOOK_ART, type BrioLook } from '@/components/product-demo/brio';
import { EMPLOYER_TOUR, type EmployerPlace } from '@/components/product-demo/employer/tour';
import { MAIN_POST_TITLE, PRACTICE } from '@/components/product-demo/employer/sample';
import type { PayRange } from '@/components/product-demo/employer/posting-flow';
import type { ScreenProps, Usage } from '@/components/product-demo/employer/types';
import { gauge, person } from '@/components/product-demo/employer/desk';
import { PRACTICE_SEED } from '@/components/product-demo/employer/warm-pictures';
import { ScreenPost } from '@/components/product-demo/employer/ScreenPost';
import { ScreenApplicants } from '@/components/product-demo/employer/ScreenApplicants';
import { ScreenTalent } from '@/components/product-demo/employer/ScreenTalent';
import { ScreenMessages } from '@/components/product-demo/employer/ScreenMessages';
import { ScreenAnalytics } from '@/components/product-demo/employer/ScreenAnalytics';
import { ScreenDashboard } from '@/components/product-demo/employer/ScreenDashboard';
import { ScreenSettings } from '@/components/product-demo/employer/ScreenSettings';
import '@/components/product-demo/frame.css';
import '@/components/product-demo/frame-app.css';
import '@/components/product-demo/employer/employer-demo.css';
import '@/components/product-demo/employer/employer-desk.css';
import '@/components/product-demo/employer/employer-post.css';
import '@/components/product-demo/employer/employer-applicants.css';
import '@/components/product-demo/employer/employer-talent.css';
import '@/components/product-demo/employer/employer-messages.css';
import '@/components/product-demo/employer/employer-analytics.css';
import '@/components/product-demo/employer/employer-dashboard.css';
import '@/components/product-demo/employer/employer-settings.css';
import '@/components/employer/marketing/berry-editorial.css';

interface ChapterSpec {
  readonly id: EmployerPlace;
  readonly label: string;
  readonly path: string;
  readonly art: string;
}

const CHAPTERS: readonly ChapterSpec[] = [
  { id: 'post', label: 'Post a Job', path: '/post-job', art: '/illustrations/post-job/step-role.webp' },
  { id: 'applicants', label: 'Applicants', path: '/employer/applicants', art: '/illustrations/employer/after-review.webp' },
  { id: 'talent', label: 'Talent Pool', path: '/employer/candidates', art: '/illustrations/employer/icon-profile-unlock.webp' },
  { id: 'messages', label: 'Messages', path: '/messages', art: '/illustrations/employer/icon-messages.webp' },
  { id: 'analytics', label: 'Analytics', path: '/employer/analytics', art: '/illustrations/employer/icon-analytics.webp' },
  { id: 'dashboard', label: 'Dashboard', path: '/employer/dashboard', art: '/illustrations/employer/desk-hero.webp' },
  { id: 'settings', label: 'Settings', path: '/employer/settings', art: '/illustrations/employer/icon-alert-email.webp' },
];

const SCREENS: Readonly<Record<EmployerPlace, (props: ScreenProps) => React.ReactNode>> = {
  post: ScreenPost,
  applicants: ScreenApplicants,
  talent: ScreenTalent,
  messages: ScreenMessages,
  analytics: ScreenAnalytics,
  dashboard: ScreenDashboard,
  settings: ScreenSettings,
};

export function BerryEditorialDemo({
  host,
  samplePay,
  today,
}: {
  host: string;
  samplePay: PayRange | null;
  today?: string;
}) {
  const [active, setActive] = useState<EmployerPlace>('post');
  const [playing, setPlaying] = useState(true);
  const [look, setLook] = useState<BrioLook>('hello');
  const [usage, setUsage] = useState<Usage>({ unlocks: 0, inmails: 0 });
  const [paths, setPaths] = useState<Readonly<Partial<Record<EmployerPlace, string>>>>({});
  const [now] = useState(() => (today ? new Date(today) : new Date()));
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const chapterIdx = Math.max(0, CHAPTERS.findIndex((c) => c.id === active));
  const chapter = CHAPTERS[chapterIdx];
  const displayPath = paths[active] ?? chapter.path;
  const tourChapter = EMPLOYER_TOUR.chapters.find((c) => c.id === active) ?? EMPLOYER_TOUR.chapters[0];

  useEffect(() => {
    if (!playing) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => {
      setActive((prev) => {
        const i = CHAPTERS.findIndex((c) => c.id === prev);
        return CHAPTERS[(i + 1) % CHAPTERS.length].id;
      });
    }, 7500);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [playing]);

  const onSelect = useCallback((id: EmployerPlace) => {
    setPlaying(false);
    setActive(id);
  }, []);

  const onStep = useCallback((delta: number) => {
    setPlaying(false);
    setActive((prev) => {
      const i = CHAPTERS.findIndex((c) => c.id === prev);
      return CHAPTERS[(i + delta + CHAPTERS.length) % CHAPTERS.length].id;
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
  const screenProps: ScreenProps = useMemo(
    () => ({
      autoplay: playing,
      onPose: (next: BrioLook) => setLook(next),
      onAnnounce: () => {},
      onGo: (tab: EmployerPlace) => {
        setPlaying(false);
        setActive(tab);
      },
      onUsage: setUsage,
      samplePay,
      today: now,
      onPath,
    }),
    [playing, samplePay, now, onPath],
  );

  const labels = usageLabels();
  const leftLine = instrumentWords().left;
  const vignetteSrc = chapter.art || BRIO_LOOK_ART[look] || '/illustrations/employer/desk-hero.webp';

  return (
    <section aria-labelledby="np-folio-heading" className="np-ed np-ed-folio-band" data-nosnippet="">
      <div className="np-ed-container-wide">
        <div className="np-ed-folio-top">
          <div>
            <p className="np-ed-eyebrow">Interactive walkthrough &middot; 7 employer views</p>
            <h2 id="np-folio-heading" className="np-ed-h2">
              Inside the employer workspace
            </h2>
            <p className="np-ed-lede">
              Explore the posting wizard, applicant scoring, talent pool unlocks, messaging, and live analytics before you publish.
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
                <Image src={vignetteSrc} alt="" width={56} height={56} unoptimized />
              </div>
              <div>
                <p style={{ margin: 0, fontSize: 11.5, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#FFDCC6' }}>
                  {String(chapterIdx + 1).padStart(2, '0')} of 07
                </p>
                <p style={{ margin: '4px 0 0', fontFamily: 'var(--npe-serif)', fontSize: 18, lineHeight: 1.2, color: '#FFF8F2' }}>
                  {tourChapter.title}
                </p>
              </div>
            </div>

            <div role="tablist" aria-label="Employer workspace views" aria-orientation="vertical" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {CHAPTERS.map((item, idx) => {
                const selected = item.id === active;
                const copy = EMPLOYER_TOUR.chapters.find((c) => c.id === item.id);
                return (
                  <button
                    key={item.id}
                    id={`edemo-tab-${item.id}`}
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
                    {selected && copy ? <p className="np-ed-chapter-desc">{copy.line}</p> : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="np-ed-plate pdx pdx-emp">
            <div className="np-ed-plate-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {person(PRACTICE_SEED, PRACTICE.avatarKey, 'sm')}
                <div>
                  <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#3A1626' }}>{PRACTICE.name}</p>
                  <p style={{ margin: 0, fontSize: 12, color: '#6B4655' }}>{MAIN_POST_TITLE}</p>
                </div>
              </div>

              <div className="np-ed-plate-route">
                <Lock size={12} aria-hidden="true" />
                <span>
                  {host}
                  <strong style={{ color: '#3A1626' }}>{displayPath}</strong>
                </span>
                <span className="np-ed-plate-pill">Interactive sample</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                {gauge({
                  label: labels.unlocks,
                  used: usage.unlocks,
                  limit: config.limits.candidateUnlocksPerPosting,
                  tone: 'apricot',
                  leftLine,
                  size: 'sm',
                  surface: 'paper',
                })}
                {gauge({
                  label: labels.messages,
                  used: usage.inmails,
                  limit: config.limits.inmailsPerPosting,
                  tone: 'mint',
                  leftLine,
                  size: 'sm',
                  surface: 'paper',
                })}
              </div>
            </div>

            <div className="np-ed-plate-screen" onClick={() => setPlaying(false)}>
              <Screen {...screenProps} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
