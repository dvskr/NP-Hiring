'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { trackPostJobFormOpen } from '@/lib/analytics';

export default function PostJobLink({
  href = '/post-job',
  placement = 'employer_cta',
  className,
  children,
}: {
  href?: string;
  placement?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={className}
      onClick={() => {
        try { trackPostJobFormOpen(false); } catch { /* analytics best-effort */ }
      }}
    >
      {children}
    </Link>
  );
}
