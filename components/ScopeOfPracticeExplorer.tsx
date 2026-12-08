'use client';

/**
 * Interactive 51-jurisdiction scope-of-practice explorer (P5 sop-hub).
 *
 * Sortable + filterable table over the rows assembled in
 * ScopeOfPracticeData.ts, with no external table/map libraries. Accessibility
 * contract (pinned by tests/regressions/p5-sop-hub-scope-of-practice.test.ts):
 *   - the search input has a visible <label> wired via htmlFor
 *   - tier filters are toggle buttons with aria-pressed
 *   - sortable column headers carry aria-sort and are operated by real
 *     <button> elements (keyboard-native)
 *   - the result count announces changes via aria-live="polite"
 *
 * Tier colours come from sopTierStyle in components/ScopeOfPracticeTones.ts,
 * the same source the page's per-state pills and legend read, so the two
 * surfaces can never drift apart.
 *
 * The Compact (NLC) column renders the tri-state status carried on each
 * row (member / enacted, implementation pending / not a member) with the
 * shared NLC_STATUS_LABELS: enacted-pending states are never collapsed
 * into a member/non-member boolean, and the page's compact section cites
 * the NCSBN roster verification date for the whole column.
 *
 * Design (Berry Editorial, 2026-12-08): a pill search field, the tier
 * filters as pills whose pressed state is berry, and a ruled table on
 * white. Every state lives in the static CSS below, keyed on the
 * attributes the markup already carries (aria-pressed), never on mouse
 * handlers. No link is underlined (owner, 2026-12-09): a state name is set
 * bold in ink and turns berry under the pointer, and the Go to links are
 * bold berry.
 */
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import type { PracticeAuthority } from '@/lib/state-practice-authority';
import {
    NLC_STATUS_LABELS,
    type NlcStatus,
    type SopStateRow,
} from './ScopeOfPracticeData';
import { sopTierStyle } from './ScopeOfPracticeTones';

type TierFilter = 'all' | PracticeAuthority;
type SortKey = 'state' | 'authority';
type SortDir = 'asc' | 'desc';

/** Sort rank for the authority column: most to least autonomous. */
const AUTHORITY_RANK: Record<PracticeAuthority, number> = {
    full: 0,
    reduced: 1,
    restricted: 2,
};

const TIER_FILTERS: { value: TierFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'full', label: 'Full' },
    { value: 'reduced', label: 'Reduced' },
    { value: 'restricted', label: 'Restricted' },
];

/**
 * Badge classes for the Compact (NLC) column: the same pill shape as the
 * authority tiers; apricot deliberately marks the in-between
 * enacted-pending status so it can't be misread as membership.
 */
const NLC_BADGE_CLASSES: Record<NlcStatus, string> = {
    'member': 'sopx-nlc sopx-nlc--member',
    'pending': 'sopx-nlc sopx-nlc--pending',
    'non-member': 'sopx-nlc sopx-nlc--non-member',
};

const EXPLORER_CSS = `
.sopx-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 16px 22px;
    margin-bottom: 18px;
}
.sopx-search { flex: 1 1 320px; min-width: 0; }
.sopx-search label {
    display: block;
    margin-bottom: 8px;
    font-size: 14.5px;
    font-weight: 700;
    color: #3A1626;
}
.sopx-field { position: relative; }
.sopx-field svg {
    position: absolute;
    left: 18px;
    top: 50%;
    transform: translateY(-50%);
    color: #6B4655;
    pointer-events: none;
}
.sopx-field input {
    width: 100%;
    min-height: 52px;
    padding: 0 20px 0 48px;
    border-radius: 999px;
    background: #FFFFFF;
    border: 1px solid #EADBD3;
    color: #3A1626;
    font-size: 16px;
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
}
.sopx-field input::placeholder { color: #6B4655; opacity: 1; }
.sopx-field input:focus { outline: none; border-color: #B8185F; box-shadow: 0 0 0 3px rgba(184, 24, 95, 0.22); }
.sopx-filters { display: flex; flex-wrap: wrap; gap: 8px; }
.sopx-filter {
    min-height: 46px;
    padding: 0 18px;
    border-radius: 999px;
    border: 1px solid #EADBD3;
    background: #FFFFFF;
    color: #3A1626;
    font-size: 15px;
    font-weight: 700;
    cursor: pointer;
    transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease, transform 0.18s ease;
}
.sopx-filter:hover { background: #FBE3EC; border-color: #F3C6D7; transform: translateY(-1px); }
.sopx-filter[aria-pressed="true"] { background: #B8185F; border-color: #B8185F; color: #FFFFFF; }
.sopx-filter[aria-pressed="true"]:hover { background: #9C134F; border-color: #9C134F; }
.sopx-filter:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
.sopx-count { margin: 0 0 10px; font-size: 15px; color: #4E3440; }
.sopx-scroll { overflow-x: auto; border-radius: 8px; }
.sopx-scroll:focus-visible { outline: 3px solid #B8185F; outline-offset: 3px; }
.sopx-table { width: 100%; border-collapse: collapse; font-size: 15px; line-height: 1.5; }
.sopx-table thead th {
    padding: 14px 16px;
    text-align: left;
    vertical-align: bottom;
    font-size: 12.5px;
    font-weight: 700;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    white-space: nowrap;
    color: #6B4655;
    border-bottom: 1px solid #EADBD3;
}
.sopx-table thead th:last-child { text-align: right; }
.sopx-sort {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin: -6px -10px;
    padding: 6px 10px;
    border: 0;
    border-radius: 999px;
    background: none;
    color: #3A1626;
    font: inherit;
    letter-spacing: inherit;
    text-transform: inherit;
    cursor: pointer;
    transition: background-color 0.18s ease, color 0.18s ease;
}
.sopx-sort:hover { background: #FBE3EC; color: #9C134F; }
.sopx-sort:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; }
.sopx-table tbody td {
    padding: 14px 16px;
    vertical-align: middle;
    color: #4E3440;
    border-bottom: 1px solid #EADBD3;
}
.sopx-table tbody tr:hover td { background: #FFF8F2; }
.sopx-empty { text-align: center; padding: 28px 16px; }
.sopx-state { font-weight: 700; color: #3A1626; text-decoration: none; }
.sopx-state:hover { color: #B8185F; }
.sopx-code { margin-left: 6px; font-size: 12.5px; font-weight: 600; color: #6B4655; }
.sopx-pill, .sopx-nlc {
    display: inline-flex;
    align-items: center;
    padding: 3px 11px;
    border-radius: 999px;
    font-size: 13px;
    font-weight: 700;
    white-space: nowrap;
}
.sopx-nlc--member { background: #DCEFE3; color: #23704E; border: 1px solid #B6DBC4; }
.sopx-nlc--pending { background: #FFDCC6; color: #3A1626; border: 1px solid #F2BFA0; }
.sopx-nlc--non-member { background: #FFFFFF; color: #6B4655; border: 1px solid #EADBD3; }
.sopx-details { font-size: 13.5px; line-height: 1.55; }
.sopx-go-cell { text-align: right; white-space: nowrap; }
.sopx-go { display: inline-flex; gap: 14px; font-size: 14px; font-weight: 700; }
.sopx-go a { color: #B8185F; text-decoration: none; }
.sopx-go a:hover { color: #9C134F; }
.sopx-table a:focus-visible { outline: 3px solid #B8185F; outline-offset: 2px; border-radius: 4px; }
@media (prefers-reduced-motion: reduce) {
    .sopx-field input, .sopx-filter, .sopx-sort { transition: none; }
}
/* From 761 to 1279 px the columns ran wider than the sheet and cut the
   Go to links at its edge (1024 and 768). The heads may wrap, the cells
   close up, and the links wrap in their cell, so the table fits. */
@media (min-width: 761px) and (max-width: 1279px) {
    .sopx-table thead th { white-space: normal; }
    .sopx-table thead th, .sopx-table tbody td { padding-left: 10px; padding-right: 10px; }
    .sopx-go { flex-wrap: wrap; justify-content: flex-end; gap: 4px 14px; }
}
/* Below 1024 px the long compact status ("Enacted, implementation
   pending") may take two lines, as a rounded card, not a cut pill. */
@media (min-width: 761px) and (max-width: 1023px) {
    .sopx-nlc { white-space: normal; border-radius: 14px; }
}
@media (max-width: 760px) {
    /* Two by two, so Restricted never sits alone, stretched, on a second line. */
    .sopx-filters { width: 100%; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .sopx-filter { padding: 0 14px; }
    .sopx-table tbody td { border-bottom: 0; }
    .sopx-table tbody tr { border-bottom: 1px solid #EADBD3; }
    .sopx-table tbody tr:hover td { background: none; }
}
`;

interface ScopeOfPracticeExplorerProps {
    rows: ReadonlyArray<SopStateRow>;
}

export default function ScopeOfPracticeExplorer({ rows }: ScopeOfPracticeExplorerProps) {
    const [query, setQuery] = useState('');
    const [tier, setTier] = useState<TierFilter>('all');
    const [sortKey, setSortKey] = useState<SortKey>('state');
    const [sortDir, setSortDir] = useState<SortDir>('asc');

    const tierCounts = useMemo(() => {
        const counts: Record<TierFilter, number> = {
            all: rows.length,
            full: 0,
            reduced: 0,
            restricted: 0,
        };
        for (const row of rows) counts[row.authority] += 1;
        return counts;
    }, [rows]);

    const visibleRows = useMemo(() => {
        const q = query.trim().toLowerCase();
        const filtered = rows.filter((row) => {
            if (tier !== 'all' && row.authority !== tier) return false;
            if (!q) return true;
            return (
                row.name.toLowerCase().includes(q) || row.code.toLowerCase() === q
            );
        });
        const dir = sortDir === 'asc' ? 1 : -1;
        return [...filtered].sort((a, b) => {
            if (sortKey === 'authority') {
                const byRank = AUTHORITY_RANK[a.authority] - AUTHORITY_RANK[b.authority];
                if (byRank !== 0) return byRank * dir;
                return a.name.localeCompare(b.name);
            }
            return a.name.localeCompare(b.name) * dir;
        });
    }, [rows, query, tier, sortKey, sortDir]);

    const toggleSort = (key: SortKey) => {
        if (sortKey === key) {
            setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
            return;
        }
        setSortKey(key);
        setSortDir('asc');
    };

    const ariaSortFor = (key: SortKey): 'ascending' | 'descending' | 'none' => {
        if (sortKey !== key) return 'none';
        return sortDir === 'asc' ? 'ascending' : 'descending';
    };

    const sortArrow = (key: SortKey) =>
        sortKey === key ? (sortDir === 'asc' ? '▲' : '▼') : '↕';

    return (
        <div>
            <style>{EXPLORER_CSS}</style>
            {/* Controls */}
            <div className="sopx-controls">
                <div className="sopx-search">
                    <label htmlFor="sop-state-search">
                        Search by state name or postal code
                    </label>
                    <div className="sopx-field">
                        <Search className="h-5 w-5" aria-hidden="true" />
                        {/* be-input: this field styles itself (.sopx-field input:
                            white ground, ink text), so the site-wide INPUT
                            STANDARDIZATION and INPUT COLORS leave it alone. */}
                        <input
                            id="sop-state-search"
                            className="be-input"
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="e.g., Texas or TX"
                            autoComplete="off"
                        />
                    </div>
                </div>
                <div
                    role="group"
                    aria-label="Filter by practice authority tier"
                    className="sopx-filters"
                >
                    {TIER_FILTERS.map((f) => (
                        <button
                            key={f.value}
                            type="button"
                            aria-pressed={tier === f.value}
                            onClick={() => setTier(f.value)}
                            className="sopx-filter"
                        >
                            {f.label} ({tierCounts[f.value]})
                        </button>
                    ))}
                </div>
            </div>

            {/* Result count: announced to screen readers as filters change */}
            <p aria-live="polite" className="sopx-count">
                Showing {visibleRows.length} of {rows.length} jurisdictions
            </p>

            {/* Table: it fits at every width (stacked on a phone); the box
                still scrolls if a large text size makes it wider, so it is
                named and focusable for a keyboard. */}
            <div className="sopx-scroll" role="region" aria-label="Scope of practice by state" tabIndex={0}>
                <table className="scope-table sopx-table">
                    <thead>
                        <tr>
                            <th aria-sort={ariaSortFor('state')}>
                                <button
                                    type="button"
                                    onClick={() => toggleSort('state')}
                                    className="sopx-sort"
                                >
                                    State <span aria-hidden="true">{sortArrow('state')}</span>
                                </button>
                            </th>
                            <th aria-sort={ariaSortFor('authority')}>
                                <button
                                    type="button"
                                    onClick={() => toggleSort('authority')}
                                    className="sopx-sort"
                                >
                                    Practice authority{' '}
                                    <span aria-hidden="true">{sortArrow('authority')}</span>
                                </button>
                            </th>
                            <th className="hidden md:table-cell">
                                Compact (NLC)
                            </th>
                            <th className="hidden lg:table-cell">
                                What that means here
                            </th>
                            <th>
                                Go to
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {visibleRows.length === 0 && (
                            <tr>
                                <td colSpan={5} className="sopx-empty">
                                    No jurisdictions match. Clear the search or choose a
                                    different tier.
                                </td>
                            </tr>
                        )}
                        {visibleRows.map((row) => (
                            <tr key={row.stateSlug}>
                                <td>
                                    {/* Deep anchor into the per-state detail
                                        section further down this page */}
                                    <a href={`#${row.anchorId}`} className="sopx-state">
                                        {row.name}
                                    </a>
                                    <span className="sopx-code">{row.code}</span>
                                </td>
                                <td>
                                    <span className="sopx-pill" style={sopTierStyle(row.authority)}>
                                        {row.authorityLabel}
                                    </span>
                                </td>
                                <td className="hidden md:table-cell">
                                    <span className={NLC_BADGE_CLASSES[row.nlcStatus]}>
                                        {NLC_STATUS_LABELS[row.nlcStatus]}
                                    </span>
                                </td>
                                <td className="hidden lg:table-cell sopx-details">
                                    {row.details}
                                </td>
                                <td className="sopx-go-cell">
                                    <span className="sopx-go">
                                        {row.licenseGuideHref && (
                                            <Link href={row.licenseGuideHref}>
                                                Licensure
                                            </Link>
                                        )}
                                        <Link href={row.salaryHref}>
                                            Salary
                                        </Link>
                                        <Link href={row.jobsHref}>
                                            Jobs
                                        </Link>
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
