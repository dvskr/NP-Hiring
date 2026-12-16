'use client';

/**
 * Show phone number (2026-12-16): on the unlocked candidate profile and on an open application, for
 * a job seeker who turned on "Let employers call me about jobs". The page that draws it holds no
 * number: it only knows whether to offer the button (canShowPhone). One press sends one POST for one
 * job seeker (app/api/employer/candidates/[id]/phone), which decides, limits and logs; the answer
 * becomes a tap-to-call link labelled "Calls about jobs only", and focus moves to it.
 *
 * The number lives in this component's state and nowhere else: never in the address, storage, a
 * title or an aria-label (the link is named by its own text), and never sent to analytics. A refusal
 * shows the server's own sentence; a limit or a failure keeps the button for another try.
 *
 * Each page sets it among its own buttons and hands it their look (hover class, clay style, icon
 * size), so it reads as one of them. Once shown, the number keeps that box in the pink of the
 * profile's shown email address.
 */
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { Loader2, Phone } from 'lucide-react';
import { formatUsPhone } from '@/lib/candidate-phone/normalize';

export const SHOW_PHONE = 'Show phone number';
export const CALLS_ABOUT_JOBS_ONLY = 'Calls about jobs only';
const FAILED = 'We could not show the number just now. Please try again.';

/** The one job seeker's reveal route. */
export function phoneRequestUrl(candidateId: string): string {
    return `/api/employer/candidates/${encodeURIComponent(candidateId)}/phone`;
}

/** The number from the answer, only when it is a US E.164 number. */
export function readShownPhone(body: unknown): string | null {
    const phone = body && typeof body === 'object' ? (body as { phone?: unknown }).phone : null;
    return typeof phone === 'string' && /^\+1\d{10}$/.test(phone) ? phone : null;
}

/** What a refused press says, and whether another press can help (a limit or a failure can pass). */
export function refusalOf(status: number, body: unknown): { text: string; retry: boolean } {
    const retry = status === 429 || status >= 500;
    const said = body && typeof body === 'object' ? (body as { error?: unknown }).error : null;
    const text = status < 500 && typeof said === 'string' && said.trim() !== '' ? said : FAILED;
    return { text, retry };
}

/** The look of the buttons a page sets this one among: their hover class, their style, their icon size. */
export interface ButtonLook {
    readonly className?: string;
    readonly style?: CSSProperties;
    readonly iconSize?: number;
}

export interface ShowPhoneButtonProps {
    /** The job seeker's account id: the only one a press asks about. */
    readonly candidateId: string;
    readonly look?: ButtonLook;
}

type View =
    | { readonly kind: 'idle' }
    | { readonly kind: 'busy'; readonly candidateId: string }
    | { readonly kind: 'shown'; readonly candidateId: string; readonly phone: string }
    | { readonly kind: 'refused'; readonly candidateId: string; readonly text: string; readonly retry: boolean };

const IDLE: View = { kind: 'idle' };
const ICON_SIZE = 15;

/** The button, or the shown number, with its line of small text under it. */
const STACK: CSSProperties = { display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start' };
/** The shown number keeps the button's box, in the pink the profile's shown email wears (darker words, for contrast). */
const SHOWN: CSSProperties = {
    background: '#FCE7F3',
    color: '#9D174D',
    border: '1px solid #FBCFE8',
    boxShadow: 'none',
    fontVariantNumeric: 'tabular-nums',
};
const SMALL: CSSProperties = { fontSize: '12px', color: '#4A5568', lineHeight: 1.4 };

export function ShowPhoneButton({ candidateId, look = {} }: ShowPhoneButtonProps) {
    const [stored, setView] = useState<View>(IDLE);
    // A view belongs to the job seeker it was made for. Drawn for another (a list that reuses this
    // button for the next person), it is no view at all: a number never carries over.
    const view: View = stored.kind !== 'idle' && stored.candidateId !== candidateId ? IDLE : stored;
    const linkRef = useRef<HTMLAnchorElement | null>(null);
    const noteId = useId();
    const iconSize = look.iconSize ?? ICON_SIZE;

    useEffect(() => {
        if (view.kind === 'shown') linkRef.current?.focus();
    }, [view.kind]);

    const show = async (): Promise<void> => {
        if (view.kind === 'busy') return;
        const asked = candidateId;
        setView({ kind: 'busy', candidateId: asked });
        try {
            const res = await fetch(phoneRequestUrl(asked), { method: 'POST', cache: 'no-store', credentials: 'same-origin' });
            const body: unknown = await res.json().catch(() => null);
            const phone = res.ok ? readShownPhone(body) : null;
            if (phone) setView({ kind: 'shown', candidateId: asked, phone });
            else setView({ kind: 'refused', candidateId: asked, ...(res.ok ? { text: FAILED, retry: true } : refusalOf(res.status, body)) });
        } catch {
            setView({ kind: 'refused', candidateId: asked, text: FAILED, retry: true });
        }
    };

    if (view.kind === 'shown') {
        return (
            <span style={{ ...STACK, gap: '4px' }}>
                <a ref={linkRef} href={`tel:${view.phone}`} className={look.className} style={{ ...look.style, ...SHOWN }} aria-describedby={noteId}>
                    <Phone size={iconSize} aria-hidden="true" />
                    {formatUsPhone(view.phone)}
                </a>
                <span id={noteId} style={SMALL}>{CALLS_ABOUT_JOBS_ONLY}</span>
            </span>
        );
    }

    const busy = view.kind === 'busy';
    const offerButton = view.kind !== 'refused' || view.retry;
    const said = view.kind === 'refused' ? view.text : '';
    return (
        <span style={STACK}>
            {offerButton ? (
                // Busy, it keeps its label and its place in the tab order and takes no press.
                <button
                    type="button"
                    className={look.className}
                    style={busy ? { ...look.style, cursor: 'progress' } : look.style}
                    aria-busy={busy || undefined}
                    onClick={() => void show()}
                >
                    {busy
                        ? <Loader2 size={iconSize} className="motion-safe:animate-spin" aria-hidden="true" />
                        : <Phone size={iconSize} aria-hidden="true" />}
                    {SHOW_PHONE}
                </button>
            ) : null}
            {/* In the page while empty, so a screen reader announces a refusal when it arrives; it takes
                room only once it holds one. */}
            <span role="status" style={{ ...SMALL, maxWidth: '32ch', marginTop: said ? '4px' : 0 }}>{said}</span>
        </span>
    );
}
