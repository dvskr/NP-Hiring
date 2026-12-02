'use client';

/**
 * Folds long lists on a phone. A list marked `<details data-phone-fold open>`
 * is served open, so a wide screen, and a reader with no script, see every
 * link and every answer at once. On a phone (760 pixels and narrower) this
 * closes each one once the page is on screen, on every page the visitor
 * opens, so the footer's link columns and a page's FAQ take a row each
 * instead of whole screens.
 *
 * When the screen grows past 760 pixels (a tablet turned on its side), the
 * lists it closed open again: a wide screen shows a fold's heading as a plain
 * heading that cannot be tapped, so a list left closed there could not be
 * opened. Such a heading takes no Tab there either. Narrow again, they close
 * again. A list the visitor closed is left as it is.
 *
 * Nothing is removed: the links and answers stay in the page, one tap away,
 * and Google, which reads the phone version of a page, reads them all.
 * Everything a fold closes sits below the first screen, so closing it moves
 * nothing a visitor is looking at.
 *
 * On a phone an address that ends in the #name of a place inside a fold opens
 * that fold and brings the place back into view, whether the page was opened
 * there or the name changed afterwards (a "jump to" link, the Back button):
 * the browser scrolls to the place by itself, but it was closed, or moved as
 * the lists above it closed.
 */
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/** The screens a fold closes on. */
export const PHONE_FOLD_QUERY = '(max-width: 760px)';

/** The marker a fold this closed carries, so a wider screen opens exactly those again. */
const FOLDED_MARK = 'data-phone-folded';

/** Closes every open fold under `root`; returns how many it closed. */
export function foldForPhone(root: ParentNode): number {
    let closed = 0;
    root.querySelectorAll('details[data-phone-fold][open]').forEach((fold) => {
        fold.removeAttribute('open');
        fold.setAttribute(FOLDED_MARK, '');
        closed += 1;
    });
    return closed;
}

/** Opens again every fold under `root` that foldForPhone closed; returns how many it opened. */
export function unfoldForWideScreen(root: ParentNode): number {
    let opened = 0;
    root.querySelectorAll(`details[data-phone-fold][${FOLDED_MARK}]`).forEach((fold) => {
        fold.removeAttribute(FOLDED_MARK);
        fold.setAttribute('open', '');
        opened += 1;
    });
    return opened;
}

/** Opens the fold that holds `target` when it is closed; returns whether it opened one. */
export function openFoldHolding(target: Element | null): boolean {
    const fold = target?.closest('details[data-phone-fold]') ?? null;
    if (fold === null || fold.hasAttribute('open')) return false;
    fold.setAttribute('open', '');
    return true;
}

/** The element a "#name" points at under `root`, or null. */
export function fragmentTarget(root: Pick<Document, 'getElementById'>, fragment: string): Element | null {
    if (!fragment.startsWith('#') || fragment.length < 2) return null;
    let id: string;
    try {
        id = decodeURIComponent(fragment.slice(1));
    } catch {
        // A stray "%" that starts no escape names no element.
        return null;
    }
    return root.getElementById(id);
}

/**
 * Takes a fold's heading out of the Tab order where it takes no tap (the
 * page's styles make it a plain heading), and puts it back where it does: on
 * a phone, and for a list that stays an accordion on every screen.
 */
export function syncFoldTabStops(root: ParentNode, takesTaps: (heading: Element) => boolean): void {
    root.querySelectorAll('details[data-phone-fold] > summary').forEach((heading) => {
        if (takesTaps(heading)) heading.removeAttribute('tabindex');
        else heading.setAttribute('tabindex', '-1');
    });
}

/** What the folds read from the window and the page. */
export type FoldWindow = Pick<Window, 'matchMedia' | 'getComputedStyle' | 'addEventListener' | 'removeEventListener'> & {
    readonly location: Pick<Location, 'hash'>;
};
export type FoldPage = ParentNode & Pick<Document, 'getElementById'>;

/** Fits the page's folds to the screen and keeps them fitted; returns what stops it. */
export function startPhoneFolds(win: FoldWindow, page: FoldPage): () => void {
    if (typeof win.matchMedia !== 'function') return () => undefined;
    const phone = win.matchMedia(PHONE_FOLD_QUERY);
    const takesTaps = (heading: Element) => win.getComputedStyle(heading).pointerEvents !== 'none';
    const fit = (isPhone: boolean) => {
        if (isPhone) foldForPhone(page);
        else unfoldForWideScreen(page);
        syncFoldTabStops(page, takesTaps);
    };
    const openAddressed = () => {
        if (!phone.matches) return;
        const target = fragmentTarget(page, win.location.hash);
        if (openFoldHolding(target)) target?.scrollIntoView({ block: 'start' });
    };
    const onChange = (event: MediaQueryListEvent) => fit(event.matches);

    fit(phone.matches);
    openAddressed();
    phone.addEventListener('change', onChange);
    win.addEventListener('hashchange', openAddressed);
    return () => {
        phone.removeEventListener('change', onChange);
        win.removeEventListener('hashchange', openAddressed);
    };
}

export default function PhoneFold() {
    const pathname = usePathname();
    useEffect(() => startPhoneFolds(window, document), [pathname]);
    return null;
}
