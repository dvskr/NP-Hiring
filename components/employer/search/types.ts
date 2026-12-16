import type { AvatarKey } from '@/lib/avatars/catalog';

/**
 * The shapes the talent pool works with (unit T1). The server decides what each field holds and who may see it
 * (lib/employer/candidate-visibility.ts): a field it leaves out is simply absent here, and the screen shows nothing
 * in its place.
 */

/** A person in the talent pool, as the browse, the AI match and the saved list return them. */
export interface TalentCandidate {
    id: string;
    displayName: string;
    initials: string;
    /** The clay avatar the server resolved; absent from an answer older than avatars. Shown for locked people too. */
    avatarKey?: AvatarKey | null;
    /** The real photo: only after an unlock or an application. */
    avatarUrl: string | null;
    headline: string | null;
    yearsExperience: number | null;
    specialties: string[];
    preferredWorkMode: string | null;
    /** Posting-tier fields: present only for an employer with a live post. */
    certifications?: string[];
    licenseStates?: string[];
    availableDate?: string | null;
    hasResume?: boolean;
    /** AI matches only: the one-line reason, when the ranking ran. */
    reason?: string;
    /** AI matches only: the similarity, shown as a tier in words. */
    matchPercent?: number;
    /** Where the person applied to one of this employer's posts (sent by the server once it knows). */
    application?: { jobId: string; applicationId: string } | null;
}

/**
 * A profile as /api/employer/candidates/[id] returns it. Before an unlock the gated fields come back empty; bio and
 * job type only ever reach an admin.
 */
export interface CandidateProfileData {
    id: string;
    displayName: string;
    initials: string;
    /** The clay avatar the server resolved; absent from an answer older than avatars. */
    avatarKey?: AvatarKey | null;
    avatarUrl: string | null;
    headline: string | null;
    yearsExperience: number | null;
    specialties: string[];
    preferredWorkMode: string | null;
    joinedAt: string;
    hasFullAccess: boolean;
    certifications: string[];
    licenseStates: string[];
    availableDate: string | null;
    salaryRange: string | null;
    hasResume: boolean;
    linkedinUrl: string | null;
    contactEmail: string | null;
    bio?: string | null;
    preferredJobType?: string | null;
    /**
     * Whether to offer Show phone number (lib/candidate-phone/reveal-rule.ts mayOfferPhone). Never the number: only
     * the button's own POST returns it.
     */
    canShowPhone?: boolean;
    /**
     * The viewer's own application from this person (A1's detail route), else absent or null. `jobId` is the post
     * applied to: the profile's composer writes about it, free (review H2).
     */
    application?: { id: string | null; jobId: string | null; jobTitle: string | null; appliedAt: string | null } | null;
}

/** How much of an allowance is used. A limit under 1 means there is none to show. */
export interface Allowance {
    used: number;
    limit: number;
}
