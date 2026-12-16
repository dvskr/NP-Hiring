/**
 * "Where your post appears" (EMPLOYER-JOURNEY, unit P1): the five places a paid post is shown, which no page said
 * before. The band stands on /for-employers; the short form is one panel of the pair on /pricing.
 *
 * The band is one scene, not tiles (owner, 2026-12-12, on five white tiles: "you cant use some fucking white cards
 * with out any design taste motions etc"): the employer's post as its job card, and the five places it appears in,
 * each a small screen drawn from the product's parts (./where-screens.tsx) with its clay icon, joined to the post by
 * lines a pulse travels in turn. ./PlaceScene.tsx runs it; styles in ./where.css.
 *
 * The five sentences are copy.ts's, word for word, each opening with the place in bold, and they are in the server's
 * HTML whatever runs. Nothing here counts readers or promises a result.
 */
import type { CSSProperties } from 'react';
import { BandHead, MarketingBand, type BandShape } from './Band';
import { ClayIcon, type EmployerIconName } from './ClayIcon';
import { WHERE_EYEBROW, WHERE_HEADING, WHERE_ITEMS, whereLede, type WhereItem, type WhereItemId } from './copy';
import { PlaceScene } from './PlaceScene';
import { PostCard, placeScreen } from './where-screens';
import './where.css';
import './where-screens.css';

/**
 * The clay icons of the band and of its short form: a podium with a star, a grid with a starred tile, an alert letter,
 * a signpost, a search.
 */
const CLAY: Record<WhereItemId, EmployerIconName> = {
    order: 'first-in-order',
    featured: 'featured-grid',
    alerts: 'alert-email',
    closed: 'closed-job-signpost',
    search: 'job-search',
};

/** A place's clay icon side, in CSS px (where.css draws it smaller on a phone). */
const ICON_SIZE = 72;

const HEADING_ID = 'where-your-post-appears-heading';

/** A place as a sentence: its opening words in bold, the rest as written. */
function Sentence({ item }: { item: WhereItem }) {
    return (
        <>
            <strong>{item.lead}</strong>
            {item.text.slice(item.lead.length)}
        </>
    );
}

/** A place's picture: its small screen, labelled by its clay icon. */
function PlacePicture({ id }: { id: WhereItemId }) {
    return (
        <>
            <span className="emk-mini" data-screen={id}>
                {placeScreen(id)}
            </span>
            <ClayIcon name={CLAY[id]} size={ICON_SIZE} className="emk-place-icon" />
        </>
    );
}

/** `shape` places the band's mint field on the page (Band.tsx); unset, a centred room. */
export function WhereYourPostAppears({ shape }: { shape?: BandShape } = {}) {
    return (
        <MarketingBand id="where-your-post-appears" headingId={HEADING_ID} tone="paper" field="mint" shape={shape}>
            <BandHead eyebrow={WHERE_EYEBROW} title={WHERE_HEADING} titleId={HEADING_ID} lede={whereLede()} />
            <PlaceScene
                places={WHERE_ITEMS.map((item) => ({ id: item.id, lead: item.lead, rest: item.text.slice(item.lead.length) }))}
                screens={WHERE_ITEMS.map((item) => (
                    <PlacePicture key={item.id} id={item.id} />
                ))}
                post={<PostCard />}
            />
        </MarketingBand>
    );
}

/** A place's clay token in the short form, in CSS px. */
const SHORT_ICON_SIZE = 40;

/**
 * The same five places as one panel, for the pair on /pricing (2026-12-14: a white card of line icons became a tinted
 * panel of the site kit, the five places a route of clay tokens joined by one line, each with the band's own clay
 * icon). Its heading is the panel's own. It stands in a playing kit room: the tokens pop in turn as it comes into view.
 */
export function WhereYourPostAppearsShort({ headingTag: Heading = 'h2' }: { headingTag?: 'h2' | 'p' } = {}) {
    const headingId = 'where-your-post-appears-short';
    return (
        <section aria-labelledby={headingId} className="sk-panel emk-short" data-sk-play="">
            <Heading id={headingId} className="sk-card-title emk-short-title">
                {WHERE_HEADING}
            </Heading>
            <ul role="list" className="emk-short-list">
                {WHERE_ITEMS.map((item, index) => (
                    <li key={item.id} className="emk-short-item">
                        <span className="emk-short-token sk-in" data-fx="pop" style={{ '--i': index + 1 } as CSSProperties}>
                            <ClayIcon name={CLAY[item.id]} size={SHORT_ICON_SIZE} />
                        </span>
                        <span>
                            <Sentence item={item} />
                        </span>
                    </li>
                ))}
            </ul>
        </section>
    );
}
