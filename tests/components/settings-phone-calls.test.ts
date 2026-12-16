/**
 * "Let employers call me about jobs" in Settings: the switch (components/settings/PhoneCallFields.tsx)
 * drawn under the phone and email of app/settings/page.tsx's Personal Info, and saved by its Save
 * Changes with the rest of the profile.
 *
 *   - The phone field is the existing optional Phone field, in its place; a stored E.164 number reads
 *     (212) 555-0123, anything else as it was typed.
 *   - The switch is the job seeker's own, off until they turn it on; no other account is shown it.
 *   - With the switch on and no valid US number, the row says so before the save does.
 *   - Save Changes sends the switch beside the phone, so the server can tell a number changed with the
 *     switch from one changed without it (lib/candidate-phone/consent.ts), and a refused save shows the
 *     server's own sentence.
 *   - It is the page's other switches' ToggleRow (role="switch", aria-checked, named by its label);
 *     Open to offers and Profile visible to employers stay label only.
 *
 * This repo has no DOM: a component is rendered to markup, and a press is the onChange or onClick prop
 * of the element it returns. The page itself cannot be rendered (it loads the profile first), so its
 * wiring is read from its source. All fixtures are fictional (555-01XX).
 */
import { createElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { readCode } from '../helpers/source';
import {
    CALLS_NEED_US_NUMBER,
    CALLS_SWITCH_DETAIL,
    CALLS_SWITCH_LABEL,
    PhoneCallSwitch,
    saveRefusalSentence,
    type PhoneCallSwitchProps,
} from '@/components/settings/PhoneCallFields';
import ToggleRow, { type ToggleRowProps } from '@/components/settings/ToggleRow';
import { formatUsPhone } from '@/lib/candidate-phone/normalize';
import { PHONE_CALL_REFUSALS } from '@/lib/candidate-phone/consent';

type AnyProps = Record<string, unknown> & { children?: ReactNode };

/** Every element of a returned tree, depth first. */
function elementsIn(node: ReactNode, out: ReactElement<AnyProps>[] = []): ReactElement<AnyProps>[] {
    if (Array.isArray(node)) {
        for (const child of node) elementsIn(child, out);
    } else if (isValidElement<AnyProps>(node)) {
        out.push(node);
        elementsIn(node.props.children, out);
    }
    return out;
}

function props(over: Partial<PhoneCallSwitchProps> = {}): PhoneCallSwitchProps {
    return { accountRole: 'job_seeker', phone: null, checked: false, onChange: vi.fn(), ...over };
}

const markupOf = (over: Partial<PhoneCallSwitchProps> = {}): string =>
    renderToStaticMarkup(createElement(PhoneCallSwitch, props(over)));

/** The ToggleRow the switch returns, unrendered, with the props the page's state gives it. */
function toggleOf(switchProps: PhoneCallSwitchProps): ReactElement<ToggleRowProps> | undefined {
    const found = elementsIn(PhoneCallSwitch(switchProps)).find((element) => element.type === ToggleRow);
    return found as ReactElement<ToggleRowProps> | undefined;
}

/** What ToggleRow returns, taken inside a render so its hooks run there. */
function toggleTree(toggleProps: ToggleRowProps): ReactNode {
    let tree: ReactNode = null;
    function Capture() {
        tree = ToggleRow(toggleProps);
        return tree;
    }
    renderToStaticMarkup(createElement(Capture));
    return tree;
}

/** The value of one attribute on the first tag that has it. */
function attr(markup: string, name: string): string | undefined {
    return new RegExp(`\\s${name}="([^"]*)"`).exec(markup)?.[1];
}

const page = readCode('app/settings/page.tsx');

/** The phone <input>, from its opening to its end. */
function phoneInput(): string {
    const at = page.indexOf('id="settings-phone"');
    expect(at, 'the phone input has its id').toBeGreaterThan(-1);
    return page.slice(page.lastIndexOf('<input', at), page.indexOf('/>', at) + 2);
}

describe('the phone field', () => {
    it('is the existing optional Phone field: a tel input, its label tied to it, with the server\'s limit', () => {
        const input = phoneInput();
        expect(input).toContain('type="tel"');
        expect(input).toContain('maxLength={PHONE_MAX_LENGTH}');
        expect(page).toMatch(/const PHONE_MAX_LENGTH = 20\b/);
        expect(page).toMatch(/<label htmlFor="settings-phone"[^>]*>Phone <span[^>]*>\(optional\)<\/span><\/label>/);
    });

    it('reads a stored E.164 number as (212) 555-0123, and anything else as it was typed', () => {
        expect(phoneInput()).toContain("value={formatUsPhone(profile.phone ?? '')}");
        expect(formatUsPhone('+12125550123')).toBe('(212) 555-0123');
        expect(formatUsPhone('555-0142')).toBe('555-0142');
        expect(formatUsPhone('')).toBe('');
    });

    it('shows a whole US number as its example, and passes what is typed to the form, unsaved', () => {
        const input = phoneInput();
        expect(input).toContain('placeholder="(555) 555-0100"');
        expect(page).not.toContain('555-1234');
        // Typing marks the phone as changed here, so Save Changes sends it with the switch.
        expect(input).toContain('onChange={(e) => { phonePairEdited.current = true; updateProfile({ phone: e.target.value }) }}');
    });
});

describe('the switch', () => {
    it('is named "Let employers call me about jobs" and says who can call, about what, and what never happens', () => {
        expect(CALLS_SWITCH_LABEL).toBe('Let employers call me about jobs');
        expect(CALLS_SWITCH_DETAIL).toBe(
            'Off until you turn it on. Only an employer who unlocked your profile or got your application can see your number, '
            + 'with one tap, to call you about jobs. We never text your number or use it for marketing. Turn this off or remove '
            + 'the number at any time.',
        );
        expect(CALLS_NEED_US_NUMBER).toBe('Calls need a US phone number with its area code.');
        // No long dash in the copy (en dash, em dash).
        for (const words of [CALLS_SWITCH_LABEL, CALLS_SWITCH_DETAIL, CALLS_NEED_US_NUMBER]) expect(words).not.toMatch(/[–—]/);

        const toggle = toggleOf(props());
        expect(toggle?.props.label).toBe(CALLS_SWITCH_LABEL);
        expect(toggle?.props.description).toBe(CALLS_SWITCH_DETAIL);
    });

    it('is a switch named by its label and described by what it does', () => {
        const markup = markupOf();
        expect(markup).toContain('role="switch"');
        const labelledBy = attr(markup, 'aria-labelledby');
        const describedBy = attr(markup, 'aria-describedby');
        expect(labelledBy).toBeTruthy();
        expect(describedBy).toBeTruthy();
        expect(markup).toMatch(new RegExp(`id="${labelledBy}"[^>]*>${CALLS_SWITCH_LABEL}<`));
        expect(markup).toMatch(new RegExp(`id="${describedBy}"[^>]*>${CALLS_SWITCH_DETAIL.replace(/[.]/g, '\\.')}<`));
    });

    it('is off for a profile that never turned it on, and on once it is', () => {
        expect(attr(markupOf(), 'aria-checked')).toBe('false');
        expect(attr(markupOf({ checked: undefined }), 'aria-checked')).toBe('false');
        expect(attr(markupOf({ phone: '+12125550123', checked: true }), 'aria-checked')).toBe('true');
        expect(toggleOf(props({ checked: undefined }))?.props.checked).toBe(false);
    });

    it('passes the change to the form, unsaved', () => {
        const onChange = vi.fn();
        toggleOf(props({ phone: '+12125550123', onChange }))?.props.onChange(true);
        expect(onChange).toHaveBeenCalledWith(true);
    });

    it('says a US number is needed while it is on without one, and only then, in a status line that stays in the page', () => {
        const needs = (over: Partial<PhoneCallSwitchProps>) => markupOf(over).includes(CALLS_NEED_US_NUMBER);
        expect(needs({ phone: '555-0142', checked: true })).toBe(true);
        expect(needs({ phone: null, checked: true })).toBe(true);
        expect(needs({ phone: '', checked: true })).toBe(true);
        // A +1 number of another country is not a US number.
        expect(needs({ phone: '(416) 555-0142', checked: true })).toBe(true);
        expect(needs({ phone: '(212) 555-0123', checked: true })).toBe(false);
        expect(needs({ phone: '+12125550123', checked: true })).toBe(false);
        expect(needs({ phone: '555-0142', checked: false })).toBe(false);

        expect(markupOf({ phone: '555-0142', checked: true })).toMatch(new RegExp(`<div role="status"><p[^>]*>${CALLS_NEED_US_NUMBER.replace(/[.]/g, '\\.')}</p></div>`));
        expect(markupOf({ phone: '555-0142', checked: false })).toContain('<div role="status"></div>');
    });

    it('is never drawn for an employer or an admin: the server lets only a job seeker turn it on', () => {
        expect(PhoneCallSwitch(props({ accountRole: 'employer' }))).toBeNull();
        expect(PhoneCallSwitch(props({ accountRole: 'admin' }))).toBeNull();
        expect(markupOf({ accountRole: 'employer', checked: true })).toBe('');
    });
});

describe('ToggleRow, the page\'s one switch', () => {
    it('turns the setting the other way on a press', () => {
        for (const checked of [false, true]) {
            const onChange = vi.fn();
            const button = elementsIn(toggleTree({ label: 'Open to offers', icon: null, checked, onChange }))
                .find((element) => element.type === 'button');
            (button?.props.onClick as () => void)();
            expect(onChange).toHaveBeenCalledWith(!checked);
        }
    });

    it('stays label only without a description, and is still a named switch', () => {
        const markup = renderToStaticMarkup(createElement(ToggleRow, {
            label: 'Profile visible to employers', icon: null, checked: true, onChange: vi.fn(),
        }));
        expect(markup).toContain('role="switch"');
        expect(attr(markup, 'aria-checked')).toBe('true');
        expect(markup).not.toContain('aria-describedby');
        expect(markup).not.toContain('<p');
        expect(markup).toMatch(new RegExp(`id="${attr(markup, 'aria-labelledby')}"[^>]*>Profile visible to employers<`));
    });

    it('is the one the page draws for Open to offers and Profile visible to employers, both still label only', () => {
        expect(page).toContain("import ToggleRow from '@/components/settings/ToggleRow'");
        expect(page).not.toMatch(/function ToggleRow\b/);
        for (const label of ['Open to offers', 'Profile visible to employers']) {
            const at = page.indexOf(`label="${label}"`);
            expect(at, label).toBeGreaterThan(-1);
            const row = page.slice(page.lastIndexOf('<ToggleRow', at), page.indexOf('/>', at));
            expect(row, label).not.toContain('description=');
        }
    });
});

describe('the Personal Info card and Save Changes', () => {
    it('draws the switch under the phone and email, from the form\'s own state', () => {
        const at = page.indexOf('<PhoneCallSwitch');
        expect(at).toBeGreaterThan(page.indexOf('id="settings-phone"'));
        expect(at).toBeGreaterThan(page.indexOf('type="email"'));
        expect(at).toBeLessThan(page.indexOf('placeholder="Your company name"'));
        const drawn = page.slice(at, page.indexOf('/>', at));
        expect(drawn).toContain('accountRole={profile.role}');
        expect(drawn).toContain('phone={profile.phone}');
        expect(drawn).toContain('checked={profile.phoneCallConsent}');
        expect(drawn).toContain('onChange={(v) => { phonePairEdited.current = true; updateProfile({ phoneCallConsent: v }) }}');
    });

    it('sends the switch beside the phone, as a yes or no', () => {
        expect(page).toMatch(/\{ phone: profile\.phone, phoneCallConsent: profile\.phoneCallConsent === true \}/);
    });

    it('sends the pair only when the phone or the switch was changed on the page, so a tab left open writes no old yes back', () => {
        // Clear profile in one tab, then Save Changes in another tab still showing the switch on, used to write the old
        // number and the old yes back. Now an untouched pair is left out, and the server leaves both alone.
        expect(page).toContain('const phonePairEdited = useRef(false)');
        expect(page).toMatch(
            /\.\.\.\(phonePairEdited\.current\s*\?\s*\{ phone: profile\.phone, phoneCallConsent: profile\.phoneCallConsent === true \}\s*:\s*\{\}\),/,
        );
        // Only the two inputs mark the pair as changed, and a save that went through clears the mark.
        expect(page.match(/phonePairEdited\.current = true/g)).toHaveLength(2);
        expect(page).toContain("onChange={(e) => { phonePairEdited.current = true; updateProfile({ phone: e.target.value }) }}");
        expect(page).toMatch(/setProfile\(updated\)\s*phonePairEdited\.current = false/);
        // Nowhere else is the phone or the switch put in a save.
        expect(page.match(/phone: profile\.phone/g)).toHaveLength(1);
        expect(page.match(/phoneCallConsent: profile\.phoneCallConsent/g)).toHaveLength(1);
    });

    it('shows the sentence of a refused save, and its own message for any other failure', () => {
        expect(page).toMatch(
            /if \(!res\.ok\) \{\s*showMsg\('error', \(await saveRefusalSentence\(res\)\) \?\? SAVE_FAILED\)\s*return\s*\}/,
        );
        expect(page).toContain("const SAVE_FAILED = 'Failed to update profile. Please try again.'");
    });
});

describe('saveRefusalSentence', () => {
    const answer = (status: number, body: unknown): Response =>
        new Response(typeof body === 'string' ? body : JSON.stringify(body), {
            status,
            headers: { 'Content-Type': 'application/json' },
        });

    it('gives the sentence of a refused save, 400 or 403, as the server words it', async () => {
        const needsUs = PHONE_CALL_REFUSALS.PHONE_CALLS_NEED_US_NUMBER;
        const seekersOnly = PHONE_CALL_REFUSALS.PHONE_CALLS_JOB_SEEKERS_ONLY;
        expect(await saveRefusalSentence(answer(400, { error: needsUs, code: 'PHONE_CALLS_NEED_US_NUMBER' }))).toBe(needsUs);
        expect(await saveRefusalSentence(answer(403, { error: seekersOnly, code: 'PHONE_CALLS_JOB_SEEKERS_ONLY' }))).toBe(seekersOnly);
    });

    it('gives nothing for any other answer, or one without a sentence, so the page keeps its own message', async () => {
        expect(await saveRefusalSentence(answer(500, { error: 'Internal server error' }))).toBeNull();
        expect(await saveRefusalSentence(answer(401, { error: 'Unauthorized' }))).toBeNull();
        expect(await saveRefusalSentence(answer(400, 'not json'))).toBeNull();
        expect(await saveRefusalSentence(answer(400, { error: '' }))).toBeNull();
        expect(await saveRefusalSentence(answer(403, { error: 42 }))).toBeNull();
        expect(await saveRefusalSentence(answer(400, null))).toBeNull();
    });
});
