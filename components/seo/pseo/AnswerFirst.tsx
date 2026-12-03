import type { ListingFacts } from '@/lib/pseo/listing-facts';
import { ANSWER_FIRST_REVIEWED, formatReviewedDate, newestListingDate } from '@/lib/pseo/answer-first';
import { CLAY_ACCENT, CLAY_INK, CLAY_MUTED, clayCard } from './clay';

interface AnswerFirstProps {
  /** The 40 to 60 word answer (lib/pseo/answer-first.ts holds the window). */
  answer: string;
  /** Recency of the page's listings, for the data-derived half of the date line. */
  facts: Pick<ListingFacts, 'recency'>;
  /** What the review date covers, e.g. "Role overview reviewed". */
  reviewedLabel?: string;
}

/**
 * The answer-first opening (SEO, AEO and GEO round 2): the direct answer
 * to the page's main query, directly under the hero, with an honest date
 * line. The review date is the editorial literal ANSWER_FIRST_REVIEWED,
 * labelled for the copy it covers; the second date is the newest listing's
 * posted day from the page's own facts, so neither is a render-time claim
 * of freshness (audit B54).
 */
export default function AnswerFirst({ answer, facts, reviewedLabel = 'Copy reviewed' }: AnswerFirstProps) {
  const newest = newestListingDate(facts);
  return (
    <section aria-label="Quick answer" className="pseo-answer-first" style={{ maxWidth: '1440px', margin: '0 auto', padding: '28px 24px 0' }}>
      <div style={{ ...clayCard, maxWidth: '880px', padding: '22px 26px', borderLeft: `4px solid ${CLAY_ACCENT}` }}>
        <p className="pseo-answer-text" style={{ margin: 0, fontSize: '16.5px', lineHeight: 1.7, color: CLAY_INK }}>{answer}</p>
        <p style={{ margin: '10px 0 0', fontSize: '12.5px', lineHeight: 1.5, color: CLAY_MUTED }}>
          {reviewedLabel} <time dateTime={ANSWER_FIRST_REVIEWED}>{formatReviewedDate()}</time>.{' '}
          {newest
            ? <>Listings come from active postings; the newest was posted on <time dateTime={newest.iso}>{newest.label}</time>.</>
            : 'Listings come from active postings.'}
        </p>
      </div>
    </section>
  );
}
