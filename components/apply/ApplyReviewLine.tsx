'use client';

import { useEffect, useState } from 'react';
import { useReviewLine } from '@/components/reviews/use-review-line';
import { NOT_NOW, WRITE_A_REVIEW, reviewLineText, type ReviewLineView } from '@/lib/reviews/line-copy';

export function isApplicationLineView(value: unknown): value is ReviewLineView {
  const view = value as Partial<ReviewLineView> | null;
  return Boolean(
    view
    && view.line === 'L2'
    && typeof view.site === 'string'
    && typeof view.href === 'string'
    && view.href.startsWith('/api/reviews/go?'),
  );
}

function useApplicationLine(): ReviewLineView | null {
  const [view, setView] = useState<ReviewLineView | null>(null);
  useEffect(() => {
    let current = true;
    fetch('/api/reviews/line')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { L2?: unknown } | null) => {
        const line = data?.L2;
        if (current && isApplicationLineView(line)) setView(line);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, []);
  return view;
}

const KEY = 'inline-flex items-center justify-center rounded-xl px-4 text-sm font-semibold';

export function ApplicationReviewLine({ view, onHide }: { view: ReviewLineView; onHide: () => void }) {
  return (
    <div
      className="mt-5 rounded-xl p-4 text-center"
      style={{ backgroundColor: '#FDECF3', border: '1px solid #F7C6DB' }}
    >
      <p className="text-sm" style={{ color: '#3A1626' }}>{reviewLineText(view.line, view.site)}</p>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <a
          href={view.href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => window.setTimeout(onHide, 0)}
          className={KEY}
          style={{
            minHeight: 44,
            backgroundColor: '#FFFFFF',
            border: '1.5px solid #B8185F',
            color: '#8C1047',
          }}
        >
          {WRITE_A_REVIEW}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        <button
          type="button"
          onClick={onHide}
          className={`${KEY} hover:underline`}
          style={{ minHeight: 44, color: '#6B4254' }}
        >
          {NOT_NOW}
        </button>
      </div>
    </div>
  );
}

export default function ApplyReviewLine() {
  const view = useApplicationLine();
  const { shown, hide } = useReviewLine('L2');
  return view && shown ? <ApplicationReviewLine view={view} onHide={hide} /> : null;
}
