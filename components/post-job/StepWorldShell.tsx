'use client';

import Image from 'next/image';
import type { ReactNode } from 'react';
import '@/components/employer/marketing/berry-editorial.css';

const STEP_ART: Readonly<Record<number, string>> = {
  1: '/illustrations/post-job/step-role.webp',
  2: '/illustrations/post-job/step-pay.webp',
  3: '/illustrations/post-job/step-description.webp',
  4: '/illustrations/post-job/step-review.webp',
  5: '/illustrations/post-job/step-review.webp',
};

export function StepWorldShell({
  step,
  title,
  lede,
  children,
}: {
  step: number;
  title: string;
  lede?: string;
  children: ReactNode;
}) {
  const art = STEP_ART[step] ?? STEP_ART[1];
  return (
    <div
      className="np-ed"
      style={{
        borderRadius: 28,
        background: '#FFFFFF',
        border: '1px solid #EADBD3',
        boxShadow: '0 22px 48px -28px rgba(58, 22, 38, 0.14)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          padding: '16px 24px',
          background: '#FFF8F2',
          borderBottom: '1px solid #EADBD3',
        }}
      >
        <div>
          <p className="np-ed-eyebrow" style={{ marginBottom: 4, fontSize: 11.5 }}>
            Step {String(step).padStart(2, '0')} of 05
          </p>
          <h2
            style={{
              margin: 0,
              fontFamily: 'var(--npe-serif)',
              fontWeight: 400,
              fontSize: 'clamp(20px, 1.8vw, 24px)',
              lineHeight: 1.15,
              color: '#3A1626',
            }}
          >
            {title}
          </h2>
          {lede ? (
            <p style={{ margin: '4px 0 0', fontSize: 13.5, lineHeight: 1.45, color: '#4E3440' }}>
              {lede}
            </p>
          ) : null}
        </div>

        <span
          className="np-ed-medallion"
          style={{ width: 52, height: 58, flex: 'none' }}
          aria-hidden="true"
        >
          <Image
            src={art}
            alt=""
            width={40}
            height={40}
            unoptimized
            style={{ width: 40, height: 40, objectFit: 'contain' }}
          />
        </span>
      </div>

      <div style={{ padding: '22px 24px' }}>{children}</div>
    </div>
  );
}
