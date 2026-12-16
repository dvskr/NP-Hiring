'use client';

/**
 * Tabs of the employer UI kit: a real tab list. The chosen tab says so
 * (aria-selected), shows it by its colour and by an underline under its
 * label, and is the only tab in the tab order; the arrow keys, Home and End
 * move and choose. Tabs wrap on a narrow screen, so none hides off its edge;
 * a screen whose stylesheet keeps them in one row that scrolls sideways
 * instead gets the chosen tab kept in view (the row scrolls, never the page).
 *
 *   const [tab, setTab] = useState('posts');
 *
 *   <EmpTabs
 *     label="Dashboard sections"
 *     idBase="dash"
 *     value={tab}
 *     onChange={setTab}
 *     items={[{ id: 'posts', label: 'Posts', count: 3 }, { id: 'applicants', label: 'Applicants' }]}
 *     trailing={<EmpTabLink href="/messages">Messages</EmpTabLink>}
 *   />
 *   <EmpTabPanel idBase="dash" tab="posts" active={tab === 'posts'}>...</EmpTabPanel>
 *   <EmpTabPanel idBase="dash" tab="applicants" active={tab === 'applicants'}>...</EmpTabPanel>
 *
 * Give the tabs and their panels the same `idBase` and each tab names its
 * panel. Something that opens another page is a link, not a tab: pass it as
 * `trailing`, where it sits in the row but outside the tab list.
 */
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cx } from './cx';

export interface EmpTabItem {
    id: string;
    label: string;
    /** A small figure after the label. */
    count?: number;
    disabled?: boolean;
}

/**
 * Where a key moves the choice: the id of the tab to choose, or null when the
 * key moves nothing. The arrows wrap at the ends, Home and End jump to them,
 * and a tab that is off is stepped over.
 */
export function nextTabId(items: ReadonlyArray<EmpTabItem>, current: string, key: string): string | null {
    const open = items.filter((item) => !item.disabled);
    if (open.length === 0) return null;
    const at = open.findIndex((item) => item.id === current);
    let next: EmpTabItem | undefined;
    if (key === 'ArrowRight') next = open[(at + 1) % open.length];
    else if (key === 'ArrowLeft') next = open[(Math.max(at, 0) - 1 + open.length) % open.length];
    else if (key === 'Home') next = open[0];
    else if (key === 'End') next = open[open.length - 1];
    return next !== undefined && next.id !== current ? next.id : null;
}

/** Room left beside a tab brought into view: its focus outline (3px, 3px off) must not be cut. */
const FOCUS_ROOM = 6;

/**
 * Where a tab row that scrolls sideways must scroll to so a tab shows whole,
 * with `room` to spare at the row's edges, or null when it already does.
 * `row.left` and `tab.left` are on-screen positions; `row.width` is the
 * row's visible width.
 */
export function rowScrollToShow(
    row: { left: number; width: number; scrollLeft: number },
    tab: { left: number; width: number },
    room: number,
): number | null {
    const start = tab.left - row.left;
    const end = start + tab.width;
    if (start < room) return Math.max(0, row.scrollLeft + start - room);
    if (end > row.width - room) return row.scrollLeft + end - row.width + room;
    return null;
}

/** The row's own scroll-padding at each edge when it sets one, else the focus room. */
function roomOf(row: HTMLElement): number {
    const style = getComputedStyle(row);
    const room = Math.max(parseFloat(style.scrollPaddingLeft), parseFloat(style.scrollPaddingRight));
    return Number.isFinite(room) && room > FOCUS_ROOM ? room : FOCUS_ROOM;
}

/** Scrolls the row, never the page, so the tab shows whole. Nothing happens while the row does not scroll. */
function keepTabInView(row: HTMLElement | null, tab: HTMLElement | undefined): void {
    if (!row || !tab || row.scrollWidth <= row.clientWidth) return;
    const rowBox = row.getBoundingClientRect();
    const tabBox = tab.getBoundingClientRect();
    const next = rowScrollToShow({ left: rowBox.left, width: row.clientWidth, scrollLeft: row.scrollLeft }, { left: tabBox.left, width: tabBox.width }, roomOf(row));
    if (next !== null) row.scrollLeft = next;
}

const tabElementId = (idBase: string, tab: string): string => `${idBase}-tab-${tab}`;
const panelElementId = (idBase: string, tab: string): string => `${idBase}-panel-${tab}`;

export interface EmpTabsProps {
    /** The tab list's name for a screen reader. */
    label: string;
    items: ReadonlyArray<EmpTabItem>;
    /** The chosen tab, when the page holds the state. */
    value?: string;
    /** The tab to open on, when it does not. The first tab unless told. */
    defaultValue?: string;
    onChange?: (id: string) => void;
    /** Shared with the EmpTabPanel elements, so each tab names its panel. */
    idBase?: string;
    /** Links that sit in the row, outside the tab list (EmpTabLink). */
    trailing?: ReactNode;
    className?: string;
}

export function EmpTabs({ label, items, value, defaultValue, onChange, idBase, trailing, className }: EmpTabsProps) {
    const madeUpBase = useId();
    const base = idBase ?? madeUpBase;
    const firstOpen = items.find((item) => !item.disabled)?.id ?? '';
    const [inner, setInner] = useState(defaultValue ?? firstOpen);
    const wanted = value ?? inner;
    // A choice that names no tab would leave the list out of the tab order.
    const current = items.some((item) => item.id === wanted) ? wanted : firstOpen;
    const tabs = useRef(new Map<string, HTMLButtonElement>());
    const list = useRef<HTMLDivElement>(null);

    // A screen may let the row scroll sideways on a phone instead of wrapping
    // (Settings does): the chosen tab stays in view, on arrival and on a change.
    useEffect(() => {
        keepTabInView(list.current, tabs.current.get(current));
    }, [current]);

    function choose(id: string) {
        if (value === undefined) setInner(id);
        onChange?.(id);
    }

    function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        const next = nextTabId(items, current, event.key);
        if (next === null) return;
        event.preventDefault();
        choose(next);
        tabs.current.get(next)?.focus();
    }

    return (
        <div className={cx('ek-tabs', className)}>
            <div className="ek-tabs-row">
                <div ref={list} className="ek-tablist" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
                    {items.map((item) => {
                        const selected = item.id === current;
                        return (
                            <button
                                key={item.id}
                                ref={(node) => {
                                    if (node) tabs.current.set(item.id, node);
                                    else tabs.current.delete(item.id);
                                }}
                                type="button"
                                role="tab"
                                className="ek-tab"
                                id={tabElementId(base, item.id)}
                                aria-selected={selected}
                                aria-controls={idBase ? panelElementId(idBase, item.id) : undefined}
                                tabIndex={selected ? 0 : -1}
                                disabled={item.disabled}
                                onClick={() => choose(item.id)}
                            >
                                <span className="ek-tab-label">{item.label}</span>
                                {item.count === undefined ? null : (
                                    <>
                                        {' '}
                                        <span className="ek-tab-count ek-num">{item.count}</span>
                                    </>
                                )}
                            </button>
                        );
                    })}
                </div>
                {trailing}
            </div>
        </div>
    );
}

export interface EmpTabLinkProps {
    href: string;
    /**
     * The page on screen. Said to a screen reader (aria-current="page") and
     * shown as the chosen tab is: its colour, and an underline under its label.
     */
    current?: boolean;
    /** The arrow that says the link leaves this screen. Pass false in a menu of sibling pages. */
    arrow?: boolean;
    className?: string;
    children: ReactNode;
}

/**
 * A link in a tab row. Beside a tab list it opens another page, and its
 * arrow says so. In a menu of sibling pages (the employer section menu) it
 * carries no arrow, and the page on screen is `current`.
 */
export function EmpTabLink({ href, current = false, arrow = true, className, children }: EmpTabLinkProps) {
    return (
        <Link href={href} className={cx('ek-tab-link', className)} aria-current={current ? 'page' : undefined}>
            {children}
            {arrow ? <ArrowUpRight size={16} aria-hidden /> : null}
        </Link>
    );
}

export interface EmpTabPanelProps {
    /** The same `idBase` its EmpTabs has. */
    idBase: string;
    /** The id of the tab this panel belongs to. */
    tab: string;
    active: boolean;
    className?: string;
    children: ReactNode;
}

/** A tab's panel: named by its tab, hidden unless chosen, and reachable with Tab. */
export function EmpTabPanel({ idBase, tab, active, className, children }: EmpTabPanelProps) {
    return (
        <div className={cx('ek-tabpanel', className)} role="tabpanel" id={panelElementId(idBase, tab)} aria-labelledby={tabElementId(idBase, tab)} tabIndex={0} hidden={!active}>
            {active ? children : null}
        </div>
    );
}
