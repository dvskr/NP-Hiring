/**
 * People on the employer screens (desk.css .dk-person, .dk-tokens).
 *
 *   PersonToken  a person as the site's one avatar (components/avatars/PersonAvatar, 2026-12-13): the photo when the
 *                server sent this viewer one, else an employer's logo, else the member's clay avatar. The token keeps
 *                the clay tone a stable hash of their id gives (search/workspace.ts tokenTone) for its soft shadow and
 *                for a head tinted by its person, so one person wears one colour in the talent pool, the applicants
 *                list, the profile, the inbox, the composer and the invitations. Five sizes, each with one job:
 *                  xs 30  in a stack (the pipeline's stops)
 *                  sm 36  in a compact card (an invitation)
 *                  md 48  in a list row (talent pool, applicants, conversations, a thread's head)
 *                  lg 76  in a pane's or a sheet's head
 *                  xl 112 on the profile's band
 *   StackToken   the xs token, for a stack whose stop names only its word and its figure.
 *   DeskTokens   a crowd: discs with no names or faces, never a person. Decoration.
 *
 * Decorative: the name printed beside a token is what a reader hears.
 */
import type { CSSProperties } from 'react';
import { PersonAvatar } from '@/components/avatars/PersonAvatar';
import { tokenTone } from './tokens';

export type PersonTokenSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

/** "Alex R." is AR, "Mary Ann L." is ML; a name without letters gives nothing. Text beside an avatar may still use it. */
export function initialsOf(displayName: string): string {
    const words = displayName
        .split(/\s+/)
        .map((word) => word.replace(/[^\p{L}]/gu, ''))
        .filter(Boolean);
    if (words.length === 0) return '';
    const first = words[0].charAt(0);
    const last = words.length > 1 ? words[words.length - 1].charAt(0) : '';
    return `${first}${last}`.toUpperCase();
}

export interface PersonTokenProps {
    /** A stable id: the tone comes from it, and the default avatar while the payload carries no key. */
    id: string;
    /** Kept for the callers that pass them: the avatar stands where letters stood. */
    initials?: string;
    name?: string;
    /** The clay avatar the server resolved. */
    avatarKey?: string | null;
    /** The real photo, only when this viewer may see it. */
    avatarUrl?: string | null;
    /** An employer's logo, where a job seeker sees the employer. */
    logoUrl?: string | null;
    size?: PersonTokenSize;
    className?: string;
}

export function PersonToken({ id, avatarKey, avatarUrl, logoUrl, size = 'md', className }: PersonTokenProps) {
    return (
        <span className={className ? `dk-person ${className}` : 'dk-person'} data-tone={tokenTone(id)} data-size={size === 'md' ? undefined : size} aria-hidden="true">
            <PersonAvatar seed={id} avatarKey={avatarKey} avatarUrl={avatarUrl} logoUrl={logoUrl} size={size} />
        </span>
    );
}

/** A small token for a stack (the pipeline's stops). */
export function StackToken({ id, avatarKey, avatarUrl }: { id: string; initials?: string; avatarKey?: string | null; avatarUrl?: string | null }) {
    return <PersonToken id={id} avatarKey={avatarKey} avatarUrl={avatarUrl} size="xs" />;
}

/** A crowd of clay discs, in the seven tones in turn. */
export function DeskTokens({ count = 4, offset = 0 }: { count?: number; offset?: number }) {
    return (
        <span className="dk-tokens" aria-hidden="true">
            {Array.from({ length: count }, (_, n) => (
                <span key={n} className="dk-token" data-tone={String((n + offset) % 7)} style={{ '--n': n } as CSSProperties} />
            ))}
        </span>
    );
}
