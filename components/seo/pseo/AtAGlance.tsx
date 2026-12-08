import { Fragment, type ReactNode } from 'react';
import { keepHyphenatedWordsWhole } from '@/components/keep-codes';
import { sourcesFromRows, type GlanceRow, type SourceLink } from '@/lib/pseo/answer-first';
import { CLAY_MUTED, clayEyebrow, clayLink } from './clay';
import ClayHead from './ClayHead';
import ClayTable from './ClayTable';

interface AtAGlanceProps {
  /** Heading id, for the section's aria-labelledby. */
  id: string;
  title: string;
  rows: readonly GlanceRow[];
  /** The band ground; adjacent bands never share one. */
  background: string;
}

/** A source as the reader sees it: a link to a cited page, plain text for the board's own listings. */
function sourceNode(source: SourceLink): ReactNode {
  if (!source.href) return source.label;
  const external = /^https?:\/\//.test(source.href);
  return (
    <a
      href={source.href}
      style={clayLink}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {source.label}
    </a>
  );
}

/** "A, B and C" over nodes, the repo's list shape (no serial comma). */
function joinNodes(nodes: readonly ReactNode[]): ReactNode {
  return nodes.map((node, i) => (
    <Fragment key={i}>
      {i > 0 && (i === nodes.length - 1 ? ' and ' : ', ')}
      {node}
    </Fragment>
  ));
}

/**
 * The at-a-glance band: one table whose every row names its source, then
 * the sources line those rows add up to (lib/pseo/answer-first.ts
 * sourcesFromRows). Renders nothing without rows.
 */
export default function AtAGlance({ id, title, rows, background }: AtAGlanceProps) {
  if (rows.length === 0) return null;
  const sources = sourcesFromRows(rows);
  return (
    <div style={{ background }}>
      <section aria-labelledby={id} className="pseo-at-a-glance" style={{ maxWidth: '1000px', margin: '0 auto', padding: '40px 24px 24px' }}>
        {/* The band sits on a category page's ground (part-time, remote and
            telehealth), so its head takes their band head colours: a berry
            eyebrow and a plum ink title. The title is a block, so its lines
            balance ("glance" never sits alone on a phone), and a hyphenated
            word never breaks at its hyphen. */}
        <p style={{ ...clayEyebrow, textAlign: 'center', color: 'var(--be-berry)' }}>At a Glance</p>
        <ClayHead
          title={<span style={{ color: 'var(--be-ink)', display: 'block', textWrap: 'balance' }}>{keepHyphenatedWordsWhole(title)}</span>}
          id={id}
        />
        <ClayTable
          caption="Each row names its source. Counts and posted pay come from current listings and are omitted below their publishing floors."
          columns={['Fact', 'Detail', 'Source']}
          rows={rows.map((row) => [row.label, row.value, joinNodes(row.sources.map(sourceNode))])}
          stackOnPhone
        />
        {/* Semicolons between sources: the BLS citation carries commas of its own. */}
        {sources.length > 0 && (
          <p className="pseo-sources-line" style={{ margin: '14px 0 0', fontSize: '12.5px', lineHeight: 1.6, color: CLAY_MUTED }}>
            Sources:{' '}
            {sources.map((source, i) => (
              <Fragment key={source.label}>
                {i > 0 && '; '}
                {sourceNode(source)}
              </Fragment>
            ))}
            .
          </p>
        )}
      </section>
    </div>
  );
}
