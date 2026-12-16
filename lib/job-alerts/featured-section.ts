import { brand } from '@/config/brand';
import { V2, SANS } from '@/lib/email-templates-v2';

export function escapeEmailText(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

export const FEATURED_HEADING = 'Featured NP jobs';
export const FEATURED_DISCLOSURE = `Employers paid to feature these jobs on ${brand.name}.`;
export const FEATURED_SECTION_LIMIT = 15;

export interface FeaturedAlertPost {
    id: string;
    slug?: string | null;
    title: string;
    employer: string;
    location: string;
    displaySalary?: string | null;
    isRemote?: boolean | null;
}

export function buildFeaturedAlertSectionHtml(posts: readonly FeaturedAlertPost[], baseUrl: string): string {
    if (posts.length === 0) return '';
    const origin = baseUrl.replace(/\/+$/, '');
    const items = posts.slice(0, FEATURED_SECTION_LIMIT).map((post) => {
        const href = escapeEmailText(`${origin}/jobs/${post.slug || post.id}`);
        const salary = post.displaySalary ? ` &middot; ${escapeEmailText(post.displaySalary)}` : '';
        return `<tr><td style="padding:10px 0;border-bottom:1px solid ${V2.borderLight};">
            <a href="${href}" style="font-family:${SANS};font-size:15px;font-weight:700;color:${V2.tealDark};text-decoration:none;">${escapeEmailText(post.title)}</a>
            <p style="margin:3px 0 0;font-family:${SANS};font-size:13px;color:${V2.textMuted};">${escapeEmailText(post.employer)} &middot; ${escapeEmailText(post.location)}${salary}</p>
        </td></tr>`;
    }).join('');

    return `<tr><td class="content-pad" style="padding:0 40px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${V2.bgNote}" style="background-color:${V2.bgNote};border:1px solid ${V2.borderNote};border-radius:14px;border-collapse:separate;border-spacing:0;">
            <tr><td style="padding:18px 20px;">
                <p style="margin:0 0 4px;font-family:${SANS};font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${V2.tealDeep};">${escapeEmailText(FEATURED_HEADING)}</p>
                <p style="margin:0 0 10px;font-family:${SANS};font-size:12px;color:${V2.textMuted};">${escapeEmailText(FEATURED_DISCLOSURE)}</p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">${items}</table>
            </td></tr>
        </table>
    </td></tr>`;
}
