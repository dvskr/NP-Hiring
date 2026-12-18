'use client';

/**
 * NP Hiring — Vivid Berry #B8185F Interactive 3-Chapter Folio ("After you post").
 * Replaces the inherited lilac vertical coin stage with NP's signature Vivid Berry
 * editorial band + horizontal 3-chapter Cream folio + arched bespoke 3D sculpture.
 */
import { useEffect, useState } from 'react';
import Image from 'next/image';
import { afterScene } from './after-scenes';
import { AFTER_EYEBROW, AFTER_HEADING, AFTER_LEDE, afterYouPostSteps, type AfterStepId } from './copy';
import './after-scenes.css';
import './after-scenes-motion.css';
import './berry-editorial.css';

const ART: Record<AfterStepId, string> = {
  reach: '/illustrations/employer/after-reach-out.webp',
  share: '/illustrations/employer/after-share.webp',
  review: '/illustrations/employer/after-review.webp',
};

export function BerryAfterEditorial() {
  const steps = afterYouPostSteps();
  const [activeIdx, setActiveIdx] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setActiveIdx((i) => (i + 1) % steps.length), 5000);
    return () => clearInterval(t);
  }, [playing, steps.length]);

  const active = steps[activeIdx];

  return (
    <section id="after-you-post" aria-labelledby="after-you-post-heading" className="np-ed np-ed-berry-band">
      <div className="np-ed-container">
        <p className="np-ed-eyebrow">{AFTER_EYEBROW}</p>
        <h2 id="after-you-post-heading" className="np-ed-h2">
          {AFTER_HEADING}
        </h2>
        <p className="np-ed-lede">{AFTER_LEDE}</p>

        <div className="np-ed-after-folio emk">
          <div className="np-ed-after-tabs" role="tablist" aria-label="What you can do after posting">
            {steps.map((step, idx) => {
              const selected = idx === activeIdx;
              return (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className="np-ed-after-tab"
                  onClick={() => {
                    setPlaying(false);
                    setActiveIdx(idx);
                  }}
                >
                  <span style={{ fontFamily: 'var(--npe-serif)', fontSize: 19, color: selected ? '#B8185F' : '#6B4655' }}>
                    {String(idx + 1).padStart(2, '0')} · {step.lead}
                  </span>
                  <span style={{ fontSize: 13.5, lineHeight: 1.48, color: '#4E3440' }}>{step.text}</span>
                </button>
              );
            })}
          </div>

          <div className="np-ed-after-stage" data-act={active.id} data-on="">
            <div className="emk-act-scene" data-scene={active.id} data-on="" style={{ position: 'relative', inset: 'auto', opacity: 1, transform: 'none' }} aria-hidden="true">
              {afterScene(active.id)}
            </div>
            <div className="np-ed-after-art-arch" aria-hidden="true">
              <Image src={ART[active.id]} alt="" width={210} height={210} unoptimized style={{ width: '82%', height: 'auto', objectFit: 'contain' }} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
