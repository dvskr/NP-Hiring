'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { hiddenUntil, isLineHidden, lineStorageKey, type ReviewLineId } from '@/lib/reviews/line-copy';

const CHANGED = 'np_hiring:review-line-changed';
const hiddenThisVisit = new Set<ReviewLineId>();

function subscribe(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

function stored(line: ReviewLineId): string | null {
  try {
    return window.localStorage.getItem(lineStorageKey(line));
  } catch {
    return null;
  }
}

export function useReviewLine(line: ReviewLineId): { shown: boolean; hide: () => void } {
  const hidden = useSyncExternalStore(
    subscribe,
    () => hiddenThisVisit.has(line) || isLineHidden(stored(line), new Date()),
    () => true,
  );
  const hide = useCallback(() => {
    hiddenThisVisit.add(line);
    try {
      window.localStorage.setItem(lineStorageKey(line), hiddenUntil(new Date()).toISOString());
    } catch {
      // Storage refused: hidden for this visit only.
    }
    window.dispatchEvent(new Event(CHANGED));
  }, [line]);
  return { shown: !hidden, hide };
}
