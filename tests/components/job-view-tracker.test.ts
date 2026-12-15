/**
 * JobViewTracker (components/analytics/ViewTrackers.tsx) counts a job page
 * view only once the visitor scrolls, taps or types on the page, only while
 * the page is on screen, once per job per tab (sessionStorage), and never
 * when automation drives the browser (navigator.webdriver). Until
 * 2026-12-16 it posted on mount, and automated browsers that run page
 * scripts were counted as people.
 *
 * This repo has no jsdom, so the component is called as a plain function
 * with its effects run as declared, against a real EventTarget standing in
 * for the window. Fictional job ids throughout.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const cleanups = vi.hoisted(() => [] as Array<() => void>);

vi.mock('react', async (importOriginal) => {
    const actual = await importOriginal<typeof import('react')>();
    return {
        ...actual,
        useEffect: (effect: () => void | (() => void)) => {
            const cleanup = effect();
            if (typeof cleanup === 'function') cleanups.push(cleanup);
        },
    };
});
vi.mock('@/lib/analytics', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/analytics')>()),
    trackJobView: vi.fn(),
}));

import { JobViewTracker, startJobViewBeacon, type ViewBeaconEnv } from '@/components/analytics/ViewTrackers';

interface FakeBrowser {
    window: EventTarget & { sessionStorage: Pick<Storage, 'getItem' | 'setItem'> };
    document: { visibilityState: 'visible' | 'hidden' };
    navigator: { webdriver: boolean };
    fetch: ReturnType<typeof vi.fn>;
}

function fakeBrowser({ webdriver = false, visible = true } = {}): FakeBrowser {
    const stored = new Map<string, string>();
    const browser: FakeBrowser = {
        window: Object.assign(new EventTarget(), {
            sessionStorage: {
                getItem: (key: string) => stored.get(key) ?? null,
                setItem: (key: string, value: string) => void stored.set(key, value),
            },
        }),
        document: { visibilityState: visible ? 'visible' : 'hidden' },
        navigator: { webdriver },
        fetch: vi.fn().mockResolvedValue(new Response(null, { status: 200 })),
    };
    vi.stubGlobal('window', browser.window);
    vi.stubGlobal('document', browser.document);
    vi.stubGlobal('navigator', browser.navigator);
    vi.stubGlobal('fetch', browser.fetch);
    return browser;
}

const mount = (id: string) => JobViewTracker({ job: { id, title: 'Family Nurse Practitioner (Fictional)' } });
const unmountAll = () => cleanups.splice(0).forEach((cleanup) => cleanup());
const act = (browser: FakeBrowser, type: string) => browser.window.dispatchEvent(new Event(type));

function sentBodies(browser: FakeBrowser): unknown[] {
    return browser.fetch.mock.calls.map(([, init]) => JSON.parse((init as RequestInit).body as string));
}

beforeEach(() => {
    cleanups.length = 0;
});

afterEach(() => {
    unmountAll();
    vi.unstubAllGlobals();
});

describe('JobViewTracker', () => {
    it('sends no beacon when the page only loads', () => {
        const browser = fakeBrowser();
        mount('job-loads-only');
        act(browser, 'load');
        act(browser, 'mousemove');
        expect(browser.fetch).not.toHaveBeenCalled();
    });

    it('sends one beacon at the first interaction, with what showed a person', () => {
        const browser = fakeBrowser();
        mount('job-first-scroll');
        act(browser, 'scroll');
        act(browser, 'keydown');
        act(browser, 'pointerdown');

        expect(browser.fetch).toHaveBeenCalledTimes(1);
        const [url, init] = browser.fetch.mock.calls[0] as [string, RequestInit];
        expect(url).toBe('/api/jobs/job-first-scroll/track-view');
        expect(init).toMatchObject({ method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' } });
        expect(sentBodies(browser)).toEqual([{ human: true, via: 'scroll' }]);
    });

    it('sends nothing when automation drives the browser, and does not even listen', () => {
        const browser = fakeBrowser({ webdriver: true });
        const listen = vi.spyOn(browser.window, 'addEventListener');
        mount('job-webdriver');
        for (const type of ['scroll', 'wheel', 'pointerdown', 'touchstart', 'keydown']) act(browser, type);
        expect(browser.fetch).not.toHaveBeenCalled();
        expect(listen).not.toHaveBeenCalled();
    });

    it('waits while the page is not on screen, then counts the first interaction once it is', () => {
        const browser = fakeBrowser({ visible: false });
        mount('job-background-tab');
        act(browser, 'keydown');
        expect(browser.fetch).not.toHaveBeenCalled();

        browser.document.visibilityState = 'visible';
        act(browser, 'wheel');
        expect(sentBodies(browser)).toEqual([{ human: true, via: 'wheel' }]);
    });

    it('counts a job once per tab, across a second visit to the page', () => {
        const browser = fakeBrowser();
        mount('job-visited-twice');
        act(browser, 'touchstart');
        unmountAll();

        mount('job-visited-twice');
        act(browser, 'touchstart');
        expect(browser.fetch).toHaveBeenCalledTimes(1);
        expect(browser.window.sessionStorage.getItem('job-view-counted:job-visited-twice')).toBe('1');
    });

    it('counts each job of the tab on its own', () => {
        const browser = fakeBrowser();
        mount('job-a-of-two');
        act(browser, 'scroll');
        unmountAll();
        mount('job-b-of-two');
        act(browser, 'scroll');
        expect(browser.fetch.mock.calls.map(([url]) => url)).toEqual([
            '/api/jobs/job-a-of-two/track-view',
            '/api/jobs/job-b-of-two/track-view',
        ]);
    });

    it('stops listening when the page unmounts before any interaction', () => {
        const browser = fakeBrowser();
        mount('job-left-early');
        unmountAll();
        act(browser, 'pointerdown');
        expect(browser.fetch).not.toHaveBeenCalled();
    });
});

describe('startJobViewBeacon', () => {
    function env(overrides: Partial<ViewBeaconEnv> = {}) {
        const target = new EventTarget();
        const counted = new Set<string>();
        const send = vi.fn();
        const value: ViewBeaconEnv = {
            target,
            isVisible: () => true,
            isAutomated: () => false,
            counted: { has: (id) => counted.has(id), add: (id) => void counted.add(id) },
            send,
            ...overrides,
        };
        return { target, counted, send, value };
    }

    it('answers a cleanup that removes every listener it added', () => {
        const { target, value } = env();
        const add = vi.spyOn(target, 'addEventListener');
        const remove = vi.spyOn(target, 'removeEventListener');
        startJobViewBeacon('job-cleanup', value)();
        expect(add.mock.calls.map(([type]) => type)).toEqual(['scroll', 'wheel', 'pointerdown', 'touchstart', 'keydown']);
        expect(remove.mock.calls.map(([type, listener, options]) => [type, listener, options])).toEqual(
            add.mock.calls.map(([type, listener, options]) => [type, listener, options]),
        );
    });

    it('hears scroll on the window only, and the input events in the capture phase', () => {
        const { target, value } = env();
        const add = vi.spyOn(target, 'addEventListener');
        startJobViewBeacon('job-options', value);
        expect(Object.fromEntries(add.mock.calls.map(([type, , options]) => [type, options]))).toEqual({
            scroll: { capture: false, passive: true },
            wheel: { capture: true, passive: true },
            pointerdown: { capture: true, passive: true },
            touchstart: { capture: true, passive: true },
            keydown: { capture: true, passive: true },
        });
    });

    it('sends nothing once another view of the job was counted in this tab, and stops listening', () => {
        const { target, counted, send, value } = env();
        const remove = vi.spyOn(target, 'removeEventListener');
        startJobViewBeacon('job-counted-elsewhere', value);
        counted.add('job-counted-elsewhere');
        target.dispatchEvent(new Event('scroll'));
        expect(send).not.toHaveBeenCalled();
        expect(remove).toHaveBeenCalledTimes(5);
    });
});
