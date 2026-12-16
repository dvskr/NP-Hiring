import { brand } from '@/config/brand';

function baseUrl(explicit?: string): string {
    return (explicit || process.env.NEXT_PUBLIC_BASE_URL || brand.baseUrl).replace(/\/+$/, '');
}

/** Routes signed-in employer email CTAs through employer login when needed, then right back to the target workspace screen. */
export function employerSignInUrl(pathWithQuery: string, origin?: string): string {
    const cleanPath = pathWithQuery.startsWith('/') ? pathWithQuery : `/${pathWithQuery}`;
    return `${baseUrl(origin)}/login?role=employer&redirectTo=${encodeURIComponent(cleanPath)}`;
}

export function employerDashboardUrl(tab?: 'jobs' | 'applicants' | 'analytics' | 'messages' | 'saved', origin?: string): string {
    const dest = tab && tab !== 'jobs' ? `/employer/dashboard?tab=${tab}` : '/employer/dashboard';
    return employerSignInUrl(dest, origin);
}

export function applicantReviewUrl(applicationId?: string | null, origin?: string): string {
    const dest = applicationId
        ? `/employer/dashboard?tab=applicants&applicant=${encodeURIComponent(applicationId)}`
        : '/employer/dashboard?tab=applicants';
    return employerSignInUrl(dest, origin);
}

export function employerConversationUrl(conversationId?: string | null, origin?: string): string {
    const dest = conversationId
        ? `/messages?c=${encodeURIComponent(conversationId)}`
        : '/employer/dashboard?tab=messages';
    return employerSignInUrl(dest, origin);
}

export function postChecklistUrl(employerJobId: string, origin?: string): string {
    return employerSignInUrl(`/employer/jobs/${encodeURIComponent(employerJobId)}`, origin);
}
