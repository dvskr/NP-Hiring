import type { ReactNode } from 'react';
import './alerts.css';
import './letter.css';

/** The arch's ground: blush to ask, leaf tint when it is done, apricot when the link cannot be used. */
export type LetterTone = 'blush' | 'leaf' | 'apricot';

interface LetterProps {
  /** One Berry drawing in its frame: BerryIconSvg in a client page, BerryIcon in a server one. */
  art: ReactNode;
  tone: LetterTone;
  /** The page's heading (or, while it loads, its waiting line), drawn beside the arch. */
  heading: ReactNode;
  /** More classes for the card, for a phone hook such as page-card. */
  className?: string;
  /**
   * A route that gets the main column's 64 pixel top padding
   * (components/MainContent.tsx), /email-preferences and /unsubscribe, pulls
   * the band up by it, so the blush starts right under the header.
   */
  pulled?: boolean;
  children?: ReactNode;
}

/**
 * The letter the alert and email pages answer with (Berry Editorial,
 * 2026-12-08): one white card on a blush band, a small true arch (4:5, so
 * 40%) holding the state's drawing beside the heading, then the page's own
 * words and actions. It has no state of its own, so a server page and a
 * client page can both draw it; only these pages do: the alert unsubscribe
 * and confirmed pages, /email-preferences and /unsubscribe.
 */
export default function Letter({ art, tone, heading, className, pulled = false, children }: LetterProps) {
  return (
    <div className={pulled ? 'ja-page jl-band jl-band--pulled' : 'ja-page jl-band'}>
      <article className={className ? `ja-card jl-letter ${className}` : 'ja-card jl-letter'}>
        <div className="jl-head">
          <span className={`jl-arch jl-arch--${tone}`} aria-hidden="true">
            {art}
          </span>
          {heading}
        </div>
        {children}
      </article>
    </div>
  );
}
