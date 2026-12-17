'use client';

import { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';

export const STRIP_PAUSED_KEY = 'np_hiring:home-strip-paused';

export function readStripPaused(): boolean {
  try {
    return window.sessionStorage.getItem(STRIP_PAUSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function keepStripPaused(stopped: boolean): void {
  try {
    if (stopped) window.sessionStorage.setItem(STRIP_PAUSED_KEY, '1');
    else window.sessionStorage.removeItem(STRIP_PAUSED_KEY);
  } catch {
    // Private-mode storage fallback
  }
}

interface StripPauseKeyProps {
  readonly controls: string;
  readonly paused?: boolean;
  readonly onToggle?: (nextPaused: boolean) => void;
}

export default function StripPauseKey({ controls, paused: controlledPaused, onToggle }: StripPauseKeyProps) {
  const [internalPaused, setInternalPaused] = useState(false);

  useEffect(() => {
    if (controlledPaused !== undefined) return;
    if (readStripPaused()) setInternalPaused(true);
  }, [controlledPaused]);

  const paused = controlledPaused ?? internalPaused;

  const toggle = () => {
    const next = !paused;
    keepStripPaused(next);
    if (onToggle) onToggle(next);
    else setInternalPaused(next);
  };

  return (
    <button
      type="button"
      className="eds-pause"
      aria-pressed={paused}
      aria-label={paused ? 'Resume the moving employer list' : 'Pause the moving employer list'}
      aria-controls={controls}
      onClick={toggle}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 36,
        height: 36,
        borderRadius: 999,
        border: '1px solid #F7C6DB',
        background: '#FFFFFF',
        color: '#3A1626',
        cursor: 'pointer',
        boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
      }}
    >
      {paused ? <Play size={14} strokeWidth={2.6} aria-hidden="true" /> : <Pause size={14} strokeWidth={2.6} aria-hidden="true" />}
    </button>
  );
}
