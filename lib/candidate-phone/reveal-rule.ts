/**
 * Who may see a job seeker's phone number (2026-12-16), and the one read that decides it.
 *
 * Only an employer, and only for a job seeker they can already reach:
 *   - the job seeker sent them an application here: consentGiven (a row without it is the job
 *     seeker's own note that they applied elsewhere, POST /api/applications), not withdrawn by
 *     status or date, to one of the employer's own posts (lib/employer-ownership.ts, the rule the
 *     applicants list applies); or
 *   - the employer unlocked the profile (a ProfileView row) and the profile is still in the talent
 *     pool (lib/candidate-pool.ts: visible to employers and open to offers), as every unlock read
 *     checks. Withdrawing an application ends that employer's access unless they also unlocked the
 *     profile.
 * and only while the job seeker's own switch is on, their account is a job seeker's that is not
 * deleted, and the number is a valid US number (lib/candidate-phone/normalize.ts). A phone being
 * present is never enough: resume-filled numbers and employers' own numbers sit in the same column.
 *
 * The gates run in that order (employer, account, access, switch, number), so an employer who may not
 * reach a job seeker learns nothing about their switch. An admin is not an employer here: admins read
 * accounts on the admin side, where opening one that holds a number is logged
 * (app/api/admin/users/[id]).
 *
 * decideReveal returns the number (E.164) only to the reveal route
 * (app/api/employer/candidates/[id]/phone). mayOfferPhone runs every gate but the number, which it
 * never reads, so a page can say whether to offer the button without loading any number.
 */
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { employerJobOwnershipBranches, type EmployerJobOwner } from '@/lib/employer-ownership';
import { isInTalentPool } from '@/lib/candidate-pool';
import { normalizeUsPhone } from './normalize';

/** What the rule reads of the job seeker, the number aside. */
export interface CandidateCallFacts {
    readonly role: string;
    readonly deletedAt: Date | null;
    readonly profileVisible: boolean;
    readonly openToOffers: boolean;
    readonly phoneCallConsent: boolean;
}

/** How the employer can reach the job seeker. */
export interface RevealAccessFacts {
    /** A ProfileView row: this employer unlocked the profile. */
    readonly unlocked: boolean;
    /** An application the job seeker sent this employer here, not withdrawn, or null. */
    readonly openApplicationId: string | null;
}

export type RevealAccess =
    | { readonly kind: 'application'; readonly applicationId: string }
    | { readonly kind: 'unlock' };

export type RevealRefusal = 'not_employer' | 'not_found' | 'no_access' | 'not_shared';

type Gate = { readonly ok: true; readonly access: RevealAccess } | { readonly ok: false; readonly reason: RevealRefusal };

export type RevealDecision =
    | { readonly ok: true; readonly phone: string; readonly access: RevealAccess }
    | { readonly ok: false; readonly reason: RevealRefusal };

const NO_ACCESS: RevealAccessFacts = { unlocked: false, openApplicationId: null };

/** The way in: the application first (it names what allowed the call), else a live unlock. */
function accessOf(candidate: CandidateCallFacts, access: RevealAccessFacts): RevealAccess | null {
    if (access.openApplicationId) return { kind: 'application', applicationId: access.openApplicationId };
    if (access.unlocked && isInTalentPool(candidate)) return { kind: 'unlock' };
    return null;
}

function gate(viewerRole: string | null | undefined, candidate: CandidateCallFacts | null, access: RevealAccessFacts): Gate {
    if (viewerRole !== 'employer') return { ok: false, reason: 'not_employer' };
    if (!candidate || candidate.role !== 'job_seeker' || candidate.deletedAt !== null) return { ok: false, reason: 'not_found' };
    const reach = accessOf(candidate, access);
    if (!reach) return { ok: false, reason: 'no_access' };
    if (candidate.phoneCallConsent !== true) return { ok: false, reason: 'not_shared' };
    return { ok: true, access: reach };
}

/** Whether a page may offer Show phone number: every gate but the number. */
export function mayOfferPhone(viewerRole: string | null | undefined, candidate: CandidateCallFacts | null, access: RevealAccessFacts): boolean {
    return gate(viewerRole, candidate, access).ok;
}

/** Every gate, then the number as E.164. The reveal route alone calls this. */
export function decideReveal(
    viewerRole: string | null | undefined,
    candidate: (CandidateCallFacts & { readonly phone: string | null }) | null,
    access: RevealAccessFacts,
): RevealDecision {
    const passed = gate(viewerRole, candidate, access);
    if (!passed.ok) return passed;
    const phone = normalizeUsPhone(candidate?.phone);
    return phone ? { ok: true, phone, access: passed.access } : { ok: false, reason: 'not_shared' };
}

/** An application row as a list reads it: open means sent here and not withdrawn. */
export interface ApplicationOpenFacts {
    readonly consentGiven: boolean;
    readonly status: string;
    readonly withdrawnAt: Date | null;
}

/** Whether an application counts as access: sent here (consentGiven), not withdrawn by status or by date. */
export function isOpenApplication(application: ApplicationOpenFacts): boolean {
    return application.consentGiven === true && application.withdrawnAt === null && application.status !== 'withdrawn';
}

/**
 * The open applications from one job seeker to the viewer's own posts: the same case as
 * isOpenApplication, for a read that has not loaded the row.
 */
export function openApplicationsWhere(viewer: EmployerJobOwner, candidateId: string): Prisma.JobApplicationWhereInput {
    return {
        userId: candidateId,
        consentGiven: true,
        withdrawnAt: null,
        status: { not: 'withdrawn' },
        job: { employerJobs: { OR: employerJobOwnershipBranches(viewer) } },
    };
}

/** What the reveal reads of the job seeker: the rule's facts and the number, nothing else. */
const CANDIDATE_CALL_SELECT = {
    role: true,
    deletedAt: true,
    profileVisible: true,
    openToOffers: true,
    phoneCallConsent: true,
    phone: true,
} as const;

export interface RevealFacts {
    readonly viewerRole: string | null;
    readonly candidate: (CandidateCallFacts & { readonly phone: string | null }) | null;
    readonly access: RevealAccessFacts;
}

/**
 * The facts for one job seeker, read fresh at the press. The viewer is the session's user (with the
 * date Supabase confirmed its email, which the legacy ownership branch needs); the application is
 * looked up from the session and the job seeker's id, never named by the caller.
 */
export async function loadRevealFacts(viewer: EmployerJobOwner, candidateId: string): Promise<RevealFacts> {
    const viewerProfile = await prisma.userProfile.findUnique({ where: { supabaseId: viewer.id }, select: { role: true, deletedAt: true } });
    // An employer account in its deletion window is no employer here, whatever its session says.
    const viewerRole = viewerProfile && !viewerProfile.deletedAt ? viewerProfile.role : null;
    if (viewerRole !== 'employer') return { viewerRole, candidate: null, access: NO_ACCESS };

    const candidate = await prisma.userProfile.findUnique({ where: { supabaseId: candidateId }, select: CANDIDATE_CALL_SELECT });
    if (!candidate) return { viewerRole, candidate: null, access: NO_ACCESS };

    const unlock = await prisma.profileView.findUnique({
        where: { viewerId_candidateId: { viewerId: viewer.id, candidateId } },
        select: { id: true },
    });
    const application = await prisma.jobApplication.findFirst({
        where: openApplicationsWhere(viewer, candidateId),
        select: { id: true },
        orderBy: { appliedAt: 'desc' },
    });
    return {
        viewerRole,
        candidate,
        access: { unlocked: unlock !== null && unlock !== undefined, openApplicationId: application?.id ?? null },
    };
}
