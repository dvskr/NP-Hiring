import type { CSSProperties } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { CoverStack } from '@/components/guides/GuideCover';
import { BUNDLES, formatPrice, savingsCents, totalPages, type Bundle } from '@/lib/guides/catalog';

const NP_BUNDLES: readonly Bundle[] = [
  BUNDLES['complete-library'],
  BUNDLES['career-bundle'],
  BUNDLES['practice-owner-bundle'],
].filter(Boolean);

interface GuideBundleShelfProps {
  readonly headingId?: string;
  readonly heading?: string;
  readonly style?: CSSProperties;
}

export default function GuideBundleShelf({
  headingId = 'np-guide-bundles-heading',
  heading = 'Every NP career guide, bundled',
  style,
}: GuideBundleShelfProps) {
  const bestSaving = Math.max(...NP_BUNDLES.map((b) => savingsCents(b)), 0);
  return (
    <aside
      aria-labelledby={headingId}
      style={{
        background: '#FCEBF2',
        border: '1px solid #F7C6DB',
        borderRadius: 24,
        padding: '28px clamp(20px, 4vw, 34px)',
        ...style,
      }}
    >
      <p style={{ margin: '0 0 6px', fontSize: 12, fontWeight: 800, letterSpacing: '0.09em', textTransform: 'uppercase', color: '#8C1047' }}>
        Guide bundles
      </p>
      <h2 id={headingId} style={{ margin: '0 0 8px', fontFamily: 'var(--font-lora), Georgia, serif', fontSize: 'clamp(22px, 3vw, 30px)', color: '#3A1626' }}>
        {heading}
      </h2>
      <p style={{ margin: '0 0 22px', maxWidth: '64ch', fontSize: 15, color: '#6B4254', lineHeight: 1.55 }}>
        Pay data, interview answers, contract scripts, and practice toolkits built for nurse practitioners. Save up to {formatPrice(bestSaving)} vs buying guides individually.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
        {NP_BUNDLES.map((bundle) => {
          const price = formatPrice(bundle.priceCents);
          return (
            <div
              key={bundle.slug}
              style={{
                background: '#FFFFFF',
                borderRadius: 18,
                padding: 20,
                border: bundle.bestValue ? '2px solid #B8185F' : '1px solid #EADBD3',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                  <CoverStack guides={bundle.guides} width={44} />
                  {bundle.bestValue && (
                    <span style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', padding: '4px 10px', borderRadius: 999, background: '#FDECF3', color: '#8C1047' }}>
                      Best value
                    </span>
                  )}
                </div>
                <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 800, color: '#3A1626' }}>{bundle.title}</h3>
                <p style={{ margin: '0 0 8px', fontSize: 13.5, color: '#6B4254', lineHeight: 1.5 }}>{bundle.subtitle}</p>
                <p style={{ margin: 0, fontSize: 12.5, fontWeight: 600, color: '#8C1047' }}>
                  {bundle.guides.length} guides · {totalPages(bundle)} pages · Save {formatPrice(savingsCents(bundle))}
                </p>
              </div>
              <Link
                href={`/guides/${bundle.slug}`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  padding: '10px 16px',
                  borderRadius: 999,
                  background: '#B8185F',
                  color: '#FFFFFF',
                  fontSize: 13.5,
                  fontWeight: 700,
                  textDecoration: 'none',
                }}
              >
                Get bundle · {price} <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
