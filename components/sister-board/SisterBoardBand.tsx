import Image from 'next/image';
import { Building2, Search, type LucideIcon } from 'lucide-react';
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon';
import { sisterBoard, type SisterBoardCampaign, type SisterBoardPath } from '@/config/sister-board';
import { sisterBoardUrl } from '@/lib/sister-board';
import SisterBoardLink from './SisterBoardLink';

/* Homepage band routing visitors to the sister board (owner decision
 * 2026-10-12): one card for job seekers, one for employers.
 *
 * Berry Editorial (2026-12-07): a cream band between the berry employer band
 * and the blush blog. On the left a watercolour, lifted off its painted
 * ground, in a leaf tint circle with an apricot circle behind it (left out on
 * a phone, like the other big decorative pictures); on the right the words
 * and two white paper cards: radius 24, a full 1px hairline, one soft shadow,
 * each with a drawing from the site's icon family. The seeker chip is deep
 * leaf on leaf tint (5:1), the employer chip berry on blush (5.2:1). The band
 * owns its styles; it takes nothing from the sticker kit.
 *
 * The section carries data-sister-board: the E2E donor-copy guards skip that
 * marker and nothing else, because this band names the other board on purpose.
 *
 * Static CSS only: no template interpolation in a style block (it deadlocks
 * the Turbopack route compile). */
export const SISTER_BOARD_BAND_CSS = `
  .sb-wrap {
    background-color: #FFF8F2;
    padding: var(--be-band-pad-y) var(--be-band-gutter);
  }
  .sb-inner {
    max-width: var(--be-band-max);
    margin: 0 auto;
    display: grid;
    grid-template-columns: minmax(0, 0.7fr) minmax(0, 1.3fr);
    align-items: center;
    gap: 40px clamp(36px, 5vw, 84px);
  }
  /* The picture: a leaf tint circle on an apricot one, set a little apart. */
  .sb-pic {
    position: relative;
    width: min(100%, 440px);
    justify-self: center;
    aspect-ratio: 1 / 1;
  }
  .sb-pic::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: #FFDCC6;
    transform: translate(5.5%, 5.5%);
  }
  .sb-pic__in {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    overflow: hidden;
    background: #DCEFE3;
  }
  .sb-pic__in img { object-fit: contain; box-sizing: border-box; padding: 10%; }
  .sb-main {
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 14px;
  }
  /* The eyebrow, the heading and its line, kept together so a tablet can
     set them beside the picture (below). */
  .sb-head {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 14px;
  }
  .sb-eyeb {
    margin: 0;
    font-size: 15.5px;
    font-weight: 700;
    color: #B8185F;
  }
  .sb-h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: clamp(34px, 3.7vw, 56px);
    line-height: 1.04;
    letter-spacing: -0.02em;
    color: #3A1626;
    text-wrap: balance;
  }
  .sb-lede {
    margin: 0;
    max-width: 640px;
    font-size: 17.5px;
    line-height: 1.6;
    color: #6B4655;
  }
  .sb-grid {
    list-style: none;
    margin: 18px 0 0;
    padding: 0;
    width: 100%;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(270px, 100%), 1fr));
    gap: 18px;
  }
  .sb-grid li { display: flex; }
  .sb-card {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
    padding: 22px 24px 20px;
    border-radius: 24px;
    background: #FFFFFF;
    border: 1px solid #EADBD3;
    box-shadow: 0 14px 30px rgba(58, 22, 38, 0.07);
    text-decoration: none;
    color: #3A1626;
    transition: transform 0.22s ease, box-shadow 0.22s ease;
  }
  .sb-card:hover { transform: translateY(-4px); box-shadow: 0 24px 46px rgba(58, 22, 38, 0.13); }
  .sb-card:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
  .sb-card__top {
    width: 100%;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }
  .sb-card__icon { display: flex; margin: -4px -6px 0 0; }
  .sb-card__icon--seekers { --bi-wash: #DCEFE3; }
  .sb-card__icon .bi-w {
    transform-box: fill-box;
    transform-origin: center;
    transition: transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .sb-card:hover .sb-card__icon .bi-w { transform: scale(1.14) rotate(-8deg); }
  .sb-card__chip {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 12px 5px 10px;
    border-radius: 999px;
    font-size: 13.5px;
    font-weight: 700;
  }
  .sb-card__chip--seekers { background: #DCEFE3; color: #23704E; }
  .sb-card__chip--employers { background: #FBE3EC; color: #B8185F; }
  .sb-card__title {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 400;
    font-size: 21px;
    line-height: 1.22;
    color: #3A1626;
  }
  .sb-card__desc {
    margin: 0;
    font-size: 15px;
    line-height: 1.55;
    color: #6B4655;
  }
  .sb-card__open {
    margin-top: auto;
    padding-top: 4px;
    font-size: 15.5px;
    font-weight: 700;
    color: #B8185F;
  }
  .sb-arrow { display: inline-block; transition: transform 0.18s ease; }
  .sb-card:hover .sb-arrow { transform: translateX(3px); }
  @media (prefers-reduced-motion: reduce) {
    .sb-card, .sb-arrow, .sb-card__icon .bi-w { transition: none; }
    .sb-card:hover, .sb-card:hover .sb-arrow, .sb-card:hover .sb-card__icon .bi-w { transform: none; }
  }
  /* One column below 1024px. On a phone the picture is left out
     (data-phone-hide) and the words lead. */
  @media (max-width: 1023px) {
    .sb-inner { grid-template-columns: minmax(0, 1fr); }
  }
  /* A tablet: the picture, smaller, beside the heading and its line, and
     the two cards across the full width under both, the way the blog and
     the questions bands set their pictures at this width. Alone above the
     words, the picture left the right half of the band empty. .sb-main
     steps aside (display: contents; it is a plain div, so nothing is lost
     to a screen reader) and its two parts join the band's grid. */
  @media (min-width: 761px) and (max-width: 1023px) {
    .sb-inner { grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); }
    .sb-main { display: contents; }
    .sb-pic { width: min(100%, 300px); }
    .sb-grid { grid-column: 1 / -1; margin-top: 0; }
  }
`;

interface BandCard {
    path: SisterBoardPath;
    campaign: SisterBoardCampaign;
    icon: LucideIcon;
    /** The card's drawing, from the site's icon family. */
    drawing: BerryIconName;
    /** Chip colour: leaf for seekers, berry for employers. */
    tone: 'seekers' | 'employers';
    chip: string;
    title: string;
    desc: string;
    action: string;
}

const { home } = sisterBoard.copy;

const CARDS: readonly BandCard[] = [
    { path: 'jobs', campaign: 'homeSeekers', icon: Search, drawing: 'search', tone: 'seekers', ...home.seekerCard },
    { path: 'employers', campaign: 'homeEmployers', icon: Building2, drawing: 'megaphone', tone: 'employers', ...home.employerCard },
];

const HEADING_ID = 'sister-board-heading';

export default function SisterBoardBand() {
    return (
        <section aria-labelledby={HEADING_ID} className="sb-wrap" data-sister-board="">
            <style>{SISTER_BOARD_BAND_CSS}</style>

            <div className="sb-inner">
                <div className="sb-pic" data-phone-hide="">
                    <div className="sb-pic__in">
                        <Image
                            src="/images/berry/scenes/telehealth.webp"
                            alt="Watercolour of a clinician at a desk on a video visit with a patient, beside a sunny window"
                            fill
                            sizes="(max-width: 760px) 1px, (max-width: 1023px) 300px, 440px"
                        />
                    </div>
                </div>

                <div className="sb-main">
                    <div className="sb-head">
                        <p className="sb-eyeb">{home.eyebrow}</p>
                        <h2 id={HEADING_ID} className="sb-h2">{home.heading}</h2>
                        <p className="sb-lede">{home.lede}</p>
                    </div>

                    <ul className="sb-grid">
                        {CARDS.map((card) => {
                            const CardIcon = card.icon;
                            const titleId = `sb-card-${card.campaign}`;
                            return (
                                <li key={card.campaign}>
                                    <SisterBoardLink
                                        href={sisterBoardUrl(card.path, card.campaign)}
                                        label={`${card.chip}: ${card.action}`}
                                        className="sb-card"
                                        labelledBy={titleId}
                                    >
                                        <span className="sb-card__top">
                                            <span className={`sb-card__chip sb-card__chip--${card.tone}`}>
                                                <CardIcon size={16} strokeWidth={2.3} aria-hidden="true" />
                                                {card.chip}
                                            </span>
                                            <span className={`sb-card__icon sb-card__icon--${card.tone}`}>
                                                <BerryIcon name={card.drawing} size={62} />
                                            </span>
                                        </span>
                                        <h3 id={titleId} className="sb-card__title">{card.title}</h3>
                                        <p className="sb-card__desc">{card.desc}</p>
                                        <span className="sb-card__open">
                                            {card.action} <span className="sb-arrow" aria-hidden="true">→</span>
                                        </span>
                                    </SisterBoardLink>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            </div>
        </section>
    );
}
