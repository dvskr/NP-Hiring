/**
 * Every sentence of the talent pool and the candidate profile (unit T1), in one place. Counts and limits arrive as
 * arguments from the server's answers or lib/config.ts; none is typed here.
 *
 * One way of counting: a summary says "used of limit", a button says what it uses and what is left, and the talent
 * pool's two gauges say what is left, as its buttons do ("22 of 25 unlocks left", "Unlock: 1 of 22 left").
 */

export const TALENT_POOL_TITLE = 'Talent pool';
export const TALENT_POOL_EYEBROW = 'Find and reach candidates';
export const TALENT_POOL_LEDE = 'Candidates who have chosen to be found by employers.';

/** The two gauges: what is left of each allowance on the post that pays. */
export const unlocksLeftLine = (left: number, limit: number): string => `${left} of ${limit} unlocks left`;
export const messagesLeftLine = (left: number, limit: number): string => `${left} of ${limit} messages left`;
export const NO_LIMIT = 'No limit';

export const comeFromLine = (title: string): string => `Unlocks and messages come from: ${title}`;
export const CHANGE_POST = 'Change';
export const CHOOSE_POST_LABEL = 'Unlocks and messages come from';
/** The post console's name for a screen reader: the visible label above ends in "from" and reads on into the title. */
export const POST_CONSOLE_LABEL = 'Profile unlocks and messages';
export const UNLOCKS_METER = 'Profile unlocks';
export const MESSAGES_METER = 'Messages to candidates';
export const noUnlocksLeftOn = (title: string): string => `No profile unlocks are left on ${title}.`;
/** A post in the chooser: its title and its unlocks, counted "used of limit". */
export const postOption = (title: string, used: number, limit: number): string =>
    limit < 0 ? title : `${title} (${used} of ${limit} unlocks used)`;
/**
 * What an unlock adds. With a live post the card and the locked profile already show certifications, license states
 * and availability (the server's posting tier), so these name only what the unlock itself opens.
 */
export const UNLOCK_REVEALS = 'You see the email, resume, LinkedIn and pay wanted.';
export const EACH_UNLOCK_REVEALS = 'Each unlock shows the email, resume, LinkedIn and pay wanted.';
/** What costs nothing, said where the cost is said. */
export const APPLICANTS_ARE_FREE = 'People who applied to your posts are free to open and to message.';
/** The two allowances in one line, counted "used of limit", for a screen too narrow for two meters. */
export const allowanceText = (unlocks: { used: number; limit: number }, messages: { used: number; limit: number }): string =>
    [
        unlocks.limit > 0 ? `${Math.min(unlocks.used, unlocks.limit)} of ${unlocks.limit} profile unlocks used.` : '',
        messages.limit > 0 ? `${Math.min(messages.used, messages.limit)} of ${messages.limit} messages sent.` : '',
    ].filter(Boolean).join(' ');

export const UNLOCK_PROFILE_TITLE = 'Unlock this profile';
export const UNLOCK_PROFILE_BUTTON = 'Unlock profile';
export const unlockUsesLine = (left: number | null, title: string): string =>
    left === null ? `Uses 1 profile unlock from ${title}.` : `Uses 1 of the ${left} profile unlocks left on ${title}.`;
export const cardUnlockLabel = (left: number | null): string =>
    left === null ? UNLOCK_PROFILE_BUTTON : `Unlock profile (1 of ${left} left)`;

export const allUsedLines = (totalLimit: number, perPost: number): [string, string] => [
    `You have used all ${totalLimit} profile unlocks on your live posts.`,
    `A renewal or a new post adds ${perPost}.`,
];
export const dailyLimitLines = (cap: number): [string, string] => [
    `You have unlocked ${cap} profiles in the last 24 hours, which is our daily limit.`,
    'Try again tomorrow.',
];

export const NO_POST_TITLE = 'Post a job to unlock profiles and message candidates';
export const NO_POST_TEXT = 'You can browse and search now. Contact details open with a live post.';
export const POST_A_JOB = 'Post a job';

export const SEARCH_LABEL = 'Search the talent pool';
export const SEARCH_HINT = 'Searches first names, headlines, specialties and work mode.';
export const SEARCH_BUTTON = 'Search';
export const FIND_MATCHES = 'Find matches for this post';
export const AI_USAGE_LABEL = 'AI searches today';
export const MATCH_STATES_HINT = 'Matching reads up to 10 states. Choose fewer to find matches.';
export const matchesTitle = (title: string): string => `Matches for ${title}`;
export const MATCHES_TEXT = 'These use your post and the states filter only.';
export const CLEAR = 'Clear';
export const aiLimitLines = (cap: number): [string, string] => [
    cap > 0 ? `You have used today's ${cap} AI searches.` : "You have used today's AI searches.",
    'Keyword search still works, and AI search returns tomorrow.',
];
export const NEEDS_POST_TITLE = 'AI search opens with an active job posting.';
export const NEEDS_POST_TEXT = 'Until then, search matches your keywords.';
export const POST_GONE_TITLE = 'That post is no longer live';
export const POST_GONE_TEXT = 'Matches run for a live post. Keyword search still works.';
export const AI_OFF_TITLE = 'AI matching is not on for your account';
export const AI_OFF_TEXT = 'Keyword search still works.';
export const MATCH_FAILED_TITLE = 'Matches did not load';
export const MATCH_FAILED_TEXT = 'No AI search was counted. Try again in a moment.';

export const FILTERS = 'Filters';
export const filtersButton = (count: number): string => (count > 0 ? `Filters (${count})` : FILTERS);
export const CLEAR_FILTERS = 'Clear filters';
export const LOCKED_FILTERS_LINE = 'Licensed states and resume filters open with an active job posting.';
export const STATES_LABEL = 'Licensed states';
export const statesSummary = (states: readonly string[]): string =>
    states.length === 0 ? `${STATES_LABEL}: any` : states.length <= 3 ? `${STATES_LABEL}: ${states.join(', ')}` : `${STATES_LABEL}: ${states.length} chosen`;
export const STATES_DONE = 'Done';
export const STATES_CLEAR = 'Clear states';
export const STATES_SHEET_TEXT = 'Show candidates licensed in any of the states you choose.';
/** The quick filters on the talent pool's band, and the sheet with every filter. */
export const ALL_FILTERS = 'All filters';
export const allFiltersButton = (count: number): string => (count > 0 ? `${ALL_FILTERS} (${count})` : ALL_FILTERS);
export const QUICK_FILTERS_LABEL = 'Quick filters';
export const ACTIVE_FILTERS_LABEL = 'Active filters';
export const CLEAR_ALL = 'Clear all';
export const removeFilterLabel = (name: string): string => `Remove ${name}`;
export const statesCount = (n: number): string => `${n} states`;
export const specialtiesChip = (n: number): string => (n > 0 ? `${SPECIALTIES_LABEL} (${n})` : SPECIALTIES_LABEL);

export const RESULTS_HEADING = 'Candidates';
export const LOADING_CANDIDATES = 'Loading candidates';
export const NO_RESULTS_TITLE = 'No candidates match';
export const NO_RESULTS_TEXT = 'Remove a filter or try a broader word.';
export const LOAD_FAILED_TITLE = 'Candidates did not load';
export const LOAD_FAILED_TEXT = 'Nothing was changed. Try again.';
export const TRY_AGAIN = 'Try again';
export const shownLine = (n: number): string => `${n} ${n === 1 ? 'candidate' : 'candidates'} shown`;
export const pageLine = (page: number): string => `Page ${page}`;
export const PREVIOUS = 'Previous';
export const NEXT = 'Next';

export const UNLOCKED_MARK = 'Unlocked';
export const VIEW_PROFILE = 'View profile';
export const MESSAGE = 'Message';
export const APPLIED_TO_YOUR_POST = 'Applied to your post';
/** Under a card whose person applied: why it has no unlock button. */
export const APPLICANT_FREE_NOTE = 'Free to open and to message.';
/** The bulk unlock box's visible word; the person's name follows for a screen reader. */
export const SELECT = 'Select';
/** The save control's name; whether it is on is its pressed state. */
export const saveLabel = (name: string): string => `Save ${name}`;
export const profileUnlockedLine = (name: string): string => `${name} is unlocked.`;

/** A row of the list: its unlock key says what it uses, the name rides along for a screen reader. */
export const UNLOCK = 'Unlock';
export const rowUnlockCost = (left: number | null): string | null => (left === null ? null : `1 of ${left} left`);

/** The preview pane beside the list (1100px and wider). */
export const PREVIEW_LABEL = 'Profile preview';
export const OPEN_FULL_PROFILE = 'Open full profile';
export const PANE_EMPTY_TITLE = 'Choose a candidate';
export const PANE_EMPTY_TEXT = 'Their profile shows here, and the list stays where it is.';
export const FULL_PROFILE_SHOWS = 'The full profile shows the email, LinkedIn and pay wanted.';
export const KEYS_HINT = 'The up and down arrows move through the list. Enter opens the preview, and Escape goes back to the list.';
export const unlockSpentLine = (title: string): string => `Used 1 profile unlock from ${title}.`;
export const MATCH_REASON_LABEL = 'Why this match';
export const CONTACT_HEADING = 'Contact';
export const SAVED_HEADING = 'Saved';
export const EDIT_TAGS_AND_NOTE = 'Edit tags and note';
export const NO_NOTE_YET = 'No note yet.';

export const MESSAGE_ON_SITE = 'Message on NP Hiring';
export const SHOW_EMAIL = 'Show email';
export const DOWNLOAD_RESUME = 'Download resume';
export const LINKEDIN = 'LinkedIn';
export const PROFILE_EYEBROW = 'Candidate profile';
export const BACK_TO_POOL = 'Talent pool';
export const PROFILE_GONE_TITLE = 'Profile not available';
export const PROFILE_GONE_TEXT = 'This candidate is no longer in the talent pool.';
export const PROFILE_FAILED_TITLE = 'The profile did not load';
export const PROFILE_FAILED_TEXT = 'Nothing was spent. Try again.';
export const UNLOCK_FAILED_TITLE = 'The profile was not unlocked';
export const UNLOCK_FAILED_TEXT = 'Nothing was spent. Try again.';
export const LOADING_PROFILE = 'Loading the profile';
export const CHECKING_UNLOCKS = 'Checking your profile unlocks';
export const USAGE_FAILED_TITLE = 'Your profile unlocks did not load';
export const USAGE_FAILED_TEXT = 'Nothing was spent. Try again to see what an unlock uses.';
export const memberSince = (date: string): string => `Member since ${date}`;

// "Applied to {job title} on {date}." is A1's sentence: ProfileView imports appliedLine from
// components/employer/applicants/copy.ts.

export const SELECT_ALL = 'Select all';
export const SELECTION_LABEL = 'Selected profiles';
export const selectAllLabel = (n: number): string => `Select all (${n})`;
export const selectedLine = (n: number): string => `${n} selected`;
export const CLEAR_SELECTION = 'Clear selection';
export const unlockManyButton = (n: number): string => (n === 1 ? 'Unlock 1 profile' : `Unlock ${n} profiles`);
export const unlockManyQuestion = (n: number): string => `${unlockManyButton(n)}?`;
export const unlockManyLine = (n: number, left: number | null, title: string): string =>
    left === null ? `This uses ${n} profile unlocks from ${title}.` : `This uses ${n} of the ${left} profile unlocks left on ${title}.`;
export const CANCEL = 'Cancel';
export const BULK_FAILED_TITLE = 'Nothing was unlocked';
export const BULK_FAILED_TEXT = 'Nothing was spent. Try again.';

/** Why a bulk unlock left some people locked, in plain words. */
const BULK_REASONS: Readonly<Record<string, string>> = {
    daily_cap: 'you reached our limit for the last 24 hours',
    posting_cap: 'no profile unlocks were left',
    plan_pool: 'no profile unlocks were left',
    no_posting: 'there is no live post to pay for them',
    no_featured_posting: 'there is no live post to pay for them',
    not_found: 'they have left the talent pool',
};

export function bulkResultLine(unlocked: number, failedReasons: readonly string[]): string {
    if (failedReasons.length === 0) return `${unlocked} ${unlocked === 1 ? 'profile' : 'profiles'} unlocked.`;
    const reason = BULK_REASONS[failedReasons[0]] ?? 'please try again';
    const verb = failedReasons.length === 1 ? 'was' : 'were';
    return `${unlocked} unlocked. ${failedReasons.length} ${verb} not: ${reason}.`;
}

export const SAVED_LOADING = 'Loading saved candidates';
export const SAVED_FAILED_TITLE = 'Saved candidates did not load';
export const SAVED_FAILED_TEXT = 'Nothing was changed. Try again.';
export const SAVED_EMPTY_TITLE = 'No saved candidates';
export const SAVED_EMPTY_TEXT = 'Save people from the talent pool to keep them here with your notes and tags.';
export const OPEN_TALENT_POOL = 'Open the talent pool';
export const savedCountLine = (n: number): string => `${n} saved ${n === 1 ? 'candidate' : 'candidates'}`;
export const SAVED_FILTERS_LABEL = 'Show saved candidates by post or tag';
export const POST_FILTER_LABEL = 'Post';
export const ALL_POSTS = 'All posts';
export const NO_POST_OPTION = 'No post';
export const TAG_FILTER_LABEL = 'Tag';
export const ALL_TAGS = 'All tags';
export const TAGS_LABEL = 'Tags';
export const NEW_TAG = 'New tag';
export const TAG_NAME = 'Tag name';
export const TAG_COLOR = 'Color';
export const CREATE_TAG = 'Create tag';
export const deleteTagLabel = (name: string): string => `Delete tag ${name}`;
export const EDIT_TAGS = 'Tags';
export const NOTE_LABEL = 'Private note';
export const NOTE_HINT = 'The candidate never sees it.';
export const ADD_NOTE = 'Add a note';
export const EDIT_NOTE = 'Edit note';
export const SAVE_NOTE = 'Save note';
export const REMOVE = 'Remove';
export const savedOn = (date: string): string => `Saved ${date}`;
export const savedFor = (title: string): string => `Saved for ${title}`;
export const NO_SAVED_MATCH = 'No saved candidates match';
export const NO_SAVED_MATCH_TEXT = 'Choose another post or tag.';
export const SHOW_ALL = 'Show all';

export const EXPERIENCE_LABEL = 'Experience';
export const WORK_MODE_LABEL = 'Work mode';
export const RESUME_LABEL = 'Resume';
export const SPECIALTIES_LABEL = 'Specialties';
export const ANY_MODE = 'Any mode';
export const ANY_RESUME = 'Any';
export const HAS_RESUME = 'Has a resume';
export const NO_RESUME = 'No resume';

export const ABOUT_HEADING = 'About';
export const CREDENTIALS_HEADING = 'Credentials';
export const PREFERENCES_HEADING = 'Preferences and availability';
export const CERTIFICATIONS = 'Certifications';
export const LICENSE_STATES = 'License states';
export const JOB_TYPE = 'Job type';
export const PAY_WANTED = 'Pay wanted';
export const AVAILABLE = 'Available';
export const RESUME_ON_FILE = 'Resume on file';
