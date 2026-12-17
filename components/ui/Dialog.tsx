'use client';

/**
 * Dialog: the one modal shell for the site (hunt UI-16, UI-17).
 *
 * Wrap an existing overlay's card in it and delete the overlay's own fixed
 * backdrop div:
 *
 *   {target && (
 *     <Dialog onClose={() => setTarget(null)} labelledBy={titleId}>
 *       <div style={cardStyle}>
 *         <h3 id={titleId}>Archive this posting?</h3>
 *         ...
 *       </div>
 *     </Dialog>
 *   )}
 *
 * What it gives the card:
 *   - a portal to document.body above the header strip and the phone bottom
 *     bar (`.ui-dialog-backdrop` in globals.css), and nothing at all on the
 *     server or in the hydration render, so there is no mismatch;
 *   - role="dialog" (or "alertdialog"), aria-modal and a required name;
 *   - focus moved in on open, Tab kept inside, focus returned to the opener on
 *     close (lib/hooks/useFocusTrap), and focus pulled back if it lands on the
 *     page behind;
 *   - Escape and a backdrop click call onClose, each switchable off while a
 *     destructive action is in flight; only the topmost dialog reacts;
 *   - page scroll locked while open and released exactly, whatever order
 *     overlapping dialogs close in (components/ui/modal-layer.ts);
 *   - a card no taller than the visible screen that scrolls inside itself:
 *     `.ui-dialog-panel > *` caps the child's height with 100dvh (100vh where
 *     dvh is unknown) less the safe-area insets, overriding an inline maxHeight.
 */

import { useCallback, useEffect, useRef, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useFocusTrap } from '@/lib/hooks/useFocusTrap';
import { openDialogLayer, restoreFocusIfLost } from '@/components/ui/modal-layer';

/** Every dialog needs an accessible name: the id of its visible heading, or a label. */
type DialogName =
    | { labelledBy: string; label?: never }
    | { label: string; labelledBy?: never };

export type DialogProps = DialogName & {
    /** Defaults to true, so `{x && <Dialog ...>}` works; pass a boolean to keep it mounted. */
    open?: boolean;
    /** Called on Escape and on a backdrop click. Your own Close and Cancel buttons call it too. */
    onClose: () => void;
    /** id of the text that explains the dialog, read after the name. */
    describedBy?: string;
    /** "alertdialog" for a confirmation that interrupts (delete, unpublish, archive). */
    role?: 'dialog' | 'alertdialog';
    /** Set false while a destructive action is in flight. Default true. */
    closeOnEscape?: boolean;
    /** Set false while a destructive action is in flight. Default true. */
    closeOnBackdrop?: boolean;
    /** Focus this on open instead of the first focusable element. Do not use autoFocus inside a Dialog. */
    initialFocusRef?: RefObject<HTMLElement | null>;
    /** The card: exactly one element. */
    children: ReactNode;
};

const subscribeNever = () => () => {};
const onClient = () => true;
const onServer = () => false;

export default function Dialog(props: DialogProps) {
    const {
        open = true,
        onClose,
        describedBy,
        role = 'dialog',
        closeOnEscape = true,
        closeOnBackdrop = true,
        initialFocusRef,
        children,
    } = props;

    // False on the server and in the hydration render, true afterwards: the
    // portal target only exists in the browser.
    const isClient = useSyncExternalStore(subscribeNever, onClient, onServer);
    const active = open && isClient;

    // The document listeners are registered once per opening; they read the
    // latest callbacks through these refs.
    const onCloseRef = useRef(onClose);
    const closeOnEscapeRef = useRef(closeOnEscape);
    useEffect(() => {
        onCloseRef.current = onClose;
        closeOnEscapeRef.current = closeOnEscape;
    });

    const panelRef = useRef<HTMLDivElement | null>(null);

    // Declared before useFocusTrap on purpose. React runs effect cleanups in
    // declaration order, so on close this layer (and its focus guard) is gone
    // before the trap's cleanup returns focus to the opener.
    useEffect(() => {
        if (!active) return;
        const layer = openDialogLayer({
            getPanel: () => panelRef.current,
            onEscape: () => {
                if (closeOnEscapeRef.current) onCloseRef.current();
            },
        });
        return () => layer.close();
    }, [active]);

    // Declared before the trap, so on close its cleanup (focus back to the
    // opener) runs first and the check one tick later only acts if that
    // failed because the opener left the page. The timer is not cleared on
    // cleanup: it has to outlive the dialog.
    useEffect(() => {
        if (!active) return;
        return () => {
            window.setTimeout(() => restoreFocusIfLost(), 0);
        };
    }, [active]);

        // No onEscape here: the layer above owns Escape so that only the topmost
    // of two open dialogs closes.
    const trapRef = useFocusTrap<HTMLDivElement>({ isOpen: active });

    // Runs after the trap's own first-focus timer, so it wins.
    useEffect(() => {
        if (!active || !initialFocusRef) return;
        const timer = window.setTimeout(() => initialFocusRef.current?.focus(), 0);
        return () => window.clearTimeout(timer);
    }, [active, initialFocusRef]);

    const setPanel = useCallback((node: HTMLDivElement | null) => {
        panelRef.current = node;
        trapRef.current = node;
    }, [trapRef]);

    // A click counts as a backdrop click only when it both starts and ends
    // outside the card, so selecting text in a field and releasing the mouse
    // over the backdrop does not close the dialog.
    const pressStartedOutside = useRef(false);
    const isOutsideCard = (target: EventTarget, backdrop: EventTarget) =>
        target === backdrop || target === panelRef.current;

    if (!active) return null;

    return createPortal(
        <div
            className="ui-dialog-backdrop"
            onPointerDown={(event) => {
                pressStartedOutside.current = isOutsideCard(event.target, event.currentTarget);
            }}
            onClick={(event) => {
                const outside = pressStartedOutside.current && isOutsideCard(event.target, event.currentTarget);
                pressStartedOutside.current = false;
                if (outside && closeOnBackdrop) onClose();
            }}
        >
            <div
                ref={setPanel}
                className="ui-dialog-panel"
                role={role}
                aria-modal="true"
                aria-labelledby={props.labelledBy}
                aria-label={props.label}
                aria-describedby={describedBy}
                tabIndex={-1}
            >
                {children}
            </div>
        </div>,
        document.body,
    );
}
