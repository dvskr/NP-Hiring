import Image from 'next/image';
import { Building2, Search, type LucideIcon } from 'lucide-react';
import { sisterBoard, type SisterBoardCampaign, type SisterBoardPath } from '@/config/sister-board';
import { sisterBoardUrl } from '@/lib/sister-board';
import SisterBoardLink from './SisterBoardLink';

/* Homepage band routing visitors to the sister board (owner decision
 * 2026-10-12): one card for job seekers, one for employers.
 *
 * Berry Editorial (2026-12-07): a cream band between the plum employer band
 * and the blush blog. A watercolour on the left in a 32px frame (left out on
 * a phone, like the other big decorative pictures), the words and two white
 * paper cards on the right: radius 24, a full 1px hairline, one soft shadow.
 * The seeker chip is deep leaf on leaf tint (5:1), the employer chip berry
 * on blush (5.2:1). The band owns its styles; it takes nothing from the
 * sticker kit.
 *
 * The section carries data-sister-board: the E2E donor-copy guards skip that
 * marker and nothing else, because this band names the other board on purpose.
 *
 * Static CSS only: no template interpolation in a style block (it deadlocks
 * the Turbopack route compile). */
export const SISTER_BOARD_BAND_CSS = `
  .sb-wrap {
    background-color: #FFF8F2;
    padding: clamp(52px, 4.6vw, 66px) clamp(20px, 5vw, 96px);
  }
  .sb-inner {
    max-width: 1200px;
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 40px 56px;
  }
  .sb-pic {
    position: relative;
    flex: 1 1 360px;
    min-width: 0;
    aspect-ratio: 1 / 1;
    border-radius: 32px;
    overflow: hidden;
    background: #BCA3CC;
    box-shadow: 0 26px 52px rgba(58, 22, 38, 0.10);
  }
  .sb-pic img { object-fit: cover; }
  .sb-main {
    flex: 1.5 1 520px;
    min-width: 0;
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
    font-size: clamp(32px, 3.2vw, 46px);
    line-height: 1.08;
    letter-spacing: -0.015em;
    color: #3A1626;
    text-wrap: balance;
  }
  .sb-lede {
    margin: 0;
    max-width: 620px;
    font-size: 17px;
    line-height: 1.6;
    color: #6B4655;
  }
  .sb-grid {
    list-style: none;
    margin: 14px 0 0;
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
    .sb-card, .sb-arrow { transition: none; }
    .sb-card:hover, .sb-card:hover .sb-arrow { transform: none; }
  }
`;

interface BandCard {
    path: SisterBoardPath;
    campaign: SisterBoardCampaign;
    icon: LucideIcon;
    /** Chip colour: leaf for seekers, berry for employers. */
    tone: 'seekers' | 'employers';
    chip: string;
    title: string;
    desc: string;
    action: string;
}

const { home } = sisterBoard.copy;

const CARDS: readonly BandCard[] = [
    { path: 'jobs', campaign: 'homeSeekers', icon: Search, tone: 'seekers', ...home.seekerCard },
    { path: 'employers', campaign: 'homeEmployers', icon: Building2, tone: 'employers', ...home.employerCard },
];

const HEADING_ID = 'sister-board-heading';

export default function SisterBoardBand() {
    return (
        <section aria-labelledby={HEADING_ID} className="sb-wrap" data-sister-board="">
            <style>{SISTER_BOARD_BAND_CSS}</style>

            <div className="sb-inner">
                <div className="sb-pic" data-phone-hide="">
                    <Image
                        src="/images/categories/heroes/therapy-session.webp"
                        alt="Watercolour of a clinician with a clipboard listening to a client in a cosy therapy room"
                        fill
                        sizes="(max-width: 1023px) 100vw, 470px"
                    />
                </div>

                <div className="sb-main">
                    <p className="sb-eyeb">{home.eyebrow}</p>
                    <h2 id={HEADING_ID} className="sb-h2">{home.heading}</h2>
                    <p className="sb-lede">{home.lede}</p>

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
                                        <span className={`sb-card__chip sb-card__chip--${card.tone}`}>
                                            <CardIcon size={16} strokeWidth={2.3} aria-hidden="true" />
                                            {card.chip}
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
