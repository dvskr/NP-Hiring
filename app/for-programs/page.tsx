import { brand } from '@/config/brand'
import { Metadata } from 'next'
import Link from 'next/link'
import BreadcrumbSchema from '@/components/BreadcrumbSchema'
import ProgramEmbedBuilder from '@/components/ProgramEmbedBuilder'
import { getPostBySlug } from '@/lib/blog'
import { getSiteStatsOrNull } from '@/lib/site-stats'
import { getStatesCovered } from '@/lib/states-covered'
import {
  COUNT_DISPLAY_FLOOR,
  SUBSCRIBER_DISPLAY_FLOOR,
} from '@/lib/canonical-counts'
import {
  ArrowRight,
  GraduationCap,
  Building2,
  FileBarChart2,
  Mail,
  Check,
  Code2,
  Layout,
  Globe,
} from 'lucide-react'
import Image from 'next/image'
import BerryIcon, { type BerryIconName } from '@/components/berry/BerryIcon'
import FpReveal from './FpReveal'
import './for-programs.css'

export const revalidate = 3600

export const metadata: Metadata = {
  // L-02 / CS-10: brand suffix comes from the root layout title template,
  // once; a manual suffix here rendered "| NP Hiring | NP Hiring".
  title: `For Program Directors: Free ${brand.niche.short} Jobs Widget`,
  description:
    `Help your ${brand.niche.short} students land their first job. Free embeddable jobs widget for your career services page, plus quarterly placement reports for your accreditation file.`,
  alternates: { canonical: `${brand.baseUrl}/for-programs` },
}

/* ═══ Design Tokens — matched to /for-employers ═══ */
const clayCard: React.CSSProperties = {
  background: '#FFFFFF',
  borderRadius: '20px',
  border: '1px solid rgba(255,255,255,0.5)',
  boxShadow:
    '6px 6px 16px rgba(0,0,0,0.06), -3px -3px 10px rgba(255,255,255,0.8), inset 1px 1px 2px rgba(255,255,255,0.6), inset -1px -1px 1px rgba(0,0,0,0.02)',
}

const CONTACT_EMAIL = brand.email.hello
const CONTACT_SUBJECT = encodeURIComponent(`${brand.name} widget for our program`)
const CONTACT_BODY = encodeURIComponent(
  `Hello ${brand.name} team,\n\nI am the program director (or coordinator) at <UNIVERSITY> in <STATE>. I would like to learn more about the free ${brand.niche.short} jobs widget for our career services page.\n\nA few times that work for a 15-minute call:\n  • <DAY/TIME 1>\n  • <DAY/TIME 2>\n  • <DAY/TIME 3>\n\nThank you,\n<NAME>\n<TITLE, PROGRAM>`,
)
const MAILTO = `mailto:${CONTACT_EMAIL}?subject=${CONTACT_SUBJECT}&body=${CONTACT_BODY}`

// Single source of truth for the FAQ content. Both the FAQPage JSON-LD and
// the visible accordion in SECTION 5 consume this list — they cannot
// diverge (repo pattern: app/contact/page.tsx).
const programFaqs = [
  {
    q: 'Is there a cost to my program?',
    a: `No. The widget and the quarterly placement report are both free for accredited ${brand.niche.short} programs. We earn revenue from employers who post jobs on the main site.`,
  },
  {
    q: 'Do you collect data on our students?',
    a: 'No. The widget is anonymous. We track aggregate clicks on the widget itself but never tie clicks to individual students. There are no accounts, no PII, and no cookies set on your students.',
  },
  {
    q: 'What if my IT team cannot add an iframe?',
    a: 'We can also send you a co-branded link that your students can bookmark or that you can add to your LMS. Email us and we will work with you.',
  },
  {
    q: 'How is the placement report compiled?',
    a: `We aggregate the active ${brand.niche.short} listings in your state by setting (outpatient, inpatient, telehealth, etc.), salary range, and employer type. After your widget has been live for approximately 90 days, we add cohort-specific data showing where students from your program have been viewing roles.`,
  },
  {
    q: 'Can I see another program using the widget?',
    a: 'Yes. Once we have a few installs, we share live examples on request. Email us.',
  },
]

/**
 * P4 cross-link — the STUDENT-side counterpart of this page.
 *
 * This page is the program-director half of the flywheel; the applicant
 * half is the "how to evaluate an NP program" decision guide (accreditors,
 * certification eligibility, clinical-placement questions). It names no
 * schools and ranks no programs, so linking it here cannot read as this
 * board rating anyone's program — there is no program dataset in this repo
 * and building one without accreditor-verified data would be a YMYL
 * fabrication with named victims.
 *
 * Resolved through getPostBySlug (lib/blog.ts), the same lookup
 * /blog/<slug> renders with, rather than hardcoded as an href or read from
 * blog_posts directly (the table is empty in production, so that read hid
 * the card): a published row wins, otherwise the authored content/blog
 * .mdx serves the guide, and an unpublished row (an editorial takedown)
 * hides it. The card therefore renders exactly when the link resolves, and
 * never links a 404. getPostBySlug never throws: a failed read falls back
 * to the .mdx.
 */
const PROGRAM_GUIDE_SLUG = 'how-to-evaluate-np-programs'

async function getProgramGuide(): Promise<{ slug: string; title: string } | null> {
  const post = await getPostBySlug(PROGRAM_GUIDE_SLUG)
  return post ? { slug: post.slug, title: post.title } : null
}

interface ProgramsStats {
  totalJobs: number
  /** null when the state count could not be read: the pill is omitted. */
  statesCovered: number | null
  subscribers: number
}

/**
 * Live review 2026-08-17 items #4a/#4d: this page previously ran a FIFTH
 * private "active job" predicate (bare isPublished + not-archived) and a
 * third ad-hoc subscriber definition (`isSubscribed`), and its catch block
 * zero-filled on failure — which the unconditional "+" suffix then rendered
 * as a literal "0+ NPs in Network" pill.
 *
 * Now: job + subscriber totals come from the canonical SiteStat snapshot
 * (lib/site-stats.ts — the same numbers the homepage quotes), states-covered
 * comes from lib/states-covered.ts (the canonical predicate, the 50 states
 * only, the same figure /about shows), and ANY failure returns null so the
 * caller OMITS the stat pills instead of fabricating them (the /press page's
 * omit-not-fabricate rule).
 */
async function getProgramsStats(): Promise<ProgramsStats | null> {
  try {
    const [stats, statesCovered] = await Promise.all([
      getSiteStatsOrNull(),
      getStatesCovered(),
    ])
    if (!stats) return null
    return {
      totalJobs: stats.totalJobs,
      statesCovered,
      subscribers: stats.totalSubscribers,
    }
  } catch {
    return null
  }
}

/** One figure in the strip under the hero: the number, its label, its icon. */
interface StatPill {
  value: string
  label: string
  icon: BerryIconName
}

/** The drawing on each step's stone in How It Works, in step order. */
const STEP_ICONS: BerryIconName[] = ['mail', 'send', 'briefcase']

export default async function ForProgramsPage() {
  const [stats, programGuide] = await Promise.all([
    getProgramsStats(),
    getProgramGuide(),
  ])
  const fmt = (n: number) =>
    n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `${n}`

  // Floor-gated stat pills (live review item #4d): each pill renders only
  // when its real number clears its display floor; below the floor — or when
  // stats are unavailable — the pill is OMITTED entirely. No "+" padding, no
  // zero-fill: a literal "0+ NPs in Network" is what this replaced.
  const statPills: StatPill[] = stats
    ? [
        ...(stats.totalJobs >= COUNT_DISPLAY_FLOOR
          ? [{
              value: fmt(stats.totalJobs),
              label: `Active ${brand.niche.short} Roles`,
              icon: 'briefcase',
            } satisfies StatPill]
          : []),
        ...(stats.statesCovered !== null && stats.statesCovered > 0
          ? [{
              value: String(stats.statesCovered),
              label: 'States Covered',
              icon: 'map',
            } satisfies StatPill]
          : []),
        ...(stats.subscribers >= SUBSCRIBER_DISPLAY_FLOOR
          ? [{
              value: fmt(stats.subscribers),
              label: `${brand.niche.short}s in Network`,
              icon: 'people',
            } satisfies StatPill]
          : []),
      ]
    : []

  return (
    <>
      <BreadcrumbSchema
        items={[
          { name: 'Home', url: brand.baseUrl },
          { name: 'For Program Directors', url: `${brand.baseUrl}/for-programs` },
        ]}
      />

      {/* FAQPage JSON-LD — derives from the SAME programFaqs array the
          visible SECTION 5 accordion renders, so schema and page copy
          cannot diverge (repo pattern: app/contact/page.tsx). */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: programFaqs.map(({ q, a }) => ({
              '@type': 'Question',
              name: q,
              acceptedAnswer: { '@type': 'Answer', text: a },
            })),
          }),
        }}
      />

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 1: HERO + FIGURES (cream). The words beside a shape wall:
          the new graduate in a leaf tint arch, a blush circle with the
          graduation drawing, a berry dot and an apricot petal. Nothing is
          laid over the picture and nothing tilts. The figures strip runs
          under the split.
          ═══════════════════════════════════════════════════════════════ */}
      <section className="fp-hero" aria-labelledby="fp-hero-h">
        <div className="fp-in">
          <div className="fp-hero__split emp-hero-grid">
            <div className="fp-hero__words">
              <h1 id="fp-hero-h" className="fp-h1">
                Help Your {brand.niche.short} Students Land Their{' '}
                <em>
                  First Role
                  <svg
                    className="fp-squiggle"
                    viewBox="0 0 200 18"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path d="M5 11 C 38 3, 66 16, 102 9 S 160 3, 195 8" pathLength={1} />
                  </svg>
                </em>
              </h1>

              <p className="fp-lede">
                Two free tools for accredited {brand.niche.short} programs: an{' '}
                <span className="fp-boxed">embeddable jobs widget</span> for your
                career services page, plus{' '}
                <span className="fp-boxed">quarterly placement reports</span> for
                your accreditation file.
              </p>

              <div className="fp-actions">
                <a
                  href={MAILTO}
                  className="clay-btn"
                  style={{
                    padding: '16px 30px',
                    borderRadius: '16px',
                    fontWeight: 700,
                    fontSize: '15px',
                    background: '#BE185D',
                    color: '#fff',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  Email Us To Get Started <ArrowRight size={17} />
                </a>
                <a
                  href="#offer"
                  className="clay-btn"
                  style={{
                    padding: '16px 30px',
                    borderRadius: '16px',
                    fontWeight: 600,
                    fontSize: '15px',
                    background: '#FFFFFF',
                    color: '#1A2E35',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    border: '1px solid rgba(0,0,0,0.06)',
                  }}
                >
                  See What You Get
                </a>
              </div>

              {/* Who the page is for: the old eyebrow, now under the buttons
                  (no label sits above an H1). */}
              <p className="fp-audience">
                <GraduationCap size={15} strokeWidth={2.25} aria-hidden="true" />
                For {brand.niche.short} Program Directors
              </p>
            </div>

            <div className="fp-wall">
              <div className="fp-wall__t fp-wall__arch">
                <Image
                  src="/images/berry/scenes/new-grad.webp"
                  alt="Watercolour of a new graduate nurse practitioner in a white coat holding her diploma while a senior colleague congratulates her"
                  fill
                  priority
                  sizes="(max-width: 760px) 70vw, (max-width: 1023px) 450px, (max-width: 1600px) 31vw, 490px"
                />
              </div>
              <div className="fp-wall__t fp-wall__round">
                <BerryIcon name="graduation" size={96} title="Graduation cap" />
              </div>
              <div className="fp-wall__t fp-wall__dot" />
              <div className="fp-wall__t fp-wall__petal" />
            </div>
          </div>

          {/* Figures: floor-gated; the whole strip is omitted when no figure
              clears its floor (omit-not-fabricate, review item #4d) */}
          {statPills.length > 0 && (
            <ul className="fp-stats">
              {statPills.map((s) => (
                <li key={s.label} className="fp-stat">
                  <span className="fp-stat__icon">
                    <BerryIcon name={s.icon} size={56} />
                  </span>
                  <span className="fp-stat__words">
                    <span className="fp-stat__value">{s.value}</span>{' '}
                    <span className="fp-stat__label">{s.label}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 2: TWO TOOLS (blush). A heading row, then the placement
          report drawing in an apricot arch beside the bento of cards.
          ═══════════════════════════════════════════════════════════════ */}
      <section id="offer" className="fp-band fp-band--blush" aria-labelledby="fp-offer-h">
        <div className="fp-in">
          <FpReveal className="fp-offer__head">
            <div className="fp-offer__titles">
              <h2 id="fp-offer-h" className="fp-h2">
                Two Tools, <em>Zero</em> Cost
              </h2>
              <p className="fp-sub">
                No fees, no student data shared with us, and no contract.
              </p>
            </div>
            <p className="fp-chip fp-chip--leaf">
              <Check size={15} strokeWidth={2.6} aria-hidden="true" />
              Free For Accredited Programs
            </p>
          </FpReveal>

          <div className="fp-offer__body">
            <FpReveal kind="fade" className="fp-offer__pic" phoneHide>
              <Image
                src="/images/berry/steps/step-employer-track.webp"
                alt=""
                fill
                sizes="(max-width: 1279px) 1px, 330px"
                loading="lazy"
              />
            </FpReveal>
            <FpReveal delay={0.1}>
              <div className="bento-grid fp-bento">
                {/* HERO BENTO — Widget (8 cols, split) */}
                <div
                  className="bento-hero-1 emp-bento-card"
                  style={{
                    ...clayCard,
                    gridColumn: 'span 8',
                    padding: '0',
                    overflow: 'hidden',
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    alignItems: 'center',
                  }}
                >
                  <div style={{ padding: '32px 28px' }}>
                    <div
                      style={{
                        width: '52px',
                        height: '52px',
                        borderRadius: '14px',
                        background: 'linear-gradient(145deg, #FDF2F8, #FCE7F3)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: '16px',
                        boxShadow:
                          '3px 3px 8px rgba(0,0,0,0.05), inset 1px 1px 2px rgba(255,255,255,0.6)',
                      }}
                    >
                      <Building2 size={22} color="#BE185D" strokeWidth={2.25} />
                    </div>
                    <h3
                      className="font-lora"
                      style={{
                        fontSize: '22px',
                        fontWeight: 800,
                        color: '#1A2E35',
                        margin: '0 0 8px',
                      }}
                    >
                      Embeddable Jobs Widget
                    </h3>
                    <p
                      style={{
                        fontSize: '14px',
                        color: '#5A4A42',
                        margin: '0 0 14px',
                        lineHeight: 1.6,
                      }}
                    >
                      One line of HTML on your career services page. It shows
                      the latest {brand.niche.short} roles in your state, refreshes daily,
                      and is co-branded with your program.
                    </p>
                    <a
                      href="#demo"
                      style={{
                        color: '#BE185D',
                        fontSize: '13px',
                        fontWeight: 700,
                        textDecoration: 'none',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      See the live demo <ArrowRight size={14} />
                    </a>
                  </div>
                  {/* A drawing of the widget: decoration, left out on a phone. */}
                  <div
                    data-phone-hide=""
                    style={{
                      height: '100%',
                      background: 'linear-gradient(145deg, #FDF2F8, #FCE7F3)',
                      padding: '24px 20px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <div
                      style={{
                        ...clayCard,
                        width: '100%',
                        maxWidth: '260px',
                        padding: '14px 14px 12px',
                        background: '#FFFFFF',
                      }}
                    >
                      <div
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          color: '#BE185D',
                          textTransform: 'uppercase',
                          letterSpacing: '0.08em',
                          marginBottom: '8px',
                        }}
                      >
                        Latest {brand.niche.short} Jobs
                      </div>
                      {[
                        { t: `Outpatient ${brand.niche.short} (Telehealth)`, c: '#1A2E35' },
                        { t: `Inpatient ${brand.niche.short} at UCSF Medical Center`, c: '#1A2E35' },
                        { t: `Urgent Care ${brand.niche.short} at Bay Area Health`, c: '#1A2E35' },
                      ].map((row, i) => (
                        <div
                          key={i}
                          style={{
                            fontSize: '12px',
                            color: row.c,
                            padding: '7px 0',
                            borderBottom:
                              i < 2 ? '1px solid rgba(0,0,0,0.05)' : 'none',
                          }}
                        >
                          {row.t}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* TALL BENTO — Placement Report (4 cols) */}
                <div
                  className="bento-hero-2 emp-bento-card"
                  style={{
                    ...clayCard,
                    gridColumn: 'span 4',
                    padding: '0',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  {/* A drawing of the report: decoration, left out on a phone. */}
                  <div
                    data-phone-hide=""
                    style={{
                      flex: '0 0 auto',
                      background: 'linear-gradient(145deg, #FFFBEB, #FEF3C7)',
                      padding: '20px 18px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <div
                      style={{
                        ...clayCard,
                        width: '100%',
                        maxWidth: '180px',
                        padding: '14px 12px 10px',
                      }}
                    >
                      <div
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          color: '#B45309',
                          textTransform: 'uppercase',
                          letterSpacing: '0.1em',
                          marginBottom: '8px',
                        }}
                      >
                        Q2 Placement Report
                      </div>
                      {[
                        { l: 'Outpatient', v: '42%', bg: '#BE185D' },
                        { l: 'Telehealth', v: '28%', bg: '#34D399' },
                        { l: 'Inpatient', v: '18%', bg: '#F97316' },
                        { l: 'Other', v: '12%', bg: '#94A3B8' },
                      ].map((row) => (
                        <div
                          key={row.l}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            marginBottom: '6px',
                          }}
                        >
                          <span
                            style={{
                              fontSize: '11px',
                              color: '#5A4A42',
                              width: '64px',
                            }}
                          >
                            {row.l}
                          </span>
                          <div
                            style={{
                              flex: 1,
                              height: '6px',
                              background: 'rgba(0,0,0,0.05)',
                              borderRadius: '999px',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                width: row.v,
                                height: '100%',
                                background: row.bg,
                                borderRadius: '999px',
                              }}
                            />
                          </div>
                          <span
                            style={{
                              fontSize: '10px',
                              fontWeight: 700,
                              color: '#1A2E35',
                              width: '26px',
                              textAlign: 'right',
                            }}
                          >
                            {row.v}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div style={{ padding: '24px 22px', flex: 1 }}>
                    <div
                      style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '12px',
                        background: 'linear-gradient(145deg, #FFFBEB, #FEF3C7)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: '12px',
                        boxShadow:
                          '3px 3px 8px rgba(0,0,0,0.05), inset 1px 1px 2px rgba(255,255,255,0.6)',
                      }}
                    >
                      <FileBarChart2
                        size={20}
                        color="#B45309"
                        strokeWidth={2.25}
                      />
                    </div>
                    <h3
                      className="font-lora"
                      style={{
                        fontSize: '17px',
                        fontWeight: 800,
                        color: '#1A2E35',
                        margin: '0 0 6px',
                      }}
                    >
                      Quarterly Placement Report
                    </h3>
                    <p
                      style={{
                        fontSize: '12.5px',
                        color: '#7A6A62',
                        margin: 0,
                        lineHeight: 1.55,
                      }}
                    >
                      A PDF for your accreditation file covering settings, salaries,
                      and employer types in your state.
                    </p>
                  </div>
                </div>

                {/* WIDE BENTO — Co-Branding (12 cols, fills the second row
                    after Resume Reviewer was removed). Horizontal layout
                    with the badge/icon on the left and copy on the right. */}
                <div
                  className="emp-bento-card"
                  style={{
                    ...clayCard,
                    gridColumn: 'span 12',
                    padding: '28px 32px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '24px',
                    flexWrap: 'wrap',
                    background: 'linear-gradient(145deg, #FDF2F8, #FCE7F3)',
                    border: '2px solid rgba(190,24,93,0.15)',
                  }}
                >
                  <div
                    style={{
                      width: '56px',
                      height: '56px',
                      borderRadius: '14px',
                      background: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      boxShadow:
                        '3px 3px 8px rgba(190,24,93,0.15), inset 1px 1px 2px rgba(255,255,255,0.6)',
                    }}
                  >
                    <GraduationCap
                      size={26}
                      color="#BE185D"
                      strokeWidth={2.25}
                    />
                  </div>
                  <div style={{ flex: 1, minWidth: '240px' }}>
                    <h3
                      className="font-lora"
                      style={{
                        fontSize: '20px',
                        fontWeight: 800,
                        color: '#831843',
                        margin: '0 0 6px',
                      }}
                    >
                      Co-Branded With Your Program
                    </h3>
                    <p
                      style={{
                        fontSize: '14px',
                        color: '#BE185D',
                        margin: 0,
                        lineHeight: 1.55,
                        fontWeight: 500,
                      }}
                    >
                      Your program name appears on the widget, so students recognize
                      it as a service from your school rather than a generic feed.
                    </p>
                  </div>
                </div>
              </div>
            </FpReveal>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 3: LIVE DEMO (the one berry band). A heading row above a
          cream panel holding the embed builder, whose behaviour, generated
          code and copy button stay exactly as they were.
          ═══════════════════════════════════════════════════════════════ */}
      <section id="demo" className="fp-band fp-band--berry" aria-labelledby="fp-demo-h">
        <div className="fp-in fp-demo">
          <FpReveal className="fp-demo__side">
            <h2 id="fp-demo-h" className="fp-h2">
              See The Widget On A <em>Real</em> Page
            </h2>
            <p className="fp-chip fp-chip--on-berry">
              <span className="fp-live-dot" aria-hidden="true" />
              Live Preview
            </p>
            <div className="fp-demo__mark" data-phone-hide="">
              <BerryIcon name="embed" size={120} />
            </div>
          </FpReveal>
          <FpReveal className="fp-demo__panel" delay={0.1}>
            <ProgramEmbedBuilder baseUrl={brand.baseUrl} />
          </FpReveal>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 3.5: HOW TO INSTALL (cream). Right after the embed
          builder, so the flow reads: copy your snippet, here is where to
          paste it, no maintenance and no IT lift. The platform cards run
          as a list beside a stage (a blush circle holding the drawing).
          ═══════════════════════════════════════════════════════════════ */}
      <section className="fp-band fp-band--cream" aria-labelledby="fp-install-h">
        <div className="fp-in">
          <FpReveal className="fp-install__head">
            <h2 id="fp-install-h" className="fp-h2">
              How To <em>Install</em> The Widget
            </h2>
            <p className="fp-sub">
              One line of HTML on your career services page. No account,
              no API key, and no maintenance. Jobs refresh automatically every
              day from our server.
            </p>
            <p className="fp-chip fp-chip--paper">Paste Once, Never Touch Again</p>
          </FpReveal>

          <div className="fp-install__body">
            <ul className="fp-install__list">
              {[
                {
                  icon: Layout,
                  accent: '#2563EB',
                  bg: '#EFF6FF',
                  title: 'WordPress',
                  body: 'Edit the career services page → add a "Custom HTML" block → paste the snippet → publish.',
                },
                {
                  icon: Globe,
                  accent: '#BE185D',
                  bg: '#FDF2F8',
                  title: 'Drupal / Cascade CMS',
                  body: 'Edit the page → insert an "Embed code" or HTML block → switch to source/HTML view → paste.',
                },
                {
                  icon: Code2,
                  accent: '#E86C2C',
                  bg: '#FFF7ED',
                  title: 'Any other site',
                  body: 'Squarespace, Wix, Webflow, Canvas, Blackboard, and plain HTML all support an "Embed" or "Custom Code" block. Paste the snippet in.',
                },
              ].map(({ icon: Icon, accent, bg, title, body }, i) => (
                <li key={title}>
                  <FpReveal delay={i * 0.08}>
                    <div
                      key={title}
                      className="emp-bento-card"
                      style={{
                        ...clayCard,
                        padding: '28px 24px',
                        display: 'flex',
                        flexDirection: 'column',
                      }}
                    >
                      <div
                        style={{
                          width: '48px',
                          height: '48px',
                          borderRadius: '14px',
                          background: bg,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginBottom: '16px',
                          boxShadow:
                            '3px 3px 8px rgba(0,0,0,0.05), inset 1px 1px 2px rgba(255,255,255,0.6)',
                        }}
                      >
                        <Icon size={22} color={accent} strokeWidth={2.25} />
                      </div>
                      <h3
                        className="font-lora"
                        style={{
                          fontSize: '18px',
                          fontWeight: 800,
                          color: '#1A2E35',
                          margin: '0 0 8px',
                        }}
                      >
                        {title}
                      </h3>
                      <p
                        style={{
                          fontSize: '13.5px',
                          color: '#5A4A42',
                          margin: 0,
                          lineHeight: 1.6,
                        }}
                      >
                        {body}
                      </p>
                    </div>
                  </FpReveal>
                </li>
              ))}
            </ul>
            <FpReveal kind="fade" className="fp-install__stage" phoneHide>
              <Image
                src="/images/berry/steps/step-employer-browse.webp"
                alt=""
                fill
                sizes="(max-width: 1023px) 1px, 540px"
                loading="lazy"
              />
            </FpReveal>
          </div>

          {/* "Need help?" below the three cards. */}
          <FpReveal className="fp-install__help">
            <div
              style={{
                ...clayCard,
                marginTop: '24px',
                padding: '20px 28px',
                background: 'linear-gradient(135deg, #FDF2F8, #FFFFFF)',
                border: '1px solid rgba(190,24,93,0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '16px',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <p
                  className="font-lora"
                  style={{
                    fontSize: '15px',
                    fontWeight: 700,
                    color: 'var(--be-ink)',
                    margin: '0 0 2px',
                  }}
                >
                  Not sure how to install it?
                </p>
                <p
                  style={{
                    fontSize: '13px',
                    color: '#5A4A42',
                    margin: 0,
                    lineHeight: 1.5,
                  }}
                >
                  Forward the snippet to your web administrator, or send us your
                  career services URL and we will install it for you.
                </p>
              </div>
              <a
                href={MAILTO}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '11px 20px',
                  borderRadius: '14px',
                  background: '#FFFFFF',
                  color: '#BE185D',
                  textDecoration: 'none',
                  fontWeight: 700,
                  fontSize: '13.5px',
                  border: '1px solid rgba(190,24,93,0.25)',
                  boxShadow:
                    '3px 3px 8px rgba(190,24,93,0.1), -2px -2px 6px rgba(255,255,255,0.7), inset 1px 1px 2px rgba(255,255,255,0.6)',
                  whiteSpace: 'nowrap',
                }}
              >
                <Mail size={14} /> Email us your URL
              </a>
            </div>
          </FpReveal>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 4: HOW IT WORKS (apricot). A route: three stones in a
          gentle wave, each above its step card, joined by a dotted line
          that draws itself as the band scrolls in.
          ═══════════════════════════════════════════════════════════════ */}
      <section className="fp-band fp-band--apricot" aria-labelledby="fp-how-h">
        <div className="fp-in">
          <FpReveal className="fp-how__head">
            <h2 id="fp-how-h" className="fp-h2">
              How It <em>Works</em>
            </h2>
          </FpReveal>

          <div className="fp-how__route">
            <svg
              className="fp-route__line"
              viewBox="0 0 1000 180"
              preserveAspectRatio="none"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M232 63C300 48 360 112 425 110M575 110C640 112 700 48 768 63"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <ol className="fp-route">
              {[
                {
                  step: '01',
                  title: 'Send us an email',
                  body: 'Tell us your university name and state. A two-line reply is all it takes, with no forms.',
                  accent: '#BE185D',
                  bg: '#FDF2F8',
                },
                {
                  step: '02',
                  title: 'We send the embed',
                  body: 'One line of HTML. Give it to your IT team or paste it yourself. Co-branded with your program.',
                  accent: '#E86C2C',
                  bg: '#FFF7ED',
                },
                {
                  step: '03',
                  title: 'Students see fresh roles',
                  body: `Daily-refreshed ${brand.niche.short} roles. We send you a quarterly placement report by email.`,
                  accent: '#A855F7',
                  bg: '#FAF5FF',
                },
              ].map(({ step, title, body, accent, bg }, i) => (
                <li key={step} className="fp-route__step">
                  <FpReveal kind="pop" delay={i * 0.3} className="fp-route__stone" phoneHide>
                    <BerryIcon name={STEP_ICONS[i]} size={84} />
                  </FpReveal>
                  <FpReveal delay={0.15 + i * 0.3}>
                    <div
                      key={step}
                      className="emp-bento-card"
                      style={{
                        ...clayCard,
                        padding: '28px 24px',
                      }}
                    >
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '44px',
                          height: '44px',
                          borderRadius: '12px',
                          background: bg,
                          color: accent,
                          fontWeight: 800,
                          fontSize: '14px',
                          letterSpacing: '0.04em',
                          marginBottom: '14px',
                          boxShadow:
                            '3px 3px 8px rgba(0,0,0,0.05), inset 1px 1px 2px rgba(255,255,255,0.6)',
                        }}
                      >
                        {step}
                      </div>
                      <h3
                        className="font-lora"
                        style={{
                          fontSize: '18px',
                          fontWeight: 800,
                          color: '#1A2E35',
                          margin: '0 0 8px',
                        }}
                      >
                        {title}
                      </h3>
                      <p
                        style={{
                          fontSize: '13.5px',
                          color: '#5A4A42',
                          margin: 0,
                          lineHeight: 1.6,
                        }}
                      >
                        {body}
                      </p>
                    </div>
                  </FpReveal>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 5: FAQ (leaf tint). The heading and a speech bubble beside
          the questions.
          ═══════════════════════════════════════════════════════════════ */}
      <section className="fp-band fp-band--leaf" aria-labelledby="fp-faq-h">
        <div className="fp-in fp-faq">
          <FpReveal className="fp-faq__side">
            <h2 id="fp-faq-h" className="fp-h2">
              Frequently <em>Asked</em>
            </h2>
            <div className="fp-faq__bubble" data-phone-hide="">
              <BerryIcon name="question" size={120} />
            </div>
          </FpReveal>

          <div className="fp-faq__list">
            {programFaqs.map(({ q, a }, i) => (
              <FpReveal key={i} delay={i * 0.06}>
                <details
                  key={i}
                  className="fp-faq__item"
                  style={{
                    ...clayCard,
                    marginBottom: '12px',
                    padding: '18px 22px',
                  }}
                >
                  <summary
                    className="fp-faq__q font-lora"
                    style={{
                      cursor: 'pointer',
                      fontWeight: 700,
                      color: 'var(--be-ink)',
                      fontSize: '15.5px',
                      listStyle: 'none',
                    }}
                  >
                    {q}
                    <span className="fp-faq__mark" aria-hidden="true">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" focusable="false">
                        <path d="M5 12h14" />
                        <path className="fp-faq__mark-v" d="M12 5v14" />
                      </svg>
                    </span>
                  </summary>
                  <p
                    style={{
                      color: '#5A4A42',
                      fontSize: '14px',
                      lineHeight: 1.65,
                      margin: '12px 0 0',
                    }}
                  >
                    {a}
                  </p>
                </details>
              </FpReveal>
            ))}

            {/* P4 cross-link — see getProgramGuide() above. Rendered only when
                /blog/<slug> renders the guide, so this can never be a live 404. */}
            {programGuide && (
              <FpReveal>
                <Link
                  href={`/blog/${programGuide.slug}`}
                  style={{
                    ...clayCard,
                    display: 'block',
                    marginTop: '28px',
                    padding: '22px 24px',
                    textDecoration: 'none',
                  }}
                >
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      color: '#A855F7',
                      textTransform: 'uppercase',
                      letterSpacing: '0.12em',
                    }}
                  >
                    Share with your students
                  </span>
                  <h3
                    style={{
                      fontSize: '17px',
                      fontWeight: 700,
                      color: '#1A2E35',
                      margin: '8px 0 6px',
                      lineHeight: 1.35,
                    }}
                  >
                    {programGuide.title}
                  </h3>
                  <p
                    style={{
                      color: '#5A4A42',
                      fontSize: '13.5px',
                      lineHeight: 1.6,
                      margin: '0 0 10px',
                    }}
                  >
                    A vendor-neutral guide to verifying accreditation, checking
                    certification eligibility, and asking the right clinical-placement
                    questions.
                  </p>
                  <span
                    style={{
                      fontSize: '13px',
                      fontWeight: 600,
                      color: '#BE185D',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    Read the guide <ArrowRight size={14} />
                  </span>
                </Link>
              </FpReveal>
            )}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 6: FINAL CTA (white). Two circles holding the walk to a
          first job, beside the words.
          ═══════════════════════════════════════════════════════════════ */}
      <section className="fp-band fp-band--white" aria-labelledby="fp-cta-h">
        <div className="fp-in fp-cta">
          <FpReveal kind="fade" className="fp-cta__pic" phoneHide>
            <div className="fp-cta__pic-in">
              <Image
                src="/images/berry/steps/seeker-step4-v2.webp"
                alt=""
                fill
                sizes="(max-width: 760px) 1px, (max-width: 1023px) 320px, 420px"
                loading="lazy"
              />
            </div>
          </FpReveal>
          <FpReveal className="fp-cta__words">
            <h2 id="fp-cta-h" className="fp-h2">
              Let&apos;s Help Your Students<br />
              <em>Get Hired</em>
            </h2>
            <p className="fp-sub">
              Send us a short email with your program name and a few times
              that work for a 15-minute introductory call. We will come prepared with
              a sample widget for your state.
            </p>
            <div className="fp-cta__action">
              <a
                href={MAILTO}
                className="clay-btn"
                style={{
                  padding: '16px 32px',
                  borderRadius: '16px',
                  fontWeight: 700,
                  fontSize: '15px',
                  background: '#BE185D',
                  color: '#fff',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <Mail size={16} /> {CONTACT_EMAIL}
              </a>
            </div>
          </FpReveal>
        </div>
      </section>
    </>
  )
}
