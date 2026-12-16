/**
 * The frame every marketing band of the employer's entry pages stands in (unit P1): a full-width ground, one
 * centred column, and a head of eyebrow, heading and one sentence. A band can also hold its column in a wide rounded
 * field of its own colour (`field`), the way Board Prep's landing sections stand.
 *
 * A band is also a zone of the employer UI kit (class emp), so its keys are the kit's buttons. It no longer loads the
 * site's white clay card rules (2026-12-14): no part that stands in a band draws a white clay card any more. Nothing
 * here holds state, so a server page and a client part (the pack cards) can both stand in one. The zone's class is
 * read from its own module, not the kit's index, so a client part does not carry the whole kit.
 */
import type { ReactNode } from 'react';
import { EMP_ZONE_CLASS } from '@/components/employer/ui/EmpZone';
import './marketing.css';

/**
 * The ground a band stands on. White unless told. `clear` is for a band inside another band's ground (the pack cards
 * in the pricing page's opening): no ground of its own, and no space under it, so the next part sets the gap.
 */
export type BandTone = 'white' | 'cream' | 'paper' | 'wash' | 'clear';

/**
 * A wide rounded field in a colour of its own, standing on the band's ground, as Board Prep's landing sections stand
 * (owner, 2026-12-12: a section should look like a section). The band's tone is then the ground around the field.
 * `wash` is the band tone of the same name, drawn as a field.
 */
export type BandField = 'apricot' | 'lilac' | 'mint' | 'butter' | 'wash' | 'rose';

/**
 * Where a band's ground sits on the page (owner, 2026-12-14, on the live page at about 2,570px: every section drawn at
 * one width was a fault). The home page's shapes (HOME-DIRECTION.md), so the entry pages share its rhythm; a page picks
 * one per band so that neighbours differ. With a field, the shape moves the field; content keeps its measure and the
 * page's centre line whatever the shape.
 *
 * - `band`: the field runs edge to edge at every width, with no corners.
 * - `narrow`: the field is 1280px at most, with the roundest corners.
 * - `edge-left` / `edge-right`: from 1024px the field is flush with one edge of the screen and rounded only at its far
 *   end; narrower, a near full room.
 * - `open`: no shape of its own (a mark only): without a field the section stands on the page's paper; with one, the
 *   field is the default centred room, 1720px at most (the comparison on /for-employers, 2026-12-14).
 * - `room`: the band's own content is a rounded room on the band's tone, as the closing's card is (a mark only).
 */
export type BandShape = 'band' | 'narrow' | 'edge-left' | 'edge-right' | 'open' | 'room';

export interface MarketingBandProps {
    id?: string;
    /** The id of the band's heading, which names the section. */
    headingId?: string;
    /** A name for a band with no heading of its own. */
    label?: string;
    tone?: BandTone;
    /** `slim` for a band that only holds one card. */
    size?: 'slim';
    /** `narrow` is an 880px column, for a list or a table that reads badly at full width. */
    width?: 'narrow';
    /** A band with no name of its own is a plain div: an unnamed section is noise to a screen reader. */
    as?: 'section' | 'aside' | 'div';
    /** Holds the band's column in a wide rounded field of this colour. */
    field?: BandField;
    /** Where the band's ground sits on the page. Unset, a field is a centred room 1720px at most. */
    shape?: BandShape;
    children: ReactNode;
}

export function MarketingBand({ id, headingId, label, tone = 'white', size, width, as, field, shape, children }: MarketingBandProps) {
    const Tag = as ?? (headingId || label ? 'section' : 'div');
    const column = (
        <div className="emk-wrap" data-width={width}>
            {children}
        </div>
    );
    return (
        <Tag
            id={id}
            aria-labelledby={headingId}
            aria-label={headingId ? undefined : label}
            className={`${EMP_ZONE_CLASS} emk emk-band`}
            data-tone={tone === 'white' ? undefined : tone}
            data-size={size}
            data-field={field}
            data-shape={shape}
        >
            {field ? (
                <div className="emk-field" data-field={field}>
                    {column}
                </div>
            ) : (
                column
            )}
        </Tag>
    );
}

export interface BandHeadProps {
    eyebrow?: string;
    title: string;
    titleId: string;
    lede?: string;
    /** A clay picture over the eyebrow, as the lower rooms of /for-employers carry one (decorative: alt ""). */
    art?: ReactNode;
}

/** A band's head: a small line, the heading that names the band, and one sentence. */
export function BandHead({ eyebrow, title, titleId, lede, art }: BandHeadProps) {
    return (
        <div className="emk-head">
            {art ? <span className="emk-head-art">{art}</span> : null}
            {eyebrow ? <p className="emk-eyebrow">{eyebrow}</p> : null}
            <h2 id={titleId} className="emk-title">
                {title}
            </h2>
            {lede ? <p className="emk-lede">{lede}</p> : null}
        </div>
    );
}
