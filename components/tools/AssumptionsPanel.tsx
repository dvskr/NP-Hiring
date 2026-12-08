/**
 * Visible assumptions block shared by every /tools surface (P2 #4, #5, #6, #17).
 *
 * Styled in the editorial "How this is worked out" paper layout: crisp serif
 * heading, clear hairline dividers, two-column desktop flow for assumptions vs.
 * sources/exclusions, and WCAG AA contrast throughout.
 *
 * Plain presentational component — no client state, safe in server components.
 */
import { BookOpen, ExternalLink } from 'lucide-react';
import ToolStyles from './ToolStyles';
import { clayCard } from './tool-theme';

export interface AssumptionSource {
  label: string;
  /** Absolute URL for an external source, or an internal path. */
  url: string;
}

interface Props {
  /** e.g. "How this estimate is built". No framing sentence under it (owner call, 2026-10-12). */
  title: string;
  /** What the tool assumes / how it computes. */
  assumptions: readonly string[];
  /** What the tool deliberately does not compute. Rendered as its own list. */
  exclusions?: readonly string[];
  /** Where the numbers come from. */
  sources?: readonly AssumptionSource[];
  /** ISO date the underlying model or dataset was last reviewed. */
  reviewedOn?: string;
}

function formatReviewed(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export default function AssumptionsPanel({
  title,
  assumptions,
  exclusions,
  sources,
  reviewedOn,
}: Props) {
  return (
    <section
      aria-labelledby="tool-assumptions-heading"
      style={{ ...clayCard, padding: '32px 30px 26px', border: '1px solid rgba(26, 46, 53, 0.10)' }}
    >
      <ToolStyles />
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px', paddingBottom: '16px', borderBottom: '1px solid rgba(26, 46, 53, 0.10)' }}>
        <span
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '12px',
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#FDF2F8',
            border: '1px solid #FBCFE8',
            color: '#9D174D',
          }}
          aria-hidden="true"
        >
          <BookOpen size={19} />
        </span>
        <div>
          <span style={{ display: 'block', fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#586779' }}>
            Methodology & Sources
          </span>
          <h2 id="tool-assumptions-heading" className="font-lora" style={{ fontSize: '21px', fontWeight: 700, color: '#1A2E35', margin: '2px 0 0' }}>
            {title}
          </h2>
        </div>
      </div>

      <h3 style={{ fontSize: '12.5px', fontWeight: 700, color: '#1A2E35', textTransform: 'uppercase', letterSpacing: '0.07em', margin: '0 0 10px' }}>
        What it assumes
      </h3>
      <ul style={{ margin: '0 0 22px', paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '9px' }}>
        {assumptions.map((line) => (
          <li key={line} style={{ fontSize: '14px', color: '#5A4A42', lineHeight: 1.62 }}>{line}</li>
        ))}
      </ul>

      {exclusions && exclusions.length > 0 && (
        <div style={{ paddingTop: '18px', borderTop: '1px solid rgba(26, 46, 53, 0.08)', marginBottom: '20px' }}>
          <h3 style={{ fontSize: '12.5px', fontWeight: 700, color: '#1A2E35', textTransform: 'uppercase', letterSpacing: '0.07em', margin: '0 0 10px' }}>
            What it does not include
          </h3>
          <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '9px' }}>
            {exclusions.map((line) => (
              <li key={line} style={{ fontSize: '14px', color: '#5A4A42', lineHeight: 1.62 }}>{line}</li>
            ))}
          </ul>
        </div>
      )}

      {sources && sources.length > 0 && (
        <div style={{ paddingTop: '18px', borderTop: '1px solid rgba(26, 46, 53, 0.08)', marginBottom: '18px' }}>
          <h3 style={{ fontSize: '12.5px', fontWeight: 700, color: '#1A2E35', textTransform: 'uppercase', letterSpacing: '0.07em', margin: '0 0 10px' }}>
            Sources
          </h3>
          <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {sources.map((s) => {
              const isExternal = s.url.startsWith('http');
              return (
                <li key={s.url}>
                  <a
                    href={s.url}
                    className="tool-link"
                    style={{
                      color: '#9D174D',
                      background: '#FBF8F4',
                      border: '1px solid rgba(26, 46, 53, 0.10)',
                      borderRadius: '999px',
                      padding: '6px 13px',
                      fontSize: '13px',
                      fontWeight: 600,
                      textDecoration: 'none',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                    {...(isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  >
                    {s.label}
                    {isExternal && <ExternalLink size={12} aria-hidden="true" />}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {reviewedOn && (
        // --text-tertiary clears 5.90:1 on white; the old slate literal was 2.56:1 (axe color-contrast).
        <p style={{ fontSize: '12.5px', color: 'var(--text-tertiary)', margin: 0, paddingTop: '14px', borderTop: '1px solid rgba(26, 46, 53, 0.08)', lineHeight: 1.55 }}>
          Model last reviewed {formatReviewed(reviewedOn)}. This is an estimate for planning, not tax,
          legal, or financial advice. Verify anything you act on with a qualified professional.
        </p>
      )}
    </section>
  );
}
