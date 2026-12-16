/**
 * A job seeker's phone number never reaches a log line or an error report (lib/log-scrub.ts).
 *
 *   - maskSendableText masks the E.164 form the call feature stores and the US forms people type;
 *   - scrubLogValue removes the value under any phone key (phone, phoneNumber, revealedPhone) and keeps a
 *     yes or no beside it (phoneCallConsent), and an error's summary masks a number in its message;
 *   - the logger prints neither form in production, and neither does a console wrapped the way
 *     instrumentation.ts wraps the server's in production (installConsoleScrub);
 *   - the server, edge and browser Sentry configurations pass every event through scrubSendableEvent,
 *     which masks the number wherever it sits in the event: checked by running each configuration's own
 *     beforeSend and beforeSendTransaction.
 *
 * @sentry/nextjs is replaced by a recorder: the configurations call its init when they load, and the real
 * SDK takes seconds to load. All fixtures are fictional (555-01XX).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Event } from '@sentry/nextjs';

const sentry = vi.hoisted(() => ({ init: vi.fn() }));
vi.mock('@sentry/nextjs', () => ({
    init: sentry.init,
    captureException: vi.fn(),
    captureMessage: vi.fn(),
    captureRequestError: vi.fn(),
    captureRouterTransitionStart: vi.fn(),
}));

import { errorSummary, installConsoleScrub, maskSendableText, scrubLogValue } from '@/lib/log-scrub';
import { logger } from '@/lib/logger';
import { normalizeUsPhone } from '@/lib/candidate-phone/normalize';

/** The number as the call feature stores it, and as Settings and the employer's link show it. */
const STORED = normalizeUsPhone('(212) 555-0123') as string;
const SHOWN = '(212) 555-0123';
/** The ten digits in any spelling. */
const DIGITS = /212\D{0,2}555\D?0123/;

afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

function fakeConsole() {
    const error = vi.fn();
    const warn = vi.fn();
    const log = vi.fn();
    return { target: { error, warn, log } as unknown as Console, error, warn, log };
}

describe('log lines', () => {
    it('mask the E.164 number the call feature stores', () => {
        expect(STORED).toBe('+12125550123');
        expect(maskSendableText(`shown ${STORED} to an employer`)).toBe('shown [phone] to an employer');
    });

    it.each([[SHOWN], ['212-555-0123'], ['212.555.0123'], ['1 212 555 0123'], ['+1 212 555 0123'], ['+1 (212) 555-0123']])(
        'mask a US number typed as %s',
        (typed) => {
            expect(maskSendableText(`number: ${typed}`)).not.toMatch(DIGITS);
        },
    );

    it('remove the value under any phone key, and keep a yes or no beside it', () => {
        const scrubbed = scrubLogValue({
            phone: STORED,
            phoneNumber: SHOWN,
            revealedPhone: STORED,
            phoneCallConsent: true,
            candidateId: 'sb-cand-fic-1',
        }) as Record<string, unknown>;
        expect(scrubbed.phone).toBe('[removed]');
        expect(scrubbed.phoneNumber).toBe('[removed]');
        expect(scrubbed.revealedPhone).toBe('[removed]');
        expect(scrubbed.phoneCallConsent).toBe(true);
        expect(scrubbed.candidateId).toBe('sb-cand-fic-1');
        expect(JSON.stringify(scrubbed)).not.toMatch(DIGITS);
    });

    it('mask a number inside a JSON line and an error message', () => {
        expect(JSON.stringify(scrubLogValue(JSON.stringify({ to: STORED })))).not.toMatch(DIGITS);
        expect(errorSummary(new Error(`write failed for ${STORED}`))).not.toMatch(DIGITS);
        expect(errorSummary(new Error(`write failed for ${SHOWN}`))).not.toMatch(DIGITS);
    });
});

describe('the logger in production', () => {
    beforeEach(() => {
        vi.stubEnv('NODE_ENV', 'production');
        vi.stubEnv('LOG_LEVEL', '');
        vi.stubEnv('SENTRY_DSN', '');
        vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');
    });

    it('prints neither form of the number from the message, the context or the error', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);

        logger.error(`Show phone number failed for ${STORED}`, new Error(`insert failed: ${SHOWN}`), {
            candidateId: 'sb-cand-fic-1',
            phone: STORED,
            note: `call ${SHOWN} about the job`,
        });
        logger.warn(`Calls refused for ${SHOWN}`, { revealedPhone: STORED, phoneCallConsent: true });
        logger.info(`Number shown: ${STORED}`, { to: SHOWN });

        const lines = [...error.mock.calls, ...warn.mock.calls, ...log.mock.calls].map((call) => String(call[0]));
        expect(lines).toHaveLength(3);
        for (const line of lines) expect(line).not.toMatch(DIGITS);
        // What the line is for stays: which job seeker, and whether calls are on.
        expect(lines[0]).toContain('sb-cand-fic-1');
        expect(lines[1]).toContain('"phoneCallConsent":true');
    });
});

describe('the console scrub', () => {
    it('prints neither form of the number, whatever a line passes', () => {
        const { target, error, warn, log } = fakeConsole();
        installConsoleScrub(target);

        target.error('Reveal failed:', new Error(`no row for ${STORED}`));
        target.warn(`Calls on for ${SHOWN}`, { phone: STORED, phoneCallConsent: true });
        target.log('prisma:query', JSON.stringify({ data: { phone: STORED, note: `call ${SHOWN}` } }));

        const printed = JSON.stringify([...error.mock.calls, ...warn.mock.calls, ...log.mock.calls]);
        expect(error).toHaveBeenCalledTimes(1);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(log).toHaveBeenCalledTimes(1);
        expect(printed).not.toMatch(DIGITS);
        expect(printed).toContain('"phoneCallConsent":true');
    });
});

describe('error reports (Sentry)', () => {
    beforeEach(() => {
        sentry.init.mockClear();
        vi.resetModules();
    });

    function event(): Event {
        return {
            message: `reveal failed for ${STORED}`,
            exception: { values: [{ type: 'Error', value: `write failed for ${STORED}` }] },
            extra: { phone: STORED, note: `call ${SHOWN} about the job` },
            breadcrumbs: [
                { category: 'console', message: `shown ${SHOWN}` },
                {
                    category: 'fetch',
                    data: { url: '/api/employer/candidates/sb-cand-fic-1/phone', body: `{"phone":"${STORED}"}` },
                },
            ],
        };
    }

    it.each([
        ['server', '@/sentry.server.config'],
        ['edge', '@/sentry.edge.config'],
        ['browser', '@/instrumentation-client'],
    ])('the %s configuration masks the number everywhere in an event', async (_runtime, path) => {
        await import(path);
        expect(sentry.init).toHaveBeenCalledTimes(1);
        const options = sentry.init.mock.calls[0][0] as {
            beforeSend: (e: Event) => Event | null;
            beforeSendTransaction: (e: Event) => Event | null;
        };
        for (const send of [options.beforeSend, options.beforeSendTransaction]) {
            const sent = send(event());
            expect(sent).not.toBeNull();
            expect(JSON.stringify(sent)).not.toMatch(DIGITS);
            // The rest of the event stays: which job seeker's reveal failed.
            expect(JSON.stringify(sent)).toContain('/api/employer/candidates/sb-cand-fic-1/phone');
        }
    });
});
