import { brand } from '@/config/brand';

export type PostPhase = 'live' | 'closing' | 'paused' | 'expired' | 'archived';

export interface PostChecklistRow {
    readonly id: string;
    readonly title: string;
    readonly detail: string;
    readonly done: boolean;
    readonly actionLabel: string | null;
    readonly actionHref: string | null;
}

export interface PostChecklistData {
    readonly employerJobId: string;
    readonly jobId: string;
    readonly title: string;
    readonly employerName: string;
    readonly location: string;
    readonly slug: string | null;
    readonly editToken: string | null;
    readonly phase: PostPhase;
    readonly daysLeft: number | null;
    readonly expiresAt: string | null;
    readonly publicUrl: string;
    readonly applicantsCount: number;
    readonly unlocksUsed: number;
    readonly unlocksLimit: number;
    readonly inmailsUsed: number;
    readonly inmailsLimit: number;
    readonly doneCount: number;
    readonly totalCount: number;
    readonly rows: readonly PostChecklistRow[];
    readonly nextStep: { readonly label: string; readonly href: string } | null;
}

export interface ChecklistFacts {
    readonly employerJobId: string;
    readonly jobId: string;
    readonly title: string;
    readonly employerName: string;
    readonly location: string;
    readonly slug: string | null;
    readonly editToken: string | null;
    readonly isPublished: boolean;
    readonly isArchived: boolean;
    readonly expiresAt: Date | null;
    readonly applyOnPlatform: boolean;
    readonly hasPay: boolean;
    readonly screeningCount: number;
    readonly applicantsCount: number;
    readonly unlocksUsed: number;
    readonly unlocksLimit: number;
    readonly inmailsUsed: number;
    readonly inmailsLimit: number;
    readonly hasCompanyLogo: boolean;
}

export function buildPostChecklist(facts: ChecklistFacts, now: Date = new Date()): PostChecklistData {
    const msLeft = facts.expiresAt ? facts.expiresAt.getTime() - now.getTime() : null;
    const daysLeft = msLeft !== null ? Math.ceil(msLeft / (1000 * 60 * 60 * 24)) : null;

    let phase: PostPhase = 'live';
    if (facts.isArchived) {
        phase = 'archived';
    } else if (daysLeft !== null && daysLeft <= 0) {
        phase = 'expired';
    } else if (!facts.isPublished) {
        phase = 'paused';
    } else if (daysLeft !== null && daysLeft <= 7) {
        phase = 'closing';
    }

    const baseUrl = brand.baseUrl.replace(/\/$/, '');
    const publicUrl = facts.slug ? `${baseUrl}/jobs/${facts.slug}` : `${baseUrl}/jobs/${facts.jobId}`;
    const editBase = facts.editToken ? `/jobs/edit/${encodeURIComponent(facts.editToken)}` : null;

    const rows: PostChecklistRow[] = [
        {
            id: 'pay',
            title: facts.hasPay ? 'Pay range published' : 'Add a pay range',
            detail: facts.hasPay
                ? 'Listings with transparent compensation attract significantly more qualified replies.'
                : 'Clinicians filter by salary first — adding a range lifts qualified apply volume.',
            done: facts.hasPay,
            actionLabel: facts.hasPay ? null : 'Add pay',
            actionHref: !facts.hasPay && editBase ? `${editBase}?fix=salaryMin` : null,
        },
        {
            id: 'easy-apply',
            title: facts.applyOnPlatform ? 'Direct Apply active' : 'Enable Direct Apply',
            detail: facts.applyOnPlatform
                ? 'Candidates can apply with their profile in seconds, and opening or messaging applicants is free.'
                : 'Switch to Direct Apply so applications arrive inside your Applicants desk with free messaging.',
            done: facts.applyOnPlatform,
            actionLabel: facts.applyOnPlatform ? null : 'Turn on Direct Apply',
            actionHref: !facts.applyOnPlatform && editBase ? `${editBase}?fix=applyOnPlatform` : null,
        },
        {
            id: 'screening',
            title: facts.screeningCount > 0 ? `${facts.screeningCount} screening question${facts.screeningCount === 1 ? '' : 's'} active` : 'Add optional screening questions',
            detail: facts.screeningCount > 0
                ? 'Applicants answer your role-specific questions right when they submit.'
                : 'Ask about state licensure, board certification, or start timing without auto-rejecting.',
            done: facts.screeningCount > 0,
            actionLabel: facts.screeningCount > 0 ? null : 'Add questions',
            actionHref: facts.screeningCount === 0 && editBase ? `${editBase}?fix=screeningQuestions` : null,
        },
        {
            id: 'logo',
            title: facts.hasCompanyLogo ? 'Company logo uploaded' : 'Add your clinic logo',
            detail: facts.hasCompanyLogo
                ? 'Your logo appears on job cards, your listing page, and candidate message threads.'
                : 'A recognizable logo makes your listing stand out in search results and job alerts.',
            done: facts.hasCompanyLogo,
            actionLabel: facts.hasCompanyLogo ? null : 'Upload logo',
            actionHref: facts.hasCompanyLogo ? null : '/employer/settings?section=profile',
        },
        {
            id: 'talent-pool',
            title: facts.unlocksUsed > 0 || facts.inmailsUsed > 0
                ? `Active outreach (${facts.unlocksUsed} unlock${facts.unlocksUsed === 1 ? '' : 's'}, ${facts.inmailsUsed} message${facts.inmailsUsed === 1 ? '' : 's'})`
                : `Reach out in the ${brand.niche.short} Talent Pool`,
            detail: facts.unlocksUsed > 0 || facts.inmailsUsed > 0
                ? `You still have ${Math.max(0, facts.unlocksLimit - facts.unlocksUsed)} unlocks and ${Math.max(0, facts.inmailsLimit - facts.inmailsUsed)} messages included with this post.`
                : `Don't wait for inbound only — browse opted-in ${brand.niche.short} clinicians licensed in your state.`,
            done: facts.unlocksUsed > 0 || facts.inmailsUsed > 0,
            actionLabel: 'Browse Talent Pool',
            actionHref: `/employer/candidates?postingId=${encodeURIComponent(facts.employerJobId)}`,
        },
    ];

    const doneCount = rows.filter((r) => r.done).length;
    const firstOpen = rows.find((r) => !r.done && r.actionHref && r.actionLabel);

    let nextStep: { readonly label: string; readonly href: string } | null = null;
    if (facts.applicantsCount > 0) {
        nextStep = { label: `Review ${facts.applicantsCount} applicant${facts.applicantsCount === 1 ? '' : 's'}`, href: `/employer/applicants?jobId=${encodeURIComponent(facts.jobId)}` };
    } else if (phase === 'expired' || phase === 'closing') {
        nextStep = { label: 'Renew posting', href: editBase ? `${editBase}?action=renew` : '/employer/dashboard' };
    } else if (firstOpen && firstOpen.actionHref && firstOpen.actionLabel) {
        nextStep = { label: firstOpen.actionLabel, href: firstOpen.actionHref };
    } else {
        nextStep = { label: 'Browse Talent Pool', href: `/employer/candidates?postingId=${encodeURIComponent(facts.employerJobId)}` };
    }

    return {
        employerJobId: facts.employerJobId,
        jobId: facts.jobId,
        title: facts.title,
        employerName: facts.employerName,
        location: facts.location,
        slug: facts.slug,
        editToken: facts.editToken,
        phase,
        daysLeft,
        expiresAt: facts.expiresAt ? facts.expiresAt.toISOString() : null,
        publicUrl,
        applicantsCount: facts.applicantsCount,
        unlocksUsed: facts.unlocksUsed,
        unlocksLimit: facts.unlocksLimit,
        inmailsUsed: facts.inmailsUsed,
        inmailsLimit: facts.inmailsLimit,
        doneCount,
        totalCount: rows.length,
        rows,
        nextStep,
    };
}
