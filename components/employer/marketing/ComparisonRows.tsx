/**
 * The comparison with Indeed and LinkedIn on /for-employers and /pricing (EMPLOYER-JOURNEY, unit P1).
 *
 * It was a four-column table of ticks and crosses: a cell said nothing to a screen reader, colour was the only sign,
 * and on a phone the columns were squeezed. Now every cell says a word (Yes, Partial, No) beside its icon, and under
 * 640px each feature is a row of its own with the three sites side by side, each named (marketing.css).
 *
 * It stays a real table, with its roles written out: a stylesheet that lays a table out as blocks makes some
 * browsers forget what it is. The rows and the month they were checked come from lib/competitor-comparison.ts,
 * whose rule stands: a cell about another site says only what that site's own pages say.
 */
import type { CSSProperties } from 'react';
import Image from 'next/image';
import { Check, Minus, X, type LucideIcon } from 'lucide-react';
import {
    COMPARISON_CHECKED_LABEL,
    COMPARISON_PARTIAL_COLOR,
    COMPETITOR_COMPARISON_ROWS,
    type ComparisonCell,
    type ComparisonRow,
} from '@/lib/competitor-comparison';
import { BandHead, MarketingBand, type BandField, type BandShape, type BandTone } from './Band';
import {
    COMPARISON_EYEBROW,
    COMPARISON_HEADING,
    COMPARISON_LEDE,
    COMPARISON_SITES,
    COMPARISON_WORDS,
    comparisonCaption,
    type ComparisonWord,
} from './copy';

const ICONS: Record<ComparisonWord, LucideIcon> = { yes: Check, partial: Minus, no: X };

function wordOf(cell: ComparisonCell): ComparisonWord {
    if (cell === true) return 'yes';
    return cell === 'partial' ? 'partial' : 'no';
}

/** The word "Partial" keeps the colour the contrast test measures (lib/competitor-comparison.ts). */
const PARTIAL_COLOUR = { '--emk-partial': COMPARISON_PARTIAL_COLOR } as CSSProperties;

export interface ComparisonRowsProps {
    rows?: readonly ComparisonRow[];
    checkedLabel?: string;
    /** The id of the heading above the table, which names it. */
    labelledBy?: string;
}

export function ComparisonRows({ rows = COMPETITOR_COMPARISON_ROWS, checkedLabel = COMPARISON_CHECKED_LABEL, labelledBy }: ComparisonRowsProps) {
    return (
        <div className="emk-compare-card">
            <table role="table" className="emk-compare" aria-labelledby={labelledBy} style={PARTIAL_COLOUR}>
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
                    {rows.map((row) => (
                        <tr key={row.feature} role="row">
                            <th role="rowheader" scope="row">
                                <span className="emk-compare-feature">{row.feature}</span>
                                {row.note ? <span className="emk-compare-note">{row.note}</span> : null}
                            </th>
                            {COMPARISON_SITES.map((site) => {
                                const word = wordOf(row[site.id]);
                                const Icon = ICONS[word];
                                return (
                                    <td key={site.id} role="cell" data-site={site.id} data-value={word}>
                                        {/* The column header already names the site for a screen reader. */}
                                        <span className="emk-compare-site" aria-hidden="true">
                                            {site.name}
                                        </span>
                                        <span className="emk-compare-value">
                                            <Icon size={16} aria-hidden="true" />
                                            <span className="emk-compare-word">{COMPARISON_WORDS[word]}</span>
                                        </span>
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
            <p className="emk-compare-caption">{comparisonCaption(checkedLabel)}</p>
        </div>
    );
}

const BAND_HEADING_ID = 'compare-heading';

/** The head's clay podium (512px square), drawn at this side. */
const PODIUM_ART = '/illustrations/employer/icon-first-in-order.webp';
const PODIUM_SIZE = 96;

/**
 * The comparison as a band of its own: the head under a clay podium, then the table as a sheet of paper on the band's
 * mint field (2026-12-14: it was a white card on the page's paper). The same on both entry pages; each page places
 * the field with `shape` (/for-employers marks it `open`: the field is then a centred room).
 */
export function ComparisonBand({
    tone = 'paper',
    shape,
    field = 'mint',
    heading = COMPARISON_HEADING,
}: {
    tone?: BandTone;
    shape?: BandShape;
    field?: BandField;
    heading?: string;
}) {
    return (
        <MarketingBand id="compare" headingId={BAND_HEADING_ID} tone={tone} width="narrow" shape={shape} field={field}>
            <BandHead
                art={<Image src={PODIUM_ART} alt="" width={PODIUM_SIZE} height={PODIUM_SIZE} loading="lazy" className="emk-clay" />}
                eyebrow={COMPARISON_EYEBROW}
                title={heading}
                titleId={BAND_HEADING_ID}
                lede={COMPARISON_LEDE}
            />
            <ComparisonRows labelledBy={BAND_HEADING_ID} />
        </MarketingBand>
    );
}
