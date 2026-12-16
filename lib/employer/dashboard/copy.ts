import { employerPricing } from '@/lib/employer/pricing-bridge';
/**
 * The employer dashboard's own words: the reasons under a post's state, the
 * answers to pause, archive and renew, the usage strip, the dialogs and the
 * side cards. The job card's figures and its checklist words come from the
 * post checklist (lib/employer/post-checklist/copy.ts), so the card and the
 * checklist page can never say a thing two ways; this file holds only what
 * the dashboard alone says.
 *
 * Rules (tests/lib/employer/dashboard-action-result.test.ts): plain words in
 * the company's voice, no long dash, no exclamation mark, no emoji, no promise
 * of results and no audience figure. Prices, limits and day counts come from
 * lib/config.ts. Pure: safe in client components.
 */
import { config } from '@/lib/config';
import { countText, endedText, formatDay, moneyText } from '@/lib/employer/post-checklist/copy';

// ─── The page ──────────────────────────────────────────────────────────────

export function dashboardTitle(): string {
    return 'Employer dashboard';
}

/** "3 posts, 1 live.", or null with no posts (the empty state speaks then). */
export function dashboardLede(total: number, live: number): string | null {
    if (total <= 0) return null;
    return `${countText(total, 'post', 'posts')}, ${live > 0 ? `${live} live` : 'none live'}.`;
}

export function postJobLabel(): string {
    return 'Post a job';
}

export function creditsReadyWords(): { title: string; text: string } {
    return {
        title: 'Your posting credits are ready',
        text: 'Your balance shows beside Post a job. The next job you post uses a credit, with nothing more to pay. Stripe has emailed your invoice.',
    };
}

// ─── The desk (the dashboard's stage) ──────────────────────────────────────

/** Under the title with no post yet: what the scene below it shows. */
export function firstPostLede(): string {
    return 'This is what happens on NP Hiring after you post your first job.';
}

export interface LaunchStop { id: 'list' | 'alerts' | 'applicants' | 'talent'; title: string; text: string }

/**
 * The four things a post sets in motion, in the order they happen. Each is
 * true of every post: the days and the allowance are config.ts's, the alert
 * and match score lines say what the post checklist says
 * (lib/employer/post-checklist/copy.ts alertsLine, matchScoreLine).
 */
export function launchStops(): readonly LaunchStop[] {
    const { candidateUnlocksPerPosting: unlocks, inmailsPerPosting: messages } = config.limits;
    return [
        { id: 'list', title: 'Live on the job list', text: `Your post goes live on the NP job list and stays up for ${config.durationDays} days.` },
        { id: 'alerts', title: 'Sent in job alerts', text: 'It goes into job alert emails that match its state and work mode.' },
        { id: 'applicants', title: 'Applicants arrive', text: 'Applications come to your Applicants page. With Easy Apply, each applicant gets a match score.' },
        { id: 'talent', title: 'Talent pool access', text: `Reach NPs who have not applied: each post includes ${unlocks} profile unlocks and ${messages} messages.` },
    ];
}

/** The words inside the scene's sample objects. "Sample" says none of it is a real post or person. */
export function launchSampleWords(): {
    sample: string; jobTitle: string; jobMeta: string; isNew: string; remote: string; alertFrom: string; alertSubject: string; viewJob: string;
    inbox: string; match: string; unlocks: string; messages: string; pause: string; play: string; sceneLabel: string;
} {
    return {
        sample: 'Sample',
        jobTitle: 'NP, outpatient telehealth',
        jobMeta: 'Posted today',
        isNew: 'New',
        remote: 'Remote',
        alertFrom: 'Job alert',
        alertSubject: 'New NP jobs for your search',
        viewJob: 'View job',
        inbox: 'Applicants',
        match: 'Match score',
        unlocks: 'Profile unlocks',
        messages: 'Messages',
        pause: 'Pause animation',
        play: 'Play animation',
        sceneLabel: 'What a post sets in motion',
    };
}

/** The offer beside Post a job, from what the account holds toward its next post (UsageWidget postingNote). */
export type OfferKind = 'first' | 'credits' | 'standard';

export interface OfferWords { kind: OfferKind; eyebrow: string; figure: string; was: string | null; badge: string | null; text: string }

export function offerWords(kind: OfferKind, credits: number = 0): OfferWords {
    const { candidateUnlocksPerPosting: unlocks, inmailsPerPosting: messages } = config.limits;
    const runs = `Runs ${config.durationDays} days with ${unlocks} profile unlocks and ${messages} messages.`;
    if (kind === 'credits') {
        return { kind, eyebrow: 'Prepaid posts', figure: String(credits), was: null, badge: null, text: `${countText(credits, 'prepaid post', 'prepaid posts')} left. Your next post uses one, with nothing more to pay.` };
    }
    if (kind === 'first') {
        return {
            kind,
            eyebrow: 'Your first post',
            figure: moneyText(employerPricing.firstPostPrice),
            was: moneyText(config.postingPrice),
            // The saving in dollars, from the two prices (config.ts firstPostDiscountDollars), never typed.
            badge: `${moneyText(employerPricing.firstPostDiscountDollars())} off`,
            text: runs,
        };
    }
    return { kind, eyebrow: 'One post', figure: moneyText(config.postingPrice), was: null, badge: null, text: runs };
}

/** The ticket's eyebrow while the offer is on its way, or when it could not be read: what the ticket is about. */
export function offerPendingEyebrow(): string {
    return 'Job posts';
}

/** When the offer could not be read: what every post includes, with no price claimed. */
export function offerUnknownText(): string {
    const { candidateUnlocksPerPosting: unlocks, inmailsPerPosting: messages } = config.limits;
    return `Each post runs ${config.durationDays} days with ${unlocks} profile unlocks and ${messages} messages.`;
}

/** The instruments on the desk, once there is a post. */
export function instrumentWords(): {
    group: string; waiting: string; waitingLine: (waiting: number, total: number) => string; waitingNone: string; review: string;
    applications: string; applicationsLine: (total: number) => string;
    unread: string; unreadLine: (n: number) => string; unreadNone: string; unreadUnknown: string; openMessages: string;
    unlocks: string; messages: string; left: (left: number, limit: number) => string; noLimit: (used: number) => string; browse: string;
} {
    return {
        group: 'Your hiring at a glance',
        waiting: 'Applicants waiting',
        waitingLine: (waiting, total) => `${waiting} of ${countText(total, 'application', 'applications')} new`,
        waitingNone: 'None waiting for review',
        review: 'Review applicants',
        applications: 'Applications',
        applicationsLine: (total) => (total > 0 ? 'Across your posts' : 'None yet'),
        unread: 'Unread replies',
        unreadLine: (n) => `${countText(n, 'message', 'messages')} from candidates`,
        unreadNone: 'Nothing unread',
        unreadUnknown: 'Not counted just now',
        openMessages: 'Open messages',
        unlocks: 'Profile unlocks',
        messages: 'Messages to candidates',
        left: (left, limit) => `${left} of ${limit} left`,
        noLimit: (used) => `${used} used, no limit`,
        browse: 'Browse candidates',
    };
}

/** The quiet foot of the page: help, and the asks. */
export function footWords(): { label: string } {
    return { label: 'Help and feedback' };
}

// ─── Tabs and the list ─────────────────────────────────────────────────────

/** The dashboard's two tabs. Applicants, Analytics and Messages are pages: the section menu names them. */
export function tabLabels(): { posts: string; saved: string; list: string } {
    return {
        posts: 'Posts',
        saved: 'Saved candidates',
        list: 'Dashboard sections',
    };
}

export function postsHeading(): string {
    return 'Your posts';
}

export function filterLabels(): { group: string; active: string; archived: string } {
    return { group: 'Show posts', active: 'Active', archived: 'Archived' };
}

/** The posts sheet with no post yet: a state, in the words the filter's empty states use. */
export function noPostsTitle(): string {
    return 'No posts yet';
}

export function filteredEmptyWords(filter: 'active' | 'archived'): { title: string; text: string } {
    return filter === 'archived'
        ? { title: 'No archived posts', text: 'A post you archive is kept here.' }
        : { title: 'No active posts', text: 'Your other posts are under Archived.' };
}

// ─── Why a post is in its state ────────────────────────────────────────────

export function heldText(): string {
    return 'Removed by NP Hiring. Contact us to ask why.';
}

export function contactUsLabel(): string {
    return 'Contact us';
}

export function reversedText(paymentStatus: string): string {
    return paymentStatus === 'disputed'
        ? 'Taken down while its payment is disputed. Contact us to resolve it.'
        : 'Taken down because its payment was refunded.';
}

export function unpaidText(): string {
    return 'Payment was not completed. Finish payment to put this post live.';
}

export function finishPaymentLabel(): string {
    return 'Finish payment';
}

/** On an ended post: start a new post filled in from this one. */
export function postAgainLabel(): string {
    return 'Post this role again';
}

/** "Ended December 1, 2026." */
export function endedReason(endedOn: Date): string {
    return `${endedText(endedOn)}.`;
}

export function pausedEndedText(endedOn: Date): string {
    return `Ended on ${formatDay(endedOn)} while paused. Unpause it, then renew it to put it back up.`;
}

export function archivedText(): string {
    return 'Off the job board. Restore it, then unpause it to put it back up.';
}

// ─── Answers to pause, archive and renew ───────────────────────────────────

export const REFUSAL_FALLBACK = 'That did not go through. Nothing was changed. Try again.';
export const NETWORK_FAILURE = 'We could not reach the server. Nothing was changed. Check your connection and try again.';

export type ActionSuccess = 'paused' | 'resumed' | 'archived' | 'restored';

/** What a screen reader hears once an action has gone through. */
export function successText(kind: ActionSuccess, title: string): string {
    switch (kind) {
        case 'paused':
            return `${title} is paused.`;
        case 'resumed':
            return `${title} is live again.`;
        case 'archived':
            return `${title} is archived.`;
        case 'restored':
            return `${title} is restored. Unpause it to put it back up.`;
    }
}

export function dismissLabel(): string {
    return 'Dismiss';
}

/**
 * The notice at the top of the dashboard after a post was paused from its
 * edit form. It says what the Pause dialog and the card's own line say: the
 * post is off the job board, its days keep counting, and Unpause is on its card.
 */
export function pausedNoticeWords(title: string): { title: string; text: string } {
    return {
        title: `${title} is paused`,
        text: `It is off the job board until you unpause it, and your ${config.durationDays} days keep counting. Unpause it from its card when you are ready.`,
    };
}

// ─── The card's actions ────────────────────────────────────────────────────

export function cardActionLabels(): {
    edit: string; pause: string; unpause: string; restore: string; more: string; moreFor: (title: string) => string;
    viewPost: string; renew: string; invoice: string; receipt: string; archive: string; paidWithCredit: string;
} {
    return {
        edit: 'Edit',
        pause: 'Pause',
        unpause: 'Unpause',
        restore: 'Restore',
        more: 'More',
        moreFor: (title) => ` actions for ${title}`,
        viewPost: 'View post',
        renew: 'Renew',
        invoice: 'Download invoice',
        receipt: 'Download receipt',
        archive: 'Archive',
        paidWithCredit: 'Paid with a credit',
    };
}

export function nextStepsLabels(): { checklist: string } {
    return { checklist: 'Post checklist' };
}

export function allowanceMeterLabels(): { unlocks: string; messages: string } {
    return { unlocks: 'Profile unlocks', messages: 'Messages to candidates' };
}

// ─── The usage strip ───────────────────────────────────────────────────────

export function usageHeading(): string {
    return 'Profile unlocks and messages';
}

/** The two allowances named in full, as the strip's first mention on the screen. */
export function usageLabels(): { unlocks: string; messages: string } {
    return { unlocks: 'Profile unlocks', messages: 'Messages to candidates (InMails)' };
}

export function usageExplainer(): string {
    return "An unlock shows a candidate's email, resume and LinkedIn. A message reaches them by email, and replies do not count.";
}

export function noAllowanceWords(): { title: string; text: string } {
    return {
        title: 'No live post, so no unlocks or messages to use',
        text: `Each post includes ${config.limits.candidateUnlocksPerPosting} profile unlocks and ${config.limits.inmailsPerPosting} messages to candidates (InMails).`,
    };
}

/** "3 used, no limit", for an account with no allowance cap. */
export function unlimitedText(used: number): string {
    return `${used} used, no limit`;
}

export function usageLoadWords(): { loading: string; failed: string; text: string; retry: string } {
    return {
        loading: 'Loading your unlocks and messages',
        failed: 'Your unlocks and messages did not load',
        text: 'Nothing was changed. Try again.',
        retry: 'Try again',
    };
}

/** The credit and discount line under the usage meters. */
export function creditsText(credits: number): string {
    return `${countText(credits, 'prepaid post', 'prepaid posts')} left`;
}

/** The first-post offer as a label: the price first, the saving in dollars once ("First post $249: $100 off"). */
export function firstPostDiscountText(): string {
    return `First post ${moneyText(employerPricing.firstPostPrice)}: ${moneyText(employerPricing.firstPostDiscountDollars())} off`;
}

export function packsText(): string {
    return `Packs up to ${employerPricing.largestPack().credits} posts, save up to ${employerPricing.maxPackSavingsPercent()}%`;
}

// ─── Stats ─────────────────────────────────────────────────────────────────

export function statsWords(): { heading: string; live: string; views: string; clicks: string; applicants: string } {
    return {
        heading: 'Across your posts',
        live: 'Live posts',
        views: 'Views',
        clicks: 'Apply clicks',
        // A number is applications; "Applicants" names the people and their screen.
        applicants: 'Applications',
    };
}

// ─── Dialogs ───────────────────────────────────────────────────────────────

const DAYS = (): number => config.durationDays;

export function archiveDialogWords(legacyFree: boolean): { title: string; heading: string; points: string[]; note: string; cancel: string; confirm: string } {
    return {
        title: 'Archive this post?',
        heading: 'What happens',
        points: [
            'It leaves the public job board at once.',
            'It stays in your dashboard under Archived.',
            'Its applications and analytics are kept.',
            'You can restore it at any time, then unpause it.',
        ],
        note: legacyFree
            ? 'This post was published under the earlier free post offer, which has ended. Archiving it creates no credit, and your next post is charged at the current rate.'
            : `Your ${DAYS()} days keep counting while it is archived. Restoring it does not move its end date.`,
        cancel: 'Cancel',
        confirm: 'Archive post',
    };
}

export interface PauseReason { value: string; label: string; sub: string }

/** The reasons the pause route accepts (app/api/employer/jobs/[jobId]/toggle-publish). */
export const PAUSE_REASONS: readonly PauseReason[] = [
    { value: 'filled', label: 'Filled the role', sub: 'You hired someone for this position.' },
    { value: 'enough_applicants', label: 'Got enough applicants', sub: 'You have enough candidates to review.' },
    { value: 'too_many_applicants', label: 'Too many applicants', sub: 'You are pausing to catch up.' },
    { value: 'low_quality', label: 'Applicants were not a fit', sub: 'The candidates did not match what you need.' },
    { value: 'reposting_later', label: 'Reposting later', sub: 'You will put it back up soon.' },
    { value: 'other', label: 'Other', sub: 'Tell us in the box below.' },
];

export const PAUSE_NOTE_MAX = 1000;

export function pauseDialogWords(title: string): {
    title: string; text: string; legend: string; noteLabel: string; noteCount: (n: number) => string; cancel: string; confirm: string;
} {
    return {
        title: 'Pause this post?',
        text: `${title} leaves the job board until you unpause it. Pausing does not extend it: your ${DAYS()} days keep counting.`,
        legend: 'Why are you pausing it? This is optional.',
        noteLabel: 'Tell us more',
        noteCount: (n) => `${n.toLocaleString('en-US')} of ${PAUSE_NOTE_MAX.toLocaleString('en-US')} characters`,
        cancel: 'Cancel',
        confirm: 'Pause post',
    };
}

export function renewDialogWords(): {
    title: string; legacyTitle: string; cancel: string; confirm: (price: string) => string; saving: string; nearCap: (days: number) => string;
    legacyText: string; legacyNext: string; legacyAction: string;
} {
    return {
        title: 'Renew this post',
        legacyTitle: 'This legacy free post cannot be renewed',
        cancel: 'Cancel',
        confirm: (price) => `Renew for ${price}`,
        saving: `That is ${employerPricing.renewalDiscountPercent()}% less than a new post.`,
        nearCap: (days) => `Only ${days} days can be added: the post then reaches the one year limit on a listing. A new post starts a fresh ${DAYS()} day term.`,
        legacyText: `This post was published under the earlier free post offer. Renewals at the ${moneyText(config.renewalPrice)} rate are for paid posts only.`,
        legacyNext: `You can post this role again as a new post for ${moneyText(config.postingPrice)}, with ${DAYS()} days and a new set of ${config.limits.candidateUnlocksPerPosting} profile unlocks and ${config.limits.inmailsPerPosting} messages.`,
        legacyAction: `Post a new job for ${moneyText(config.postingPrice)}`,
    };
}

// ─── Side cards ────────────────────────────────────────────────────────────

export function helpWords(): { title: string; text: string; contact: string; faq: string } {
    return {
        title: 'Need help?',
        text: 'We usually answer within 24 to 48 hours.',
        contact: 'Contact us',
        faq: 'Read the FAQ',
    };
}

export function ratingWords(): {
    title: string; text: string; star: (n: number) => string; note: string; send: string; thanks: string; failed: string; network: string;
} {
    return {
        title: 'Rate your experience',
        text: 'How would you rate NP Hiring so far?',
        star: (n) => `${n} ${n === 1 ? 'star' : 'stars'}`,
        note: 'Tell us more',
        send: 'Send feedback',
        thanks: 'Thank you. Your feedback helps us improve NP Hiring for employers.',
        failed: 'We could not send your feedback. Nothing was lost: try again.',
        network: 'We could not reach the server. Check your connection and try again.',
    };
}

export const STORY_MIN_CHARS = 10;
export const STORY_MAX_CHARS = 500;

export function storyWords(): {
    title: string; text: string; write: string; label: string; count: (n: number) => string; tooShort: (missing: number) => string;
    consent: string; displayAs: string; full: string; initial: string; anonymous: string; send: string; thanks: string; failed: string; network: string;
} {
    return {
        title: 'Share your story',
        text: 'How has hiring on NP Hiring gone for you? With your consent, we may quote you on our site.',
        write: 'Write your story',
        label: 'Your story',
        count: (n) => `${n} of ${STORY_MAX_CHARS} characters`,
        tooShort: (missing) => `Add ${countText(missing, 'more character', 'more characters')} to share it.`,
        consent: 'NP Hiring may quote this story publicly',
        displayAs: 'Show my name as',
        full: 'Full name',
        initial: 'First name and last initial',
        anonymous: 'Anonymous',
        send: 'Share your story',
        thanks: 'Thank you. We may quote your story to help other employers.',
        failed: 'We could not share your story. Nothing was lost: try again.',
        network: 'We could not reach the server. Check your connection and try again.',
    };
}
