import type { CSSProperties, ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import PostJobLink from '@/components/employer/PostJobLink';
import { ClayIcon, type EmployerIconName } from '@/components/employer/marketing/ClayIcon';
import { InViewOnce } from '@/components/employer/marketing/InViewOnce';
import {
  ALERT_EMAILS_LINE,
  ALERT_EMAILS_TITLE,
  FEATURED_ORDER_LINE,
  FULL_PACKAGE_HEADING,
  POST_A_JOB,
  daysLiveLine,
  messagesLabel,
  unlocksLabel,
} from '@/components/employer/marketing/copy';
import { SAMPLE_LABEL, SAMPLE_POST } from '@/components/employer/marketing/samples';
import { config } from '@/lib/config';
import { RENEWAL_LINE } from '@/lib/pricing-copy';
import '@/components/employer/marketing/berry-editorial.css';
import './package-chip.css';
import './package-pictures.css';
import './package-motion.css';

function vars(values: Record<string, string | number>): CSSProperties {
  return values as CSSProperties;
}

function PostRow() {
  return (
    <span className="emk-pk-row" data-post="">
      <span className="emk-pk-logo" />
      <span className="emk-pk-bar" data-tone="post" />
      <span className="emk-pk-featured">Featured</span>
    </span>
  );
}

function ShapeRow({ tone }: { tone: 'a' | 'b' }) {
  return (
    <span className="emk-pk-row" data-tone={tone}>
      <span className="emk-pk-logo" />
      <span className="emk-pk-bar" />
    </span>
  );
}

function CalendarPicture() {
  return (
    <span className="emk-pk-calendar">
      <span className="emk-pk-cal-page" data-page="last">
        <span className="emk-pk-cal-head">Day</span>
        <span className="emk-pk-cal-day">{config.durationDays}</span>
        <span className="emk-pk-cal-foot">still live</span>
      </span>
      <span className="emk-pk-cal-page" data-page="first">
        <span className="emk-pk-cal-head">Day</span>
        <span className="emk-pk-cal-day">1</span>
        <span className="emk-pk-cal-foot">goes live</span>
      </span>
    </span>
  );
}

function FeaturedPicture() {
  return (
    <span className="emk-pk-card">
      <span className="emk-pk-sample">{SAMPLE_LABEL}</span>
      <span className="emk-pk-card-top">
        <span className="emk-pk-logo">{SAMPLE_POST.initials}</span>
        <span className="emk-pk-card-words">
          <span className="emk-pk-card-title">{SAMPLE_POST.title}</span>
          <span className="emk-pk-card-meta">{SAMPLE_POST.employer}</span>
        </span>
      </span>
      <span className="emk-pk-card-chips">
        <span className="emk-pk-stamp">
          <span className="emk-pk-featured" data-size="large">
            Featured
          </span>
          <span className="emk-pk-ripple" />
        </span>
        <span className="emk-pk-chip">{SAMPLE_POST.jobType}</span>
      </span>
    </span>
  );
}

function OrderPicture() {
  return (
    <span className="emk-pk-order">
      <span className="emk-pk-rank" data-rank="post">
        <PostRow />
      </span>
      <span className="emk-pk-rank" data-rank="a">
        <ShapeRow tone="a" />
      </span>
      <span className="emk-pk-rank" data-rank="b">
        <ShapeRow tone="b" />
      </span>
    </span>
  );
}

function EnvelopePicture() {
  return (
    <span className="emk-pk-envelope">
      <span className="emk-pk-env-back" />
      <span className="emk-pk-env-letter">
        <PostRow />
      </span>
      <span className="emk-pk-env-front" />
      <span className="emk-pk-env-flap" />
    </span>
  );
}

function UnlockPicture() {
  return (
    <span className="emk-pk-profile">
      <span className="emk-pk-profile-top">
        <span className="emk-pk-avatar" />
        <span className="emk-pk-bars">
          <span className="emk-pk-bar" />
          <span className="emk-pk-bar" data-size="short" />
        </span>
        <svg className="emk-pk-lock" viewBox="0 0 24 24" focusable="false">
          <path className="emk-pk-lock-shackle" d="M7.5 11V8a4.5 4.5 0 0 1 9 0v3" />
          <rect className="emk-pk-lock-body" x="4.5" y="10.5" width="15" height="10.5" rx="3" />
        </svg>
      </span>
      <span className="emk-pk-contact">
        <span className="emk-pk-contact-line" style={vars({ '--i': 0 })}>
          <span className="emk-pk-contact-key">Email</span>
          <span className="emk-pk-bar" />
        </span>
        <span className="emk-pk-contact-line" style={vars({ '--i': 1 })}>
          <span className="emk-pk-contact-key">Resume</span>
          <span className="emk-pk-bar" data-size="short" />
        </span>
      </span>
    </span>
  );
}

function MessagesPicture() {
  return (
    <span className="emk-pk-chat">
      <span className="emk-pk-bubble" data-from="you" style={vars({ '--i': 0 })}>
        <span className="emk-pk-bar" />
      </span>
      <span className="emk-pk-bubble" data-from="them" style={vars({ '--i': 1 })}>
        <span className="emk-pk-bar" />
        <span className="emk-pk-bar" data-size="short" />
      </span>
      <span className="emk-pk-bubble" data-from="you" style={vars({ '--i': 2 })}>
        <span className="emk-pk-bar" data-size="short" />
      </span>
    </span>
  );
}

const CHART: readonly (readonly [number, number, number])[] = [
  [0.42, 0.2, 0.1],
  [0.58, 0.3, 0.16],
  [0.5, 0.26, 0.14],
  [0.76, 0.4, 0.22],
  [0.66, 0.36, 0.2],
  [0.92, 0.5, 0.28],
];
const SERIES = ['Views', 'Apply clicks', 'Applications'] as const;

function AnalyticsPicture() {
  return (
    <span className="emk-pk-chart">
      <span className="emk-pk-chart-top">
        <span className="emk-pk-chart-title">{SAMPLE_POST.title}</span>
        <span className="emk-pk-sample">{SAMPLE_LABEL}</span>
      </span>
      <span className="emk-pk-chart-bars">
        {CHART.map((week, w) => (
          <span key={w} className="emk-pk-week">
            {week.map((share, s) => (
              <span
                key={SERIES[s]}
                className="emk-pk-col"
                data-series={s}
                style={vars({ '--h': share, '--i': w * 3 + s })}
              />
            ))}
          </span>
        ))}
      </span>
      <span className="emk-pk-legend">
        {SERIES.map((name, s) => (
          <span key={name} className="emk-pk-key" data-series={s}>
            {name}
          </span>
        ))}
      </span>
    </span>
  );
}

function LedgerCell({
  index,
  icon,
  leafMedallion = false,
  title,
  picture,
  children,
}: {
  index: string;
  icon: EmployerIconName;
  leafMedallion?: boolean;
  title: string;
  picture: ReactNode;
  children: ReactNode;
}) {
  return (
    <InViewOnce className="np-ed-cell emk">
      <div className="np-ed-cell-head">
        <span className="np-ed-cell-idx">{index}</span>
        <span
          className={`np-ed-medallion ${leafMedallion ? 'np-ed-medallion-leaf' : ''}`}
          aria-hidden="true"
        >
          <ClayIcon name={icon} size={46} />
        </span>
      </div>
      <h3 className="np-ed-cell-title">{title}</h3>
      {children}
      <div className="np-ed-micro-stage" aria-hidden="true" style={{ display: 'grid', placeItems: 'center', minHeight: 154 }}>
        {picture}
      </div>
    </InViewOnce>
  );
}

/**
 * The package eyebrow (the package chip before the 2026-12-16 redesign): two
 * phrases with a "·" between them. A phone wraps it. The phrases wrap as
 * wholes, no-break spaces keeping the second phrase ("Then From" and its
 * price) together, and the "·" sits in the gap before the second one: where
 * the eyebrow breaks into two lines, the second phrase starts the new line and
 * its "·" falls outside the clipped box (.fe-chip__in, ./package-chip.css), so
 * neither line ends or starts with the dot.
 */
function PackageChip({ text }: { text: string }) {
  const at = text.indexOf(' · ');
  if (at === -1) return <p className="np-ed-eyebrow">{text}</p>;
  return (
    <p className="np-ed-eyebrow">
      <span className="fe-chip__in">
        <span>{text.slice(0, at)}</span>
        <span className="fe-chip__next">
          <span className="fe-chip__dot"> · </span>
          {text.slice(at + 3).replace(/ /g, '\u00A0')}
        </span>
      </span>
    </p>
  );
}

/**
 * The full package on the Botanical Leaf #23704E band: a cream broadsheet
 * ledger indexed 01 through 07, closed by the apricot rate cell. The rate cell
 * prints the price terms the page passes in (`ladder`, from
 * forEmployersCopy(now), so it follows the promo clock) and the shared renewal
 * sentence; it states no price of its own.
 */
export function FullPackageBento({
  eyebrow,
  intro,
  headline = 'Simple pricing',
  ladder,
  listingRun,
  postCta = POST_A_JOB,
}: {
  eyebrow?: string;
  intro?: string;
  headline?: string;
  ladder: string;
  listingRun?: string;
  postCta?: string;
}) {
  return (
    <section id="full-package" aria-labelledby="full-package-heading" className="np-ed np-ed-leaf-band">
      <div className="np-ed-container-wide">
        <div className="np-ed-leaf-head">
          <div>
            {eyebrow ? <PackageChip text={eyebrow} /> : null}
            <h2 id="full-package-heading" className="np-ed-h2">
              {FULL_PACKAGE_HEADING}
            </h2>
            {intro ? <p className="np-ed-lede">{intro}</p> : null}
          </div>
          <PostJobLink placement="for_employers_package_top" className="np-ed-btn np-ed-btn-cream">
            {postCta} <ArrowRight size={17} aria-hidden="true" />
          </PostJobLink>
        </div>

        <div className="np-ed-broadsheet">
          <div className="np-ed-ledger-top">
            <LedgerCell
              index="01"
              icon="days-live"
              leafMedallion
              title={`${config.durationDays}-day listing`}
              picture={<CalendarPicture />}
            >
              <p className="np-ed-cell-body">{listingRun ?? daysLiveLine()}</p>
              <p className="np-ed-cell-body" style={{ fontSize: 13.5, color: '#6B4655' }}>
                Every post runs {config.durationDays} days, first post and renewals included.
              </p>
            </LedgerCell>

            <LedgerCell index="02" icon="featured" title="Featured badge" picture={<FeaturedPicture />}>
              <p className="np-ed-cell-body">A Featured mark on your post&apos;s card in the job list.</p>
            </LedgerCell>
          </div>

          <div className="np-ed-ledger-mid">
            <LedgerCell index="03" icon="first-in-order" title="First in the default order" picture={<OrderPicture />}>
              <p className="np-ed-cell-body">{FEATURED_ORDER_LINE}</p>
            </LedgerCell>

            <LedgerCell index="04" icon="alert-email" leafMedallion title={ALERT_EMAILS_TITLE} picture={<EnvelopePicture />}>
              <p className="np-ed-cell-body">{ALERT_EMAILS_LINE}</p>
            </LedgerCell>

            <LedgerCell index="05" icon="profile-unlock" title={unlocksLabel()} picture={<UnlockPicture />}>
              <p className="np-ed-cell-body">View full profiles: contact info, resume, LinkedIn.</p>
            </LedgerCell>

            <LedgerCell index="06" icon="messages" leafMedallion title={messagesLabel()} picture={<MessagesPicture />}>
              <p className="np-ed-cell-body">Message candidates directly: no guessing emails.</p>
            </LedgerCell>
          </div>

          <div className="np-ed-ledger-bot">
            <LedgerCell index="07" icon="analytics" title="Live analytics" picture={<AnalyticsPicture />}>
              <p className="np-ed-cell-body">
                Track views, apply clicks and applications for each posting in your dashboard.
              </p>
            </LedgerCell>

            <div className="np-ed-cell np-ed-cell-apricot" style={{ justifyContent: 'space-between' }}>
              <div>
                <div className="np-ed-cell-head">
                  <span className="np-ed-eyebrow" style={{ margin: 0 }}>
                    One flat rate
                  </span>
                  <span className="np-ed-medallion" style={{ background: '#FFF8F2' }} aria-hidden="true">
                    <ClayIcon name="single-post" size={46} />
                  </span>
                </div>
                <h3 className="np-ed-cell-title" style={{ marginTop: 14, fontSize: 'clamp(26px, 2.2vw, 34px)' }}>
                  {headline}
                </h3>
                <p className="np-ed-cell-body" style={{ marginTop: 12, fontSize: 15.5 }}>
                  {ladder}
                </p>
                <div className="np-ed-rate-rule" style={{ margin: '16px 0' }} />
                <p className="np-ed-cell-body" style={{ fontSize: 14, color: '#4E3440' }}>
                  {RENEWAL_LINE} No hidden fees.
                </p>
              </div>
              <div style={{ paddingTop: 12 }}>
                <PostJobLink placement="for_employers_package" className="np-ed-btn">
                  {postCta} <ArrowRight size={17} aria-hidden="true" />
                </PostJobLink>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
