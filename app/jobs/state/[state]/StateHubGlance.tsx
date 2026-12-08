import type { CSSProperties, ReactNode } from 'react';
import { CLAY_MUTED, ClayHead, ClayTable, clayEyebrow, clayLink } from '@/components/seo/pseo';
import type { StateHubGlanceRow, StateHubSourceLink } from '@/lib/pseo/state-hub-answers';

interface StateHubGlanceProps {
  /** stateHubGlanceHeading(stateName). */
  heading: string;
  stateName: string;
  /** buildStateHubGlanceRows: only the rows whose data exist for the state. */
  rows: readonly StateHubGlanceRow[];
  /** buildStateHubSources: only the sources the hub's answers cite. */
  sources: readonly StateHubSourceLink[];
  /** buildStateHubDatesLine: each date labelled for what it is. */
  datesLine: string;
}

const NOTE: CSSProperties = { fontSize: '12.5px', color: CLAY_MUTED, lineHeight: 1.6, margin: '14px 0 0' };

/** The value cell; the board name links its NCSBN directory page (an external site, so nofollow). */
function valueCell(row: StateHubGlanceRow): ReactNode {
  return row.valueHref
    ? <a href={row.valueHref} rel="nofollow noopener" style={clayLink}>{row.value}</a>
    : row.value;
}

function sourceCell(row: StateHubGlanceRow): ReactNode {
  return row.sourceHref
    ? <a href={row.sourceHref} target="_blank" rel="noopener noreferrer" style={clayLink}>{row.source}</a>
    : row.source;
}

/**
 * "{State} NP jobs at a glance": one row per fact the state has data for
 * (the rows come from lib/pseo/state-hub-answers.ts, never typed here), the
 * linked sources the hub cites, and the dates each part of the page is as
 * of. Renders nothing without rows.
 */
export default function StateHubGlance({ heading, stateName, rows, sources, datesLine }: StateHubGlanceProps) {
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="at-a-glance" style={{ padding: '8px 0 48px' }}>
      <div style={{ maxWidth: '960px', margin: '0 auto', padding: '0 20px' }}>
        {/* The head sits on the page ground, so it takes the hub's band head
            colours: a berry eyebrow (the clay orange read about 3.1:1 on the
            cream) and the Berry plum ink. ClayHead keeps its orange and slate
            for the clay pages that share it. */}
        <p style={{ ...clayEyebrow, textAlign: 'center', color: 'var(--be-berry)' }}>Key facts</p>
        <ClayHead title={<span style={{ color: 'var(--be-ink)' }}>{heading}</span>} id="at-a-glance" />
        <ClayTable
          caption="Each figure beside its source: live counts from active postings, wages from BLS, practice data from AANP and NCSBN."
          columns={['Fact', stateName, 'Source']}
          rows={rows.map((row) => [row.label, valueCell(row), sourceCell(row)])}
          stackOnPhone
        />
        {sources.length > 0 && (
          <p style={NOTE}>
            Sources:{' '}
            {sources.map((source, i) => (
              <span key={source.href}>
                {i > 0 && '; '}
                <a href={source.href} target="_blank" rel="noopener noreferrer" style={clayLink}>{source.label}</a>
              </span>
            ))}
            .
          </p>
        )}
        <p style={{ ...NOTE, margin: '6px 0 0' }}>{datesLine}</p>
      </div>
    </section>
  );
}
