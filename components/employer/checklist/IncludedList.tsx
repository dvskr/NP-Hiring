/**
 * "Already working for this post": what runs by itself, each line printed only when its fact is true (the
 * checklist's `included`, unit C1). Since the round of 2026-12-13 it is the same deep teal tray Review shows before
 * payment ("What your post includes", components/post-job/PostIncludes.tsx), now with the post live: each line a
 * clay coin in a compartment, so the employer sees the services already at work on this post. It holds no step and
 * no error.
 */
import { useId } from 'react';
import { includedHeading, type IncludedLine } from '@/lib/employer/post-checklist';
import { InViewOnce } from '@/components/post-job/InViewOnce';
import { liveCopy } from './live-page-copy';
import { INCLUDED_ART } from './station-art';

interface IncludedListProps {
  lines: readonly IncludedLine[];
  className?: string;
}

export function IncludedList({ lines, className }: IncludedListProps) {
  const headingId = useId();
  if (lines.length === 0) return null;
  return (
    <InViewOnce as="section" className={['ec-tray', 'ec-included', className].filter(Boolean).join(' ')} aria-labelledby={headingId}>
      <div className="ec-tray-head">
        <h2 id={headingId} className="ec-tray-title">
          {includedHeading()}
        </h2>
        <p className="ec-tray-sub">{liveCopy.includedSummary(lines.length)}</p>
      </div>
      <ul className="ec-tray-well">
        {lines.map((line) => (
          <li key={line.id} className="ec-tray-item">
            <span className="ec-coin" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={INCLUDED_ART[line.id]} alt="" width={40} height={40} />
            </span>
            <p className="ec-tray-text">{line.text}</p>
          </li>
        ))}
      </ul>
    </InViewOnce>
  );
}
