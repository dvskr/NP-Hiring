import type { CSSProperties } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Minus, X, type LucideIcon } from 'lucide-react';
import { brand } from '@/config/brand';
import PostJobLink from '@/components/employer/PostJobLink';
import { COMPARISON_PARTIAL_COLOR } from '@/lib/competitor-comparison';
import { employerComparisonRows, type ComparisonRow } from '@/lib/employer-comparison';
import { ClayIcon, type EmployerIconName } from './ClayIcon';
import {
  AFTER_HEADING,
  AFTER_LEDE,
  CLOSING_HEADING,
  COMPARISON_EYEBROW,
  COMPARISON_HEADING,
  COMPARISON_LEDE,
  COMPARISON_SITES,
  COMPARISON_WORDS,
  HOW_TO_BUY_EYEBROW,
  HOW_TO_BUY_HEADING,
  HOW_TO_BUY_LEDE,
  POST_A_JOB,
  WHERE_HEADING,
  WHERE_ITEMS,
  afterYouPostSteps,
  firstPostLine,
  howToBuyOptions,
  whereLede,
  type BuyOption,
  type BuyOptionId,
  type ComparisonWord,
} from './copy';
import './berry-editorial.css';

const COMPARE_ICONS: Record<ComparisonWord, LucideIcon> = {
  yes: Check,
  partial: Minus,
  no: X,
};

function wordOf(cell: ComparisonRow['us']): ComparisonWord {
  if (cell === true) return 'yes';
  return cell === 'partial' ? 'partial' : 'no';
}

const BUY_ICONS: Record<BuyOptionId, EmployerIconName> = {
  single: 'single-post',
  pack: 'post-pack',
  plan: 'plan',
};

function optionTitle(option: BuyOption): string {
  return option.lead.replace(/:\s*$/, '');
}

function optionSentence(option: BuyOption): string {
  return option.text.charAt(0).toUpperCase() + option.text.slice(1);
}

/**
 * The "How We Compare" table on /pricing and /for-employers, on Cream #FFF8F2.
 *
 * Its rows are the ONE audited set, lib/employer-comparison.ts (live review
 * item 8c, WP-5), whose header keeps the cell-honesty rules: each page reads
 * them per render with employerComparisonRows(now) and passes them in, so the
 * table switches when the promo ends. A page that passes none gets the same
 * audited rows for the moment it renders. The note under the table is the
 * qualifying footnote that set of rows was approved with: competitor columns
 * describe documented standard offerings, and a reader can report a stale one.
 */
export function BerryComparison({
  heading = COMPARISON_HEADING,
  id = 'compare',
  rows,
}: {
  heading?: string;
  id?: string;
  rows?: readonly ComparisonRow[];
}) {
  const headingId = `${id}-heading`;
  const tableRows = rows ?? employerComparisonRows(new Date());
  return (
    <section id={id} aria-labelledby={headingId} className="np-ed np-ed-cream-band">
      <div className="np-ed-container">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: '20px 32px',
          }}
        >
          <div>
            <p className="np-ed-eyebrow">{COMPARISON_EYEBROW}</p>
            <h2 id={headingId} className="np-ed-h2">
              {heading}
            </h2>
            <p className="np-ed-lede">{COMPARISON_LEDE}</p>
          </div>
          <span
            className="np-ed-medallion"
            style={{ width: 76, height: 84, flex: 'none' }}
            aria-hidden="true"
          >
            <ClayIcon name="first-in-order" size={58} />
          </span>
        </div>

        <div className="np-ed-compare-sheet">
          <div style={{ overflowX: 'auto' }}>
            <table
              role="table"
              className="np-ed-compare-table"
              aria-labelledby={headingId}
              style={{ '--emk-partial': COMPARISON_PARTIAL_COLOR } as CSSProperties}
            >
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col">
                    Feature
                  </th>
                  {COMPARISON_SITES.map((site) => (
                    <th key={site.id} role="columnheader" scope="col" data-site={site.id}>
                      {site.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody role="rowgroup">
                {tableRows.map((row) => (
                  <tr key={row.feature} role="row">
                    <th
                      role="rowheader"
                      scope="row"
                      style={{ fontWeight: 600, color: '#3A1626' }}
                    >
                      <span style={{ display: 'block' }}>{row.feature}</span>
                      {row.note ? (
                        <span
                          style={{
                            display: 'block',
                            marginTop: 3,
                            fontSize: 12.5,
                            fontWeight: 500,
                            color: '#6B4655',
                          }}
                        >
                          {row.note}
                        </span>
                      ) : null}
                    </th>
                    {COMPARISON_SITES.map((site) => {
                      const word = wordOf(row[site.id]);
                      const Icon = COMPARE_ICONS[word];
                      const toneColor =
                        word === 'yes'
                          ? site.id === 'us'
                            ? '#23704E'
                            : '#2E6E52'
                          : word === 'partial'
                            ? COMPARISON_PARTIAL_COLOR
                            : '#7D5C6A';
                      return (
                        <td
                          key={site.id}
                          role="cell"
                          data-site={site.id}
                          data-value={word}
                        >
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 7,
                              color: toneColor,
                              fontWeight: site.id === 'us' || word === 'yes' ? 700 : 600,
                            }}
                          >
                            <Icon size={16} strokeWidth={2.5} aria-hidden="true" />
                            <span>{COMPARISON_WORDS[word]}</span>
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p
            style={{
              margin: 0,
              padding: '14px 20px',
              background: '#FFF8F2',
              fontSize: 12.5,
              lineHeight: 1.5,
              color: '#6B4655',
            }}
          >
            {COMPARISON_WORDS.partial} means the capability exists but is restricted, costs extra, or varies by plan.
            The Indeed and LinkedIn columns describe their publicly documented standard offerings, which change
            often, so check their sites before deciding. Spot something out of date?{' '}
            <a href={`mailto:${brand.email.contact}`} style={{ color: '#9C134F', fontWeight: 600 }}>
              Tell us
            </a>{' '}
            and we will correct it.
          </p>
        </div>
      </div>
    </section>
  );
}

/**
 * "How to buy" as Apricot #FFDCC6 editorial rate folios: Cream and Blush
 * rate sheets separated by 1px hairlines.
 */
export function BerryHowToBuy({
  packsHref = '/pricing#credit-packs',
  placement = 'for_employers_how_to_buy',
}: {
  packsHref?: string;
  placement?: string;
}) {
  const options = howToBuyOptions(false);
  const hrefs: Record<BuyOptionId, string> = {
    single: '/post-job',
    pack: packsHref,
    plan: '/pricing',
  };

  return (
    <section
      id="how-to-buy"
      aria-labelledby="how-to-buy-heading"
      className="np-ed np-ed-apricot-band"
    >
      <div className="np-ed-container">
        <p className="np-ed-eyebrow">{HOW_TO_BUY_EYEBROW}</p>
        <h2 id="how-to-buy-heading" className="np-ed-h2">
          {HOW_TO_BUY_HEADING}
        </h2>
        <p className="np-ed-lede">{HOW_TO_BUY_LEDE}</p>

        <ul role="list" className="np-ed-folios-grid" data-cols={options.length} style={{ listStyle: 'none', padding: 0 }}>
          {options.map((option, idx) => {
            const isSingle = option.id === 'single';
            const titleId = `how-to-buy-${option.id}`;
            return (
              <li key={option.id}>
                <article
                  aria-labelledby={titleId}
                  className="np-ed-rate-folio"
                  data-tone={isSingle ? 'cream' : 'blush'}
                  style={{ height: '100%' }}
                >
                  <div>
                    <div className="np-ed-cell-head">
                      <span className="np-ed-cell-idx">{String(idx + 1).padStart(2, '0')}</span>
                      <span
                        className={`np-ed-medallion ${isSingle ? '' : 'np-ed-medallion-leaf'}`}
                        aria-hidden="true"
                      >
                        <ClayIcon name={BUY_ICONS[option.id]} size={46} />
                      </span>
                    </div>

                    <h3
                      id={titleId}
                      style={{
                        margin: '14px 0 0',
                        fontFamily: 'var(--npe-serif)',
                        fontWeight: 400,
                        fontSize: 28,
                        lineHeight: 1.15,
                        color: '#3A1626',
                      }}
                    >
                      {optionTitle(option)}
                    </h3>

                    <p className="np-ed-rate-figure" style={{ color: '#9C134F' }}>
                      {option.price.from ? (
                        <span
                          style={{
                            fontFamily: 'var(--npe-sans)',
                            fontSize: 14,
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.08em',
                            color: '#6B4655',
                            marginRight: 8,
                          }}
                        >
                          from
                        </span>
                      ) : null}
                      <span>${option.price.figure}</span>
                      <span
                        style={{
                          fontFamily: 'var(--npe-sans)',
                          fontSize: 15,
                          fontWeight: 600,
                          color: '#4E3440',
                          marginLeft: 8,
                        }}
                      >
                        {option.price.unit}
                      </span>
                    </p>
                    {option.price.then ? (
                      <p style={{ margin: '4px 0 0', fontSize: 13.5, fontWeight: 600, color: '#6B4655' }}>
                        {option.price.then}
                      </p>
                    ) : null}

                    <div className="np-ed-rate-rule" style={{ marginTop: 18, marginBottom: 16 }} />

                    <p style={{ margin: 0, fontSize: 15, lineHeight: 1.58, color: '#4E3440' }}>
                      {optionSentence(option)}
                    </p>
                  </div>

                  <div style={{ paddingTop: 10 }}>
                    {isSingle ? (
                      <PostJobLink placement={placement} className="np-ed-btn np-ed-btn-full">
                        {option.action} <ArrowRight size={17} aria-hidden="true" />
                      </PostJobLink>
                    ) : (
                      <Link href={hrefs[option.id]} className="np-ed-btn np-ed-btn-outline" style={{ width: '100%' }}>
                        {option.action} <ArrowRight size={17} aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/**
 * NP Hiring — Blush #FBE3EC Editorial 2-column summary for /pricing.
 * Uses `<p>` titles (never `h2`/`h3`) to keep /pricing's strict heading outline intact.
 */
export function BerryPricingHighlights() {
  const afterSteps = afterYouPostSteps();
  return (
    <section aria-label="Placement and tools included" className="np-ed np-ed-blush-band">
      <div className="np-ed-container">
        <div className="np-ed-folios-grid" data-cols="2" style={{ marginTop: 0 }}>
          <div className="np-ed-rate-folio" data-tone="cream">
            <div>
              <p className="np-ed-eyebrow">Placement</p>
              <p
                style={{
                  margin: 0,
                  fontFamily: 'var(--npe-serif)',
                  fontSize: 'clamp(26px, 2.3vw, 34px)',
                  lineHeight: 1.12,
                  color: '#3A1626',
                }}
              >
                {WHERE_HEADING}
              </p>
              <p style={{ margin: '10px 0 20px', fontSize: 15, lineHeight: 1.55, color: '#4E3440' }}>
                {whereLede()}
              </p>
              <ol
                style={{
                  listStyle: 'none',
                  margin: 0,
                  padding: 0,
                  borderTop: '1px solid #EADBD3',
                }}
              >
                {WHERE_ITEMS.map((item, idx) => (
                  <li
                    key={item.id}
                    style={{
                      display: 'flex',
                      gap: 14,
                      padding: '12px 0',
                      borderBottom: '1px solid #EADBD3',
                      fontSize: 14.5,
                      lineHeight: 1.5,
                      color: '#4E3440',
                    }}
                  >
                    <span style={{ fontFamily: 'var(--npe-serif)', color: '#B8185F', minWidth: 22 }}>
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span>
                      <strong style={{ color: '#3A1626' }}>{item.lead}</strong>
                      {item.text.slice(item.lead.length)}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="np-ed-rate-folio" data-tone="cream">
            <div>
              <p className="np-ed-eyebrow">Included with every post</p>
              <p
                style={{
                  margin: 0,
                  fontFamily: 'var(--npe-serif)',
                  fontSize: 'clamp(26px, 2.3vw, 34px)',
                  lineHeight: 1.12,
                  color: '#3A1626',
                }}
              >
                {AFTER_HEADING}
              </p>
              <p style={{ margin: '10px 0 20px', fontSize: 15, lineHeight: 1.55, color: '#4E3440' }}>
                {AFTER_LEDE}
              </p>
              <ol
                style={{
                  listStyle: 'none',
                  margin: 0,
                  padding: 0,
                  borderTop: '1px solid #EADBD3',
                }}
              >
                {afterSteps.map((step, idx) => (
                  <li
                    key={step.id}
                    style={{
                      display: 'flex',
                      gap: 14,
                      padding: '16px 0',
                      borderBottom: '1px solid #EADBD3',
                      fontSize: 14.5,
                      lineHeight: 1.55,
                      color: '#4E3440',
                    }}
                  >
                    <span style={{ fontFamily: 'var(--npe-serif)', color: '#23704E', minWidth: 22 }}>
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span>
                      <strong style={{ color: '#3A1626' }}>{step.lead}</strong> {step.text}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * The closing band: a Deep Plum #3A1626 editorial masthead with the post a
 * job button.
 */
export function BerryClosingPost({
  placement,
  secondary,
  heading = CLOSING_HEADING,
  headingTag: Heading = 'h2',
  line,
  ctaLabel = POST_A_JOB,
}: {
  placement: string;
  secondary?: { href: string; label: string };
  heading?: string;
  headingTag?: 'h2' | 'h3';
  line?: string;
  ctaLabel?: string;
}) {
  return (
    <section id="post" aria-labelledby="closing-post-heading" className="np-ed np-ed-closing-plum">
      <div className="np-ed-container" style={{ maxWidth: 820 }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }} aria-hidden="true">
          <span
            className="np-ed-medallion"
            style={{
              width: 72,
              height: 80,
              background: 'radial-gradient(circle at 50% 42%, #FFF3EA 0%, #FFDCC6 100%)',
            }}
          >
            <ClayIcon name="single-post" size={52} />
          </span>
        </div>
        <Heading id="closing-post-heading" className="np-ed-h2">
          {heading}
        </Heading>
        <p className="np-ed-lede">{line ?? firstPostLine()}</p>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 14,
            marginTop: 28,
          }}
        >
          <PostJobLink placement={placement} className="np-ed-btn np-ed-btn-cream">
            {ctaLabel} <ArrowRight size={17} aria-hidden="true" />
          </PostJobLink>
          {secondary ? (
            <Link href={secondary.href} className="np-ed-btn np-ed-btn-outline-light">
              {secondary.label}
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}
