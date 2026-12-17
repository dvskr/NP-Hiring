import Link from 'next/link';
import { ArrowRight, MapPin } from 'lucide-react';
import { slugify } from '@/lib/utils';

export interface FeaturedTileJob {
  id: string;
  title: string;
  slug: string | null;
  employer: string;
  city: string | null;
  state: string | null;
  isRemote?: boolean;
  jobType?: string | null;
  displaySalary?: string | null;
  normalizedMinSalary?: number | null;
  normalizedMaxSalary?: number | null;
}

const TILE_BACKGROUNDS = ["#FFF2F7","#FFF6EC","#F4F1FF","#EDF9F4"];

function formatPay(job: FeaturedTileJob): string | null {
  if (job.displaySalary && job.displaySalary.trim()) return job.displaySalary.trim();
  if (job.normalizedMinSalary && job.normalizedMaxSalary) {
    return `$${Math.round(job.normalizedMinSalary / 1000)}k–$${Math.round(job.normalizedMaxSalary / 1000)}k/yr`;
  }
  return null;
}

function formatLocation(job: FeaturedTileJob): string {
  if (job.isRemote) return job.state ? `Remote · ${job.state}` : 'Remote';
  return [job.city, job.state].filter(Boolean).join(', ') || 'United States';
}

export default function FeaturedJobTiles({
  jobs,
  title = 'Featured NP jobs',
  subtitle = 'Posted directly on NP Hiring by the employers hiring for them.',
}: {
  readonly jobs: readonly FeaturedTileJob[];
  readonly title?: string;
  readonly subtitle?: string;
}) {
  if (jobs.length === 0) return null;

  return (
    <section aria-labelledby="featured-tiles-heading" style={{ padding: '40px 20px' }}>
      <div style={{ maxWidth: 1140, margin: '0 auto' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginBottom: 22 }}>
          <div>
            <p style={{ margin: '0 0 6px', fontSize: 12, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#B8185F' }}>
              Direct Employer Postings
            </p>
            <h2
              id="featured-tiles-heading"
              style={{ margin: 0, fontFamily: 'var(--font-lora), Georgia, serif', fontSize: 'clamp(24px, 3vw, 34px)', color: '#3A1626', lineHeight: 1.15 }}
            >
              {title}
            </h2>
            <p style={{ margin: '6px 0 0', fontSize: 15, color: '#6B4254' }}>{subtitle}</p>
          </div>
          <Link
            href="/featured"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 700, color: '#8C1047', textDecoration: 'none' }}
          >
            All featured roles <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
          {jobs.map((job, idx) => {
            const href = `/jobs/${job.slug || slugify(job.title, job.id)}`;
            const pay = formatPay(job);
            const bg = TILE_BACKGROUNDS[idx % TILE_BACKGROUNDS.length];
            return (
              <Link
                key={job.id}
                href={href}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 14,
                  padding: 22,
                  borderRadius: 22,
                  background: bg,
                  border: '1px solid #F7C6DB',
                  textDecoration: 'none',
                  color: '#3A1626',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 800,
                        letterSpacing: '0.07em',
                        textTransform: 'uppercase',
                        color: '#8C1047',
                        background: '#FFFFFF',
                        padding: '4px 10px',
                        borderRadius: 999,
                      }}
                    >
                      Featured
                    </span>
                    {job.jobType && (
                      <span style={{ fontSize: 12, fontWeight: 600, color: '#6B4254' }}>{job.jobType}</span>
                    )}
                  </div>
                  <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 800, lineHeight: 1.3, color: '#3A1626' }}>
                    {job.title}
                  </h3>
                  <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#6B4254' }}>{job.employer}</p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingTop: 12, borderTop: '1px solid rgba(15,23,42,0.08)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13, color: '#6B4254' }}>
                    <MapPin size={13} aria-hidden="true" />
                    {formatLocation(job)}
                  </span>
                  {pay && (
                    <span style={{ fontSize: 13.5, fontWeight: 800, color: '#3A1626', fontVariantNumeric: 'tabular-nums' }}>
                      {pay}
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
