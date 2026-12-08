/**
 * The salary guide's measured pay breakdowns (salary build 2026-11, spec
 * Item 2): advertised pay by specialty, work mode, employment type and
 * experience, from the NP Pay Report snapshot (lib/reports/np-pay.ts), the
 * same figures /reports/np-pay publishes. They replace the experience,
 * setting and specialty premium tables, which were uncited editorial
 * estimates.
 *
 * Each row is the one engine's median advertised pay with its n in
 * employers, and the middle half where the full tier allows. A scope below
 * the median tier is OMITTED here (the report lists it with the reason), so
 * this page never prints "$0" or an empty figure.
 *
 * Berry Editorial (2026-12-08): a cream band. The specialty table leads at
 * the left, work mode and employment type stand beside it, and the
 * experience table runs the full width on leaf tint. Each row carries a
 * small bar: its median as a share of the highest median in its own table,
 * a picture of the gap beside the figure it is drawn from. The styles are
 * in salary-guide.css and salary-berry.css (imported by the page).
 */
import Link from 'next/link';
import { brand } from '@/config/brand';
import { BENCHMARK_MIN_EMPLOYERS } from '@/components/tools/benchmark-model';
import { NP_PAY_REPORT_PATH, usd, type NpPayScopeRow, type NpPaySnapshot } from '@/lib/reports/np-pay-model';
import { publishedByMedian } from '@/lib/salary-guide-hub-faq';
import { RevealGroup, Rise } from './berry-reveal';

interface Group {
    id: string;
    title: string;
    scopeLabel: string;
    rows: NpPayScopeRow[];
    note: string;
}

function GroupTable({ group, wide = false }: { group: Group; wide?: boolean }) {
    const rows = publishedByMedian(group.rows);
    const top = rows.reduce((max, row) => Math.max(max, row.median ?? 0), 0);
    return (
        <div id={group.id} className={wide ? 'sgx-pay-card sgx-pay-wide' : 'sgx-pay-card'}>
            <h3 id={`${group.id}-title`} className="sgx-pay-title">{group.title}</h3>
            {rows.length > 0 ? (
                // Named and focusable, so a keyboard can scroll the table if a
                // large text size makes it wider than its card.
                <div className="sgx-pay-scroll" role="region" aria-labelledby={`${group.id}-title`} tabIndex={0}>
                    <table className="phone-fit phone-fit-flush slr-table">
                        <thead>
                            <tr>
                                <th scope="col">{group.scopeLabel}</th>
                                <th scope="col">Median advertised pay</th>
                                <th scope="col">Employers</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row) => (
                                <tr key={row.scope}>
                                    <th scope="row">
                                        <span className="sgx-pay-name">
                                            {row.href ? <Link href={row.href}>{row.scope}</Link> : row.scope}
                                        </span>
                                        {top > 0 && (
                                            <span className="sgx-pay-bar" aria-hidden="true">
                                                <span style={{ width: `${Math.round(((row.median as number) / top) * 100)}%` }} />
                                            </span>
                                        )}
                                    </th>
                                    <td className="slr-strong">
                                        {usd(row.median as number)}
                                        {row.p25 !== null && row.p75 !== null && (
                                            <span className="slr-small">
                                                middle half {usd(row.p25)} to {usd(row.p75)}
                                            </span>
                                        )}
                                    </td>
                                    <td className="slr-soft">{row.employers}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <p className="sgx-pay-empty">
                    Fewer than {BENCHMARK_MIN_EMPLOYERS} employers disclose pay for each of these in live postings right now, so no median is published.
                </p>
            )}
            <p className="sgx-pay-note">{group.note}</p>
        </div>
    );
}

export default function AdvertisedPaySection({ snapshot, asOfLabel }: { snapshot: NpPaySnapshot; asOfLabel: string }) {
    const groups: Group[] = [
        { id: 'pay-by-specialty', title: 'By specialty', scopeLabel: 'Specialty', rows: snapshot.specialties, note: 'Each specialty links its own salary guide. CRNA and CNM pay is reported on those roles’ own pages, never inside an NP figure.' },
        { id: 'pay-by-work-mode', title: 'By work mode', scopeLabel: 'Work mode', rows: snapshot.workModes, note: 'From each posting’s own work mode fields.' },
        { id: 'pay-by-employment-type', title: 'By employment type', scopeLabel: 'Employment type', rows: snapshot.employmentTypes, note: 'From each posting’s category tags. Rows overlap with the work modes.' },
        { id: 'pay-by-experience', title: 'By experience asked for', scopeLabel: 'Roles', rows: snapshot.experience, note: 'Buckets overlap: a role asking for 5 or more years also asks for 3 or more.' },
    ];
    const [specialty, workMode, employmentType, experience] = groups;
    return (
        <section id="advertised-pay" className="slr-band slr-on-cream">
            <div className="slr-inner">
                <div className="slr-head">
                    <h2 className="slr-h2">
                        <em>Advertised</em> {brand.niche.short} Pay by Specialty, Work Mode and Experience
                    </h2>
                    <p className="slr-sub">
                        The median pay employers advertise in live {brand.niche.short} postings on {brand.name} as of {asOfLabel}, each employer counted once. A row appears once at least {BENCHMARK_MIN_EMPLOYERS} employers disclose pay for it; the full breakdown, with the rows below that line, is in the{' '}
                        <Link href={NP_PAY_REPORT_PATH} className="slr-link">NP Pay Report</Link>.
                    </p>
                </div>
                <RevealGroup className="sgx-pay-cols">
                    <Rise>
                        <GroupTable group={specialty} />
                    </Rise>
                    <div className="sgx-pay-side">
                        <Rise>
                            <GroupTable group={workMode} />
                        </Rise>
                        <Rise>
                            <GroupTable group={employmentType} />
                        </Rise>
                    </div>
                </RevealGroup>
                <GroupTable group={experience} wide />
                <p className="sgx-pay-foot">
                    How each factor shows up in a real offer:{' '}
                    <Link href="/blog/np-salary-guide" className="slr-link">What moves NP pay</Link>
                </p>
            </div>
        </section>
    );
}
