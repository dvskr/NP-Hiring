/**
 * Workday Direct Scraper
 *
 * Scrapes Workday career sites directly via their hidden JSON API.
 * Each employer has a POST endpoint at:
 *   https://{slug}.wd{instance}.myworkdayjobs.com/wday/cxs/{slug}/{site}/jobs
 *
 * No API key required. Free and unlimited.
 *
 * Tenant list lives in tenants/workday.ts and search-term lists live in
 * search-terms/workday.ts so the adapter stays focused on
 * fetch/pagination logic.
 */

import {
    WORKDAY_SEARCH_TERMS as SEARCH_TERMS,
    passesWorkdayTitlePrefilter,
} from './search-terms/workday';
import { WORKDAY_TENANTS, type WorkdayTenant } from './tenants/workday';
import { isWorkdayWalled, markWorkdayWalled } from './workday-wall';
import { parseLocation, resolveCountryValue } from '@/lib/location-parser';
type WorkdayCompany = WorkdayTenant;
const WORKDAY_COMPANIES: readonly WorkdayCompany[] = WORKDAY_TENANTS;

interface WorkdayJobPosting {
    title: string;
    externalPath: string;
    locationsText: string;
    postedOn: string;
    bulletFields: string[];
    subtitles: Array<{ instances: string[] }>;
}

interface WorkdaySearchResponse {
    total: number;
    jobPostings: WorkdayJobPosting[];
}

export interface WorkdayJobRaw {
    externalId: string;
    title: string;
    company: string;
    location: string;
    description: string;
    applyLink: string;
    postedDate?: string;
    /**
     * Further work sites of a multi-location requisition, from the detail
     * endpoint. They are also joined into `location` ("Denver, CO; Aurora,
     * CO"), which is what the job page reads to emit one jobLocation Place
     * per site (CS-03); this field keeps the raw list for logs.
     */
    additionalLocations?: string[];
    /**
     * Countries of the requisition's sites (ISO alpha-2 or descriptor), for
     * the non-US gate; see workdayCountries.
     */
    country?: string[];
    /** jobPostingInfo.timeType ("Full time", "Part time"): the structured employment type (H-03). */
    jobType?: string;
    /** jobPostingInfo.remoteType ("Onsite", "Hybrid", "Remote"): the structured work mode (GFJ-01). */
    workMode?: string;
}

/** What the detail endpoint adds to a search hit. */
export interface WorkdayJobDetails {
    description: string;
    realPostedDate?: string;
    /** jobPostingInfo.location: the primary work site ("Denver, CO"). */
    primaryLocation?: string;
    additionalLocations: string[];
    country?: string;
    /** jobPostingInfo.timeType, when the tenant publishes it. */
    timeType?: string;
    /** jobPostingInfo.remoteType, when the tenant publishes it. */
    remoteType?: string;
}

const EMPTY_DETAILS: WorkdayJobDetails = { description: '', additionalLocations: [] };

/**
 * Search-hit location texts that name no place: "2 Locations", "Multiple
 * Locations", or the bare country. Storing them left 12 DaVita rows and
 * others with no city or state, so no JobPosting jobLocation (indexing
 * audit CS-03 / fixSoon 6).
 */
const VAGUE_WORKDAY_LOCATION_RE =
    /^(?:\d+\s+locations?|multiple\s+locations?|various\s+locations?|united\s+states(?:\s+of\s+america)?|usa|us)$/i;

export function isVagueWorkdayLocation(text: string | null | undefined): boolean {
    const t = (text ?? '').trim();
    return t === '' || VAGUE_WORKDAY_LOCATION_RE.test(t);
}

/** Separator between the sites of a multi-location row (the job page splits on it). */
export const WORKDAY_LOCATION_JOINER = '; ';

/** A site string that parses to a US state, so the job page can emit it as a Place. */
function namesUsPlace(text: string): boolean {
    const parsed = parseLocation(text);
    return !!parsed.stateCode && parsed.country === 'US';
}

/**
 * The location a Workday row is filed under: the search hit's text when it
 * names a place, otherwise the detail endpoint's primary location. Falls
 * back to the vague text only when the detail endpoint had nothing, so the
 * row is at least honest about not knowing.
 *
 * A multi-location requisition ("2 Locations") also lists its further sites
 * (jobPostingInfo.additionalLocations). They were parsed and then dropped,
 * so such a row emitted one Place. Every further site that names a US place
 * is now joined after the primary one ("Denver, CO; Aurora, CO"): the
 * parser files the row under the first, and the job page's
 * resolveJobPlaces emits a jobLocation array from the list (CS-03).
 */
export function resolveWorkdayLocation(
    locationsText: string | null | undefined,
    details: Pick<WorkdayJobDetails, 'primaryLocation'> & Partial<Pick<WorkdayJobDetails, 'additionalLocations'>>,
): string {
    const listText = (locationsText ?? '').trim();
    const primary = details.primaryLocation?.trim();
    let base: string;
    if (!isVagueWorkdayLocation(listText)) base = listText;
    else if (primary && !isVagueWorkdayLocation(primary)) base = primary;
    else return listText || 'United States';

    const seen = new Set([base.toLowerCase()]);
    const extra: string[] = [];
    for (const site of details.additionalLocations ?? []) {
        const s = site.trim();
        if (!s || isVagueWorkdayLocation(s) || seen.has(s.toLowerCase()) || !namesUsPlace(s)) continue;
        seen.add(s.toLowerCase());
        extra.push(s);
    }
    return extra.length > 0 ? [base, ...extra].join(WORKDAY_LOCATION_JOINER) : base;
}

/**
 * Append a single-state tenant's state code to a location that names a
 * place but no state ("Anna Jaques Hospital" -> "Anna Jaques Hospital, MA",
 * "Oklahoma City" -> "Oklahoma City, OK"). A location that already parses
 * to a US state is left alone, and so is a vague one ("2 Locations",
 * "United States"): there the tenant's state would be a guess about a
 * posting that did not say where it is.
 */
export function withTenantState(location: string, state: string | undefined): string {
    if (!state || isVagueWorkdayLocation(location) || namesUsPlace(location)) return location;
    return `${location}, ${state}`;
}

/**
 * The countries a Workday requisition is in, for the normalizer's non-US
 * gate, or undefined when the detail endpoint names none. Its country field
 * describes the primary site only, so a requisition whose further sites
 * include a US place ("Toronto, ON" first, then "Detroit, MI") also carries
 * 'US': a posting that includes the United States among its locations is a
 * US job (owner decision, 2026-09-29).
 */
export function workdayCountries(
    details: Pick<WorkdayJobDetails, 'country'> & Partial<Pick<WorkdayJobDetails, 'additionalLocations'>>,
): string[] | undefined {
    const country = details.country?.trim();
    if (!country) return undefined;
    const hasUsSite = (details.additionalLocations ?? []).some((site) => namesUsPlace(site));
    return hasUsSite && resolveCountryValue(country) !== 'US' ? [country, 'US'] : [country];
}

function readCountry(value: unknown): string | undefined {
    if (!value || typeof value !== 'object') return undefined;
    const v = value as { alpha2Code?: unknown; descriptor?: unknown };
    if (typeof v.alpha2Code === 'string' && v.alpha2Code.trim()) return v.alpha2Code.trim();
    if (typeof v.descriptor === 'string' && v.descriptor.trim()) return v.descriptor.trim();
    return undefined;
}

/**
 * Pull the fields ingest needs out of a detail response
 * (`{ jobPostingInfo: { jobDescription, startDate, postedOn, location,
 * additionalLocations, country, jobRequisitionLocation } }`). Pure, so it
 * can be tested without the network.
 */
export function parseWorkdayDetail(data: unknown): WorkdayJobDetails {
    const info = (data && typeof data === 'object'
        ? (data as { jobPostingInfo?: Record<string, unknown> }).jobPostingInfo
        : undefined) ?? {};
    const description = typeof info.jobDescription === 'string' ? info.jobDescription : '';

    // Extract the REAL original posting date from the detail endpoint
    // Priority: startDate (exact ISO date "2026-03-05") > postedOn ("Posted 7 Days Ago")
    let realPostedDate: string | undefined;
    if (typeof info.startDate === 'string' && info.startDate) {
        const d = new Date(info.startDate);
        if (!isNaN(d.getTime())) realPostedDate = d.toISOString();
    }
    if (!realPostedDate && typeof info.postedOn === 'string') {
        realPostedDate = parsePostedAgoText(info.postedOn);
    }

    const primaryLocation = typeof info.location === 'string' && info.location.trim()
        ? info.location.trim()
        : undefined;
    const additionalLocations = Array.isArray(info.additionalLocations)
        ? info.additionalLocations
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim())
        : [];
    const requisitionLocation = info.jobRequisitionLocation as { country?: unknown } | undefined;
    const country = readCountry(requisitionLocation?.country) ?? readCountry(info.country);
    const timeType = readText(info.timeType);
    const remoteType = readText(info.remoteType);

    return {
        description,
        realPostedDate,
        primaryLocation,
        additionalLocations,
        country,
        ...(timeType ? { timeType } : {}),
        ...(remoteType ? { remoteType } : {}),
    };
}

/** A trimmed string field, or a `{ descriptor }` object's text, else undefined. */
function readText(value: unknown): string | undefined {
    if (typeof value === 'string') return value.trim() || undefined;
    if (value && typeof value === 'object') {
        const descriptor = (value as { descriptor?: unknown }).descriptor;
        if (typeof descriptor === 'string' && descriptor.trim()) return descriptor.trim();
    }
    return undefined;
}

function sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Pauses before each retry of a request answered 429 (so three attempts in
 * all). A Retry-After header of up to RATE_LIMIT_MAX_WAIT_MS is honored
 * instead. Role-term searches make several times the requests per tenant
 * that the psychiatric terms did, and a tenant that rate-limits a run
 * loses postings from it: a lost search page is a posting the presence
 * check counts as missing.
 */
const RATE_LIMIT_BACKOFFS_MS: readonly number[] = [1500, 4000];
const RATE_LIMIT_MAX_WAIT_MS = 8000;

/**
 * fetch with a per-attempt timeout that retries a 429. Returns the last
 * response (which may still be a 429); throws only what fetch throws.
 */
export async function fetchWithRateLimitRetry(
    url: string,
    init: RequestInit,
    timeoutMs: number,
    backoffsMs: readonly number[] = RATE_LIMIT_BACKOFFS_MS,
): Promise<Response> {
    for (let attempt = 0; ; attempt++) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), timeoutMs);
        let res: Response;
        try {
            res = await fetch(url, { ...init, signal: controller.signal });
        } finally {
            clearTimeout(timeout);
        }
        if (res.status !== 429 || attempt >= backoffsMs.length) return res;
        const retryAfterSec = Number(res.headers.get('retry-after'));
        const wait =
            Number.isFinite(retryAfterSec) && retryAfterSec > 0
                ? Math.min(retryAfterSec * 1000, RATE_LIMIT_MAX_WAIT_MS)
                : backoffsMs[attempt];
        await sleep(wait);
    }
}

/**
 * Paging limits for one search term on one tenant. Workday matches any
 * word of a multi-word term and sorts title matches first, so a role term
 * returns hundreds of unrelated postings after the relevant ones ("Advanced
 * Practice Provider": 1,497 results at Trinity Health). Paging stops after
 * WORKDAY_EMPTY_PAGES_BEFORE_STOP consecutive pages in which no title
 * passes the pre-screen, and never goes past WORKDAY_MAX_PAGES_PER_TERM
 * pages (20 postings a page).
 */
export const WORKDAY_MAX_PAGES_PER_TERM = 25;
export const WORKDAY_EMPTY_PAGES_BEFORE_STOP = 2;

/**
 * Sent on every request. Node's fetch sends `Accept-Language: *` when the
 * caller sets none, and some tenants answer that with HTTP 500 (Allina
 * Health, WVU Medicine, Compassus, Elara Caring, checked 2026-11-12) while
 * answering 200 to en-US. Tenants that accepted the default answer en-US
 * the same way.
 */
const WORKDAY_HEADERS: Readonly<Record<string, string>> = {
    'Content-Type': 'application/json',
    'Accept-Language': 'en-US',
};

/** Tenants fetched at once. Each tenant is its own host. */
const WORKDAY_TENANT_CONCURRENCY = 8;

/**
 * Time one tenant may take. Once it is spent no further page or search
 * term is started for that tenant (the page in flight finishes). Without
 * it a single very large tenant decides the whole chunk: CVS Health, 373
 * postings, took 182 seconds on its own on 2026-11-12, which leaves the
 * insert loop nothing of the 240-second ingest budget. The role terms come
 * first in WORKDAY_SEARCH_TERMS, so what a capped tenant skips is the
 * inherited narrow terms, whose results the role terms mostly return
 * already.
 */
export const WORKDAY_TENANT_BUDGET_MS = 120_000;

/**
 * Parse "Posted X Days Ago" text from Workday into a real Date
 */
function parsePostedAgoText(text: string): string | undefined {
    if (!text) return undefined;
    const lower = text.toLowerCase().trim();

    // "posted today" or "posted 0 days ago"
    if (lower.includes('today') || lower === 'posted 0 days ago') {
        return new Date().toISOString();
    }

    // "posted 7 days ago", "posted 30+ days ago"
    const daysMatch = lower.match(/(\d+)\+?\s*days?\s*ago/);
    if (daysMatch) {
        const daysAgo = parseInt(daysMatch[1], 10);
        const date = new Date();
        date.setDate(date.getDate() - daysAgo);
        return date.toISOString();
    }

    // "posted 1 month ago", "posted 2 months ago"
    const monthsMatch = lower.match(/(\d+)\+?\s*months?\s*ago/);
    if (monthsMatch) {
        const monthsAgo = parseInt(monthsMatch[1], 10);
        const date = new Date();
        date.setMonth(date.getMonth() - monthsAgo);
        return date.toISOString();
    }

    return undefined;
}

/**
 * Fetch job description, real posted date, work sites and country from the
 * Workday job detail endpoint (jobPostingInfo). See parseWorkdayDetail.
 */
async function fetchJobDetails(company: WorkdayCompany, externalPath: string): Promise<WorkdayJobDetails> {
    const url = `https://${company.slug}.wd${company.instance}.myworkdayjobs.com/wday/cxs/${company.slug}/${company.site}${externalPath}`;

    try {
        const res = await fetchWithRateLimitRetry(
            url,
            { headers: WORKDAY_HEADERS },
            8000,
        );

        if (!res.ok) return EMPTY_DETAILS;

        return parseWorkdayDetail(await res.json());
    } catch {
        return EMPTY_DETAILS;
    }
}

/**
 * Fetch job details for many externalPaths with bounded concurrency.
 * Order of returned details matches the input `paths` order so callers
 * can zip them back to the originating postings.
 */
async function fetchDetailsConcurrent(
    company: WorkdayCompany,
    paths: string[],
    concurrency: number,
): Promise<WorkdayJobDetails[]> {
    const results: WorkdayJobDetails[] = new Array(paths.length);
    let cursor = 0;
    async function worker(): Promise<void> {
        while (true) {
            const idx = cursor++;
            if (idx >= paths.length) return;
            results[idx] = await fetchJobDetails(company, paths[idx]);
        }
    }
    const workers = Array.from({ length: Math.min(concurrency, paths.length) }, () => worker());
    await Promise.all(workers);
    return results;
}

/** The start every external id of one tenant's postings shares. */
export function workdayExternalIdPrefix(tenantSlug: string): string {
    return `workday-${tenantSlug}-`;
}

/**
 * Search one Workday company site with every search term.
 *
 * `onUnavailable` hears the tenant's external-id prefix when this run could
 * not read the tenant whole: an HTTP error other than 404/410, a thrown
 * fetch, or paging cut short by the tenant time budget or the page cap while
 * Workday still had results. The source-presence check then leaves that
 * tenant's postings' miss counters alone (lib/health/source-presence.ts
 * unavailableExternalIdPrefixes) instead of counting every posting it did not
 * reach as gone. A tenant that answers 404 or 410 is gone and is not reported.
 *
 * `onWalled` hears the prefix when a search request still answers HTTP 429
 * after its retries (Workday's browser check), or when the tenant's wall
 * marker from an earlier run is still set (lib/aggregators/workday-wall.ts).
 * A walled tenant is asked nothing more this run, is reported unavailable
 * too, and the presence check holds its postings until their own expiry
 * (walledExternalIdPrefixes). A 429 on a posting's detail request is not a
 * wall: that posting gets an empty description, as before.
 */
export async function fetchCompanyJobs(
    company: WorkdayCompany,
    onUnavailable?: (externalIdPrefix: string) => void,
    onWalled?: (externalIdPrefix: string) => void,
): Promise<WorkdayJobRaw[]> {
    const prefix = workdayExternalIdPrefix(company.slug);
    // Reported unavailable as well, so a reader that knows nothing of the
    // wall still holds the postings for the grace period.
    const reportWalled = (): void => {
        onWalled?.(prefix);
        onUnavailable?.(prefix);
    };
    // Walled on an earlier run: asked again once its marker expires.
    if (await isWorkdayWalled(company.slug)) {
        console.log(`[Workday] ${company.name}: walled, not asked until its marker expires`);
        reportWalled();
        return [];
    }

    const baseUrl = `https://${company.slug}.wd${company.instance}.myworkdayjobs.com/wday/cxs/${company.slug}/${company.site}/jobs`;
    const applyBase = `https://${company.slug}.wd${company.instance}.myworkdayjobs.com/en-US/${company.site}`;

    const allJobs: WorkdayJobRaw[] = [];
    const seenPaths = new Set<string>();
    const tenantStart = Date.now();
    let walled = false;
    let readWhole = true;
    const markIncomplete = (why: string): void => {
        if (readWhole) console.warn(`[Workday] ${company.name}: read incomplete this run (${why}); its postings are not counted missing`);
        readWhole = false;
    };

    for (const searchText of SEARCH_TERMS) {
        if (Date.now() - tenantStart > WORKDAY_TENANT_BUDGET_MS) {
            console.warn(
                `[Workday] ${company.name}: tenant time budget spent before "${searchText}"; ` +
                'remaining search terms skipped this run',
            );
            markIncomplete('time budget spent before every term ran');
            break;
        }
        let offset = 0;
        const limit = 20;
        let hasMore = true;
        let pagesFetched = 0;
        let emptyPagesInARow = 0;
        // Workday reports the result total on the first page only; every
        // later page says `total: 0`. Reading the total from each page ended
        // the paging after page 2, so a term never saw past its 40 newest
        // results, and every older posting still open at the employer read as
        // missing and was taken down after three runs (2026-12-16: 1,552
        // postings first listed since Nov 1, among them most of the pages
        // that ranked in Google in November). The first page's total holds
        // for the whole term.
        let termTotal = 0;

        while (hasMore) {
            try {
                const res = await fetchWithRateLimitRetry(
                    baseUrl,
                    {
                        method: 'POST',
                        headers: WORKDAY_HEADERS,
                        body: JSON.stringify({
                            limit,
                            offset,
                            searchText,
                        }),
                    },
                    10000,
                );

                if (!res.ok) {
                    console.warn(`[Workday] ${company.name}: HTTP ${res.status} for "${searchText}"`);
                    // A 429 that outlasts the retries is Workday's browser
                    // check: the tenant is walled, and nothing more is asked
                    // of it this run. 404/410: the career site is gone.
                    // Anything else (403, 5xx) is a bad read, not an answer.
                    if (res.status === 429) walled = true;
                    else if (res.status !== 404 && res.status !== 410) markIncomplete(`HTTP ${res.status}`);
                    break;
                }

                const data: WorkdaySearchResponse = await res.json();
                // A 200 without a job list is not an empty board: it is an
                // answer this reader cannot read (an error body, a changed
                // shape). An empty list is a real "no results".
                if (!Array.isArray(data?.jobPostings)) {
                    markIncomplete(`no job list in the answer for "${searchText}"`);
                    break;
                }
                const postings = data.jobPostings;
                if ((data.total || 0) > termTotal) termTotal = data.total || 0;
                const total = termTotal;

                if (postings.length === 0) break;

                // Pre-filter postings by title BEFORE fetching descriptions —
                // skipping the detail fetch for titles that cannot be an
                // NP/APRN role is what keeps a role-term search affordable.
                // A page counts as relevant when ANY title passes, already
                // seen or not: a later term re-lists what an earlier one
                // found before it reaches its own postings.
                let pageHasRelevantTitle = false;
                const eligiblePostings = postings.filter((posting) => {
                    const relevant = passesWorkdayTitlePrefilter(posting.title ?? '');
                    if (relevant) pageHasRelevantTitle = true;
                    if (seenPaths.has(posting.externalPath)) return false;
                    seenPaths.add(posting.externalPath);
                    return relevant;
                });
                pagesFetched++;
                emptyPagesInARow = pageHasRelevantTitle ? 0 : emptyPagesInARow + 1;

                // Fetch descriptions in parallel (concurrency 5). The serial
                // version with 200ms sleeps was the dominant cost — 20 jobs
                // × ~500ms each = 10s/page. Parallel-5 drops this to ~2s.
                const detailResults = await fetchDetailsConcurrent(
                    company,
                    eligiblePostings.map((p) => p.externalPath),
                    5,
                );

                for (let pIdx = 0; pIdx < eligiblePostings.length; pIdx++) {
                    const posting = eligiblePostings[pIdx];
                    const details = detailResults[pIdx];
                    const pathParts = posting.externalPath.split('/');
                    const jobId = pathParts[pathParts.length - 1] || posting.externalPath;
                    const postedDate = details.realPostedDate
                        || parsePostedAgoText(posting.postedOn)
                        || undefined;
                    allJobs.push({
                        externalId: `${workdayExternalIdPrefix(company.slug)}${jobId}`,
                        title: posting.title,
                        company: company.name,
                        // "2 Locations" / "United States" name no place;
                        // the detail endpoint's primary location does.
                        location: withTenantState(resolveWorkdayLocation(posting.locationsText, details), company.state),
                        description: details.description,
                        applyLink: `${applyBase}${posting.externalPath}`,
                        postedDate,
                        ...(details.additionalLocations.length > 0
                            ? { additionalLocations: details.additionalLocations }
                            : {}),
                        ...(workdayCountries(details) ? { country: workdayCountries(details) } : {}),
                        // Structured fields the normalizer prefers over any
                        // text scan: employment type (H-03), work mode (GFJ-01).
                        ...(details.timeType ? { jobType: details.timeType } : {}),
                        ...(details.remoteType ? { workMode: details.remoteType } : {}),
                    });
                }

                offset += limit;
                // Results the term still has that this page did not end on
                // its own (a short page, the end of the total, or two pages
                // with no NP title all mean the relevant results are read).
                const moreRelevantRemain =
                    offset < total &&
                    postings.length === limit &&
                    emptyPagesInARow < WORKDAY_EMPTY_PAGES_BEFORE_STOP;
                const withinCaps =
                    pagesFetched < WORKDAY_MAX_PAGES_PER_TERM &&
                    Date.now() - tenantStart <= WORKDAY_TENANT_BUDGET_MS;
                hasMore = moreRelevantRemain && withinCaps;
                if (moreRelevantRemain && !withinCaps) {
                    markIncomplete(`paging for "${searchText}" stopped at a cap with results left`);
                }

                // Rate limiting between pages — trimmed from 300ms now that
                // descriptions are fetched in parallel.
                await sleep(150);
            } catch (error) {
                console.warn(`[Workday] ${company.name}: Error fetching "${searchText}" at offset ${offset}:`, error);
                markIncomplete(`fetch error for "${searchText}"`);
                break;
            }
        }

        if (walled) break;
        // Rate limiting between search terms
        await sleep(250);
    }

    console.log(`[Workday] ${company.name}: ${allJobs.length} candidate postings (${seenPaths.size} total searched)`);
    if (walled) {
        console.warn(`[Workday] ${company.name}: walled by its browser check (HTTP 429); its postings are held until they expire`);
        reportWalled();
        await markWorkdayWalled(company.slug);
    } else if (!readWhole) {
        onUnavailable?.(prefix);
    }
    return allJobs;
}

/**
 * Total number of chunks for Workday: about 205 tenants at 13 a chunk.
 *
 * 2026-11-12: 5 → 16. The role search terms tripled the postings each
 * tenant returns (a live fetch of every chunk at 5 took 79 to 142 seconds,
 * leaving too little of the 240-second ingest budget for the insert loop),
 * and the tenant list grew from 112 to about 205 the same day.
 *
 * MUST match the number of /api/cron/ingest?source=workday&chunk=N
 * entries in vercel.json — see tests/aggregators/chunk-count.test.ts —
 * and CHUNKED_SOURCE_TOTAL_CHUNKS in lib/health/chunked-presence.ts.
 * All chunks of a wave must also finish inside one 2-hour presence bucket
 * (RUN_BUCKET_MS there; buckets start on even UTC hours): the waves run
 * 10:02 to 11:17 and 00:02 to 01:17 UTC. Adding chunks past 22 a wave
 * needs a shorter stagger or a wider bucket.
 */
export const WORKDAY_TOTAL_CHUNKS = 16;
const WORKDAY_CHUNK_SIZE = Math.ceil(WORKDAY_COMPANIES.length / WORKDAY_TOTAL_CHUNKS);

/**
 * Fetch candidate NP/APRN postings from Workday companies (supports chunked execution)
 * @param options.chunk - Chunk index (0 to WORKDAY_TOTAL_CHUNKS - 1). If omitted, processes all companies.
 * @param options.onUnavailable - Hears each tenant this run could not read whole (see fetchCompanyJobs).
 * @param options.onWalled - Hears each tenant behind Workday's browser check (see fetchCompanyJobs).
 */
export async function fetchWorkdayJobs(
    options?: {
        chunk?: number;
        onUnavailable?: (externalIdPrefix: string) => void;
        onWalled?: (externalIdPrefix: string) => void;
    },
): Promise<WorkdayJobRaw[]> {
    let companies = WORKDAY_COMPANIES;

    // Support chunked execution for Vercel cron timeout limits
    if (options?.chunk !== undefined) {
        const start = options.chunk * WORKDAY_CHUNK_SIZE;
        const end = start + WORKDAY_CHUNK_SIZE;
        companies = WORKDAY_COMPANIES.slice(start, end);
        console.log(`[Workday] Chunk ${options.chunk}/${WORKDAY_TOTAL_CHUNKS - 1}: Processing companies ${start + 1}-${Math.min(end, WORKDAY_COMPANIES.length)} of ${WORKDAY_COMPANIES.length}`);
    }

    console.log(`[Workday] Checking ${companies.length} Workday career sites...`);

    const allJobs: WorkdayJobRaw[] = [];
    const failedCompanies: string[] = [];

    try {
        // A worker pool, not fixed batches: a batch waits for its slowest
        // tenant, and with role terms a large health system takes ten times
        // as long as a small one. Results are stored by tenant index so the
        // output order does not depend on which tenant finishes first.
        const perCompany: WorkdayJobRaw[][] = new Array(companies.length);
        let cursor = 0;
        const worker = async (): Promise<void> => {
            while (true) {
                const idx = cursor++;
                if (idx >= companies.length) return;
                try {
                    perCompany[idx] = await fetchCompanyJobs(companies[idx], options?.onUnavailable, options?.onWalled);
                } catch {
                    perCompany[idx] = [];
                    failedCompanies.push(companies[idx].name);
                    console.error(`[Workday] Failed to fetch from ${companies[idx].name}`);
                    // Nothing was read: its postings are not counted missing.
                    options?.onUnavailable?.(workdayExternalIdPrefix(companies[idx].slug));
                }
            }
        };
        await Promise.all(
            Array.from({ length: Math.min(WORKDAY_TENANT_CONCURRENCY, companies.length) }, () => worker()),
        );
        for (const jobs of perCompany) allJobs.push(...(jobs ?? []));

        console.log(`[Workday] Total candidate postings fetched: ${allJobs.length}`);

        if (failedCompanies.length > 0) {
            console.log(`[Workday] Failed companies (${failedCompanies.length}): ${failedCompanies.join(', ')}`);
        }

        return allJobs;
    } catch (error) {
        console.error('[Workday] Error in main fetch:', error);
        return allJobs;
    }
}

import type { Aggregator, RawJobData, FetchOptions } from './types';
import { checkJobHealth, type HealthDecision } from '@/lib/health/check-job-health';

export const workdayAggregator: Aggregator = {
    key: 'workday',
    chunkCount: WORKDAY_TOTAL_CHUNKS,
    async fetch(opts: FetchOptions = {}): Promise<RawJobData[]> {
        return (await fetchWorkdayJobs({ chunk: opts.chunk, onUnavailable: opts.onUnavailable, onWalled: opts.onWalled })) as unknown as RawJobData[];
    },
    async probeJob(externalId: string, applyLink: string): Promise<HealthDecision | null> {
        // Workday has no clean per-posting JSON API; checkJobHealth's
        // generic HTTP probe + soft-404 detector handles it.
        return checkJobHealth(applyLink, 'workday', { externalId });
    },
};
