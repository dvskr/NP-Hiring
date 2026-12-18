'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Bell,
  Check,
  ChevronDown,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { FilterCounts, DEFAULT_FILTERS } from '@/types/filters';
import {
  filtersToParams,
  parseFiltersFromParams,
  categoryFilterLabel,
  JOB_TYPE_ROWS,
  SPECIALTY_FILTER_OPTIONS,
  type RecruitmentFilterState,
} from '@/lib/filters';
import { ALL_CATEGORY_SLUGS } from '@/lib/pseo/taxonomy-registry';
import { SALARY_FILTER_BUCKETS } from '@/config/niche/stats';
import { trackSearch, trackFilterChange } from '@/lib/analytics';
import { showsEmployerTypeFacet } from './employer-type-facet';
import { jobTypeRowLabel, showsYourExperience } from './filter-panel-rows';

type DropdownKey =
  | 'date'
  | 'workMode'
  | 'jobType'
  | 'salary'
  | 'experience'
  | 'specialty'
  | 'employerType'
  | null;

const POSTED_LABELS: Record<string, string> = {
  '24h': 'Past 24h',
  '3d': 'Past 3 days',
  '7d': 'Past week',
  '30d': 'Past month',
};

const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  ALL_CATEGORY_SLUGS.map((slug) => [slug, categoryFilterLabel(slug)]),
);

const SPECIALTY_VALUE_LABELS: Record<string, string> = {
  ...Object.fromEntries(SPECIALTY_FILTER_OPTIONS.map((opt) => [opt.value, opt.label])),
  Telehealth: 'Telehealth',
  Travel: 'Travel / Locum',
};

const DEFAULT_RECRUITMENT_FILTERS: RecruitmentFilterState = {
  ...DEFAULT_FILTERS,
  recruitmentType: null,
};

interface TopFilterBarProps {
  readonly aiQuery: string;
  readonly onAiQueryChange: (val: string) => void;
  readonly onAiSubmit: (e: React.FormEvent) => void;
  readonly aiLoading: boolean;
  readonly listLoading: boolean;
  readonly sortOption: string;
  readonly onSortChange: (val: string) => void;
  readonly activeFilterCount: number;
  readonly onOpenMobileFilters: () => void;
  readonly onOpenAlertModal: () => void;
}

export default function TopFilterBar({
  aiQuery,
  onAiQueryChange,
  onAiSubmit,
  aiLoading,
  listLoading,
  sortOption,
  onSortChange,
  activeFilterCount,
  onOpenMobileFilters,
  onOpenAlertModal,
}: TopFilterBarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const paramsKey = searchParams.toString();
  const filters = useMemo<RecruitmentFilterState>(
    () => ({ ...DEFAULT_RECRUITMENT_FILTERS, ...parseFiltersFromParams(new URLSearchParams(paramsKey)) }),
    [paramsKey],
  );

  const [counts, setCounts] = useState<FilterCounts | null>(null);
  const [locationInput, setLocationInput] = useState(filters.location || '');
  const [locSyncKey, setLocSyncKey] = useState(paramsKey);
  if (locSyncKey !== paramsKey) {
    setLocSyncKey(paramsKey);
    setLocationInput(filters.location || '');
  }
  const [openMenu, setOpenMenu] = useState<DropdownKey>(null);

  const barRef = useRef<HTMLDivElement>(null);
  const countsAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  const fetchCounts = useCallback(async () => {
    countsAbortRef.current?.abort();
    const controller = new AbortController();
    countsAbortRef.current = controller;
    try {
      const parsed = parseFiltersFromParams(new URLSearchParams(paramsKey));
      const res = await fetch('/api/jobs/filter-counts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (res.ok) {
        const data: FilterCounts = await res.json();
        if (!controller.signal.aborted) setCounts(data);
      }
    } catch {
      // Ignore transient/abort errors for badge counts
    }
  }, [paramsKey]);

  useEffect(() => {
    type IdleHandle = number;
    const idleApi =
      typeof window !== 'undefined' && 'requestIdleCallback' in window
        ? (window as unknown as {
            requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => IdleHandle;
            cancelIdleCallback: (h: IdleHandle) => void;
          })
        : null;
    let handle: number | null = null;
    if (idleApi) {
      handle = idleApi.requestIdleCallback(() => fetchCounts(), { timeout: 2000 });
    } else {
      handle = window.setTimeout(() => fetchCounts(), 250) as unknown as number;
    }
    return () => {
      countsAbortRef.current?.abort();
      if (handle == null) return;
      if (idleApi) idleApi.cancelIdleCallback(handle);
      else window.clearTimeout(handle);
    };
  }, [fetchCounts]);

  const buildJobsHref = useCallback(
    (next: RecruitmentFilterState): string => {
      const params = filtersToParams(next);
      const sort = searchParams.get('sort');
      if (sort) params.set('sort', sort);
      const qs = params.toString();
      return qs ? `/jobs?${qs}` : '/jobs';
    },
    [searchParams],
  );

  const toggleArrayFilter = (
    key: 'workMode' | 'jobType' | 'specialty' | 'experienceLevel',
    value: string,
  ) => {
    const next = { ...filters };
    const arr = [...(next[key] ?? [])];
    const idx = arr.indexOf(value);
    if (idx >= 0) arr.splice(idx, 1);
    else arr.push(value);
    next[key] = arr;
    router.push(buildJobsHref(next), { scroll: false });
    trackFilterChange(key, arr.join(','));
  };

  const setSingleFilter = (
    key: keyof RecruitmentFilterState,
    value: string | number | boolean | null,
  ) => {
    const next = { ...filters, [key]: value };
    router.push(buildJobsHref(next), { scroll: false });
  };

  const clearAllFilters = () => {
    setLocationInput('');
    setOpenMenu(null);
    router.push(buildJobsHref(DEFAULT_RECRUITMENT_FILTERS), { scroll: false });
  };

  const handleLocationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const loc = locationInput.trim();
    setLocationInput(loc);
    setSingleFilter('location', loc || null);
    if (loc) trackSearch(loc);
  };

  const toggleMenu = (key: DropdownKey) => {
    setOpenMenu((prev) => (prev === key ? null : key));
  };

  const dateActive = Boolean(filters.postedWithin);
  const workModeActive = filters.workMode.length > 0;
  const jobTypeActive = filters.jobType.length > 0;
  const salaryActive = Boolean(filters.salaryMin);
  const expActive = typeof filters.minYearsExperience === 'number' || filters.newGradFriendly === true;
  const specialtyActive = (filters.specialty?.length ?? 0) > 0;
  const employerTypeActive = Boolean(filters.recruitmentType);

  const dateLabel = filters.postedWithin ? POSTED_LABELS[filters.postedWithin] || filters.postedWithin : 'Date posted';
  const workModeLabel =
    filters.workMode.length === 1
      ? filters.workMode[0] === 'onsite'
        ? 'On-site'
        : filters.workMode[0].charAt(0).toUpperCase() + filters.workMode[0].slice(1)
      : filters.workMode.length > 1
        ? `Work mode (${filters.workMode.length})`
        : 'Work mode';
  const jobTypeLabel =
    filters.jobType.length === 1
      ? jobTypeRowLabel(filters.jobType[0])
      : filters.jobType.length > 1
        ? `Job type (${filters.jobType.length})`
        : 'Job type';
  const salaryLabel = filters.salaryMin ? `$${(filters.salaryMin / 1000).toFixed(0)}k+` : 'Salary';
  const expLabel =
    typeof filters.minYearsExperience === 'number'
      ? `${filters.minYearsExperience}+ yrs`
      : filters.newGradFriendly === true
        ? 'New grad'
        : 'Experience';
  const specialtyLabel =
    (filters.specialty?.length ?? 0) === 1
      ? SPECIALTY_VALUE_LABELS[filters.specialty![0]] || filters.specialty![0]
      : (filters.specialty?.length ?? 0) > 1
        ? `Specialty (${filters.specialty!.length})`
        : 'Specialty';
  const employerTypeLabel =
    filters.recruitmentType === 'direct_hire'
      ? 'Direct employers'
      : filters.recruitmentType === 'staffing_agency'
        ? 'Staffing agencies'
        : 'Employer type';

  const extraActiveChips: { key: string; label: string; onRemove: () => void }[] = [];
  if (filters.category) {
    extraActiveChips.push({
      key: 'category',
      label: CATEGORY_LABELS[filters.category] || filters.category.replace(/-/g, ' '),
      onRemove: () => setSingleFilter('category', null),
    });
  }
  if (filters.search) {
    extraActiveChips.push({
      key: 'search',
      label: `"${filters.search}"`,
      onRemove: () => setSingleFilter('search', null),
    });
  }
  if (filters.cityExact) {
    extraActiveChips.push({
      key: 'cityExact',
      label: `City: ${filters.cityExact}`,
      onRemove: () => setSingleFilter('cityExact', null),
    });
  }
  if (filters.stateCode) {
    extraActiveChips.push({
      key: 'stateCode',
      label: `State: ${filters.stateCode.toUpperCase()}`,
      onRemove: () => setSingleFilter('stateCode', null),
    });
  }
  if (filters.employer) {
    extraActiveChips.push({
      key: 'employer',
      label: `Employer: ${filters.employer}`,
      onRemove: () => setSingleFilter('employer', null),
    });
  }

  return (
    <div ref={barRef} className="js-filter-bar" role="region" aria-label="Search and filter jobs">
      {/* Row 1: AI Search + Location + Sort + Alert + Mobile Filters */}
      <div className="js-search-strip">
        <form onSubmit={onAiSubmit} className="js-ai-form" role="search" aria-label="AI job search">
          <div className="js-ai-box">
            <div className="js-ai-input-wrap">
              <Search size={16} style={{ color: '#7a6a62', flexShrink: 0 }} aria-hidden="true" />
              <input
                type="text"
                placeholder='Describe the role (e.g. "remote FNP in Texas")'
                value={aiQuery}
                onChange={(e) => onAiQueryChange(e.target.value)}
                autoComplete="off"
                aria-label="Describe the role you want"
                className="hero-search-input js-ai-input"
              />
            </div>
            <button
              type="submit"
              className="js-ai-btn"
              disabled={aiQuery.trim().length < 2 || aiLoading}
            >
              <Sparkles size={14} aria-hidden="true" />
              <span className="hidden sm:inline">{aiLoading ? 'Searching…' : 'AI Search'}</span>
              <span className="sr-only sm:hidden">{aiLoading ? 'Searching' : 'AI Search'}</span>
            </button>
          </div>
        </form>

        <form onSubmit={handleLocationSubmit} className="js-loc-form" aria-label="Filter by location">
          <div className="js-loc-box">
            <MapPin size={15} style={{ color: '#be185d', flexShrink: 0 }} aria-hidden="true" />
            <input
              type="text"
              placeholder="City, state, or Remote"
              value={locationInput}
              onChange={(e) => setLocationInput(e.target.value)}
              aria-label="Filter by city, state or remote"
              className="hero-search-input js-loc-input"
            />
            {locationInput && (
              <button
                type="button"
                className="js-loc-clear"
                aria-label="Clear location"
                onClick={() => {
                  setLocationInput('');
                  if (filters.location) setSingleFilter('location', null);
                }}
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </div>
        </form>

        <div className="js-strip-right">
          <button
            type="button"
            className="js-filter-pill js-mobile-filter-trigger"
            data-active={activeFilterCount > 0 ? 'true' : undefined}
            onClick={onOpenMobileFilters}
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </button>

          <div className="js-sort-wrap">
            <select
              value={sortOption}
              onChange={(e) => onSortChange(e.target.value)}
              aria-label="Sort job results"
              disabled={listLoading}
              className="js-sort-select"
            >
              <option value="best">Best Match</option>
              <option value="newest">Newest First</option>
              <option value="salary">Salary: High → Low</option>
            </select>
            <ChevronDown
              size={14}
              aria-hidden="true"
              style={{
                position: 'absolute',
                right: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#7a6a62',
                pointerEvents: 'none',
              }}
            />
          </div>

          <button type="button" onClick={onOpenAlertModal} className="js-alert-pill">
            <Bell size={14} aria-hidden="true" />
            <span className="hidden sm:inline">Job Alert</span>
          </button>
        </div>
      </div>

      {/* Row 2: Centered Horizontal Filter Pills (Desktop >= 1024px) */}
      <div className="js-pills-row">
        {/* Date Posted */}
        <div className="js-pill-anchor">
          <button
            type="button"
            className="js-filter-pill"
            data-active={dateActive ? 'true' : undefined}
            data-open={openMenu === 'date' ? 'true' : undefined}
            aria-expanded={openMenu === 'date'}
            onClick={() => toggleMenu('date')}
          >
            {dateLabel}
            <ChevronDown size={13} aria-hidden="true" />
          </button>
          {openMenu === 'date' && (
            <div className="js-popover" role="menu">
              <p className="js-popover-title">Date posted</p>
              {(['24h', '3d', '7d', '30d'] as const).map((key) => {
                const checked = filters.postedWithin === key;
                const labels: Record<string, string> = {
                  '24h': 'Past 24 hours',
                  '3d': 'Past 3 days',
                  '7d': 'Past week',
                  '30d': 'Past month',
                };
                return (
                  <button
                    key={key}
                    type="button"
                    className="js-popover-option"
                    data-checked={checked ? 'true' : undefined}
                    onClick={() => {
                      setSingleFilter('postedWithin', checked ? null : key);
                      setOpenMenu(null);
                    }}
                  >
                    <span className="js-popover-check">
                      <span className="js-popover-box">{checked && <Check size={11} strokeWidth={3} />}</span>
                      {labels[key]}
                    </span>
                    {counts && <span className="js-popover-count">{(counts.postedWithin[key] || 0).toLocaleString()}</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Work Mode */}
        <div className="js-pill-anchor">
          <button
            type="button"
            className="js-filter-pill"
            data-active={workModeActive ? 'true' : undefined}
            data-open={openMenu === 'workMode' ? 'true' : undefined}
            aria-expanded={openMenu === 'workMode'}
            onClick={() => toggleMenu('workMode')}
          >
            {workModeLabel}
            <ChevronDown size={13} aria-hidden="true" />
          </button>
          {openMenu === 'workMode' && (
            <div className="js-popover" role="menu">
              <p className="js-popover-title">Work mode</p>
              {[
                { key: 'remote' as const, label: 'Remote' },
                { key: 'hybrid' as const, label: 'Hybrid' },
                { key: 'onsite' as const, label: 'On-site' },
              ].map((opt) => {
                const checked = filters.workMode.includes(opt.key);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    className="js-popover-option"
                    data-checked={checked ? 'true' : undefined}
                    onClick={() => toggleArrayFilter('workMode', opt.key)}
                  >
                    <span className="js-popover-check">
                      <span className="js-popover-box">{checked && <Check size={11} strokeWidth={3} />}</span>
                      {opt.label}
                    </span>
                    {counts && <span className="js-popover-count">{(counts.workMode[opt.key] || 0).toLocaleString()}</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Job Type */}
        <div className="js-pill-anchor">
          <button
            type="button"
            className="js-filter-pill"
            data-active={jobTypeActive ? 'true' : undefined}
            data-open={openMenu === 'jobType' ? 'true' : undefined}
            aria-expanded={openMenu === 'jobType'}
            onClick={() => toggleMenu('jobType')}
          >
            {jobTypeLabel}
            <ChevronDown size={13} aria-hidden="true" />
          </button>
          {openMenu === 'jobType' && (
            <div className="js-popover" role="menu">
              <p className="js-popover-title">Job type</p>
              {[...JOB_TYPE_ROWS.map((row) => row.label), 'Other'].map((type) => {
                const checked = filters.jobType.includes(type);
                return (
                  <button
                    key={type}
                    type="button"
                    className="js-popover-option"
                    data-checked={checked ? 'true' : undefined}
                    onClick={() => toggleArrayFilter('jobType', type)}
                  >
                    <span className="js-popover-check">
                      <span className="js-popover-box">{checked && <Check size={11} strokeWidth={3} />}</span>
                      {jobTypeRowLabel(type)}
                    </span>
                    {counts && (
                      <span className="js-popover-count">
                        {(counts.jobType[type as keyof FilterCounts['jobType']] || 0).toLocaleString()}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Salary */}
        <div className="js-pill-anchor">
          <button
            type="button"
            className="js-filter-pill"
            data-active={salaryActive ? 'true' : undefined}
            data-open={openMenu === 'salary' ? 'true' : undefined}
            aria-expanded={openMenu === 'salary'}
            onClick={() => toggleMenu('salary')}
          >
            {salaryLabel}
            <ChevronDown size={13} aria-hidden="true" />
          </button>
          {openMenu === 'salary' && (
            <div className="js-popover" role="menu">
              <p className="js-popover-title">Minimum salary</p>
              {SALARY_FILTER_BUCKETS.map((bucket) => {
                const checked = filters.salaryMin === bucket.value;
                return (
                  <button
                    key={bucket.value}
                    type="button"
                    className="js-popover-option"
                    data-checked={checked ? 'true' : undefined}
                    onClick={() => {
                      setSingleFilter('salaryMin', checked ? null : bucket.value);
                      setOpenMenu(null);
                    }}
                  >
                    <span className="js-popover-check">
                      <span className="js-popover-box">{checked && <Check size={11} strokeWidth={3} />}</span>
                      {bucket.label}
                    </span>
                    {counts && <span className="js-popover-count">{(counts.salary[bucket.countKey] || 0).toLocaleString()}</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Experience */}
        <div className="js-pill-anchor">
          <button
            type="button"
            className="js-filter-pill"
            data-active={expActive ? 'true' : undefined}
            data-open={openMenu === 'experience' ? 'true' : undefined}
            aria-expanded={openMenu === 'experience'}
            onClick={() => toggleMenu('experience')}
          >
            {expLabel}
            <ChevronDown size={13} aria-hidden="true" />
          </button>
          {openMenu === 'experience' && (
            <div className="js-popover" role="menu">
              <p className="js-popover-title">Experience</p>
              <button
                type="button"
                className="js-popover-option"
                data-checked={filters.newGradFriendly === true ? 'true' : undefined}
                onClick={() => {
                  setSingleFilter('newGradFriendly', filters.newGradFriendly === true ? null : true);
                  setOpenMenu(null);
                }}
              >
                <span className="js-popover-check">
                  <span className="js-popover-box">{filters.newGradFriendly === true && <Check size={11} strokeWidth={3} />}</span>
                  Open to new grads
                </span>
                {counts && <span className="js-popover-count">{(counts.newGradFriendly || 0).toLocaleString()}</span>}
              </button>

              {showsYourExperience(counts, typeof filters.minYearsExperience === 'number') && (
                <>
                  <div className="js-popover-sep" />
                  {[1, 2, 5].map((yrs) => {
                    const checked = filters.minYearsExperience === yrs;
                    return (
                      <button
                        key={yrs}
                        type="button"
                        className="js-popover-option"
                        data-checked={checked ? 'true' : undefined}
                        onClick={() => {
                          setSingleFilter('minYearsExperience', checked ? null : yrs);
                          setOpenMenu(null);
                        }}
                      >
                        <span className="js-popover-check">
                          <span className="js-popover-box">{checked && <Check size={11} strokeWidth={3} />}</span>
                          I have {yrs}+ years
                        </span>
                        {counts && <span className="js-popover-count">{(counts.minYears?.[yrs as 1 | 2 | 5] || 0).toLocaleString()}</span>}
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          )}
        </div>

        {/* Specialty & Work Type */}
        <div className="js-pill-anchor">
          <button
            type="button"
            className="js-filter-pill"
            data-active={specialtyActive ? 'true' : undefined}
            data-open={openMenu === 'specialty' ? 'true' : undefined}
            aria-expanded={openMenu === 'specialty'}
            onClick={() => toggleMenu('specialty')}
          >
            {specialtyLabel}
            <ChevronDown size={13} aria-hidden="true" />
          </button>
          {openMenu === 'specialty' && (
            <div className="js-popover" role="menu">
              <p className="js-popover-title">Specialty</p>
              {SPECIALTY_FILTER_OPTIONS.map((option) => {
                const checked = filters.specialty?.includes(option.value) || false;
                return (
                  <button
                    key={option.value}
                    type="button"
                    className="js-popover-option"
                    data-checked={checked ? 'true' : undefined}
                    onClick={() => toggleArrayFilter('specialty', option.value)}
                  >
                    <span className="js-popover-check">
                      <span className="js-popover-box">{checked && <Check size={11} strokeWidth={3} />}</span>
                      {option.label}
                    </span>
                    {counts && <span className="js-popover-count">{(counts.specialty?.[option.value] ?? 0).toLocaleString()}</span>}
                  </button>
                );
              })}
              <div className="js-popover-sep" />
              <p className="js-popover-title">Work type</p>
              {[
                { value: 'Telehealth', label: 'Telehealth' },
                { value: 'Travel', label: 'Travel / Locum' },
              ].map((wt) => {
                const checked = filters.specialty?.includes(wt.value) || false;
                return (
                  <button
                    key={wt.value}
                    type="button"
                    className="js-popover-option"
                    data-checked={checked ? 'true' : undefined}
                    onClick={() => toggleArrayFilter('specialty', wt.value)}
                  >
                    <span className="js-popover-check">
                      <span className="js-popover-box">{checked && <Check size={11} strokeWidth={3} />}</span>
                      {wt.label}
                    </span>
                    {counts && <span className="js-popover-count">{(counts.specialty?.[wt.value] ?? 0).toLocaleString()}</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Employer Type (rendered only when companies are classified or active) */}
        {showsEmployerTypeFacet(counts, filters.recruitmentType) && (
          <div className="js-pill-anchor">
            <button
              type="button"
              className="js-filter-pill"
              data-active={employerTypeActive ? 'true' : undefined}
              data-open={openMenu === 'employerType' ? 'true' : undefined}
              aria-expanded={openMenu === 'employerType'}
              onClick={() => toggleMenu('employerType')}
            >
              {employerTypeLabel}
              <ChevronDown size={13} aria-hidden="true" />
            </button>
            {openMenu === 'employerType' && (
              <div className="js-popover" role="menu">
                <p className="js-popover-title">Employer type</p>
                {[
                  { value: 'direct_hire' as const, label: 'Direct employers' },
                  { value: 'staffing_agency' as const, label: 'Staffing agencies' },
                ].map((opt) => {
                  const checked = filters.recruitmentType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      className="js-popover-option"
                      data-checked={checked ? 'true' : undefined}
                      onClick={() => {
                        setSingleFilter('recruitmentType', checked ? null : opt.value);
                        setOpenMenu(null);
                      }}
                    >
                      <span className="js-popover-check">
                        <span className="js-popover-box">{checked && <Check size={11} strokeWidth={3} />}</span>
                        {opt.label}
                      </span>
                      {counts && <span className="js-popover-count">{(counts.recruitmentType?.[opt.value] ?? 0).toLocaleString()}</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Quick toggle pill: Open to New Grads */}
        <button
          type="button"
          className="js-filter-pill"
          data-active={filters.newGradFriendly === true ? 'true' : undefined}
          onClick={() => setSingleFilter('newGradFriendly', filters.newGradFriendly === true ? null : true)}
        >
          New Grad
        </button>

        {/* Active extra chips (category, keyword, cityExact, stateCode, employer) */}
        {extraActiveChips.map((chip) => (
          <span key={chip.key} className="js-active-chip">
            {chip.label}
            <button type="button" onClick={chip.onRemove} aria-label={`Remove ${chip.label} filter`}>
              <X size={12} aria-hidden="true" />
            </button>
          </span>
        ))}

        {activeFilterCount > 0 && (
          <button type="button" className="js-clear-all-btn" onClick={clearAllFilters}>
            Clear all ({activeFilterCount})
          </button>
        )}
      </div>
    </div>
  );
}
