'use client';

import Link from 'next/link';
import Image from 'next/image';
import { brand } from '@/config/brand';

interface AuthLayoutProps {
  children: React.ReactNode;
  illustration?: string;
  testimonial?: { quote: string; name: string; title: string } | null;
}

export default function AuthLayout({ children, illustration, testimonial }: AuthLayoutProps) {
  const isSignupArt = Boolean(illustration && illustration.includes('signup'));
  const formBg = '#FAF3F0';
  const panelBg = isSignupArt
    ? 'linear-gradient(155deg, #E8C5BC 0%, #F2DDD3 52%, #F8F0E2 100%)'
    : 'linear-gradient(160deg, #E6C4BC 0%, #EFE0D6 52%, #EDE4D5 100%)';

  return (
    <div style={{ minHeight: '100vh', display: 'flex', background: formBg }}>

      {/* ═══ LEFT — Form Side ═══ */}
      <div style={{
        width: '100%',
        maxWidth: '100%',
        display: 'flex',
        flexDirection: 'column',
        padding: '28px 28px 20px',
        minHeight: '100vh',
        overflowY: 'auto',
        background: formBg,
      }}
        className="lg:!w-[50%] lg:!max-w-[50%]"
      >
        {/* Form area — vertically centered */}
        <div style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          maxWidth: '460px',
          width: '100%',
          margin: '0 auto',
        }}>
          {/* Logo: sized to match the 1024x1024 mark's 25% side padding with clean gap */}
          <Link
            href="/"
            style={{
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              textDecoration: 'none', marginBottom: '12px', alignSelf: 'center',
            }}
          >
            <Image
              src="/logo.png"
              alt={brand.name}
              width={76}
              height={76}
              sizes="152px"
              priority
              quality={90}
              style={{ width: 76, height: 76, objectFit: 'contain', flexShrink: 0 }}
            />
            <span
              className="font-heading"
              style={{
                fontSize: 'clamp(24px, 5vw, 28px)',
                fontWeight: 700,
                color: '#1F2937',
                letterSpacing: '-0.02em',
                whiteSpace: 'nowrap',
                lineHeight: 1.1,
                marginLeft: '-6px',
              }}
            >
              {brand.name}
            </span>
          </Link>

          {children}
        </div>

        {/* Footer */}
        <p style={{
          fontSize: '11px', color: '#5A6B76',
          marginTop: '20px', lineHeight: 1.6, textAlign: 'center',
        }}>
          By continuing, you agree to our{' '}
          <Link href="/terms" style={{ color: '#BE185D', textDecoration: 'underline' }}>Terms</Link>
          {' '}and{' '}
          <Link href="/privacy" style={{ color: '#BE185D', textDecoration: 'underline' }}>Privacy Policy</Link>.
        </p>
      </div>

      {/* ═══ RIGHT — Social Proof (hidden mobile) ═══ */}
      <div
        className="hidden lg:flex"
        style={{
          width: '50%',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          position: 'relative',
          background: panelBg,
          borderLeft: '1px solid rgba(255,255,255,0.6)',
          padding: '48px',
          overflow: 'hidden',
        }}
      >
        {illustration && (
          <div style={{
            width: '100%', maxWidth: '440px', borderRadius: '20px',
            overflow: 'hidden', border: '1px solid rgba(255,255,255,0.65)',
            boxShadow: '0 10px 32px rgba(61, 42, 46, 0.09)',
          }}>
            <Image src={illustration} alt="" width={440} sizes="(max-width: 1023px) 1px, 880px" height={330}
              style={{ width: '100%', height: 'auto', display: 'block' }} priority quality={90} />
          </div>
        )}

        {testimonial && (
          <div style={{
            background: 'rgba(255,255,255,0.6)', borderRadius: '16px',
            border: '1px solid rgba(255,255,255,0.5)',
            maxWidth: '420px', marginTop: '24px', padding: '20px 24px',
          }}>
            <p style={{
              fontSize: '15px', fontWeight: 500, color: '#2A4A5A',
              lineHeight: 1.65, fontStyle: 'italic',
              fontFamily: 'var(--font-lora), Georgia, serif', margin: '0 0 12px',
            }}>
              {testimonial.quote}
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{
                width: '34px', height: '34px', borderRadius: '10px',
                background: 'linear-gradient(145deg, #BE185D, #9D174D)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '13px', fontWeight: 700, color: '#fff', flexShrink: 0,
              }}>
                {testimonial.name.charAt(0)}
              </div>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#1A2E35' }}>{testimonial.name}</div>
                <div style={{ fontSize: '11px', color: '#6B7F8A' }}>{testimonial.title}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
