/**
 * /tools — hub for the free tools (P2 #4, #5, #6, #17; P3 #2, #6a, #6b;
 * Tools Suite 2026-11-26).
 *
 * Cards render from TOOLS in ./tools-registry.ts, the same array the
 * /resources tools band reads, so the hub can never advertise a tool that
 * does not exist. The visible count derives from that array too — a
 * hand-typed count goes stale whenever a tool ships.
 */
import { brand } from '@/config/brand';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Activity,
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Briefcase,
  Building2,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  DollarSign,
  FileText,
  GraduationCap,
  Layers,
  Scale,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import Breadcrumbs from '@/components/Breadcrumbs';
import GuidePromo from '@/components/guides/GuidePromo';
import ToolsHubFilterClient, { type HubToolCardItem } from '@/components/tools/ToolsHubFilterClient';
import { EditorialRulerDivider, ToolClayIcon, type ToolClayKind } from '@/components/tools/ToolVisuals';
import { TOOL_ACCENT, TOOL_PAGE_CSS, TOOL_HERO_BG } from '@/components/tools/tool-theme';
import { TOOLS, TOOLS_HUB_PATH, type ToolIconKey } from './tools-registry';

const PAGE_URL = `${brand.baseUrl}${TOOLS_HUB_PATH}`;
const PAGE_TITLE = `Free ${brand.niche.long} Tools and Calculators`;
const PAGE_DESCRIPTION = `Free ${brand.niche.descriptor} tools for clinicians and employers: pay calculators, wRVU and E/M coding, licensure, loan repayment, pay transparency, and clinic ROI.`;
const OG_IMAGE = `${brand.baseUrl}/api/og?title=${encodeURIComponent(`Free ${brand.niche.long} Tools`)}&type=page`;

export const metadata: Metadata = {
  // P7 runtime fix D7: no manual brand suffix — the root layout's title
  // template (`%s | ${brand.name}`) appends it.
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  keywords: [
    `${brand.niche.descriptor} tools and calculators`,
    `free ${brand.niche.short.toLowerCase()} tools`,
    `${brand.niche.descriptor} salary calculator`,
    `${brand.niche.short.toLowerCase()} wrvu calculator`,
    `${brand.niche.short.toLowerCase()} em coding calculator`,
    `${brand.niche.short.toLowerCase()} licensure checker`,
    `${brand.niche.short.toLowerCase()} loan repayment calculator`,
    `${brand.niche.short.toLowerCase()} salary benchmark`,
    'cost per hire calculator',
    'pay transparency checker',
  ],
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    type: 'website',
    url: PAGE_URL,
    images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: PAGE_TITLE }],
  },
  twitter: { card: 'summary_large_image', title: PAGE_TITLE, images: [OG_IMAGE] },
  alternates: { canonical: PAGE_URL },
};

const ICONS: Record<ToolIconKey, LucideIcon> = {
  calculator: Calculator,
  scale: Scale,
  clipboard: ClipboardCheck,
  chart: BarChart3,
  compass: Compass,
  building: Building2,
  briefcase: Briefcase,
  shield: ShieldCheck,
  clock: Clock,
  sparkles: Sparkles,
  layers: Layers,
  check: CheckCircle2,
  graduation: GraduationCap,
  activity: Activity,
  fileText: FileText,
  arrows: ArrowLeftRight,
  dollar: DollarSign,
};

const QUESTION_CARDS: ReadonlyArray<{
  readonly question: string;
  readonly audienceLabel: string;
  readonly audience: 'seeker' | 'employer';
  readonly clay: ToolClayKind;
  readonly picks: ReadonlyArray<{ readonly href: string; readonly label: string; readonly gets: string }>;
}> = [
  {
    question: 'Is this offer actually competitive?',
    audienceLabel: 'For clinicians',
    audience: 'seeker',
    clay: 'pay',
    picks: [
      { href: '/tools/offer-analyzer', label: 'Offer competitiveness analyzer', gets: 'Percentile standing & true worked hourly rate' },
      { href: '/tools/total-comp-comparator', label: 'Offer A vs Offer B comparator', gets: 'Base, bonus, PTO, CME & retirement side by side' },
      { href: '/tools/salary-converter', label: 'Hourly, shift & annual converter', gets: '3x12, 4x10 & charting hours in the open' },
    ],
  },
  {
    question: '1099 contract, W-2, or travel?',
    audienceLabel: 'For clinicians',
    audience: 'seeker',
    clay: 'compare',
    picks: [
      { href: '/tools/1099-vs-w2-calculator', label: '1099 vs W-2 take-home calculator', gets: 'Self-employment tax & benefit break-even rate' },
      { href: '/tools/travel-stipend-calculator', label: 'Locum & travel GSA stipend calculator', gets: 'Tax-free housing stipends vs permanent W-2' },
      { href: '/tools/cost-of-living-comparison', label: 'Cost-of-living salary comparison', gets: 'What a city offer is worth in national dollars' },
    ],
  },
  {
    question: 'Coding, productivity, or moving states?',
    audienceLabel: 'For clinicians',
    audience: 'seeker',
    clay: 'clinical',
    picks: [
      { href: '/tools/wrvu-calculator', label: 'wRVU & productivity bonus calculator', gets: 'CY2026 RVU mix & daily break-even volume' },
      { href: '/tools/em-coding-calculator', label: 'Outpatient E/M & MDM calculator', gets: '2-of-3 MDM matrix & total time (99202-99215)' },
      { href: '/tools/licensure-checker', label: 'Licensure & multi-state planner', gets: 'Practice authority & steps across 51 jurisdictions' },
    ],
  },
  {
    question: 'Hiring, pricing a role, or modeling a clinic?',
    audienceLabel: 'For employers',
    audience: 'employer',
    clay: 'employer',
    picks: [
      { href: '/tools/salary-benchmark', label: 'Employer pay benchmark', gets: 'Live posted median & 25th-75th range by state' },
      { href: '/tools/clinic-profitability-calculator', label: 'Clinic profitability modeler', gets: 'Break-even visits, collections & W-2 vs 1099 margin' },
      { href: '/tools/pay-transparency-checker', label: 'Pay transparency checker', gets: '51-jurisdiction salary disclosure mandates' },
    ],
  },
];

const jsonLd = (obj: object): string =>
  JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');

export default function ToolsHubPage() {
  const hubItems: HubToolCardItem[] = TOOLS.map((tool) => {
    const Icon = ICONS[tool.icon];
    return {
      path: tool.path,
      title: tool.title,
      blurb: tool.blurb,
      badge: tool.badge,
      audience: tool.audience,
      category: tool.category ?? 'Compensation & Offers',
      iconNode: <Icon size={23} />,
    };
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd({
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: PAGE_TITLE,
            description: PAGE_DESCRIPTION,
            url: PAGE_URL,
            publisher: { '@type': 'Organization', '@id': `${brand.baseUrl}/#organization`, name: brand.name, url: brand.baseUrl },
            hasPart: TOOLS.map((tool) => ({
              '@type': 'WebApplication',
              name: tool.title,
              description: tool.blurb,
              url: `${brand.baseUrl}${tool.path}`,
              applicationCategory: tool.applicationCategory,
              operatingSystem: 'Any',
              isAccessibleForFree: true,
              offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            })),
          }),
        }}
      />

      {/* Centered Editorial Letterhead */}
      <div style={{ background: TOOL_HERO_BG }}>
        <section style={{ maxWidth: '1120px', margin: '0 auto', padding: '28px 20px 36px' }}>
          <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Tools' }]} />
          <div className="nptl-letterhead" style={{ marginBottom: 0 }}>
            <span className="nptl-eyebrow">
              Free Tools Suite · {TOOLS.length} Calculators & Checkers
            </span>
            <h1
              className="font-lora"
              style={{
                fontSize: 'clamp(2rem, 1.45rem + 2.2vw, 3.1rem)',
                fontWeight: 700,
                lineHeight: 1.12,
                color: '#1A2E35',
                margin: 0,
              }}
            >
              {brand.niche.short} career &amp; hiring tools
            </h1>
            <p style={{ fontSize: '17px', color: '#5A4A42', lineHeight: 1.65, maxWidth: '640px', margin: 0 }}>
              {TOOLS.length} tools built on the same data as the rest of this site: live postings, published
              federal tax and fee schedules, sourced regulatory data, and our own published prices.
            </p>
            <p style={{ fontSize: '13px', fontWeight: 500, color: '#586779', margin: 0 }}>
              No signup required · Figures stay in your browser · Open assumptions on every page
            </p>
            <EditorialRulerDivider accent={TOOL_ACCENT} />
          </div>
        </section>
      </div>

      {/* Start with your question — Deepened Desk Bento */}
      <section className="nptl-chooser-section" aria-labelledby="hub-questions-heading">
        <div style={{ maxWidth: '1120px', margin: '0 auto' }}>
          <h2
            id="hub-questions-heading"
            className="font-lora"
            style={{
              fontSize: 'clamp(1.45rem, 1.2rem + 1vw, 1.95rem)',
              fontWeight: 700,
              color: '#1A2E35',
              textAlign: 'center',
              margin: '0 0 24px',
            }}
          >
            Start with the question in front of you
          </h2>
          <div className="nptl-chooser-grid">
            {QUESTION_CARDS.map((card) => (
              <div key={card.question} className="nptl-chooser-card">
                <div className="nptl-chooser-head">
                  <ToolClayIcon kind={card.clay} size={64} />
                  <div style={{ minWidth: 0 }}>
                    <span
                      style={{
                        display: 'inline-block',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        letterSpacing: '0.08em',
                        textTransform: 'uppercase',
                        color: card.audience === 'employer' ? '#3730A3' : '#9D174D',
                        marginBottom: '4px',
                      }}
                    >
                      {card.audienceLabel}
                    </span>
                    <h3
                      className="font-lora"
                      style={{ fontSize: '20px', fontWeight: 700, color: '#1A2E35', margin: 0, lineHeight: 1.25 }}
                    >
                      {card.question}
                    </h3>
                  </div>
                </div>
                <ul className="nptl-chooser-links">
                  {card.picks.map((pick) => (
                    <li key={pick.href}>
                      <Link href={pick.href} className="nptl-chooser-link">
                        <span style={{ display: 'grid', gap: '2px', minWidth: 0 }}>
                          <span
                            className="nptl-chooser-link-title"
                            style={{ fontSize: '15px', fontWeight: 600, color: card.audience === 'employer' ? '#3730A3' : '#9D174D' }}
                          >
                            {pick.label}
                          </span>
                          <span style={{ fontSize: '13px', color: '#5A4A42', lineHeight: 1.45 }}>{pick.gets}</span>
                        </span>
                        <ArrowRight className="nptl-arrow" size={16} color={card.audience === 'employer' ? '#3730A3' : '#9D174D'} aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Full Directory & Filter */}
      <div style={{ background: TOOL_HERO_BG }}>
        <section style={{ maxWidth: '1120px', margin: '0 auto', padding: '52px 20px 64px' }} aria-labelledby="hub-all-tools-heading">
          <h2
            id="hub-all-tools-heading"
            className="font-lora"
            style={{
              fontSize: 'clamp(1.45rem, 1.2rem + 1vw, 1.95rem)',
              fontWeight: 700,
              color: '#1A2E35',
              textAlign: 'center',
              margin: '0 0 26px',
            }}
          >
            All {TOOLS.length} free tools
          </h2>

          <ToolsHubFilterClient items={hubItems} />

          <GuidePromo
            slug="career-bundle"
            heading="Ready for the interview and the offer?"
            pitch="Four guides: the first-year roadmap, interview answers, negotiation scripts and the pay data behind your ask."
            style={{ marginTop: '44px' }}
          />
        </section>
      </div>

      {/* Editorial Reading Band */}
      <section style={{ background: '#F4E9E0', padding: '56px 20px 68px', borderTop: '1px solid rgba(26, 46, 53, 0.08)' }}>
        <div style={{ maxWidth: '820px', margin: '0 auto', textAlign: 'center' }}>
          <h2 className="font-lora" style={{ fontSize: '26px', fontWeight: 700, color: '#1A2E35', margin: '0 0 22px' }}>
            Prefer to read?
          </h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '10px' }}>
            {[
              { href: '/resources', label: 'Career resources' },
              { href: '/salary-guide', label: `${brand.niche.short} salary guide` },
              { href: '/resources/1099-vs-w2', label: '1099 vs W2 guide' },
              { href: '/resources/fpa-guide', label: 'Full practice authority' },
              { href: '/for-employers/resources', label: 'Employer resources' },
            ].map((l) => (
              <Link
                key={l.href}
                href={l.href}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '11px 20px',
                  borderRadius: '999px',
                  background: '#FFFFFF',
                  border: '1px solid rgba(26, 46, 53, 0.12)',
                  boxShadow: '0 2px 6px rgba(26, 46, 53, 0.05)',
                  color: '#9D174D',
                  fontSize: '14px',
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                {l.label} <ArrowRight size={14} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <style>{TOOL_PAGE_CSS}</style>
      <style>{`
        @media (max-width: 780px) {
          .tools-hub-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </>
  );
}
