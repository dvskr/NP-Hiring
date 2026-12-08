'use client';

/**
 * Interactive filter bar + SSR-complete editorial card grid for /tools.
 *
 * Modeled on the high-craft editorial "Receipt & Ruler" hub with custom 3D
 * matte polymer clay icons, tactile segmented audience tabs, recessed search
 * well, and balanced responsive cards. By default every registered tool renders
 * in initial server HTML so search crawlers and link-integrity checks see all
 * indexable tool links immediately.
 */
import { useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, Search, X } from 'lucide-react';
import ToolStyles from './ToolStyles';
import { ToolClayIcon, clayKindForTool } from './ToolVisuals';
import { TOOL_ACCENT, clayCard, controlStyle, labelStyle } from './tool-theme';
import type { ToolAudience, ToolCategory } from '@/app/tools/tools-registry';

export interface HubToolCardItem {
  path: string;
  title: string;
  blurb: string;
  badge: string;
  audience: ToolAudience;
  category: ToolCategory;
  iconNode: ReactNode;
}

const AUDIENCE_META: Record<ToolAudience, { label: string; color: string; bg: string; border: string }> = {
  seeker: { label: 'For clinicians', color: '#9D174D', bg: '#FDF2F8', border: '#FBCFE8' },
  employer: { label: 'For employers', color: '#3730A3', bg: '#EEF2FF', border: '#C7D2FE' },
};

const CATEGORIES: readonly ToolCategory[] = [
  'Compensation & Offers',
  'Coding & Productivity',
  'Licensure & Practice',
  'Education & Loans',
  'Hiring & Compliance',
  'Clinic Economics',
];

interface Props {
  items: readonly HubToolCardItem[];
}

export default function ToolsHubFilterClient({ items }: Props) {
  const [audienceFilter, setAudienceFilter] = useState<'all' | ToolAudience>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ToolCategory>('all');
  const [query, setQuery] = useState('');

  const seekerCount = useMemo(() => items.filter((item) => item.audience === 'seeker').length, [items]);
  const employerCount = useMemo(() => items.filter((item) => item.audience === 'employer').length, [items]);

  const availableCategories = useMemo(() => {
    const base = audienceFilter === 'all' ? items : items.filter((i) => i.audience === audienceFilter);
    return CATEGORIES.filter((cat) => base.some((i) => i.category === cat));
  }, [items, audienceFilter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (audienceFilter !== 'all' && item.audience !== audienceFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.blurb} ${item.badge} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, audienceFilter, categoryFilter, query]);

  const selectAudience = (next: 'all' | ToolAudience) => {
    setAudienceFilter(next);
    if (next !== 'all' && categoryFilter !== 'all') {
      const stillHas = items.some((i) => i.audience === next && i.category === categoryFilter);
      if (!stillHas) setCategoryFilter('all');
    }
  };

  return (
    <div className="nptl-hub-scope">
      <ToolStyles />

      {/* Editorial Filter Deck */}
      <div style={{ ...clayCard, padding: '22px 24px', marginBottom: '28px' }}>
        <div
          className="tool-two-col"
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1fr)',
            gap: '18px',
            alignItems: 'end',
          }}
        >
          {/* Audience Segmented Tabs */}
          <div>
            <span style={labelStyle}>Browse by audience</span>
            <div
              role="group"
              aria-label="Filter tools by audience"
              style={{
                display: 'inline-flex',
                flexWrap: 'wrap',
                gap: '6px',
                padding: '5px',
                borderRadius: '14px',
                background: '#F7F2EC',
                border: '1px solid rgba(26, 46, 53, 0.08)',
              }}
            >
              {[
                { key: 'all' as const, label: `All Tools (${items.length})` },
                { key: 'seeker' as const, label: `For Clinicians (${seekerCount})` },
                { key: 'employer' as const, label: `For Employers (${employerCount})` },
              ].map((tab) => {
                const active = audienceFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => selectAudience(tab.key)}
                    style={{
                      padding: '9px 16px',
                      borderRadius: '10px',
                      fontSize: '13.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: active ? '1px solid #9D174D' : '1px solid transparent',
                      background: active ? '#BE185D' : 'transparent',
                      color: active ? '#FFFFFF' : '#1A2E35',
                      boxShadow: active ? '0 3px 10px rgba(190, 24, 93, 0.22)' : 'none',
                      transition: 'all 150ms ease',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Instant Search */}
          <div>
            <label htmlFor="tools-hub-search" style={labelStyle}>
              Find a calculator or checker
            </label>
            <div style={{ position: 'relative' }}>
              <Search
                size={16}
                color="#586779"
                aria-hidden="true"
                style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
              />
              <input
                id="tools-hub-search"
                className="tool-control"
                type="search"
                value={query}
                placeholder="Search wRVU, E/M, PSLF, vacancy, licensure..."
                onChange={(e) => setQuery(e.target.value)}
                style={{ ...controlStyle, paddingLeft: '40px', paddingRight: query ? '38px' : '14px', fontSize: '14px' }}
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery('')}
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    width: '28px',
                    height: '28px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#ECE3D9',
                    color: '#1A2E35',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Category Chips */}
        <div
          role="group"
          aria-label="Filter tools by topic"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            marginTop: '18px',
            paddingTop: '16px',
            borderTop: '1px solid rgba(26, 46, 53, 0.08)',
          }}
        >
          <button
            type="button"
            aria-pressed={categoryFilter === 'all'}
            onClick={() => setCategoryFilter('all')}
            style={{
              padding: '7px 14px',
              borderRadius: '999px',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer',
              border: categoryFilter === 'all' ? '1.5px solid #BE185D' : '1px solid rgba(26, 46, 53, 0.14)',
              background: categoryFilter === 'all' ? '#FDF2F8' : '#FFFFFF',
              color: categoryFilter === 'all' ? '#9D174D' : '#5A4A42',
            }}
          >
            All topics
          </button>
          {availableCategories.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => setCategoryFilter(active ? 'all' : cat)}
                style={{
                  padding: '7px 14px',
                  borderRadius: '999px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: active ? '1.5px solid #BE185D' : '1px solid rgba(26, 46, 53, 0.14)',
                  background: active ? '#FDF2F8' : '#FFFFFF',
                  color: active ? '#9D174D' : '#5A4A42',
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Status readout when filtered */}
      {(audienceFilter !== 'all' || categoryFilter !== 'all' || query.trim() !== '') && (
        <div
          aria-live="polite"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
            marginBottom: '18px',
            fontSize: '13.5px',
            color: '#5A4A42',
            fontWeight: 600,
          }}
        >
          <span>
            Showing {filtered.length} of {items.length} tools
          </span>
          <button
            type="button"
            onClick={() => {
              setAudienceFilter('all');
              setCategoryFilter('all');
              setQuery('');
            }}
            style={{
              border: 'none',
              background: 'transparent',
              color: TOOL_ACCENT,
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer',
              padding: '4px 6px',
              textDecoration: 'underline',
              textUnderlineOffset: '3px',
            }}
          >
            Reset filters
          </button>
        </div>
      )}

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div style={{ ...clayCard, padding: '40px 24px', textAlign: 'center', maxWidth: '540px', margin: '0 auto' }}>
          <p className="font-lora" style={{ fontSize: '19px', fontWeight: 700, color: '#1A2E35', margin: '0 0 8px' }}>
            No tools match your current filter
          </p>
          <p style={{ fontSize: '14px', color: '#5A4A42', margin: '0 0 18px' }}>
            Try clearing your search term or switching back to all topics.
          </p>
          <button
            type="button"
            onClick={() => {
              setAudienceFilter('all');
              setCategoryFilter('all');
              setQuery('');
            }}
            style={{
              padding: '10px 20px',
              borderRadius: '12px',
              border: 'none',
              background: TOOL_ACCENT,
              color: '#FFFFFF',
              fontSize: '13.5px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Show all {items.length} tools
          </button>
        </div>
      ) : (
        <div
          className="tools-hub-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: filtered.length === 1 ? 'minmax(0, 560px)' : 'repeat(2, minmax(0, 1fr))',
            justifyContent: filtered.length === 1 ? 'center' : undefined,
            gap: '20px',
          }}
        >
          {filtered.map((tool) => {
            const audience = AUDIENCE_META[tool.audience];
            const clayKind = clayKindForTool(tool.path, tool.category);
            return (
              <Link
                key={tool.path}
                href={tool.path}
                className="tool-card"
                style={{
                  ...clayCard,
                  padding: '26px 26px 22px',
                  textDecoration: 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '14px' }}>
                  <ToolClayIcon kind={clayKind} size={60} />
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        color: '#5A4A42',
                        background: '#F7F2EC',
                        border: '1px solid rgba(26, 46, 53, 0.08)',
                        padding: '4px 10px',
                        borderRadius: '999px',
                      }}
                    >
                      {tool.category}
                    </span>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        color: audience.color,
                        background: audience.bg,
                        border: `1px solid ${audience.border}`,
                        padding: '4px 11px',
                        borderRadius: '999px',
                      }}
                    >
                      {tool.badge}
                    </span>
                  </div>
                </div>
                <h2 className="font-lora" style={{ fontSize: '19px', fontWeight: 700, color: '#1A2E35', margin: 0, lineHeight: 1.3 }}>
                  {tool.title}
                </h2>
                <p style={{ fontSize: '14px', color: '#5A4A42', lineHeight: 1.62, margin: 0, flex: 1 }}>
                  {tool.blurb}
                </p>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '13.5px',
                    fontWeight: 700,
                    color: audience.color,
                    paddingTop: '4px',
                  }}
                >
                  Open this tool <ArrowRight className="nptl-arrow" size={15} aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
