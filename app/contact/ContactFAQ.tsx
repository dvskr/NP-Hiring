/**
 * ContactFAQ: the /contact quick-answers list.
 *
 * SERVER COMPONENT (thin plan defect B4). This used to be a client island
 * whose answer only entered the DOM after a click, while the page shipped a
 * FAQPage block naming every question. Crawlers therefore saw structured
 * data whose answers were nowhere in the served HTML, which is invisible
 * FAQ markup, and a reader with no JavaScript saw six questions and no
 * answers at all. The native <details>/<summary> accordion renders every
 * answer into the server HTML and still opens on tap with no script.
 *
 * Berry Editorial (2026-12-08): the list takes the home page FAQ's look
 * (components/HomepageFAQ.tsx) on the page's leaf tint band: questions set
 * large on hairline rules, each with a round plus mark that turns into a
 * berry minus, and an open question lifting onto a white card. It used to
 * borrow CategoryFAQAccordion's clay cards, which no longer match the page
 * around them. What that component guaranteed is kept here: every answer is
 * in the server HTML, each one renders as <p className="faq-answer">, the
 * class every FAQ surface shares, the first question opens on a wide screen
 * and data-phone-fold lets components/PhoneFold.tsx close it on a phone.
 *
 * The prop shape ({ q, a }) is unchanged: app/contact/page.tsx owns the
 * single FAQ_ITEMS array that feeds both this list and the FAQPage JSON-LD,
 * and that array is what makes the two halves impossible to desynchronize.
 */

interface FAQItem {
    q: string;
    a: string;
}

/* Static CSS only: no template interpolation in style blocks.

   Contrast. On leaf tint #DCEFE3 a question is ink #3A1626 (13.2:1) and its
   hover #9C134F (6.7:1). An open question sits on white, where its answer is
   #4E3440 (11.1:1). The plus mark is berry on white, and white on berry once
   open (6.3:1).

   Motion (library faq-rise): the answer settles in once, as its question
   opens; nothing moves under prefers-reduced-motion or in print. */
const FAQ_CSS = `
.ct-faq-list {
    min-width: 0;
    align-self: start;
    border-bottom: 1px solid #B7D6C2;
}
.ct-faq-list:has(.ct-faq-item:last-child[open]) { border-bottom-color: transparent; }
.ct-faq-item { border-top: 1px solid #B7D6C2; }
/* An open question lifts onto a white card that reaches past the rules on
   both sides, so its words stay in line with the closed questions. The reach
   is the band's side gutter less 24px, from 12px to 26px: a fixed 26px ran
   the card to the screen's edge at 768, where the gutter is 27px, and to
   within 10px of it at 1024. */
.ct-faq-item[open] {
    --ct-faq-reach: clamp(12px, calc(var(--be-band-gutter) - 24px), 26px);
    margin: 10px calc(-1 * var(--ct-faq-reach));
    padding: 4px var(--ct-faq-reach) 0;
    border-top-color: transparent;
    border-radius: 30px;
    background: #FFFFFF;
    box-shadow: 0 18px 40px rgba(35, 112, 78, 0.13);
}
.ct-faq-item:first-child[open] { margin-top: 0; }
.ct-faq-item[open] + .ct-faq-item { border-top-color: transparent; }
.ct-faq-item summary {
    cursor: pointer;
    list-style: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    min-height: 74px;
    box-sizing: border-box;
    padding: 14px 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(19px, 1.6vw, 24px);
    line-height: 1.24;
    color: #3A1626;
    border-radius: 18px;
    transition: color 0.18s ease;
}
.ct-faq-item summary::-webkit-details-marker { display: none; }
.ct-faq-item summary::marker { content: ''; }
.ct-faq-item summary:hover { color: #9C134F; }
.ct-faq-item summary:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; box-shadow: none; }
.ct-faq-mark {
    flex: 0 0 auto;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: #FFFFFF;
    color: #B8185F;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background-color 0.2s ease, color 0.2s ease;
}
.ct-faq-mark-v {
    transition: transform 0.25s ease;
    transform-box: fill-box;
    transform-origin: center;
}
.ct-faq-item summary:hover .ct-faq-mark,
.ct-faq-item[open] .ct-faq-mark { background: #B8185F; color: #FFFFFF; }
.ct-faq-item[open] .ct-faq-mark-v { transform: rotate(90deg); }
.ct-faq-item .faq-answer {
    margin: 0;
    padding: 0 68px 28px 0;
    max-width: 68ch;
    font-size: 16px;
    line-height: 1.68;
    color: #4E3440;
}
@media (prefers-reduced-motion: no-preference) {
    .ct-faq-item[open] .faq-answer { animation: ct-faq-answer-in 0.3s ease both; }
}
@keyframes ct-faq-answer-in {
    from { opacity: 0; transform: translateY(-6px); }
}
@media (max-width: 760px) {
    .ct-faq-item summary { min-height: 62px; gap: 14px; padding: 12px 0; font-size: 18px; }
    .ct-faq-mark { width: 38px; height: 38px; }
    .ct-faq-item[open] { margin: 8px -12px; padding: 2px 12px 0; border-radius: 24px; }
    .ct-faq-item .faq-answer { padding: 0 0 22px; font-size: 15.5px; }
}
@media (prefers-reduced-motion: reduce) {
    .ct-faq-item summary, .ct-faq-mark, .ct-faq-mark-v { transition: none; }
}
@media print {
    .ct-faq-item[open] .faq-answer { animation: none !important; }
}
`;

export default function ContactFAQ({ items }: { items: FAQItem[] }) {
    if (items.length === 0) return null;
    return (
        <div className="ct-faq-list">
            <style>{FAQ_CSS}</style>
            {items.map((item, index) => (
                // The first question opens on a wide screen; on a phone every
                // question starts closed (components/PhoneFold.tsx).
                <details key={item.q} className="ct-faq-item" open={index === 0} data-phone-fold="">
                    <summary>
                        {item.q}
                        <span aria-hidden="true" className="ct-faq-mark">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round">
                                <path d="M5 12h14" />
                                <path className="ct-faq-mark-v" d="M12 5v14" />
                            </svg>
                        </span>
                    </summary>
                    <p className="faq-answer">{item.a}</p>
                </details>
            ))}
        </div>
    );
}
