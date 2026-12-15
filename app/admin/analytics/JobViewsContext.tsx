import {
    googleClicksLine,
    jobViewsNote,
    type GoogleClicks,
} from '@/lib/admin/job-views-context';

const line: React.CSSProperties = { color: '#6B7F8A', fontSize: '13px', lineHeight: 1.5, margin: 0 };

/**
 * Under the Engagement Funnel: what the Job Views figure counts, always, and
 * Search Console's clicks beside it when the answer carried them
 * (lib/admin/job-views-context.ts has the reason and the words).
 */
export default function JobViewsContext({ googleClicks }: {
    googleClicks?: GoogleClicks | null;
}) {
    return (
        <div style={{ maxWidth: 700, margin: '20px auto 0', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 4 }}>
            <p style={line}>{jobViewsNote()}</p>
            {googleClicks && <p style={{ ...line, color: '#1A2E35', fontWeight: 600 }}>{googleClicksLine(googleClicks)}</p>}
        </div>
    );
}
