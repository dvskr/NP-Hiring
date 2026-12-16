import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { activeIndexableJobWhere as publicJobsWhere } from '@/lib/active-job-filter';
import { brand } from '@/config/brand';

export default async function EmployerPayBenchmark() {
    let totalOpen = 0;
    let medians: number[] = [];
    try {
        const [count, payRows] = await Promise.all([
            prisma.job.count({ where: publicJobsWhere() }),
            prisma.job.findMany({
                where: {
                    AND: [
                        publicJobsWhere(),
                        { normalizedMinSalary: { gte: 40000, lte: 600000 } },
                        { normalizedMaxSalary: { gte: 40000, lte: 600000 } },
                    ],
                },
                select: { normalizedMinSalary: true, normalizedMaxSalary: true },
                take: 1200,
            }),
        ]);
        totalOpen = count;
        medians = payRows
            .map((r) => Math.round(((r.normalizedMinSalary ?? 0) + (r.normalizedMaxSalary ?? 0)) / 2))
            .filter((n) => n >= 40000)
            .sort((a, b) => a - b);
    } catch {
        return null;
    }

    if (medians.length < 5) return null;
    const median = medians[Math.floor(medians.length / 2)];
    const p25 = medians[Math.floor(medians.length * 0.25)];
    const p75 = medians[Math.floor(medians.length * 0.75)];
    const fmt = (n: number) => `$${(Math.round(n / 1000) * 1000).toLocaleString('en-US')}`;

    return (
        <section
            id="pay-benchmark"
            aria-labelledby="pay-benchmark-heading"
            style={{
                marginTop: '28px',
                padding: '22px 24px',
                borderRadius: '24px',
                background: '#FFFFFF',
                border: '1px solid rgba(184, 24, 95, 0.22)',
                display: 'grid',
                gap: '10px',
            }}
        >
            <h2
                id="pay-benchmark-heading"
                style={{
                    margin: 0,
                    fontFamily: "var(--font-young-serif), var(--font-lora), Georgia, serif",
                    fontStyle: 'normal',
                    fontSize: '20px',
                    fontWeight: 800,
                    color: '#3A1626',
                }}
            >
                What Live NP Postings Advertise Right Now
            </h2>
            <p style={{ margin: 0, fontSize: '14.5px', lineHeight: 1.6, color: '#6B4655' }}>
                Across {medians.length.toLocaleString('en-US')} live postings disclosing annual pay on {brand.name} ({totalOpen.toLocaleString('en-US')} total open roles), the median advertised pay is <strong style={{ color: '#3A1626' }}>{fmt(median)}</strong> per year, with the middle half advertising between <strong style={{ color: '#3A1626' }}>{fmt(p25)}</strong> and <strong style={{ color: '#3A1626' }}>{fmt(p75)}</strong>.
            </p>
            <p style={{ margin: 0, fontSize: '13px', color: '#6B4655' }}>
                Figures reflect advertised ranges in live postings, not reported earnings.{' '}
                <Link href="/salary-guide" style={{ color: '#B8185F', fontWeight: 700, textDecoration: 'underline' }}>
                    Explore the full salary guide
                </Link>{' '}
                or{' '}
                <Link href="/for-employers" style={{ color: '#B8185F', fontWeight: 700, textDecoration: 'underline' }}>
                    see how hiring on {brand.name} works
                </Link>.
            </p>
        </section>
    );
}
