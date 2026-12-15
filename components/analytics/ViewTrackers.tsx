'use client';

import { useEffect } from 'react';
import { trackJobView, trackJobListView, buildJobItem, type JobItem } from '@/lib/analytics';
import { HUMAN_VIEW_SIGNALS, viewBeaconFor, type ViewBeaconBody } from '@/lib/bot-detection';

/**
 * The job fields a GA4 surface on this board can realistically supply.
 *
 * Everything past `id` is optional because a listing query selects fewer
 * columns than a detail query, and the buttons on the detail page receive
 * props rather than the row. Nullable rather than just optional: the Prisma
 * columns are nullable and callers pass them straight through, so forcing
 * every call site to write `?? undefined` would only move the coercion
 * somewhere less visible.
 */
export interface TrackedJob {
  id: string;
  /**
   * Optional, and absent is a real state rather than an oversight. The
   * detail page's Save button is handed a job id and nothing else, so it
   * has no title to report. GA4 joins an item across events on item_id, so
   * the event still lands in the right funnel; omitting item_name reports
   * the label as "(not set)" whereas the empty string this used to send
   * reports a listing whose name genuinely is blank.
   */
  title?: string;
  employer?: string | null;
  jobType?: string | null;
  /**
   * The two-letter code only, deliberately. Job.state holds "California"
   * and Job.stateCode holds "CA" in separate columns, and both land in one
   * item-scoped GA4 dimension (item_category3). buildJobItem accepts either
   * and falls back to the long name, so any surface that reached for `state`
   * because its query happened to select it would file the same job under
   * two dimension values, and GA4 reconciles neither. There is no `state`
   * field here so that a call site has to select the code, and a row with no
   * recorded code omits the dimension rather than substituting a long name.
   */
  stateCode?: string | null;
  sourceProvider?: string | null;
  normalizedMinSalary?: number | null;
}

/**
 * item_list_name for the main /jobs board.
 *
 * One constant so the list impression and the card click send the identical
 * string: GA4 joins select_item back to view_item_list on this value alone,
 * so two spellings would report a click-through rate of zero rather than an
 * error anyone would notice. Named for the surface instead of "All Jobs"
 * because the same route also serves filtered, sorted and paginated views.
 */
export const JOBS_BOARD_LIST_NAME = 'Job Search Results';

/**
 * Build the GA4 item for a job, reporting only what the caller knows.
 *
 * Two fields would otherwise be filled in with something that reads like
 * data in a GA4 report:
 *
 *   item_brand: buildJobItem() substitutes the literal 'Unknown' when no
 *   employer name reaches it. GA4 cannot tell that apart from a company
 *   actually named Unknown, so every brandless listing pools under one fake
 *   advertiser and the item_brand report reads as a finding instead of a
 *   gap.
 *
 *   item_name: typed as a required string, so a caller with no title had to
 *   pass ''. GA4 stores the empty string, and the item report then shows a
 *   blank row beside the same job's real title from view_item.
 *
 * Dropping either key reports "(not set)", which is what we actually know.
 * Retire this wrapper once lib/analytics.ts stops inventing item_brand and
 * types item_name as optional.
 */
export function buildTrackedJobItem(job: TrackedJob): JobItem {
  const employer = job.employer || undefined;
  const title = job.title || undefined;
  const item = buildJobItem({
    id: job.id,
    // Satisfies buildJobItem's required parameter only. The empty string
    // never leaves this function: the key is deleted below in that case.
    title: title ?? '',
    employer,
    jobType: job.jobType ?? undefined,
    // `state` is left unset on purpose: passing it would re-enable
    // buildJobItem's long-name fallback for the code-less rows that every
    // other surface reports as absent. See TrackedJob.stateCode.
    stateCode: job.stateCode ?? undefined,
    sourceProvider: job.sourceProvider ?? undefined,
    normalizedMinSalary: job.normalizedMinSalary ?? undefined,
  });
  // Keyed on what the caller supplied, not on the resulting string: an
  // aggregated listing whose employer really is recorded as "Unknown" keeps
  // its brand, because that is a fact about the row rather than a stand-in.
  if (employer && title) return item;
  const reported: JobItem = { ...item };
  if (!employer) delete reported.item_brand;
  // item_name is required on JobItem, so reporting it as absent needs the
  // widening cast. The alternative is to relax the type in lib/analytics.ts,
  // which this package does not own.
  if (!title) delete (reported as Partial<JobItem>).item_name;
  return reported;
}

/**
 * Counts one view on the server (employer dashboards read it as "views").
 * Fire and forget. The job page is cached for a day, so the count is posted
 * from the browser rather than written during the render (2026-11-21).
 */
function postJobView(jobId: string, beacon: ViewBeaconBody): void {
  try {
    fetch(`/api/jobs/${encodeURIComponent(jobId)}/track-view`, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(beacon),
    }).catch(() => { });
  } catch { }
}

/** What startJobViewBeacon needs from the browser. A test passes its own. */
export interface ViewBeaconEnv {
  /** Where the interactions are heard: the window. */
  readonly target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
  /** The page is on screen (document.visibilityState is 'visible'). */
  readonly isVisible: () => boolean;
  /** Automation drives the browser (navigator.webdriver). */
  readonly isAutomated: () => boolean;
  /** The jobs this tab has already counted. */
  readonly counted: { has(jobId: string): boolean; add(jobId: string): void };
  readonly send: (jobId: string, beacon: ViewBeaconBody) => void;
}

/**
 * How each interaction is heard. The input events in the capture phase, so
 * a component that stops their propagation cannot hide them. scroll on the
 * window itself only (it does not bubble from elements), so a list or a
 * carousel scrolled by a script never reads as a person.
 */
const listenOptions = (type: string): AddEventListenerOptions => ({ capture: type !== 'scroll', passive: true });

/**
 * Sends the view beacon at the first interaction that shows a person on the
 * page (lib/bot-detection.ts viewBeaconFor has the rules: once per job per
 * tab, a page on screen, never under automation). Answers the cleanup that
 * stops listening.
 */
export function startJobViewBeacon(jobId: string, env: ViewBeaconEnv): () => void {
  const stop = () => {
    for (const type of HUMAN_VIEW_SIGNALS) env.target.removeEventListener(type, onInteraction, listenOptions(type));
  };
  function onInteraction(event: Event) {
    if (env.counted.has(jobId)) {
      stop();
      return;
    }
    const beacon = viewBeaconFor({
      eventType: event.type,
      visible: env.isVisible(),
      webdriver: env.isAutomated(),
      alreadySent: false,
    });
    // Null for a page not on screen: keep listening for the next one.
    if (!beacon) return;
    stop();
    env.counted.add(jobId);
    env.send(jobId, beacon);
  }

  if (env.isAutomated() || env.counted.has(jobId)) return () => { };
  for (const type of HUMAN_VIEW_SIGNALS) env.target.addEventListener(type, onInteraction, listenOptions(type));
  return stop;
}

const COUNTED_KEY_PREFIX = 'job-view-counted:';

// Also kept in memory, for a browser that refuses sessionStorage: client
// navigation between job pages then still counts each job once.
const countedOnThisPage = new Set<string>();

function readSession(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSession(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value);
  } catch { }
}

/** The browser behind startJobViewBeacon: sessionStorage is the tab's record. */
function browserViewBeaconEnv(): ViewBeaconEnv {
  return {
    target: window,
    isVisible: () => document.visibilityState === 'visible',
    isAutomated: () => navigator.webdriver === true,
    counted: {
      has: (jobId) => countedOnThisPage.has(jobId) || readSession(COUNTED_KEY_PREFIX + jobId) !== null,
      add: (jobId) => {
        countedOnThisPage.add(jobId);
        writeSession(COUNTED_KEY_PREFIX + jobId, '1');
      },
    },
    send: postJobView,
  };
}

/**
 * Fires `view_item` (GA4) when the job detail page mounts, and counts the
 * view for the employer's dashboard once the visitor scrolls, taps or types
 * on the page: automated browsers run page scripts too, and were counted as
 * people while the view was posted on mount (until 2026-12-16).
 * Drop this into any server-rendered job page: it's a zero-UI component.
 */
export function JobViewTracker({ job }: { job: TrackedJob }) {
  useEffect(() => {
    trackJobView(buildTrackedJobItem(job));
  }, [job]);

  useEffect(() => startJobViewBeacon(job.id, browserViewBeaconEnv()), [job.id]);

  return null;
}

/**
 * Fires `view_item_list` (GA4) when a job list page mounts.
 * Pass a slim array of job data. Only the first 20 items are reported (the
 * cap lives in trackJobListView), so on a longer page the later rows' clicks
 * have no impression to join.
 *
 * indexOffset is the absolute position of jobs[0], and must be the same
 * offset the surface adds to each JobCard's listIndex (skip on a paginated
 * hub, cardListOffset on the /jobs board). With it, the impression and the
 * click for one card report the same position; without it, page 2 would
 * report its impressions from 0 and its clicks from the page offset.
 */
export function JobListViewTracker({ jobs, listName, indexOffset = 0 }: {
  jobs: TrackedJob[];
  listName: string;
  indexOffset?: number;
}) {
  useEffect(() => {
    if (jobs.length === 0) return;
    const items: JobItem[] = jobs.map(j => buildTrackedJobItem(j));
    trackJobListView(items, listName, indexOffset);
  }, [jobs, listName, indexOffset]);

  return null;
}

/**
 * Fires `view_item_list` for the main /jobs board.
 *
 * A dedicated component instead of a listName prop passed from the page,
 * because /jobs is a Server Component: a "use client" module's non-component
 * exports reach a Server Component as client references rather than values,
 * so JOBS_BOARD_LIST_NAME must not cross that boundary. Keeping the name on
 * this side leaves it in exactly one place, and the click half of the pair
 * imports the constant directly (client to client).
 *
 * indexOffset is the board page's row offset, the same value JobsPageClient
 * adds to each card's listIndex, so page 2's impressions start at 50 as its
 * clicks do.
 */
export function JobsBoardListViewTracker({ jobs, indexOffset = 0 }: {
  jobs: TrackedJob[];
  indexOffset?: number;
}) {
  return <JobListViewTracker jobs={jobs} listName={JOBS_BOARD_LIST_NAME} indexOffset={indexOffset} />;
}

/**
 * Fires a custom `pseo_page_view` event with pSEO dimensions.
 * Drop into any pSEO template to tag views with page_type, category, city, state.
 * This enables GA4 segmentation: "show me only category×city page traffic".
 */
export function PseoPageViewTracker({ pageType, category, city, state, jobCount }: {
  pageType: 'category_city' | 'setting_state' | 'state_hub' | 'metro' | 'enterprise' | 'locations';
  category?: string;
  city?: string;
  state?: string;
  jobCount?: number;
}) {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.dataLayer = window.dataLayer || [];
    // Use gtag for GA4 custom event
    if (typeof window.gtag === 'function') {
      window.gtag('event', 'pseo_page_view', {
        pseo_page_type: pageType,
        pseo_category: category || '(all)',
        pseo_city: city || '(none)',
        pseo_state: state || '(none)',
        pseo_job_count: jobCount || 0,
      });
    }
  }, [pageType, category, city, state, jobCount]);

  return null;
}
