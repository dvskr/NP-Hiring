import { ArrowRight } from 'lucide-react';
import PostJobLink from '@/components/employer/PostJobLink';
import { ClayIcon, type EmployerIconName } from '@/components/employer/marketing/ClayIcon';
import { config } from '@/lib/config';
import { employerPricing } from '@/lib/employer/pricing-bridge';
import { RENEWAL_LINE } from '@/lib/pricing-copy';
import '@/components/employer/marketing/berry-editorial.css';

interface BroadsheetFeature {
  readonly icon: EmployerIconName;
  readonly title: string;
  readonly body: string;
  readonly leaf?: boolean;
}

/**
 * The Berry Editorial rate broadsheet at the top of /pricing: the $0 promo
 * card while config.isPromoActive, the ladder after, then the package ledger.
 * Keeps the `class="bento-grid"` wrapper, the heading outline, and the promo
 * and ladder button rules (tests/regressions/pricing-pages-phase-switch.test.ts).
 */
export function PriceTicket({
  promoActive,
  postCta,
  listingRun,
  ladderIntro,
  packageSection,
}: {
  promoActive: boolean;
  postCta: string;
  listingRun: string;
  ladderIntro: string;
  packageSection: { eyebrow: string; heading: string; intro: string } | null;
}) {
  const saving = employerPricing.firstPostDiscountDollars();

  const features: readonly BroadsheetFeature[] = [
    {
      icon: 'days-live',
      title: `${config.durationDays}-Day Listing`,
      body: listingRun,
      leaf: true,
    },
    {
      icon: 'featured',
      title: 'Featured Badge',
      body: 'Featured highlight on your card across the job list and state pages.',
    },
    {
      icon: 'first-in-order',
      title: 'Top Search Placement',
      body: 'First in the default order of the job list and city or state pages.',
    },
    {
      icon: 'alert-email',
      title: 'Daily Job Alerts',
      body: 'Included in job alert emails sent to matching nurse practitioner subscribers.',
      leaf: true,
    },
    {
      icon: 'profile-unlock',
      title: `${config.limits.candidateUnlocksPerPosting} Candidate Unlocks`,
      body: 'Unlock full profiles with email, resume, and LinkedIn for proactive outreach.',
    },
    {
      icon: 'messages',
      title: `${config.limits.inmailsPerPosting} InMails`,
      body: 'Message nurse practitioners directly on the platform without guessing emails.',
      leaf: true,
    },
    {
      icon: 'analytics',
      title: 'Live Analytics',
      body: 'Track views, apply clicks, and applications per posting in your dashboard.',
    },
  ];

  return (
    <section id="price" aria-labelledby="full-package-heading" style={{ marginTop: 32 }}>
      {!promoActive && packageSection ? (
        <div style={{ marginBottom: 22 }}>
          <p className="np-ed-eyebrow">{packageSection.eyebrow}</p>
          <h2 id="full-package-heading" className="np-ed-h2">
            {packageSection.heading}
          </h2>
          <p className="np-ed-lede">{packageSection.intro}</p>
        </div>
      ) : null}

      <div className="bento-grid">
        <div className="np-ed-rate-sheet">
          {promoActive ? (
            <div className="np-ed-pricing-split" style={{ alignItems: 'center' }}>
              <div>
                <p className="np-ed-eyebrow" style={{ marginBottom: 8 }}>
                  Launch Promo
                </p>
                <h2 id="full-package-heading" className="np-ed-h2" style={{ fontSize: 'clamp(28px, 2.8vw, 40px)' }}>
                  Full Package on Every Post
                </h2>
                <p style={{ margin: '12px 0 0', fontSize: 15.5, lineHeight: 1.58, color: '#4E3440' }}>
                  No tiers. No downgrades. Whether promo, intro, or featured, you get everything. {ladderIntro}
                </p>
                <p style={{ margin: '12px 0 0', fontSize: 13.5, lineHeight: 1.55, color: '#6B4655' }}>
                  {RENEWAL_LINE}
                </p>
              </div>

              <div
                style={{
                  padding: '24px 26px',
                  borderRadius: 24,
                  background: '#FFF8F2',
                  border: '1px solid #EADBD3',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 28, flexWrap: 'wrap' }}>
                  <div>
                    <p style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#9C134F' }}>
                      Through {config.promoEndsLabel}
                    </p>
                    <p className="np-ed-rate-figure" style={{ color: '#9C134F', marginTop: 8 }}>
                      <span>$0</span>
                    </p>
                  </div>
                  <div style={{ paddingLeft: 20, borderLeft: '1px solid #EADBD3' }}>
                    <p style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#6B4655' }}>
                      First paid post
                    </p>
                    <p className="np-ed-rate-figure" style={{ fontSize: 34, color: '#3A1626', marginTop: 8 }}>
                      <span>${config.introPrice}</span>
                    </p>
                  </div>
                </div>
                <div style={{ marginTop: 22 }}>
                  <PostJobLink placement="pricing_panel" className="np-ed-btn np-ed-btn-full">
                    {postCta} <ArrowRight size={17} aria-hidden="true" />
                  </PostJobLink>
                </div>
              </div>
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '18px 36px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 32, flexWrap: 'wrap' }}>
                <div>
                  <p style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#9C134F' }}>
                    First post · Save ${saving}
                  </p>
                  <p className="np-ed-rate-figure" style={{ color: '#9C134F', marginTop: 6 }}>
                    <span>${config.introPrice}</span>
                  </p>
                </div>
                <div style={{ paddingLeft: 24, borderLeft: '1px solid #EADBD3' }}>
                  <p style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#6B4655' }}>
                    Every post after
                  </p>
                  <p className="np-ed-rate-figure" style={{ fontSize: 36, color: '#3A1626', marginTop: 6 }}>
                    <span>${config.postingPrice}</span>
                  </p>
                </div>
              </div>
              <div style={{ maxWidth: 460 }}>
                <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: '#3A1626', fontWeight: 600 }}>
                  Your first post is ${config.introPrice}, ${saving} off the standard ${config.postingPrice}, once per employer domain.
                </p>
                <p style={{ margin: '8px 0 0', fontSize: 13.5, lineHeight: 1.5, color: '#6B4655' }}>
                  {RENEWAL_LINE}
                </p>
              </div>
            </div>
          )}
        </div>

        <ul role="list" className="np-ed-ledger-7" style={{ listStyle: 'none', padding: 0 }}>
          {features.map((item, idx) => (
            <li key={item.title} className="np-ed-ledger-7-item">
              <span
                className={`np-ed-medallion ${item.leaf ? 'np-ed-medallion-leaf' : ''}`}
                style={{ width: 54, height: 60, flex: 'none' }}
                aria-hidden="true"
              >
                <ClayIcon name={item.icon} size={42} />
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                  <span style={{ fontFamily: 'var(--npe-serif)', fontSize: 15, color: '#B8185F' }}>
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <h3
                    style={{
                      margin: 0,
                      fontFamily: 'var(--npe-serif)',
                      fontWeight: 400,
                      fontSize: 20,
                      lineHeight: 1.2,
                      color: '#3A1626',
                    }}
                  >
                    {item.title}
                  </h3>
                </div>
                <p style={{ margin: '6px 0 0', fontSize: 14, lineHeight: 1.52, color: '#4E3440' }}>
                  {item.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
