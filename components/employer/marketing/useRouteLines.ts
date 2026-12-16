'use client';

/**
 * Draws the lines of "Where your post appears" (./PlaceScene.tsx): one from the post to each place it appears in.
 * Where they start and end depends on how the scene has laid itself out once its words have wrapped, so they are
 * measured in the browser from layout offsets (transforms ignored, so an entrance in progress cannot skew them) and
 * written straight onto each path's d: nothing re-renders. Board Prep's bank anatomy does the same
 * (components/board-prep/landing/bank/useCalloutLines.ts).
 *
 * - From 1100px the places stand round the post (where.css): a place to its side is joined from the post's nearer
 *   edge to the screen's nearer edge, level curves; the place under it from the post's foot to the screen's top.
 * - Under 1100px the places are stops on a route down from the post: every line leaves the post's foot, runs down
 *   the route's gutter and turns into its stop.
 *
 * Without script there are no lines; the places still stand round or under the post.
 */
import { useEffect, type RefObject } from 'react';

/** The places stand round the post from this width (where.css uses the same). */
export const HUB_QUERY = '(min-width: 1100px)';
/** Where a stop's line turns in, under the top of its stop. */
const STOP_DROP = 26;

interface Box {
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
}

/** The element's box inside `root`, from layout offsets. */
function boxWithin(element: HTMLElement, root: HTMLElement): Box | null {
    let x = 0;
    let y = 0;
    let node: HTMLElement = element;
    while (node !== root) {
        x += node.offsetLeft;
        y += node.offsetTop;
        const parent = node.offsetParent;
        if (!(parent instanceof HTMLElement)) return null;
        if (parent !== root) {
            x += parent.clientLeft;
            y += parent.clientTop;
        }
        node = parent;
    }
    return { x, y, w: element.offsetWidth, h: element.offsetHeight };
}

const r = (n: number): number => Math.round(n * 10) / 10;

export interface Line {
    readonly d: string;
    /** Where the line meets its place, for the ring that marks it. */
    readonly end: { readonly x: number; readonly y: number };
}

/** A level curve from a to b (both ends leave and arrive flat). */
function level(ax: number, ay: number, bx: number, by: number): Line {
    const mid = (ax + bx) / 2;
    return { d: `M${r(ax)} ${r(ay)} C${r(mid)} ${r(ay)} ${r(mid)} ${r(by)} ${r(bx)} ${r(by)}`, end: { x: r(bx), y: r(by) } };
}

/** An upright curve from a to b (both ends leave and arrive straight down). */
function upright(ax: number, ay: number, bx: number, by: number): Line {
    const mid = (ay + by) / 2;
    return { d: `M${r(ax)} ${r(ay)} C${r(ax)} ${r(mid)} ${r(bx)} ${r(mid)} ${r(bx)} ${r(by)}`, end: { x: r(bx), y: r(by) } };
}

/** The line from the post to a place standing round it. */
export function hubPath(post: Box, place: Box, index: number): Line {
    const placeMid = place.x + place.w / 2;
    // Two places a side: the upper leaves the post a third of the way down, the lower two thirds.
    const lift = index < 2 ? 0.38 : 0.7;
    if (placeMid < post.x) return level(post.x, post.y + post.h * lift, place.x + place.w, place.y + place.h * 0.42);
    if (placeMid > post.x + post.w) return level(post.x + post.w, post.y + post.h * lift, place.x, place.y + place.h * 0.42);
    return upright(post.x + post.w / 2, post.y + post.h, place.x + place.w / 2, place.y);
}

/** The line from the post's foot down the route's gutter into a stop. */
export function routePath(post: Box, stop: Box, gutter: number): Line {
    const startY = post.y + post.h;
    const endY = stop.y + STOP_DROP;
    const turn = Math.max(startY + 8, endY - 18);
    return {
        d: `M${r(gutter)} ${r(startY)} V${r(turn)} Q${r(gutter)} ${r(endY)} ${r(gutter + 18)} ${r(endY)} H${r(stop.x)}`,
        end: { x: r(stop.x), y: r(endY) },
    };
}

/** Measures and draws every line inside `rootRef`, again whenever a part of the scene changes size. */
export function useRouteLines(rootRef: RefObject<HTMLElement | null>): void {
    useEffect(() => {
        const root = rootRef.current;
        if (!root || typeof ResizeObserver === 'undefined') return;
        const hub = window.matchMedia(HUB_QUERY);
        let frame = 0;
        const draw = () => {
            frame = 0;
            const post = root.querySelector<HTMLElement>('[data-post-card]');
            const postBox = post ? boxWithin(post, root) : null;
            const svg = root.querySelector<SVGSVGElement>('[data-lines]');
            if (!postBox || !svg) return;
            svg.setAttribute('viewBox', `0 0 ${root.clientWidth} ${root.clientHeight}`);
            const list = root.querySelector<HTMLElement>('[data-places]');
            const gutter = list ? (boxWithin(list, root)?.x ?? 0) + 18 : postBox.x;
            root.querySelectorAll<HTMLElement>('[data-pin]').forEach((screen) => {
                const index = Number(screen.dataset.pin);
                const box = boxWithin(screen, root);
                if (!box) return;
                const line = hub.matches ? hubPath(postBox, box, index) : routePath(postBox, box, gutter);
                svg.querySelectorAll(`[data-line="${index}"] path`).forEach((path) => path.setAttribute('d', line.d));
                const ring = svg.querySelector(`[data-line="${index}"] circle`);
                ring?.setAttribute('cx', String(line.end.x));
                ring?.setAttribute('cy', String(line.end.y));
            });
            svg.setAttribute('data-drawn', '');
        };
        const schedule = () => {
            if (!frame) frame = window.requestAnimationFrame(draw);
        };
        const watcher = new ResizeObserver(schedule);
        watcher.observe(root);
        root.querySelectorAll('[data-post-card], [data-pin], [data-places] > li').forEach((part) => watcher.observe(part));
        hub.addEventListener('change', schedule);
        schedule();
        return () => {
            watcher.disconnect();
            hub.removeEventListener('change', schedule);
            window.cancelAnimationFrame(frame);
        };
    }, [rootRef]);
}
