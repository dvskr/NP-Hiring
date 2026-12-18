import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Building2, Check, Search } from 'lucide-react';
import { brand } from '@/config/brand';
import { config } from '@/lib/config';
import { BerryEditorialDemo } from '@/components/product-demo/board/BerryEditorialDemo';
import type { PayRange } from '@/components/product-demo/employer/posting-flow';
import '@/components/employer/marketing/berry-editorial.css';

function formatCount(n: number): string {
  if (n >= 1000) return `${Math.floor(n / 100) * 100}+`.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return n.toLocaleString('en-US');
}

/**
 * The hero opens with the page's only H1: no eyebrow above it (owner's rule).
 * The page states the words that carry a claim or a price (`lede`, `terms`);
 * the hero lays them out.
 */
export function EmployerHero({
  host,
  samplePay,
  headline,
  lede,
  receiptTotal,
  receiptStamp,
  terms,
  postCta,
}: {
  host: string;
  samplePay: PayRange | null;
  headline: string;
  /** Under the headline: what the board lists. */
  lede: ReactNode;
  receiptTotal: string;
  receiptStamp: string;
  /** Under the receipt: the price ladder and how long every post runs. */
  terms: ReactNode;
  postCta: string;
}) {
  const points = [receiptTotal, receiptStamp, `Live ${config.durationDays} days`];

  return (
    <>
      <section aria-labelledby="employer-hero-title" className="np-ed np-ed-hero">
        <div className="np-ed-container">
          <div className="np-ed-hero-grid">
            <div>
              <h1 id="employer-hero-title" className="np-ed-hero-h1">
                Hire {brand.niche.long}s
                <br />
                <span className="np-ed-highlight">Post Your {brand.niche.short} Job</span>
              </h1>
              <p className="np-ed-hero-sub">
                {headline}.
                <br />
                {lede}
              </p>

              <div className="np-ed-hero-actions">
                <Link href="/post-job" className="np-ed-btn">
                  {postCta} <ArrowRight size={17} aria-hidden="true" />
                </Link>
                <Link href="/pricing" className="np-ed-btn np-ed-btn-outline">
                  View pricing
                </Link>
              </div>

              <ul className="np-ed-proof-ledger">
                {points.map((point) => (
                  <li key={point} className="np-ed-proof-item">
                    <Check size={16} strokeWidth={2.8} aria-hidden="true" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <p
                style={{
                  margin: '14px 0 0',
                  maxWidth: '62ch',
                  fontSize: 13.5,
                  lineHeight: 1.55,
                  color: 'var(--npe-muted)',
                }}
              >
                {terms}
              </p>
            </div>

            <div className="np-ed-arch-col">
              <div className="np-ed-arch">
                <div className="np-ed-arch-inner">
                  <Image
                    src="/images/berry/scenes/employer-hiring.webp"
                    alt="Clinic director welcoming a nurse practitioner in a sunlit medical office"
                    fill
                    priority
                    sizes="(max-width: 960px) 90vw, 440px"
                    className="np-ed-arch-img"
                  />
                </div>
              </div>
              <div className="np-ed-arch-caption">
                <span>Featured {config.durationDays}-day placement</span>
                <span>{config.limits.candidateUnlocksPerPosting} unlocks &middot; {config.limits.inmailsPerPosting} InMails</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <BerryEditorialDemo host={host} samplePay={samplePay} today={new Date().toISOString()} />
    </>
  );
}

export function EmployerCounts({ totalJobs, totalCompanies }: { totalJobs: number; totalCompanies: number }) {
  if (totalJobs <= 0) return null;
  const counts = [
    { value: formatCount(totalJobs), label: `Live ${brand.niche.short} Jobs`, icon: Search },
    { value: formatCount(totalCompanies), label: 'Hiring Companies', icon: Building2 },
  ];
  return (
    <section aria-label={`${brand.name} today`} className="np-ed np-ed-counts">
      <div className="np-ed-container">
        <div className="np-ed-counts-row">
          <p className="np-ed-eyebrow" style={{ margin: 0 }}>
            Live on {brand.name} today
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px 36px', alignItems: 'center' }}>
            {counts.map(({ value, label, icon: Icon }) => (
              <div key={label} className="np-ed-count-chip">
                <Icon size={17} style={{ color: '#9C134F' }} aria-hidden="true" />
                <span className="np-ed-count-val">{value}</span>
                <span className="np-ed-count-lbl">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
