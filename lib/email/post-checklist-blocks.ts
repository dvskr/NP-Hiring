import { cardLabel, cardRow, cardRule, cardText, cardTitle, actionLinks } from '@/lib/email/employer-blocks';
import { employerDashboardUrl, postChecklistUrl } from '@/lib/email/employer-deep-links';

export function nextStepsChecklistBlock(employerJobId: string, baseUrl?: string): string {
    const checklistHref = postChecklistUrl(employerJobId, baseUrl);
    const dashboardHref = employerDashboardUrl('jobs', baseUrl);
    return cardRow(
        [
            cardLabel('Three things to do next'),
            cardTitle('Get your listing in front of active clinicians', 8),
            cardText('1. Open your post checklist to verify pay display, screening questions, and Easy Apply.', 8),
            cardText('2. Browse matching candidates in the Talent Pool and invite strong fits directly.', 8),
            cardText('3. Share your direct listing link with your hiring team or LinkedIn network.', 0),
            cardRule(),
            actionLinks([
                { label: 'Open post checklist', url: checklistHref },
                { label: 'Go to employer dashboard', url: dashboardHref },
            ]),
        ].join(''),
        'note',
    );
}
