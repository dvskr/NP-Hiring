export interface StickerAccordionItem {
  question: string;
  answer: string;
}

interface StickerAccordionProps {
  items: StickerAccordionItem[];
  /** Level of the question headings inside each summary. */
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/**
 * FAQ accordion on native <details>/<summary>: no client JS, aria-expanded
 * semantics for free, and every answer in the server HTML so crawlers and
 * the Speakable selector see it (city spec P6). The first item is open.
 *
 * Berry Editorial look: hairline rows, a Young Serif question and a round
 * plus mark that turns into a minus while the row is open (the upright
 * stroke, .stk-acc-plus-v, lies down; the rule is in the kit stylesheet).
 *
 * `faq-answer` is the Speakable hook every FAQ surface shares: the templates
 * list '.faq-answer' in SpeakableSpecification.cssSelector, and the parity
 * tests pin `<p className="faq-answer"` next to `{faq.answer}`. Keep both.
 */
export default function StickerAccordion({ items, headingLevel = 3, className }: StickerAccordionProps) {
  if (items.length === 0) return null;
  const Heading = `h${headingLevel}` as const;
  return (
    <div className={['stk-acc-list', className].filter(Boolean).join(' ')}>
      {items.map((faq, i) => (
        // The first question opens on a wide screen; on a phone every
        // question starts closed (components/PhoneFold.tsx).
        <details key={faq.question} className="stk-acc" open={i === 0} data-phone-fold="">
          <summary>
            <Heading className="stk-acc-q font-heading">{faq.question}</Heading>
            <span className="stk-icon stk-acc-chevron" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" focusable="false">
                <path d="M5 12h14" />
                <path className="stk-acc-plus-v" d="M12 5v14" />
              </svg>
            </span>
          </summary>
          <div className="stk-acc-body">
            <p className="faq-answer">{faq.answer}</p>
          </div>
        </details>
      ))}
    </div>
  );
}
