import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { EmployerGuideLink } from '@/lib/blog-employer-guides';

export default function EmployerGuideNext({ links }: { readonly links: readonly EmployerGuideLink[] }) {
  if (links.length === 0) return null;
  return (
    <nav
      aria-label="Next steps for your hire"
      style={{
        marginTop: 22,
        padding: '20px 22px',
        borderRadius: 18,
        background: '#FDECF3',
        border: '1px solid #F7C6DB',
      }}
    >
      <p style={{ margin: '0 0 12px', fontSize: 13, fontWeight: 800, letterSpacing: '0.07em', textTransform: 'uppercase', color: '#8C1047' }}>
        Next steps for your hire
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {links.map((link, i) => (
          <Link
            key={link.href}
            href={link.href}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '9px 15px',
              borderRadius: 999,
              fontSize: 13.5,
              fontWeight: 700,
              textDecoration: 'none',
              background: i === 0 ? '#B8185F' : '#FFFFFF',
              color: i === 0 ? '#FFFFFF' : '#3A1626',
              border: i === 0 ? '1px solid #B8185F' : '1px solid #F7C6DB',
            }}
          >
            {link.label} <ArrowRight size={14} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </nav>
  );
}
