import LinkedText from '@/components/guides/LinkedText';
import type { BlogGuideMention } from '@/lib/guides/blog-guide';

/**
 * The one-sentence pointer to a guide's preview page that a blog post
 * carries after its article (lib/guides/blog-guide.ts). A single text link on
 * descriptive words, inside the post's own column, on a soft blush note
 * with rounded corners (Berry Editorial). No hooks, so it renders anywhere.
 */
const MENTION_CSS = `
.gd-mention .gd-inline-link { color: var(--be-berry); font-weight: 700; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 4px; }
.gd-mention .gd-inline-link:hover { color: var(--be-berry-hover); text-decoration-thickness: 2px; }
.gd-mention .gd-inline-link:focus-visible { outline: 3px solid var(--be-berry); outline-offset: 2px; }
`;

export default function GuideMention({ mention }: { readonly mention: BlogGuideMention }) {
    return (
        <aside
            className="gd-mention"
            aria-label="From the career guides"
            style={{
                margin: '28px 0 0',
                padding: '18px 22px',
                background: 'var(--be-blush)',
                border: '1px solid rgba(184,24,95,0.14)',
                borderRadius: '18px',
                fontSize: '15.5px',
                lineHeight: 1.65,
                color: 'var(--be-ink)',
            }}
        >
            <style href="guide-mention" precedence="default">{MENTION_CSS}</style>
            <p style={{ margin: 0 }}>
                <LinkedText text={mention.text} link={{ phrase: mention.phrase, href: `/guides/${mention.guide}` }} />
            </p>
        </aside>
    );
}
