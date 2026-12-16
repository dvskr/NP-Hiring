/**
 * Show phone number (components/employer/ShowPhoneButton.tsx), on the unlocked candidate profile and on an open
 * application.
 *
 *   - Before the press the page holds no number: one button, "Show phone number".
 *   - One press sends one POST for one job seeker; the answer becomes a tap-to-call link (tel: with the E.164 number,
 *     read as (212) 555-0123) labelled "Calls about jobs only", and focus moves to it.
 *   - The number is never in a title or aria-label, never stored and never sent to analytics.
 *   - A refusal says the server's own sentence; a limit or a failure keeps the button for another try.
 *   - Both pages key it by the candidate and draw it only where the server offered it.
 *
 * This repo's tests run without a DOM, so the component runs on a small hook runner defined below: it calls the
 * component as a function, keeps its hook state between draws and runs its effects as React does. All fixtures are
 * fictional (555-01XX numbers).
 */
import { Fragment, createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readCode } from '../helpers/source';

const runner = vi.hoisted(() => {
    type Deps = readonly unknown[] | undefined;
    type Cleanup = void | (() => void);
    interface EffectSlot {
        effect: true;
        ran: boolean;
        deps: Deps;
        cleanup?: () => void;
        pending?: { create: () => Cleanup; deps: Deps };
    }
    interface Instance {
        slots: unknown[];
        tree: unknown;
        draw: () => unknown;
    }

    let current: Instance | null = null;
    let cursor = 0;
    let ids = 0;

    const depsChanged = (prev: Deps, next: Deps): boolean =>
        prev === undefined || next === undefined || prev.length !== next.length || prev.some((v, i) => !Object.is(v, next[i]));

    function slot<T>(init: () => T): T {
        if (!current) throw new Error('a hook ran outside mount()');
        const i = cursor;
        cursor += 1;
        if (!(i in current.slots)) current.slots[i] = init();
        return current.slots[i] as T;
    }

    const stand = {
        useState<T>(initial: T | (() => T)) {
            const box = slot(() => {
                const b: { value: T; set: (next: T | ((prev: T) => T)) => void } = {
                    value: typeof initial === 'function' ? (initial as () => T)() : initial,
                    set: (next) => {
                        b.value = typeof next === 'function' ? (next as (prev: T) => T)(b.value) : next;
                    },
                };
                return b;
            });
            return [box.value, box.set] as const;
        },
        useRef<T>(initial: T) {
            return slot(() => ({ current: initial }));
        },
        useId() {
            return slot(() => `runner-id-${(ids += 1)}`);
        },
        useEffect(create: () => Cleanup, deps?: Deps) {
            const s = slot<EffectSlot>(() => ({ effect: true, ran: false, deps: undefined }));
            if (!s.ran || depsChanged(s.deps, deps)) s.pending = { create, deps };
        },
    };

    /** React's hooks: the stand-ins while mount() draws, React's own at any other time (renderToStaticMarkup). */
    function hooksFor(actual: Record<string, unknown>): Record<string, unknown> {
        return Object.fromEntries(Object.entries(stand).map(([name, fake]) => {
            const real = actual[name] as (...args: unknown[]) => unknown;
            const own = fake as (...args: unknown[]) => unknown;
            return [name, (...args: unknown[]) => (current ? own(...args) : real(...args))];
        }));
    }

    function draw(inst: Instance): void {
        current = inst;
        cursor = 0;
        try {
            inst.tree = inst.draw();
        } finally {
            current = null;
        }
    }

    /** Every changed effect's cleanup first, then every set-up, each in declaration order. */
    function runEffects(inst: Instance): void {
        const due = inst.slots.filter((s): s is EffectSlot =>
            typeof s === 'object' && s !== null && (s as EffectSlot).effect === true && (s as EffectSlot).pending !== undefined);
        for (const s of due) {
            s.cleanup?.();
            s.cleanup = undefined;
        }
        for (const s of due) {
            const { create, deps } = s.pending!;
            s.pending = undefined;
            s.deps = deps;
            s.ran = true;
            const result = create();
            s.cleanup = typeof result === 'function' ? result : undefined;
        }
    }

    /** Draws the component, lets the test attach refs (beforeEffects), then runs its effects. */
    function mount<P>(component: (props: P) => unknown, props: P, beforeEffects?: (tree: unknown) => void) {
        let latest = props;
        const inst: Instance = { slots: [], tree: null, draw: () => component(latest) };
        const cycle = () => {
            draw(inst);
            beforeEffects?.(inst.tree);
            runEffects(inst);
        };
        cycle();
        return {
            get tree(): unknown {
                return inst.tree;
            },
            /** Draw again (with new props, if given) and run the effects whose deps changed. */
            update(next?: P): void {
                if (next !== undefined) latest = next;
                cycle();
            },
        };
    }

    return { hooksFor, mount };
});

vi.mock('react', async (importOriginal) => {
    const actual = await importOriginal<typeof import('react')>();
    return { ...actual, ...runner.hooksFor(actual as unknown as Record<string, unknown>) };
});

import {
    CALLS_ABOUT_JOBS_ONLY,
    SHOW_PHONE,
    ShowPhoneButton,
    phoneRequestUrl,
    readShownPhone,
    refusalOf,
    type ShowPhoneButtonProps,
} from '@/components/employer/ShowPhoneButton';

const NUMBER = '+12125550123';
const DIGITS = /212\D{0,2}555\D?0123/;

// ── the element tree ──

interface Element {
    type: unknown;
    props: Record<string, unknown>;
}

const isElement = (x: unknown): x is Element => typeof x === 'object' && x !== null && 'type' in x && 'props' in x;

/** Every element in the tree; components (the icons) are not expanded. */
function elements(tree: unknown): Element[] {
    const out: Element[] = [];
    const visit = (x: unknown): void => {
        if (Array.isArray(x)) x.forEach(visit);
        else if (isElement(x)) {
            out.push(x);
            visit(x.props.children);
        }
    };
    visit(tree);
    return out;
}

const find = (tree: unknown, pred: (el: Element) => boolean): Element | undefined => elements(tree).find(pred);

function textOf(tree: unknown): string {
    if (Array.isArray(tree)) return tree.map(textOf).join('');
    if (typeof tree === 'string' || typeof tree === 'number') return String(tree);
    if (isElement(tree)) return textOf(tree.props.children);
    return '';
}

const buttonOf = (tree: unknown) => find(tree, (e) => e.type === 'button');
const linkOf = (tree: unknown) => find(tree, (e) => e.type === 'a');
const statusOf = (tree: unknown) => find(tree, (e) => e.props.role === 'status');
const html = (tree: unknown) => renderToStaticMarkup(createElement(Fragment, null, tree as ReactNode));

// ── the server ──

type Answer = { status: number; body: unknown } | 'network-failure';

function answerWith(answer: Answer) {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url: String(url), init });
        if (answer === 'network-failure') throw new TypeError('Failed to fetch');
        return { ok: answer.status >= 200 && answer.status < 300, status: answer.status, json: async () => answer.body };
    }));
    return calls;
}

/** Lets the press's awaits run, drawing again after each round. */
async function settle(view: { update: () => void }) {
    for (let i = 0; i < 3; i += 1) {
        for (let j = 0; j < 20; j += 1) await Promise.resolve();
        view.update();
    }
}

const mountButton = (props: ShowPhoneButtonProps, beforeEffects?: (tree: unknown) => void) =>
    runner.mount(ShowPhoneButton as (p: ShowPhoneButtonProps) => unknown, props, beforeEffects);

async function pressed(answer: Answer, candidateId = 'cand-fic-1') {
    const calls = answerWith(answer);
    const view = mountButton({ candidateId });
    const button = buttonOf(view.tree);
    if (!button) throw new Error('no Show phone number button');
    (button.props.onClick as () => void)();
    await settle(view);
    return { view, calls };
}

beforeEach(() => {
    vi.unstubAllGlobals();
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('before the press', () => {
    it('is one button that says what it does, with no number anywhere', () => {
        answerWith({ status: 200, body: { phone: NUMBER } });
        const view = mountButton({ candidateId: 'cand-fic-1' });

        expect(textOf(buttonOf(view.tree))).toContain(SHOW_PHONE);
        expect(buttonOf(view.tree)?.props.type).toBe('button');
        expect(html(view.tree)).not.toMatch(DIGITS);
        expect(vi.mocked(fetch)).not.toHaveBeenCalled();
    });

    it('keeps its status line in the page while empty, so a refusal is announced when it arrives', () => {
        const view = mountButton({ candidateId: 'cand-fic-1' });

        expect(statusOf(view.tree)).toBeDefined();
        expect(textOf(statusOf(view.tree))).toBe('');
        expect(html(view.tree)).toContain('role="status"');
    });
});

describe('one press', () => {
    it('sends one POST for this job seeker, with the id in the path and nothing else', async () => {
        const { calls } = await pressed({ status: 200, body: { phone: NUMBER } }, 'cand fic/1');

        expect(calls).toHaveLength(1);
        expect(calls[0].url).toBe('/api/employer/candidates/cand%20fic%2F1/phone');
        expect(calls[0].init).toEqual({ method: 'POST', cache: 'no-store', credentials: 'same-origin' });
    });

    it('is busy while the answer is on its way: it keeps its label, says so, and a second press sends nothing', async () => {
        let answer: (value: unknown) => void = () => undefined;
        const fetchMock = vi.fn(() => new Promise((resolve) => { answer = resolve; }));
        vi.stubGlobal('fetch', fetchMock);
        const view = mountButton({ candidateId: 'cand-fic-1' });

        (buttonOf(view.tree)!.props.onClick as () => void)();
        view.update();
        const busy = buttonOf(view.tree)!;
        expect(busy.props['aria-busy']).toBe(true);
        expect(textOf(busy)).toContain(SHOW_PHONE);

        (busy.props.onClick as () => void)();
        expect(fetchMock).toHaveBeenCalledTimes(1);

        answer({ ok: true, status: 200, json: async () => ({ phone: NUMBER }) });
        await settle(view);
        expect(linkOf(view.tree)?.props.href).toBe(`tel:${NUMBER}`);
    });

    it('becomes a tap-to-call link labelled "Calls about jobs only"', async () => {
        const { view } = await pressed({ status: 200, body: { phone: NUMBER } });
        const link = linkOf(view.tree);
        const note = find(view.tree, (e) => e.props.id === link?.props['aria-describedby']);

        expect(link?.props.href).toBe(`tel:${NUMBER}`);
        expect(textOf(link)).toBe('(212) 555-0123');
        expect(textOf(note)).toBe(CALLS_ABOUT_JOBS_ONLY);
        expect(buttonOf(view.tree)).toBeUndefined();
    });

    it('keeps the number out of every title and aria-label, and names the link by its own text', async () => {
        const { view } = await pressed({ status: 200, body: { phone: NUMBER } });

        for (const el of elements(view.tree)) {
            expect(String(el.props.title ?? '')).not.toMatch(DIGITS);
            expect(String(el.props['aria-label'] ?? '')).not.toMatch(DIGITS);
        }
        expect(html(view.tree)).not.toMatch(/(title|aria-label)="[^"]*212/);
        expect(html(view.tree)).toMatch(/<a [^>]*href="tel:\+12125550123"[^>]*>.*\(212\) 555-0123<\/a>/);
    });

    it('moves focus to the link it shows', async () => {
        const focus = vi.fn();
        const calls = answerWith({ status: 200, body: { phone: NUMBER } });
        const view = mountButton({ candidateId: 'cand-fic-1' }, (tree) => {
            const ref = linkOf(tree)?.props.ref as { current: unknown } | undefined;
            if (ref) ref.current = { focus };
        });

        (buttonOf(view.tree)!.props.onClick as () => void)();
        await settle(view);

        expect(calls).toHaveLength(1);
        expect(focus).toHaveBeenCalledTimes(1);
    });
});

describe('moving to another job seeker', () => {
    it('never carries a shown number over, even where the same button is drawn for the next person', async () => {
        const calls = answerWith({ status: 200, body: { phone: NUMBER } });
        const view = mountButton({ candidateId: 'cand-fic-1' });
        (buttonOf(view.tree)!.props.onClick as () => void)();
        await settle(view);
        expect(linkOf(view.tree)).toBeDefined();

        view.update({ candidateId: 'cand-fic-2' });

        expect(linkOf(view.tree)).toBeUndefined();
        expect(html(view.tree)).not.toMatch(DIGITS);
        expect(textOf(buttonOf(view.tree))).toContain(SHOW_PHONE);
        expect(calls).toHaveLength(1);
    });

    it('is keyed by the candidate on both pages, and drawn only where the server offered it', () => {
        const profile = readCode('components/employer/CandidateProfileClient.tsx');
        expect(profile.match(/<ShowPhoneButton\b/g)).toHaveLength(1);
        expect(profile).toMatch(/\{candidate\.canShowPhone && \(\s*<ShowPhoneButton key=\{candidate\.id\} candidateId=\{candidate\.id\}/);
        // In the unlocked contact card, beside the email and LinkedIn; never on the locked card.
        const contactCard = profile.slice(profile.indexOf('{candidate.hasFullAccess ? ('), profile.indexOf('Unlock Full Candidate Access'));
        expect(contactCard).toContain('<ShowPhoneButton');
        expect(contactCard).toContain('mailto:');

        const applicants = readCode('components/employer/ApplicantsTab.tsx');
        expect(applicants.match(/<ShowPhoneButton\b/g)).toHaveLength(1);
        expect(applicants).toMatch(/const offersPhone = app\.candidate\.canShowPhone === true && app\.status !== 'withdrawn';/);
        expect(applicants).toMatch(/\{offersPhone && \(\s*<ShowPhoneButton key=\{app\.candidate\.id\} candidateId=\{app\.candidate\.id\}/);
    });
});

describe('a refusal', () => {
    it("says the server's own sentence, and offers no second try when the number is not shared", async () => {
        const sentence = 'This candidate has not shared a phone number for calls.';
        const { view } = await pressed({ status: 404, body: { error: sentence, code: 'NOT_SHARED' } });

        expect(textOf(statusOf(view.tree))).toBe(sentence);
        expect(linkOf(view.tree)).toBeUndefined();
        expect(buttonOf(view.tree)).toBeUndefined();
    });

    it.each([
        ['the per-minute limit', { status: 429, body: { error: 'Too many phone numbers at once. Please wait a moment and try again.', code: 'RATE_LIMITED' } }],
        ['a server failure', { status: 500, body: { error: 'Internal server error' } }],
        ['no connection', 'network-failure' as const],
    ])('after %s, keeps the button for another try', async (_label, answer) => {
        const { view } = await pressed(answer as Answer);

        expect(buttonOf(view.tree)).toBeDefined();
        expect(textOf(statusOf(view.tree)).length).toBeGreaterThan(0);
        expect(textOf(view.tree)).not.toContain('Internal server error');
    });

    it('never shows an answer that is not a US number', async () => {
        const { view } = await pressed({ status: 200, body: { phone: '+44 20 7946 0158' } });

        expect(linkOf(view.tree)).toBeUndefined();
        expect(html(view.tree)).not.toContain('7946');
        expect(buttonOf(view.tree)).toBeDefined();
    });
});

describe('the look', () => {
    it('wears the look of the buttons the page sets it among, and keeps that box once the number shows', async () => {
        answerWith({ status: 200, body: { phone: NUMBER } });
        const look = { className: 'cp-action-btn', style: { padding: '10px 20px', borderRadius: '12px', color: '#2A4A5A' }, iconSize: 15 };
        const view = mountButton({ candidateId: 'cand-fic-1', look });

        const button = buttonOf(view.tree)!;
        expect(button.props.className).toBe('cp-action-btn');
        expect(button.props.style).toMatchObject(look.style);

        (button.props.onClick as () => void)();
        await settle(view);
        const link = linkOf(view.tree)!;
        expect(link.props.className).toBe('cp-action-btn');
        expect(link.props.style).toMatchObject({ padding: '10px 20px', borderRadius: '12px', background: '#FCE7F3' });
    });
});

describe('the helpers', () => {
    it('read only a US E.164 number from the answer', () => {
        expect(readShownPhone({ phone: NUMBER })).toBe(NUMBER);
        expect(readShownPhone({ phone: '2125550123' })).toBeNull();
        expect(readShownPhone({ phone: '(212) 555-0123' })).toBeNull();
        expect(readShownPhone({ phone: 12125550123 })).toBeNull();
        expect(readShownPhone(null)).toBeNull();
    });

    it('address one job seeker by id', () => {
        expect(phoneRequestUrl('abc')).toBe('/api/employer/candidates/abc/phone');
    });

    it('allow another try only after a limit or a failure', () => {
        expect(refusalOf(429, { error: 'Wait.' })).toEqual({ text: 'Wait.', retry: true });
        expect(refusalOf(503, null).retry).toBe(true);
        expect(refusalOf(500, { error: 'Internal server error' }).text).not.toContain('Internal');
        expect(refusalOf(404, { error: 'Not shared.' })).toEqual({ text: 'Not shared.', retry: false });
        expect(refusalOf(403, {}).retry).toBe(false);
        expect(refusalOf(403, { error: '  ' }).text.length).toBeGreaterThan(0);
    });
});

describe('the number is kept nowhere and sent nowhere', () => {
    it('the component neither stores it nor reports it to analytics, and names nothing with a title or aria-label', () => {
        const src = readCode('components/employer/ShowPhoneButton.tsx');

        expect(src).not.toMatch(/localStorage|sessionStorage|document\.cookie|sendBeacon|gtag|dataLayer|fbq|track[A-Z]\w*\(|analytics|console\./);
        expect(src).not.toMatch(/\btitle=/);
        expect(src).not.toMatch(/aria-label=/);
        expect(src).not.toMatch(/router\.|history\.|location\.|searchParams/);
    });
});
