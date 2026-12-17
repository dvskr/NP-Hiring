import { StickerHead, StickerStage } from '@/components/sticker';
import { getProduct } from '@/lib/guides/catalog';
import { GUIDE_TESTIMONIALS, type GuideTestimonial } from '@/lib/guides/testimonials';

/**
 * The store's "what readers say" band. It draws lib/guides/testimonials.ts and
 * nothing else, and renders nothing at all while that list is empty: no
 * heading, no placeholder and no sample quote. The band prints words and a
 * name only, so it carries no star rating and no review structured data.
 */

const HEADING_ID = 'readers-heading';

const GUIDE_TESTIMONIALS_CSS = `
  .gd-quote { margin: 0; gap: 14px; }
  .gd-quote blockquote { margin: 0; font-size: 16px; line-height: 1.6; color: var(--be-ink); }
  .gd-quote figcaption { margin-top: auto; font-size: 14px; line-height: 1.5; color: var(--be-ink-2); }
  .gd-quote-name { display: block; font-weight: 700; color: var(--be-ink); }
`;

function columns(count: number): string {
    if (count === 1) return '';
    return count === 2 ? 'stk-cols-2' : 'stk-cols-3';
}

export default function GuideTestimonials({
    testimonials = GUIDE_TESTIMONIALS,
}: {
    testimonials?: readonly GuideTestimonial[];
}) {
    if (testimonials.length === 0) return null;

    return (
        <StickerStage variant="peach" aria-labelledby={HEADING_ID} maxWidth={testimonials.length === 1 ? 760 : undefined}>
            <style>{GUIDE_TESTIMONIALS_CSS}</style>
            <StickerHead eyebrow="Readers" title={<>What <em>readers</em> say</>} id={HEADING_ID} />
            <div className={['stk-grid', columns(testimonials.length)].filter(Boolean).join(' ')}>
                {testimonials.map((testimonial) => {
                    const product = getProduct(testimonial.product);
                    return (
                        <figure key={`${testimonial.name}:${testimonial.product}:${testimonial.approvedOn}`} className="stk-card stk-static gd-quote">
                            <blockquote>{testimonial.quote}</blockquote>
                            <figcaption>
                                <span className="gd-quote-name">
                                    {testimonial.name}
                                    {testimonial.credentials ? `, ${testimonial.credentials}` : ''}
                                </span>
                                {product && <span>Bought {product.title}</span>}
                            </figcaption>
                        </figure>
                    );
                })}
            </div>
        </StickerStage>
    );
}
