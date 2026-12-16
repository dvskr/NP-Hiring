/**
 * "How to buy" (EMPLOYER-JOURNEY, unit P1): one post, a pack, or a plan, and which suits whom. /pricing sold all
 * three with no guide to choosing; this is the guide, on both entry pages.
 *
 * Each way to buy is a ticket (owner, 2026-12-12, on two rows in a white card: "you cant use some fucking white cards
 * with out any design taste motions etc"), drawn as Board Prep's passes are (components/board-prep/landing/plans): a
 * stub in the ticket's colour with its clay icon, its name and its price line, a tear line between two notches, then
 * its words and its key. Side by side on a wide screen, stacked on a phone. Styles in ./buy-tickets.css.
 *
 * A plan is named only while plans are on sale to everyone (lib/employer-plans/flag.ts, the switch the plan cards
 * read), so the page never points at a card that is not drawn. Every figure is copy.ts's, read from lib/config.ts.
 * A server component: the switch is read on the server. The single post holds the page's solid key; the others are
 * outlined.
 */
import type { CSSProperties } from 'react';
import PostJobLink from '@/components/employer/PostJobLink';
import { EmpButtonLink } from '@/components/employer/ui';
const plansShownPublicly = () => false;
import { BandHead, MarketingBand, type BandField, type BandShape, type BandTone } from './Band';
import { ClayIcon, type EmployerIconName } from './ClayIcon';
import { HOW_TO_BUY_EYEBROW, HOW_TO_BUY_HEADING, HOW_TO_BUY_LEDE, howToBuyOptions, type BuyOption, type BuyOptionId } from './copy';
import { InViewOnce } from './InViewOnce';
import './buy-tickets.css';

/** One pinned post, a stack of posts, a calendar that turns over. */
const ICONS: Record<BuyOptionId, EmployerIconName> = {
    single: 'single-post',
    pack: 'post-pack',
    plan: 'plan',
};

/** A ticket's clay icon side, in CSS px. */
const ICON_SIZE = 96;

const HEADING_ID = 'how-to-buy-heading';

export interface HowToBuyProps {
    /** Whether plans are on sale to everyone. Read from the sale switch unless told. */
    plansOnSale?: boolean;
    /** Where the pack cards are: an anchor on /pricing itself, the whole address from another page. */
    packsHref?: string;
    plansHref?: string;
    /** Which page the band stands on, for the post key's click event. */
    placement?: string;
    tone?: BandTone;
    /** A field of its own colour, on a page whose bands stand in fields. */
    field?: BandField;
    /** Where the band's ground sits on the page (Band.tsx). */
    shape?: BandShape;
}

/** The ticket's name: who it is for, without the sentence's colon. */
export function ticketName(option: BuyOption): string {
    return option.lead.replace(/:\s*$/, '');
}

/** The ticket's words: the sentence after its opening, as a sentence of its own. */
export function ticketWords(option: BuyOption): string {
    return option.text.charAt(0).toUpperCase() + option.text.slice(1);
}

function Action({ option, href, placement }: { option: BuyOption; href: string; placement: string }) {
    if (option.id === 'single') {
        return (
            <PostJobLink placement={placement} className="ek-btn emk-ticket-action">
                {option.action}
            </PostJobLink>
        );
    }
    return (
        <EmpButtonLink href={href} variant="secondary" className="emk-ticket-action">
            {option.action}
        </EmpButtonLink>
    );
}

function Ticket({ option, index, href, placement }: { option: BuyOption; index: number; href: string; placement: string }) {
    const nameId = `how-to-buy-${option.id}`;
    const { price } = option;
    return (
        <li className="emk-ticket" data-option={option.id} style={{ '--i': index } as CSSProperties}>
            <article className="emk-ticket-shape" aria-labelledby={nameId}>
                <div className="emk-ticket-part emk-ticket-stub">
                    <ClayIcon name={ICONS[option.id]} size={ICON_SIZE} className="emk-ticket-art" />
                    <h3 id={nameId} className="emk-ticket-name">
                        {ticketName(option)}
                    </h3>
                    <p className="emk-ticket-price">
                        {price.from ? <span className="emk-ticket-from">from</span> : null}
                        <span className="emk-ticket-figure">
                            <span className="emk-ticket-cur">$</span>
                            {price.figure}
                        </span>
                        <span className="emk-ticket-unit">{price.unit}</span>
                    </p>
                    {price.then ? <p className="emk-ticket-then">{price.then}</p> : null}
                </div>
                <div className="emk-ticket-part emk-ticket-body">
                    <p className="emk-buy-sentence">{ticketWords(option)}</p>
                    <Action option={option} href={href} placement={placement} />
                </div>
            </article>
        </li>
    );
}

export function HowToBuy({
    plansOnSale = plansShownPublicly(),
    packsHref = '/pricing#credit-packs',
    plansHref = '/pricing#plans',
    placement = 'how_to_buy',
    tone = 'white',
    field,
    shape,
}: HowToBuyProps) {
    const hrefs: Record<BuyOptionId, string> = { single: '/post-job', pack: packsHref, plan: plansHref };
    const options = howToBuyOptions(plansOnSale);
    return (
        <MarketingBand id="how-to-buy" headingId={HEADING_ID} tone={tone} field={field} shape={shape} width={options.length < 3 ? 'narrow' : undefined}>
            <BandHead eyebrow={HOW_TO_BUY_EYEBROW} title={HOW_TO_BUY_HEADING} titleId={HEADING_ID} lede={HOW_TO_BUY_LEDE} />
            <InViewOnce className="emk-tickets-view">
                <ul role="list" className="emk-tickets" data-count={options.length}>
                    {options.map((option, index) => (
                        <Ticket key={option.id} option={option} index={index} href={hrefs[option.id]} placement={placement} />
                    ))}
                </ul>
            </InViewOnce>
        </MarketingBand>
    );
}
