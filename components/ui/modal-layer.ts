/**
 * Page scroll lock and the stack of open dialogs, shared by every modal
 * surface (components/ui/Dialog.tsx and anything else that must stop the page
 * scrolling underneath it). Framework free, so it can be unit tested without a
 * DOM library.
 *
 * Scroll lock. The page scroller is <html> (globals.css: `html { overflow-y:
 * scroll }`, body is `overflow-x: clip` so it never becomes a second
 * scroller). Writing `overflow: hidden` on body therefore does not stop the
 * page from scrolling, and writing html's inline style fights every other
 * component that saves and restores it. Instead the lock is a counter kept in
 * a data attribute on <html>, and `html[data-scroll-locked]` in globals.css
 * sets `overflow: hidden !important`. Inline styles are never touched, so
 * whatever was there before is exactly what is there after, and two locks
 * released in any order leave the page locked until the last one goes.
 */

export const SCROLL_LOCK_ATTR = 'data-scroll-locked';

/**
 * Stops the page scrolling until the returned function is called. Calls nest:
 * the page scrolls again only when every lock has been released. Releasing
 * twice is harmless.
 */
export function lockPageScroll(doc: Document = document): () => void {
    const root = doc.documentElement;
    const held = Number(root.getAttribute(SCROLL_LOCK_ATTR)) || 0;
    root.setAttribute(SCROLL_LOCK_ATTR, String(held + 1));

    let released = false;
    return () => {
        if (released) return;
        released = true;
        const remaining = (Number(root.getAttribute(SCROLL_LOCK_ATTR)) || 1) - 1;
        if (remaining > 0) root.setAttribute(SCROLL_LOCK_ATTR, String(remaining));
        else root.removeAttribute(SCROLL_LOCK_ATTR);
    };
}

/** Open dialogs, oldest first. Only the last one reacts to Escape and focus. */
const openLayers: number[] = [];
let nextLayerId = 1;

export interface DialogLayerOptions {
    /** The element that carries role="dialog"; read lazily because refs attach after render. */
    getPanel: () => HTMLElement | null;
    /** Called when Escape is pressed while this layer is on top. */
    onEscape: () => void;
    doc?: Document;
}

export interface DialogLayer {
    /** True while no dialog has opened above this one. */
    isTop: () => boolean;
    /** Removes the listeners, leaves the stack and releases the scroll lock. Idempotent. */
    close: () => void;
}

/**
 * Registers an open dialog: locks page scroll, routes Escape to the topmost
 * dialog only, and pulls focus back into the topmost dialog if it lands on the
 * page behind (a click on a backdrop that does not close, then Tab).
 */
export function openDialogLayer({ getPanel, onEscape, doc = document }: DialogLayerOptions): DialogLayer {
    const id = nextLayerId++;
    openLayers.push(id);
    const releaseScroll = lockPageScroll(doc);
    const isTop = () => openLayers[openLayers.length - 1] === id;

    const onKeyDown = (event: KeyboardEvent) => {
        // A control inside the dialog that uses Escape itself (a listbox, a
        // combobox) calls preventDefault, and the dialog stays open.
        if (event.key !== 'Escape' || event.defaultPrevented || !isTop()) return;
        event.preventDefault();
        onEscape();
    };

    const onFocusIn = (event: FocusEvent) => {
        if (!isTop()) return;
        const panel = getPanel();
        const target = event.target as Node | null;
        if (!panel || !target || panel.contains(target)) return;
        panel.focus();
    };

    doc.addEventListener('keydown', onKeyDown);
    doc.addEventListener('focusin', onFocusIn);

    let closed = false;
    return {
        isTop,
        close: () => {
            if (closed) return;
            closed = true;
            doc.removeEventListener('keydown', onKeyDown);
            doc.removeEventListener('focusin', onFocusIn);
            const at = openLayers.indexOf(id);
            if (at !== -1) openLayers.splice(at, 1);
            releaseScroll();
        },
    };
}

/**
 * After a dialog closes, makes sure keyboard focus did not fall to <body>.
 * useFocusTrap hands focus back to the opener, but the opener may have left the
 * page while the dialog was open (the row holding an Unpublish or Delete button
 * is gone once it succeeds), and focus() on a detached element does nothing, so
 * a keyboard user would restart at the top of the page. Then the main landmark
 * takes focus; it is made programmatically focusable and gets no ring
 * (`main[tabindex="-1"]:focus` in globals.css). Runs a tick after close so the
 * trap's own restore and any focus the page sets itself come first, and does
 * nothing if focus is already somewhere real, including inside another dialog.
 */
export function restoreFocusIfLost(doc: Document = document): void {
    const active = doc.activeElement;
    if (active && active !== doc.body && active !== doc.documentElement) return;
    const main = doc.getElementById('main-content');
    if (!main) return;
    if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
    try {
        main.focus({ preventScroll: true });
    } catch {
        // best effort: the element may have been removed in the meantime
    }
}
