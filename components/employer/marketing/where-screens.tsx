/**
 * The pictures of "Where your post appears" (./WhereYourPostAppears.tsx): the employer's post as its job card shows
 * it, marked Featured, and the five places it shows up, each a small screen drawn from the product's own parts with
 * the sample post (./samples.ts) in it:
 *
 * - order: the job list, the post first in the default order;
 * - featured: a "Featured NP jobs" section (components/jobs/FeaturedEmployerJobs.tsx), the post among its tiles;
 * - alerts: a job alert email, the post among its roles, its subject in the shape the alert service writes it
 *   (lib/job-alerts-service.ts buildAlertSubject, for a brief that carries a post from before its cutoff);
 * - closed: a closed job's page (middleware.ts jobGone410), the post under its "Featured NP jobs";
 * - search: a search result with the post's job details. It claims no place in the results, only the details.
 *
 * Other rows are shapes only, never names. Each picture is one a screen reader skips: the sentence beside it says the
 * same. A screen that shows a figure carries its own Sample mark where the figure is (the alert's count of roles),
 * since under 1100px the post card's mark is far up the route. Styles in ./where.css.
 */
import type { ReactNode } from 'react';
import { MapPin, Search, Zap } from 'lucide-react';
import { publicBrand } from '@/config/brand-public';
import type { WhereItemId } from './copy';
import { PLACEHOLDER_ROWS, SAMPLE_LABEL, SAMPLE_POST } from './samples';

/** The words the screens carry, each from the screen it copies. */
const FEATURED = 'Featured';
const FEATURED_SECTION = 'Featured NP jobs';
const JOB_LIST = 'NP jobs';
const CLOSED_BADGE = 'Position Removed';
const CLOSED_HEADING = 'This position is no longer available';
/** buildAlertSubject's words for three roles, one of them a paid post from before the alert's cutoff. */
const ALERT_SUBJECT = '3 NP roles matched your alert';
const SEARCH_QUERY = 'np jobs remote';

function FeaturedChip() {
    return <span className="emk-mini-featured">{FEATURED}</span>;
}

/** The post as one row of a list: its initials, its title and its Featured mark. */
function PostRow({ chip = true }: { chip?: boolean }) {
    return (
        <span className="emk-mini-row" data-post="">
            <span className="emk-mini-logo">{SAMPLE_POST.initials}</span>
            <span className="emk-mini-title">{SAMPLE_POST.title}</span>
            {chip ? <FeaturedChip /> : null}
        </span>
    );
}

/** A row that is only a shape: another job, never named. */
function ShapeRow({ index }: { index: number }) {
    return (
        <span className="emk-mini-row" data-shape={index % 2 === 0 ? 'long' : 'short'}>
            <span className="emk-mini-logo" />
            <span className="emk-mini-bar" />
        </span>
    );
}

function shapes(count: number, offset = 0): ReactNode[] {
    return Array.from({ length: count }, (_, i) => <ShapeRow key={`shape-${i + offset}`} index={i + offset} />);
}

function JobListScreen() {
    return (
        <>
            <span className="emk-mini-head">{JOB_LIST}</span>
            <span className="emk-mini-rows">
                <PostRow />
                {shapes(PLACEHOLDER_ROWS)}
            </span>
        </>
    );
}

function FeaturedScreen() {
    return (
        <>
            <span className="emk-mini-head">{FEATURED_SECTION}</span>
            <span className="emk-mini-tiles">
                <span className="emk-mini-tile" data-post="">
                    <FeaturedChip />
                    <span className="emk-mini-title">{SAMPLE_POST.title}</span>
                </span>
                <span className="emk-mini-tile" data-tone="lilac">
                    <span className="emk-mini-bar" />
                    <span className="emk-mini-bar" data-size="short" />
                </span>
                <span className="emk-mini-tile" data-tone="apricot">
                    <span className="emk-mini-bar" />
                    <span className="emk-mini-bar" data-size="short" />
                </span>
            </span>
        </>
    );
}

function AlertScreen() {
    return (
        <>
            <span className="emk-mini-mail">
                <span className="emk-mini-from">
                    {publicBrand.name}
                    <span className="emk-mini-sample">{SAMPLE_LABEL}</span>
                </span>
                <span className="emk-mini-subject">{ALERT_SUBJECT}</span>
            </span>
            <span className="emk-mini-rows">
                {shapes(1)}
                <PostRow />
                {shapes(1, 1)}
            </span>
        </>
    );
}

function ClosedScreen() {
    return (
        <>
            <span className="emk-mini-closed">
                <span className="emk-mini-badge">{CLOSED_BADGE}</span>
                <span className="emk-mini-gone">{CLOSED_HEADING}</span>
            </span>
            <span className="emk-mini-head" data-size="small">
                {FEATURED_SECTION}
            </span>
            <span className="emk-mini-rows">
                <PostRow />
            </span>
        </>
    );
}

function SearchScreen() {
    return (
        <>
            <span className="emk-mini-search">
                <Search size={13} strokeWidth={2.6} />
                {SEARCH_QUERY}
            </span>
            <span className="emk-mini-result">
                <span className="emk-mini-logo">{SAMPLE_POST.initials}</span>
                <span className="emk-mini-result-words">
                    <span className="emk-mini-title">{SAMPLE_POST.title}</span>
                    <span className="emk-mini-meta">
                        {SAMPLE_POST.employer} · {SAMPLE_POST.place}
                    </span>
                    <span className="emk-mini-meta">via {publicBrand.name}</span>
                    <span className="emk-mini-chips">
                        <span className="emk-mini-chip">{SAMPLE_POST.jobType}</span>
                        <span className="emk-mini-chip">{SAMPLE_POST.mode}</span>
                    </span>
                </span>
            </span>
        </>
    );
}

/** The small screen of each place. */
export function placeScreen(id: WhereItemId): ReactNode {
    switch (id) {
        case 'order':
            return <JobListScreen />;
        case 'featured':
            return <FeaturedScreen />;
        case 'alerts':
            return <AlertScreen />;
        case 'closed':
            return <ClosedScreen />;
        default:
            return <SearchScreen />;
    }
}

/** The employer's post, as its job card shows it in the list: sample, and marked Featured. */
export function PostCard() {
    return (
        <span className="emk-post">
            <span className="emk-post-label">
                Your post
                <span className="emk-post-sample">{SAMPLE_LABEL}</span>
            </span>
            <span className="emk-post-card">
                <span className="emk-post-logo">{SAMPLE_POST.initials}</span>
                <span className="emk-post-words">
                    <span className="emk-post-title">{SAMPLE_POST.title}</span>
                    <span className="emk-post-meta">
                        {SAMPLE_POST.employer}
                        <span className="emk-post-place">
                            <MapPin size={12} strokeWidth={2.4} /> {SAMPLE_POST.place}
                        </span>
                    </span>
                    <span className="emk-post-chips">
                        <span className="emk-post-featured">{FEATURED}</span>
                        <span className="emk-post-chip">{SAMPLE_POST.jobType}</span>
                        <span className="emk-post-chip">{SAMPLE_POST.mode}</span>
                    </span>
                </span>
                <span className="emk-post-apply">
                    <Zap size={13} strokeWidth={2.6} fill="currentColor" /> Easy Apply
                </span>
            </span>
        </span>
    );
}
