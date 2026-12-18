'use client';

import { brand } from '@/config/brand';
import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import JobCard from '@/components/JobCard';
import TopFilterBar from '@/components/jobs/TopFilterBar';
import SplitJobListCard from '@/components/jobs/SplitJobListCard';
import JobDetailView from '@/components/job-page/JobDetailView';
import CreateAlertForm from '@/components/CreateAlertForm';
import JobsListSkeleton from '@/components/JobsListSkeleton';
import MobileFilterDrawer from '@/components/MobileFilterDrawer';
import { Job } from '@/lib/types';
import { DEFAULT_FILTERS } from '@/types/filters';
import {
  parseFiltersFromParams,
  filtersToParams,
  countActiveFilters,
  categoryFilterLabel,
  type RecruitmentFilterState,
} from '@/lib/filters';
import { slugify } from '@/lib/utils';
import { useFocusTrap } from '@/lib/hooks/useFocusTrap';
import { resolveAiSearchMode } from '@/lib/jobs/resolve-search-mode';
import { formatZeroResultHint, readZeroResultHint, type ZeroResultSearchHint } from '@/components/jobs/zero-result-hint';
import { JobListViewTracker, JOBS_BOARD_LIST_NAME } from '@/components/analytics/ViewTrackers';
import type { JobDetailPayload } from '@/lib/jobs/job-detail-types';
import '@/components/jobs/jobs-split.css';

/**
 * Rows per page of the browse list. Kept in sync with `const limit = 50` in
 * app/jobs/page.tsx (pinned by tests/regressions/ga-list-clicks.test.ts).
 */
const JOBS_PAGE_SIZE = 50;

const AI_MATCHES_LIST_NAME = 'AI Search Matches';

interface JobsApiResponse {
  jobs: Job[];
  total: number;
  totalPages: number;
  page: number;
  search?: unknown;
}

interface JobsContentProps {
  initialJobs: Job[];
  initialTotal: number;
  initialPage: number;
  initialTotalPages: number;
  initialSelectedDetail?: JobDetailPayload | null;
}

function slugForJob(job: Job): string {
  return job.slug || slugify(job.title, job.id);
}

function JobsContent({
  initialJobs,
  initialTotal,
  initialPage,
  initialTotalPages,
  initialSelectedDetail = null,
}: JobsContentProps) {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [jobs, setJobs] = useState<Job[]>(initialJobs);
  const [total, setTotal] = useState(initialTotal);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isAlertModalOpen, setIsAlertModalOpen] = useState(false);
  const [navAlertSlot, setNavAlertSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setNavAlertSlot(document.getElementById('nav-alert-slot'));
  }, []);
  const [showToast, setShowToast] = useState(false);
  const [currentFilters, setCurrentFilters] = useState<RecruitmentFilterState>(DEFAULT_FILTERS);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  // Split-pane selection state + client detail cache
  const detailCacheRef = useRef<Map<string, JobDetailPayload>>(new Map());
  if (initialSelectedDetail && !detailCacheRef.current.has(initialSelectedDetail.job.slug)) {
    detailCacheRef.current.set(initialSelectedDetail.job.slug, initialSelectedDetail);
    detailCacheRef.current.set(initialSelectedDetail.job.id, initialSelectedDetail);
  }
  const [selectedSlug, setSelectedSlug] = useState<string | null>(() => {
    if (initialSelectedDetail) return initialSelectedDetail.job.slug;
    const first = initialJobs[0];
    return first ? slugForJob(first) : null;
  });
  const [selectedDetail, setSelectedDetail] = useState<JobDetailPayload | null>(initialSelectedDetail);
  const [detailLoading, setDetailLoading] = useState(false);
  const detailAbortRef = useRef<AbortController | null>(null);
  const detailPaneRef = useRef<HTMLDivElement>(null);

  const closeAlertModal = useCallback(() => setIsAlertModalOpen(false), []);
  const alertTrapRef = useFocusTrap<HTMLDivElement>({ isOpen: isAlertModalOpen, onEscape: closeAlertModal });

  const sortOption = searchParams.get('sort') || 'best';
  const [zeroResultHint, setZeroResultHint] = useState<ZeroResultSearchHint | null>(null);

  type AiHit = Job & { aiMatchPercent: number };
  const [aiQuery, setAiQuery] = useState('');
  const [aiResults, setAiResults] = useState<AiHit[] | null>(null);
  const [aiSubmittedQuery, setAiSubmittedQuery] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiDegraded, setAiDegraded] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [boardRowsNotImpressed, setBoardRowsNotImpressed] = useState(false);

  const loadDetailForSlug = useCallback(async (slugOrId: string, syncUrl: boolean) => {
    setSelectedSlug(slugOrId);
    if (syncUrl && typeof window !== 'undefined') {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('job', slugOrId);
      window.history.replaceState(null, '', nextUrl.pathname + nextUrl.search);
    }

    const cached = detailCacheRef.current.get(slugOrId);
    if (cached) {
      setSelectedDetail(cached);
      setDetailLoading(false);
      if (detailPaneRef.current) detailPaneRef.current.scrollTop = 0;
      return;
    }

    detailAbortRef.current?.abort();
    const controller = new AbortController();
    detailAbortRef.current = controller;
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/jobs/${encodeURIComponent(slugOrId)}?detail=1`, {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (res.ok) {
        const data: JobDetailPayload = await res.json();
        if (controller.signal.aborted) return;
        detailCacheRef.current.set(slugOrId, data);
        detailCacheRef.current.set(data.job.slug, data);
        detailCacheRef.current.set(data.job.id, data);
        setSelectedDetail(data);
        if (detailPaneRef.current) detailPaneRef.current.scrollTop = 0;
      }
    } catch {
      // Ignore abort / transient error
    } finally {
      if (!controller.signal.aborted) setDetailLoading(false);
    }
  }, []);

  const handleSelectJob = useCallback(
    (job: Job) => {
      const slug = slugForJob(job);
      loadDetailForSlug(slug, true);
    },
    [loadDetailForSlug],
  );

  const clearAiSearch = useCallback(() => {
    setAiResults(null);
    setAiQuery('');
    setAiSubmittedQuery('');
    setAiError(null);
    setAiDegraded(false);
  }, []);

  const fetchJobs = useCallback(async (filters: RecruitmentFilterState, page: number = 1, sort: string = 'best') => {
    try {
      setLoading(true);
      setError(null);
      const params = filtersToParams(filters);
      params.set('page', page.toString());
      params.set('limit', String(JOBS_PAGE_SIZE));
      if (sort && sort !== 'best') {
        params.set('sort', sort);
      }

      const response = await fetch(`/api/jobs?${params.toString()}`);
      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error');
        throw new Error(`Failed to fetch jobs (${response.status}): ${errorText}`);
      }
      const data: JobsApiResponse = await response.json();
      setJobs(data.jobs);
      setZeroResultHint(data.jobs.length === 0 ? readZeroResultHint(data.search) : null);
      setTotal(data.total);
      setTotalPages(data.totalPages);
      setCurrentPage(data.page);

      if (data.jobs.length > 0) {
        const firstSlug = slugForJob(data.jobs[0]);
        loadDetailForSlug(firstSlug, false);
      } else {
        setSelectedSlug(null);
        setSelectedDetail(null);
      }
    } catch (err) {
      console.error('[fetchJobs] Error:', err);
      setError('We could not load jobs. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [loadDetailForSlug]);

  const handleAiSearch = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    const q = aiQuery.trim();
    if (q.length < 2) return;
    setAiLoading(true);
    setAiError(null);
    setAiSubmittedQuery(q);

    let status: number | null = null;
    let semanticJobs: AiHit[] | null = null;
    let degraded = false;
    try {
      const params = new URLSearchParams({ q, k: '24' });
      const res = await fetch(`/api/jobs/search/semantic?${params.toString()}`);
      status = res.status;
      if (res.ok) {
        const data = (await res.json()) as { jobs: AiHit[]; degraded: boolean };
        semanticJobs = data.jobs;
        degraded = !!data.degraded;
      }
    } catch {
      status = null;
    }

    const outcome = resolveAiSearchMode(status, semanticJobs, q);

    if (outcome.mode === 'keyword-fallback') {
      setAiResults(null);
      setAiDegraded(false);
      setAiError(null);
      setAiLoading(false);
      const nextFilters = { ...currentFilters, search: outcome.query };
      setCurrentFilters(nextFilters);
      setBoardRowsNotImpressed(true);
      fetchJobs(nextFilters, 1, sortOption);
      return;
    }

    const hits = outcome.jobs as AiHit[];
    setAiResults(hits);
    setAiDegraded(degraded);
    setAiLoading(false);
    if (hits.length > 0) {
      loadDetailForSlug(slugForJob(hits[0]), false);
    }
  }, [aiQuery, currentFilters, fetchJobs, loadDetailForSlug, sortOption]);

  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString());
    const filters = parseFiltersFromParams(params);
    const pageFromUrl = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);
    setCurrentFilters(filters);

    if (isInitialLoad) {
      setIsInitialLoad(false);
      if (initialJobs.length === 0 && filters.search.trim()) {
        const hintParams = filtersToParams(filters);
        hintParams.set('limit', '1');
        fetch(`/api/jobs?${hintParams.toString()}`)
          .then((res) => (res.ok ? res.json() : null))
          .then((data: JobsApiResponse | null) => {
            if (data && data.jobs.length === 0) setZeroResultHint(readZeroResultHint(data.search));
          })
          .catch(() => undefined);
      }
      return;
    }

    setCurrentPage(pageFromUrl);
    setBoardRowsNotImpressed(false);
    fetchJobs(filters, pageFromUrl, params.get('sort') || 'best');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleSortChange = (newSort: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (newSort === 'best') params.delete('sort');
    else params.set('sort', newSort);
    params.delete('page');
    params.delete('job');
    router.push(`/jobs?${params.toString()}`, { scroll: false });
  };

  const buildPageHref = (n: number): string => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('job');
    if (n <= 1) params.delete('page');
    else params.set('page', n.toString());
    const qs = params.toString();
    return qs ? `/jobs?${qs}` : '/jobs';
  };

  const activeFilterCount = countActiveFilters(currentFilters);

  const handleAlertSuccess = () => {
    setIsAlertModalOpen(false);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  const firstSpecialty = currentFilters.specialty?.[0];
  const specialtyKeyword = firstSpecialty
    ? firstSpecialty === 'Telehealth' || firstSpecialty === 'Travel'
      ? firstSpecialty
      : categoryFilterLabel(firstSpecialty)
    : undefined;
  const categoryKeyword = currentFilters.category
    ? categoryFilterLabel(currentFilters.category)
    : undefined;
  const alertLocation =
    currentFilters.location ||
    (currentFilters.cityExact
      ? currentFilters.stateCode
        ? `${currentFilters.cityExact}, ${currentFilters.stateCode.toUpperCase()}`
        : currentFilters.cityExact
      : currentFilters.stateCode?.toUpperCase()) ||
    undefined;

  const isShowingAiMatches = aiResults !== null;
  const cardListName = isShowingAiMatches ? AI_MATCHES_LIST_NAME : JOBS_BOARD_LIST_NAME;
  const cardListOffset = isShowingAiMatches ? 0 : (currentPage - 1) * JOBS_PAGE_SIZE;
  const displayedJobs: (Job | AiHit)[] = aiResults ?? jobs;

  // recruitmentType is deliberately NOT carried: JobAlert has no employer-type
  // column and the digest matcher has no clause for it — smuggling it into
  // keyword would fabricate a match rule.
  const alertFilters = {
    keyword: currentFilters.search || specialtyKeyword || categoryKeyword || undefined,
    location: alertLocation,
    mode: currentFilters.workMode.length > 0 ? currentFilters.workMode[0] : undefined,
    jobType: currentFilters.jobType.length > 0 ? currentFilters.jobType[0] : undefined,
    minSalary: currentFilters.salaryMin || undefined,
    maxSalary: undefined,
    newGradFriendly: currentFilters.newGradFriendly === true ? true : undefined,
    minYearsExperience:
      typeof currentFilters.minYearsExperience === 'number' && currentFilters.minYearsExperience >= 0
        ? currentFilters.minYearsExperience
        : undefined,
  };

  const renderPagination = (compact: boolean) => {
    if (totalPages <= 1 || aiResults !== null) return null;
    const numberedStyle = (active: boolean): React.CSSProperties => ({
      padding: compact ? '6px 10px' : '8px 12px',
      fontSize: '12.5px',
      fontWeight: 600,
      borderRadius: '8px',
      cursor: 'pointer',
      textDecoration: 'none',
      display: 'inline-flex',
      alignItems: 'center',
      ...(active
        ? { backgroundColor: '#BE185D', color: '#fff', border: '1px solid #BE185D' }
        : { backgroundColor: '#FFF9F5', color: '#1A2E35', border: '1px solid rgba(157,23,77,0.16)' }),
    });
    const navStyle = (disabled: boolean): React.CSSProperties => ({
      padding: compact ? '6px 11px' : '8px 14px',
      fontSize: '12.5px',
      fontWeight: 600,
      backgroundColor: '#FFF9F5',
      border: '1px solid rgba(157,23,77,0.16)',
      borderRadius: '8px',
      color: disabled ? '#B4A39A' : '#1A2E35',
      cursor: disabled ? 'not-allowed' : 'pointer',
      opacity: disabled ? 0.5 : 1,
      textDecoration: 'none',
      display: 'inline-flex',
      alignItems: 'center',
    });

    return (
      <nav aria-label="Pagination" className={compact ? 'js-list-pagination' : ''} style={compact ? undefined : { marginTop: '28px', paddingTop: '20px', borderTop: '1px solid rgba(157,23,77,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', flexWrap: 'wrap' }}>
        {currentPage === 1 ? (
          <span style={navStyle(true)} aria-disabled="true">Prev</span>
        ) : (
          <Link href={buildPageHref(currentPage - 1)} scroll={false} style={navStyle(false)} aria-label="Previous page">
            Prev
          </Link>
        )}

        {currentPage > 3 && (
          <>
            <Link href={buildPageHref(1)} scroll={false} style={numberedStyle(false)}>1</Link>
            {currentPage > 4 && <span style={{ padding: '0 4px', color: '#7A6A62', fontSize: '12px' }}>…</span>}
          </>
        )}

        {Array.from({ length: totalPages }, (_, i) => i + 1)
          .filter((p) => Math.abs(p - currentPage) <= 1 || p === 1 || p === totalPages)
          .filter((p) => p !== 1 && p !== totalPages)
          .map((p) =>
            p === currentPage ? (
              <span key={p} style={numberedStyle(true)} aria-current="page">{p}</span>
            ) : (
              <Link key={p} href={buildPageHref(p)} scroll={false} style={numberedStyle(false)}>{p}</Link>
            ),
          )}

        {currentPage < totalPages - 2 && (
          <>
            {currentPage < totalPages - 3 && <span style={{ padding: '0 4px', color: '#7A6A62', fontSize: '12px' }}>…</span>}
            <Link href={buildPageHref(totalPages)} scroll={false} style={numberedStyle(false)}>{totalPages}</Link>
          </>
        )}

        {currentPage === totalPages ? (
          <span style={navStyle(true)} aria-disabled="true">Next</span>
        ) : (
          <Link href={buildPageHref(currentPage + 1)} scroll={false} style={navStyle(false)} aria-label="Next page">
            Next
          </Link>
        )}
      </nav>
    );
  };

  return (
    <>
      <div className="js-shell">
        <section aria-label="Job results">
          {/* Compact centered H1 */}
          <div className="js-header-bar">
            <h1 className="js-h1">{brand.niche.long} &amp; APRN Jobs</h1>
          </div>

          {/* Top Horizontal Filter Bar */}
          <TopFilterBar
            aiQuery={aiQuery}
            onAiQueryChange={setAiQuery}
            onAiSubmit={handleAiSearch}
            aiLoading={aiLoading}
            listLoading={loading}
            sortOption={sortOption}
            onSortChange={handleSortChange}
            activeFilterCount={activeFilterCount}
            onOpenMobileFilters={() => setIsMobileFilterOpen(true)}
            onOpenAlertModal={() => setIsAlertModalOpen(true)}
          />

          {/* Mobile Filter Drawer */}
          <MobileFilterDrawer
            isOpen={isMobileFilterOpen}
            onClose={() => setIsMobileFilterOpen(false)}
          />

          {/* Optional nav alert portal (preserved for header integration) */}
          {activeFilterCount > 0 && navAlertSlot && createPortal(
            <button
              onClick={() => setIsAlertModalOpen(true)}
              aria-label="Create Alert for This Search"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '7px 14px 7px 8px',
                borderRadius: '14px',
                fontSize: '13px',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                color: '#9D174D',
                backgroundColor: '#FBCFE8',
                border: '1px solid rgba(255,255,255,0.6)',
                cursor: 'pointer',
              }}
            >
              <span>Create alert</span>
            </button>,
            navAlertSlot,
          )}

          {/* AI Search Active Banner */}
          {(aiResults !== null || aiLoading || aiError) && (
            <div
              style={{
                marginBottom: '14px',
                padding: '12px 16px',
                background: '#FFFFFF',
                borderRadius: '16px',
                border: '1px solid rgba(157,23,77,0.1)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 28,
                    height: 28,
                    borderRadius: 10,
                    backgroundColor: aiError ? '#FEE2E2' : '#FCE7F3',
                    flexShrink: 0,
                  }}
                >
                  <Sparkles size={14} style={{ color: aiError ? '#EF4444' : '#BE185D' }} />
                </span>
                <p style={{ margin: 0, fontSize: '13px', color: '#1A2E35' }}>
                  {aiLoading && <>Searching for <strong>&ldquo;{aiSubmittedQuery}&rdquo;</strong>…</>}
                  {!aiLoading && aiError && <span style={{ color: '#B91C1C' }}>{aiError}</span>}
                  {!aiLoading && !aiError && aiResults !== null && (
                    <>
                      Showing <strong>relevant matches</strong> for <strong>&ldquo;{aiSubmittedQuery}&rdquo;</strong>
                      {aiDegraded && <span style={{ color: '#92400e', marginLeft: 6 }}>(keyword matches only)</span>}
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={clearAiSearch}
                style={{
                  fontSize: '12px',
                  fontWeight: 600,
                  padding: '7px 14px',
                  borderRadius: '10px',
                  backgroundColor: '#FFF4F8',
                  border: '1px solid rgba(190,24,93,0.2)',
                  color: '#9D174D',
                  cursor: 'pointer',
                }}
              >
                Clear search
              </button>
            </div>
          )}

          {/* Error State */}
          {error && (
            <div
              style={{
                backgroundColor: 'rgba(239,68,68,0.08)',
                border: '1px solid rgba(239,68,68,0.2)',
                borderRadius: '14px',
                padding: '16px',
                marginBottom: '16px',
              }}
            >
              <p style={{ color: '#B91C1C', fontSize: '14px', margin: 0 }}>{error}</p>
            </div>
          )}

          {/* Loading State */}
          {loading && !aiResults && <JobsListSkeleton count={6} />}

          {/* Empty State */}
          {!loading && !error && !aiResults && jobs.length === 0 && (
            <div style={{ textAlign: 'center', padding: '56px 20px', background: '#FFFFFF', borderRadius: '20px', border: '1px solid rgba(157,23,77,0.08)' }}>
              <p style={{ fontSize: '18px', color: '#1A2E35', fontWeight: 700, margin: 0 }}>No jobs found</p>
              {zeroResultHint && (
                <p role="status" style={{ fontSize: '14px', color: '#5A4A42', marginTop: '8px' }}>
                  {formatZeroResultHint(zeroResultHint)}
                </p>
              )}
              {activeFilterCount > 0 && (
                <Link
                  href="/jobs"
                  style={{
                    display: 'inline-block',
                    marginTop: '16px',
                    padding: '10px 20px',
                    borderRadius: '10px',
                    background: '#BE185D',
                    color: '#fff',
                    fontSize: '14px',
                    fontWeight: 600,
                    textDecoration: 'none',
                  }}
                >
                  Clear filters
                </Link>
              )}
            </div>
          )}

          {/* AI No-Results State */}
          {!aiLoading && !aiError && aiResults !== null && aiResults.length === 0 && (
            <div style={{ textAlign: 'center', padding: '56px 20px', background: '#FFFFFF', borderRadius: '20px', border: '1px solid rgba(157,23,77,0.08)' }}>
              <p style={{ fontSize: '18px', color: '#1A2E35', fontWeight: 700, margin: 0 }}>No matches found</p>
            </div>
          )}

          {/* GA4 Trackers */}
          {!error && aiResults !== null && aiResults.length > 0 && (
            <JobListViewTracker jobs={aiResults} listName={AI_MATCHES_LIST_NAME} />
          )}

          {/* ── DESKTOP SPLIT-PANE (>=1024px) ─────────────────────────── */}
          {!loading && !error && displayedJobs.length > 0 && (
            <>
              {aiResults === null && boardRowsNotImpressed && (
                <JobListViewTracker jobs={jobs} listName={JOBS_BOARD_LIST_NAME} indexOffset={cardListOffset} />
              )}
              <div className="js-split-grid">
                {/* Left scrollable job list */}
                <div className="js-list-pane" aria-label="Jobs list">
                  <div className="js-list-pane-head">
                    <div>
                      <p className="js-list-count">
                        {isShowingAiMatches
                          ? `${displayedJobs.length} AI matches`
                          : `${total.toLocaleString()} NP jobs`}
                      </p>
                      {!isShowingAiMatches && totalPages > 1 && (
                        <p className="js-list-sub">
                          Page {currentPage} of {totalPages}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="js-list-items">
                    {displayedJobs.map((job, index) => {
                      const slug = slugForJob(job);
                      const isSelected = selectedSlug === slug || selectedDetail?.job.id === job.id;
                      return (
                        <SplitJobListCard
                          key={job.id}
                          job={job}
                          selected={isSelected}
                          onSelect={handleSelectJob}
                          listName={cardListName}
                          listIndex={cardListOffset + index}
                        />
                      );
                    })}
                  </div>

                  {renderPagination(true)}
                </div>

                {/* Right independently scrollable open job detail pane */}
                <div ref={detailPaneRef} className="js-detail-pane" aria-label="Selected job details">
                  {detailLoading && (
                    <div className="js-detail-skeleton" aria-busy="true">
                      <div className="js-skel-line" style={{ width: '40%', height: 18, margin: '0 auto' }} />
                      <div className="js-skel-line" style={{ width: '68%', height: 28, margin: '0 auto' }} />
                      <div className="js-skel-line" style={{ width: '55%', height: 20, margin: '0 auto' }} />
                      <div className="js-skel-line" style={{ width: '100%', height: 14, marginTop: 18 }} />
                      <div className="js-skel-line" style={{ width: '92%', height: 14 }} />
                      <div className="js-skel-line" style={{ width: '85%', height: 14 }} />
                    </div>
                  )}
                  {!detailLoading && selectedDetail && (
                    <JobDetailView
                      detail={selectedDetail}
                      mode="pane"
                      onOpenAlertModal={() => setIsAlertModalOpen(true)}
                    />
                  )}
                  {!detailLoading && !selectedDetail && (
                    <div style={{ padding: '48px 24px', textAlign: 'center', color: '#7A6A62' }}>
                      Select a job on the left to inspect its details.
                    </div>
                  )}
                </div>
              </div>

              {/* ── MOBILE / TABLET SINGLE-COLUMN LIST (<1024px) ──────── */}
              <div className="js-mobile-only">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {displayedJobs.map((job, index) => (
                    <JobCard
                      key={job.id}
                      job={job}
                      viewMode="list"
                      listName={cardListName}
                      listIndex={cardListOffset + index}
                    />
                  ))}
                </div>
                {renderPagination(false)}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Alert Modal */}
      {isAlertModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div
            className="fixed inset-0"
            style={{ backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
            onClick={closeAlertModal}
          />
          <div className="flex min-h-full items-center justify-center p-4">
            <div
              ref={alertTrapRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="create-alert-title"
              style={{
                position: 'relative',
                width: '100%',
                maxWidth: '440px',
                borderRadius: '18px',
                padding: '28px',
                backgroundColor: '#FFFFFF',
                border: '1px solid rgba(157,23,77,0.12)',
                boxShadow: '0 20px 60px rgba(0,0,0,0.28)',
              }}
            >
              <button
                onClick={closeAlertModal}
                style={{
                  position: 'absolute',
                  right: '16px',
                  top: '16px',
                  color: '#7A6A62',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '4px',
                }}
                aria-label="Close create alert modal"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
              <h2
                id="create-alert-title"
                style={{ fontSize: '18px', fontWeight: 700, color: '#1A2E35', marginBottom: '20px', textAlign: 'center' }}
              >
                Create Job Alert
              </h2>
              <CreateAlertForm initialFilters={alertFilters} onSuccess={handleAlertSuccess} />
            </div>
          </div>
        </div>
      )}

      {/* Success Toast */}
      {showToast && (
        <div className="fixed bottom-4 right-4 z-50">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              borderRadius: '10px',
              padding: '12px 18px',
              backgroundColor: '#059669',
              color: '#fff',
              boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
              fontSize: '14px',
              fontWeight: 600,
            }}
          >
            Alert created!
          </div>
        </div>
      )}
    </>
  );
}

function LoadingFallback() {
  return (
    <div style={{ maxWidth: '1440px', margin: '0 auto', padding: '32px 18px' }}>
      <JobsListSkeleton count={6} />
    </div>
  );
}

export default function JobsPageClient({
  initialJobs,
  initialTotal,
  initialPage,
  initialTotalPages,
  initialSelectedDetail = null,
}: JobsContentProps) {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <JobsContent
        initialJobs={initialJobs}
        initialTotal={initialTotal}
        initialPage={initialPage}
        initialTotalPages={initialTotalPages}
        initialSelectedDetail={initialSelectedDetail}
      />
    </Suspense>
  );
}
