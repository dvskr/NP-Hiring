import type { CSSProperties } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { config } from '@/lib/config';

interface HireByStateBlockProps {
  readonly stateName?: string;
  readonly headingId?: string;
  readonly style?: CSSProperties;
}

export default function HireByStateBlock({
  stateName,
  headingId = 'np-hire-by-state-heading',
  style,
}: HireByStateBlockProps) {
  const where = stateName ? ` in ${stateName}` : '';
  return (
    <section
      aria-labelledby={headingId}
      style={{
        background: '#FFF4F8',
        border: '1px solid #F7C6DB',
        borderRadius: 22,
        padding: '26px clamp(20px, 4vw, 32px)',
        ...style,
      }}
    >
      <p style={{ margin: '0 0 6px', fontSize: 12, fontWeight: 800, letterSpacing: '0.09em', textTransform: 'uppercase', color: '#8C1047' }}>
        For Hiring Teams
      </p>
      <h2 id={headingId} style={{ margin: '0 0 8px', fontFamily: 'var(--font-lora), Georgia, serif', fontSize: 'clamp(22px, 2.6vw, 28px)', color: '#3A1626' }}>
        Hiring a Nurse Practitioner{where}?
      </h2>
      <p style={{ margin: '0 0 18px', maxWidth: '62ch', fontSize: 15, color: '#6B4254', lineHeight: 1.55 }}>
        Reach actively searching FNPs, AGNPs, ACNPs, and specialty NPs{where}. Every post runs {config.durationDays} days with featured placement and direct talent pool access.
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        <Link
          href="/post-job"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '10px 18px',
            borderRadius: 999,
            background: '#B8185F',
            color: '#FFFFFF',
            fontWeight: 700,
            fontSize: 14,
            textDecoration: 'none',
          }}
        >
          Post an NP Job <ArrowRight size={15} aria-hidden="true" />
        </Link>
        <Link
          href="/for-employers"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '10px 18px',
            borderRadius: 999,
            background: '#FFFFFF',
            color: '#3A1626',
            border: '1px solid #EADBD3',
            fontWeight: 700,
            fontSize: 14,
            textDecoration: 'none',
          }}
        >
          How Employers Hire
        </Link>
        <Link
          href="/tools/salary-benchmark"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '10px 18px',
            borderRadius: 999,
            background: '#FFFFFF',
            color: '#3A1626',
            border: '1px solid #EADBD3',
            fontWeight: 700,
            fontSize: 14,
            textDecoration: 'none',
          }}
        >
          Grade a Pay Range
        </Link>
      </div>
    </section>
  );
}
