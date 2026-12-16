/**
 * What a profile unlock costs now, and which post pays (unit T1). Pure.
 *
 * The server decides what an unlock reveals and what it costs (app/api/employer/candidates/[id] and
 * profiles/unlock-bulk); this only reads the usage answer to say so before anything is spent. The post that pays is
 * the one the employer chose while it has unlocks left, else another live post that has some, and its id goes with
 * the unlock so the server charges that post (it honours an owned, live post with room).
 */

/** A live post's allowance, as /api/employer/usage returns it. A limit of -1 means no limit. */
export interface PostingAllowance {
    id: string;
    jobId: string;
    jobTitle: string;
    unlocks: { used: number; limit: number; remaining: number };
    inmails: { used: number; limit: number; remaining: number };
}

export type UnlockOffer =
    | { kind: 'no_post' }
    | { kind: 'all_used'; limit: number }
    | { kind: 'offer'; postingId: string; postTitle: string; left: number | null };

/** Unlocks left on a post; null when it has no limit. */
export function unlocksLeft(posting: PostingAllowance): number | null {
    if (posting.unlocks.limit < 0) return null;
    return Math.max(0, posting.unlocks.limit - posting.unlocks.used);
}

function hasRoom(posting: PostingAllowance): boolean {
    const left = unlocksLeft(posting);
    return left === null || left > 0;
}

/** The chosen post while it has unlocks left, else the first live post that has some, else none. */
export function payingPosting(postings: readonly PostingAllowance[], selectedId: string | null): PostingAllowance | null {
    const chosen = postings.find((p) => p.id === selectedId);
    if (chosen && hasRoom(chosen)) return chosen;
    return postings.find(hasRoom) ?? null;
}

/** The chosen post, else the first: the one whose name the screen shows. */
export function chosenPosting(postings: readonly PostingAllowance[], selectedId: string | null): PostingAllowance | null {
    return postings.find((p) => p.id === selectedId) ?? postings[0] ?? null;
}

/** The post a message is about, as the composer takes it (jobs.id). */
export interface MessagePost {
    jobId: string;
    jobTitle?: string;
}

/**
 * The post a message to a person is about (review H2). A person who applied to one of the employer's posts is written
 * to about that post, free for as long as the application stands (owner decision 2), even while another post pays
 * for unlocks; a live post's title stands in when the application carries none. When the application does not name
 * its post, none is named here and the composer picks the post they applied to. For anyone else none is named
 * either: a message spends one of a post's messages, not its unlocks, so the composer's own default and post picker
 * choose by the messages each post has left (final code review L5).
 */
export function messagePostFor(
    applied: { jobId: string | null; jobTitle?: string | null } | null | undefined,
    postings: readonly PostingAllowance[] | null | 'failed',
): MessagePost | null {
    if (!applied?.jobId) return null;
    const live: readonly PostingAllowance[] = Array.isArray(postings) ? postings : [];
    const appliedJobId = applied.jobId;
    const jobTitle = applied.jobTitle || live.find((p) => p.jobId === appliedJobId)?.jobTitle;
    return jobTitle ? { jobId: appliedJobId, jobTitle } : { jobId: appliedJobId };
}

export function unlockOfferFor(postings: readonly PostingAllowance[], selectedId: string | null): UnlockOffer {
    if (postings.length === 0) return { kind: 'no_post' };
    const paying = payingPosting(postings, selectedId);
    if (!paying) {
        const limit = postings.reduce((sum, p) => sum + Math.max(0, p.unlocks.limit), 0);
        return { kind: 'all_used', limit };
    }
    return { kind: 'offer', postingId: paying.id, postTitle: paying.jobTitle, left: unlocksLeft(paying) };
}

function isCount(value: unknown): value is { used: number; limit: number; remaining: number } {
    if (!value || typeof value !== 'object') return false;
    const v = value as Record<string, unknown>;
    return typeof v.used === 'number' && typeof v.limit === 'number' && typeof v.remaining === 'number';
}

function isPosting(value: unknown): value is PostingAllowance {
    if (!value || typeof value !== 'object') return false;
    const v = value as Record<string, unknown>;
    return typeof v.id === 'string' && typeof v.jobId === 'string' && typeof v.jobTitle === 'string'
        && isCount(v.unlocks) && isCount(v.inmails);
}

/** The live posts of a usage answer; anything malformed is left out. */
export function readPostings(data: unknown): PostingAllowance[] {
    const list = (data as { postings?: unknown } | null)?.postings;
    return Array.isArray(list) ? list.filter(isPosting) : [];
}

/** Today's AI searches of a usage answer, or null when it does not say. */
export function readAiUsage(data: unknown): { used: number; limit: number } | null {
    const ai = (data as { usage?: { aiSearches?: unknown } } | null)?.usage?.aiSearches as Record<string, unknown> | undefined;
    if (!ai || typeof ai.used !== 'number' || typeof ai.limit !== 'number') return null;
    return { used: ai.used, limit: ai.limit };
}

/** Adds locked ids in order to a selection, up to the unlocks left (null: no limit). Returns a new set. */
export function selectUpTo(lockedIds: readonly string[], selected: ReadonlySet<string>, left: number | null): Set<string> {
    const next = new Set(selected);
    for (const id of lockedIds) {
        if (left !== null && next.size >= left) break;
        next.add(id);
    }
    return next;
}
