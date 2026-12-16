import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { V2, SANS } from '@/lib/email-templates-v2';
import { escapeEmailText } from '@/lib/job-alerts/featured-section';

export const RESUME_LINE_TEXT = 'Add your resume so employers hiring Nurse Practitioners can find you.';
const RESUME_LINE_LINKED = 'Add your resume';
export const RESUME_SECTION_ID = 'section-resume';

export function resumeSectionUrl(baseUrl: string): string {
    const query = new URLSearchParams({ utm_source: 'job_alert', utm_medium: 'email', utm_campaign: 'resume_line' });
    return `${baseUrl.replace(/\/+$/, '')}/settings?${query.toString()}#${RESUME_SECTION_ID}`;
}

export async function readMembersWithoutResume(emails: readonly string[]): Promise<Set<string>> {
    const found = new Set<string>();
    const clean = Array.from(new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean)));
    if (clean.length === 0) return found;
    try {
        for (let i = 0; i < clean.length; i += 100) {
            const chunk = clean.slice(i, i + 100);
            const rows = await prisma.userProfile.findMany({
                where: {
                    role: 'job_seeker',
                    deletedAt: null,
                    OR: [{ resumeUrl: null }, { resumeUrl: '' }],
                    email: { in: chunk },
                },
                select: { email: true },
            });
            for (const row of rows) found.add(row.email.toLowerCase());
        }
    } catch (err) {
        logger.warn('[Alerts] could not read members without resume', { err: String(err) });
        return new Set();
    }
    return found;
}

export function resumeLineHtml(baseUrl: string): string {
    const href = escapeEmailText(resumeSectionUrl(baseUrl));
    const rest = RESUME_LINE_TEXT.slice(RESUME_LINE_LINKED.length);
    return `<tr><td class="content-pad" style="padding:0 40px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:separate;border-spacing:0;"><tr><td bgcolor="${V2.bgNote}" style="background-color:${V2.bgNote};border:1px solid ${V2.borderNote};border-radius:14px;padding:16px 20px;"><p style="margin:0;font-family:${SANS};font-size:15px;color:${V2.textBody};line-height:1.6;"><a href="${href}" style="color:${V2.tealDark};font-weight:600;text-decoration:underline;">${RESUME_LINE_LINKED}</a>${escapeEmailText(rest)}</p></td></tr></table></td></tr>`;
}
