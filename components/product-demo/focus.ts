/**
 * Where keyboard focus goes in a product demo when the frame swaps its open
 * panel. The panel goes with a tab switch (the tour's own included), so focus
 * that was inside it moves to the new place's tab, never to the page body
 * (A3C-06); every move brings its target into view only as far as needed
 * (A3C-07). Shared by Board Prep's landing demo, whose practice screen keeps
 * its own rules on top (landing/demo/focus.ts), and the job board's demos.
 */

/** An element that can say whether another is inside it (Element.contains). */
export interface Container<N> {
    contains(node: N): boolean;
}

/** Whether focus is inside the demo's open panel, which a tab switch removes. */
export function panelHoldsFocus<N>(panel: Container<N> | null, active: N | null): boolean {
    return Boolean(active && panel?.contains(active));
}

export interface FocusableInView {
    focus(options?: FocusOptions): void;
    scrollIntoView(options?: ScrollIntoViewOptions): void;
}

/** Focus without the browser's own jump, then scroll only as far as it takes to show the target. */
export function moveFocusInView(target: FocusableInView): void {
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'nearest' });
}
