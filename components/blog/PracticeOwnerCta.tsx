import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { brand } from '@/config/brand';
import { config } from '@/lib/config';

export default function PracticeOwnerCta() {
    const days = config.durationDays;
    return (
        <aside
            aria-label="Hiring for your practice"
            style={{
                marginTop: '32px',
                padding: '26px 24px',
                borderRadius: '24px',
                background: '#FDEEF4',
                border: '1px solid rgba(184, 24, 95, 0.22)',
                display: 'grid',
                gap: '10px',
                textAlign: 'center',
                justifyItems: 'center',
            }}
        >
            <p
                style={{
                    margin: 0,
                    fontFamily: "var(--font-young-serif), var(--font-lora), Georgia, serif",
                    fontStyle: 'normal',
                    fontSize: '21px',
                    fontWeight: 800,
                    color: '#3A1626',
                }}
            >
                Hiring a NP for your practice?
            </p>
            <p
                style={{
                    margin: 0,
                    maxWidth: '50ch',
                    fontSize: '14.5px',
                    lineHeight: 1.6,
                    color: '#6B4655',
                }}
            >
                Post your opening on {brand.name}. Every listing runs {days} days with a Featured badge, direct applications, and Talent Pool access.
            </p>
            <Link
                href="/post-job"
                style={{
                    marginTop: '6px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    minHeight: '42px',
                    padding: '0 22px',
                    borderRadius: '999px',
                    background: '#B8185F',
                    color: '#FFFFFF',
                    fontSize: '14px',
                    fontWeight: 700,
                    textDecoration: 'none',
                }}
            >
                Post a NP job <ArrowRight size={15} aria-hidden />
            </Link>
        </aside>
    );
}
