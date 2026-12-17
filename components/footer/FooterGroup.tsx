'use client';

import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

export default function FooterGroup({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex md:hidden items-center justify-between w-full py-2 text-left font-semibold text-sm"
        style={{ background: 'transparent', border: 0, color: 'inherit', cursor: 'pointer' }}
      >
        <span>{title}</span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          style={{ transform: open ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease' }}
        />
      </button>
      <div className={open ? 'block md:block' : 'hidden md:block'}>
        {children}
      </div>
    </div>
  );
}
