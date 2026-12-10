import {
    googleClicksLine,
    jobViewsNote,
    type GoogleClicks,
    type JobViewsCounting,
} from '@/lib/admin/job-views-context';

const line: React.CSSProperties = { color: '#6B7F8A', fontSize: '13px', lineHeight: 1.5, margin: 0 };

/**
 * Under the Engagement Funnel: what the Job Views figure counts, and Search
 * Console's clicks beside it (lib/admin/job-views-context.ts has the reason
 * and the words). Either part is left out when the answer did not carry it.
 */
export default function JobViewsContext({ counting, googleClicks }: {
    counting?: JobViewsCounting;
    googleClicks?: GoogleClicks | null;
}) {
    if (!counting && !googleClicks) return null;
    return (
        <div style={{ maxWidth: 700, margin: '20px auto 0', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 4 }}>
            {counting && <p style={line}>{jobViewsNote(counting)}</p>}
            {googleClicks && <p style={{ ...line, color: '#1A2E35', fontWeight: 600 }}>{googleClicksLine(googleClicks)}</p>}
        </div>
    );
}
