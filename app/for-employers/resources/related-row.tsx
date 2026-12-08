/**
 * A row link to related reading on the employer resources pages: its title,
 * its line and an arrow circle that turns berry and swings to the diagonal
 * under the pointer (the .rs-row styles in ./resources.css). The hiring
 * guide, the job description guide and each template page end on these.
 * Not a route file.
 */
import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';

export default function RelatedRow({ href, title, children }: { href: string; title: ReactNode; children: ReactNode }) {
  return (
    <Link href={href} className="rs-row">
      <h3 className="rs-row__title">{title}</h3>
      <p className="rs-row__text">{children}</p>
      <span className="rs-row__arrow" aria-hidden="true">
        <ArrowUpRight size={20} strokeWidth={2.4} />
      </span>
    </Link>
  );
}
