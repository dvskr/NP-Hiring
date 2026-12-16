/**
 * "After you post" (EMPLOYER-JOURNEY, unit P1): the three things a post lets an employer do, which no page said
 * before: reach people who have not applied, share a link that counts its visits, and review applications in one
 * list. The band stands on /for-employers; the short form is one panel of the pair on /pricing.
 *
 * The band is a three act stage (owner, 2026-12-12, on three white step cards: "you cant use some fucking white cards
 * with out any design taste motions etc"): the steps as coins on one path on the lilac field, and one scene window
 * where the step in front plays its act from the product's own parts with sample data, its clay picture floating
 * over it. ./ActStage.tsx runs the stage; ./after-scenes.tsx draws the scenes; styles in ./after-you-post.css and
 * ./after-scenes.css.
 *
 * - Each step's name and sentence are copy.ts's, word for word, with both limits read from lib/config.ts; they are in
 *   the server's HTML with or without script. The coins count with the list (a CSS counter), so no digit is typed.
 * - The scenes are pictures a screen reader skips: the sentence beside each says what it shows.
 * - Without script and under reduced motion the three acts stand at rest, each beside its step.
 */
import { Fragment, type CSSProperties } from 'react';
import Image from 'next/image';
import { ActStage } from './ActStage';
import { afterScene } from './after-scenes';
import { BandHead, MarketingBand, type BandShape } from './Band';
import { AFTER_EYEBROW, AFTER_HEADING, AFTER_LEDE, afterYouPostSteps, type AfterStepId } from './copy';
import './after-you-post.css';
import './after-scenes.css';
import './after-scenes-motion.css';

const HEADING_ID = 'after-you-post-heading';

/** `shape` places the band's lilac field on the page (Band.tsx); unset, a centred room. */
export function AfterYouPost({ shape }: { shape?: BandShape } = {}) {
    const steps = afterYouPostSteps();
    return (
        <MarketingBand id="after-you-post" headingId={HEADING_ID} tone="paper" field="lilac" shape={shape}>
            <BandHead eyebrow={AFTER_EYEBROW} title={AFTER_HEADING} titleId={HEADING_ID} lede={AFTER_LEDE} />
            {/* Each scene carries its step's key: an array of elements a server component hands a client one is a list,
                and without keys React warned on every render of /for-employers (found 2026-12-15). */}
            <ActStage steps={steps} scenes={steps.map((step) => <Fragment key={step.id}>{afterScene(step.id)}</Fragment>)} />
        </MarketingBand>
    );
}

/** Each step's clay picture in the short form: the band's own three (640px square, drawn small). */
const STEP_ART: Record<AfterStepId, string> = {
    reach: '/illustrations/employer/after-reach-out.webp',
    share: '/illustrations/employer/after-share.webp',
    review: '/illustrations/employer/after-review.webp',
};

/** A step's picture side in its token, in CSS px (marketing.css draws the step tokens larger than the places'). */
const STEP_ART_SIZE = 52;

/**
 * The same three steps as one panel, for the pair on /pricing (2026-12-14: a white card of numbered squares became a
 * tinted panel of the site kit, the steps a path of clay pictures, each with its number on a coin). Its heading is
 * the panel's own. It stands in a playing kit room: the pictures pop in turn as it comes into view.
 */
export function AfterYouPostShort({ headingTag: Heading = 'h2' }: { headingTag?: 'h2' | 'p' } = {}) {
    const headingId = 'after-you-post-short';
    return (
        <section aria-labelledby={headingId} className="sk-panel emk-short" data-sk-play="">
            <Heading id={headingId} className="sk-card-title emk-short-title">
                {AFTER_HEADING}
            </Heading>
            <ol role="list" className="emk-short-list">
                {afterYouPostSteps().map((step, index) => (
                    <li key={step.id} className="emk-short-item">
                        <span className="emk-short-token emk-short-step sk-in" data-fx="pop" style={{ '--i': index + 1 } as CSSProperties}>
                            <Image src={STEP_ART[step.id]} alt="" width={STEP_ART_SIZE} height={STEP_ART_SIZE} loading="lazy" className="emk-clay" />
                            <span className="emk-short-mark" aria-hidden="true" />
                        </span>
                        <span>
                            <strong>{step.lead}</strong> {step.text}
                        </span>
                    </li>
                ))}
            </ol>
        </section>
    );
}
