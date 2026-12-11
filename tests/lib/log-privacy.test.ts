/**
 * Error log privacy (2026-12-11): a production console line and a Sentry
 * event never carry an email address, a phone number, a protected trait, a
 * person's own text (resume, cover letter, answers) or the arguments of a
 * failed Prisma call, and an error prints as its type, code and a short
 * message, never its stack.
 *
 * @sentry/nextjs is replaced by a recorder: logger.error forwards to it, the
 * Sentry configs call its init, and the real SDK takes seconds to load.
 */
import { format } from 'node:util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@sentry/nextjs', () => ({
    init: vi.fn(),
    captureException: vi.fn(),
    captureMessage: vi.fn(),
    captureRequestError: vi.fn(),
}));

import * as Sentry from '@sentry/nextjs';
import {
    errorSummary,
    installConsoleScrub,
    providerErrorLabel,
    scrubLogValue,
    scrubSendableEvent,
} from '@/lib/log-scrub';
import { flushSentryForwards, logger } from '@/lib/logger';

const SCRUB_MARK = Symbol.for('log-scrub.console');
const PRINTING_METHODS = ['error', 'warn', 'log', 'info', 'debug', 'trace', 'dir'] as const;
/** The real console methods, put back after each test so a wrap on the global console ends with its test. */
const realConsole = Object.fromEntries(PRINTING_METHODS.map((method) => [method, console[method]]));

/** A failed Prisma update as Prisma 7 words it: the whole call, values included. */
function prismaValidationError(): Error {
    const error = new Error([
        '',
        'Invalid `prisma.candidateProfile.update()` invocation:',
        '',
        '{',
        '  data: {',
        '    resumeText: "Jane Applicant, FNP-BC, ten years at Acme Family Health",',
        '    email: "jane.applicant@acme.example.com",',
        '    yearsExperience: "ten"',
        '  }',
        '}',
        '',
        'Argument `yearsExperience`: Invalid value provided. Expected Int, provided String.',
    ].join('\n'));
    error.name = 'PrismaClientValidationError';
    return error;
}

function fakeConsole() {
    const error = vi.fn();
    const warn = vi.fn();
    const log = vi.fn();
    return { target: { error, warn, log } as unknown as Console, error, warn, log };
}

afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    Object.assign(console, realConsole);
    delete (console as unknown as Record<symbol, unknown>)[SCRUB_MARK];
});

describe('errorSummary', () => {
    it('names a failed Prisma call without its argument values', () => {
        const summary = errorSummary(prismaValidationError());

        expect(summary).toMatch(/^PrismaClientValidationError: Invalid `prisma\.candidateProfile\.update\(\)` invocation: \[call details removed\]/);
        expect(summary).toContain('Argument `yearsExperience`: Invalid value provided.');
        expect(summary).not.toMatch(/Jane|jane\.applicant|Acme Family Health/);
    });

    it('keeps a Prisma code beside the error type', () => {
        const error = Object.assign(
            new Error('\nInvalid `prisma.user.create()` invocation:\n\n\nUnique constraint failed on the fields: (`email`)'),
            { name: 'PrismaClientKnownRequestError', code: 'P2002' },
        );

        expect(errorSummary(error)).toBe(
            'PrismaClientKnownRequestError P2002: Invalid `prisma.user.create()` invocation: [call details removed] Unique constraint failed on the fields: (`email`)',
        );
    });

    it('masks addresses, joins lines and cuts a long message short', () => {
        const error = new TypeError(`Send to sam@acme.example.com failed\nretry later ${'x'.repeat(1000)}`);

        const summary = errorSummary(error);

        expect(summary.startsWith('TypeError: Send to [email] failed retry later')).toBe(true);
        expect(summary).not.toContain('\n');
        expect(summary.length).toBeLessThan(300);
    });

    it('prints a database error object by its code and message, never its details', () => {
        const postgrestError = {
            message: 'duplicate key value violates unique constraint "users_email_key"',
            details: 'Key (email)=(jane@acme.example.com) already exists.',
            hint: null,
            code: '23505',
        };

        expect(errorSummary(postgrestError)).toBe('Error 23505: duplicate key value violates unique constraint "users_email_key"');
    });

    it('prints a type that is not a plain identifier as Error', () => {
        const providerError = { name: 'pat@acme.example.com', message: 'Daily quota reached', statusCode: 429 };
        const thrown = Object.assign(new Error('timeout'), { name: 'Pat Doe <pat@acme.example.com>' });

        expect(errorSummary(providerError)).toBe('Error: Daily quota reached');
        expect(errorSummary(thrown)).toBe('Error: timeout');
    });

    it('masks phone numbers and leaves dates and bare numbers alone', () => {
        expect(errorSummary(new Error('Call to +15551234567 failed'))).toBe('Error: Call to [phone] failed');
        expect(scrubLogValue('Call (555) 123-4567 or 555.123.4567 on 2026-12-11, run 1765432109'))
            .toBe('Call [phone] or [phone] on 2026-12-11, run 1765432109');
    });

    it('never prints the cause', () => {
        const failure = Object.assign(new Error('Checkout failed'), { cause: new Error('declined for pat@acme.example.com') });

        expect(errorSummary(failure)).toBe('Error: Checkout failed');
    });

    it('drops the input a JSON.parse error quotes', () => {
        let parseError: unknown;
        try {
            JSON.parse('Jane Applicant, FNP-BC');
        } catch (error) {
            parseError = error;
        }

        expect(errorSummary(parseError)).not.toContain('Jane');
    });

    it('describes a thrown value that is not an error without printing it', () => {
        expect(errorSummary(null)).toBe('null');
        expect(errorSummary(429)).toBe('429');
        expect(errorSummary({ resumeText: 'Jane Applicant' })).toBe('non-error object');
    });
});

describe('scrubLogValue', () => {
    it('removes a person\'s own text, masks addresses and summarizes nested errors', () => {
        const scrubbed = scrubLogValue({
            jobId: 'job_9',
            email: 'pat@acme.example.com',
            resumeText: 'Pat Doe, FNP',
            answers: { race: 'declined' },
            cause: prismaValidationError(),
            detail: 'n'.repeat(5000),
        }) as Record<string, unknown>;

        expect(scrubbed.jobId).toBe('job_9');
        expect(scrubbed.email).toBe('[email]');
        expect(scrubbed.resumeText).toBe('[removed]');
        expect(scrubbed.answers).toBe('[removed]');
        expect(String(scrubbed.cause)).toMatch(/^PrismaClientValidationError: .*\[call details removed\]/);
        expect(String(scrubbed.detail).length).toBeLessThan(700);
        expect(JSON.stringify(scrubbed)).not.toMatch(/pat@|Pat Doe|Jane/);
    });

    it('removes personal values under any spelling of the key', () => {
        const scrubbed = scrubLogValue({
            eeoGender: 'Female',
            EEORace: 'declined',
            veteranStatus: 'protected veteran',
            parsedResume: 'Pat Doe',
            coverLetterText: 'Dear hiring manager',
            candidateName: 'Pat Doe',
            first_name: 'Pat',
            phoneNumber: '(555) 123-4567',
            notes: 'Call after 5',
            response: 'Pat Doe is a strong fit',
        }) as Record<string, unknown>;

        expect(Object.values(scrubbed)).toEqual(Array.from({ length: 10 }, () => '[removed]'));
    });

    it('keeps facts about a person\'s text and names that are not people', () => {
        const facts = {
            resumeId: 'res_1',
            answerCount: 3,
            contentType: 'application/json',
            responseStatus: 502,
            hasResume: true,
            resume: null,
            companyName: 'Acme Clinic',
            name: 'nightly ingest',
        };

        expect(scrubLogValue(facts)).toEqual(facts);
    });

    it('reads JSON text as the value it holds', () => {
        const body = JSON.stringify({
            jobId: 'job_9',
            email: 'pat@acme.example.com',
            resume: 'Pat Doe, FNP',
            eeo: { gender: 'Female' },
            answers: ['Yes'],
        });

        expect(JSON.parse(String(scrubLogValue(body)))).toEqual({
            jobId: 'job_9',
            email: '[email]',
            resume: '[removed]',
            eeo: '[removed]',
            answers: '[removed]',
        });
    });

    it('removes personal values quoted inside other text, cut off or not', () => {
        expect(scrubLogValue('Upstream 422: {"field":"resumeText","resumeText":"Pat Doe"} retry'))
            .toBe('Upstream 422: {"field":"resumeText","resumeText":"[removed]"} retry');
        expect(scrubLogValue("Rejected { coverLetter: 'Dear hiring manager', jobId: 'job_9' }"))
            .toBe("Rejected { coverLetter: '[removed]', jobId: 'job_9' }");
        expect(scrubLogValue('Body: {"jobId":"job_9","resume":"Pat Doe, ten years at'))
            .toBe('Body: {"jobId":"job_9","resume":"[removed]"');
    });

    it('stops at a bounded depth and length, and prints a buffer as its kind', () => {
        const deep = { a: { b: { c: { d: { e: 'too deep' } } } } };
        const scrubbed = scrubLogValue({ deep, list: Array.from({ length: 50 }, (_, i) => i), file: Buffer.from('resume bytes') });

        expect(JSON.stringify(scrubbed)).not.toContain('too deep');
        expect((scrubbed as { list: unknown[] }).list).toHaveLength(21);
        expect((scrubbed as { file: unknown }).file).toBe('[Buffer]');
    });

    it('prints maps and sets as their kind and ends a circular object', () => {
        const circular: Record<string, unknown> = { jobId: 'job_9' };
        circular.self = circular;

        const scrubbed = scrubLogValue({ circular, tags: new Set(['x']), byId: new Map([['x', 1]]) }) as Record<string, unknown>;

        expect(scrubbed.tags).toBe('[Set]');
        expect(scrubbed.byId).toBe('[Map]');
        expect(JSON.stringify(scrubbed)).toContain('"[object]"');
    });
});

describe('installConsoleScrub', () => {
    it('writes each error and warning argument scrubbed', () => {
        const { target, error, warn } = fakeConsole();
        installConsoleScrub(target);

        target.error('Profile save failed:', prismaValidationError(), { email: 'jane@acme.example.com' });
        target.warn('Lead skipped for pat@acme.example.com');

        expect(error).toHaveBeenCalledTimes(1);
        const [label, printed, context] = error.mock.calls[0];
        expect(label).toBe('Profile save failed:');
        expect(printed).toMatch(/^PrismaClientValidationError: .*\[call details removed\]/);
        expect(context).toEqual({ email: '[email]' });
        expect(warn).toHaveBeenCalledWith('Lead skipped for [email]');
    });

    it('scrubs the line Prisma prints through console.log', () => {
        const { target, log } = fakeConsole();
        installConsoleScrub(target);

        target.log('prisma:error', prismaValidationError().message);

        const [tag, printed] = log.mock.calls[0];
        expect(tag).toBe('prisma:error');
        expect(printed).toContain('[call details removed]');
        expect(printed).not.toMatch(/Jane|jane\.applicant|Acme Family Health/);
    });

    it('keeps a scrubbed error from taking the next argument as a format value', () => {
        const { target, error } = fakeConsole();
        installConsoleScrub(target);

        target.error(new Error('rate 100% for %s'), 'job_9');

        expect(format(...(error.mock.calls[0] as [unknown, ...unknown[]]))).toBe('Error: rate 100% for %s job_9');
    });

    it('wraps once when installed twice', () => {
        const { target, error } = fakeConsole();
        installConsoleScrub(target);
        installConsoleScrub(target);

        target.error('once');

        expect(error).toHaveBeenCalledTimes(1);
        expect(error).toHaveBeenCalledWith('once');
    });

    it('withholds a line it cannot scrub instead of printing it raw', () => {
        const { target, error } = fakeConsole();
        installConsoleScrub(target);
        const hostile = Object.defineProperty({}, 'secret', {
            enumerable: true,
            get() {
                throw new Error('no');
            },
        });

        target.error('jane@acme.example.com', hostile);

        expect(error).toHaveBeenCalledWith('[log line withheld: it could not be scrubbed]');
    });
});

describe('providerErrorLabel', () => {
    it('keeps the provider error type and code, never its message', () => {
        const body = JSON.stringify({
            error: {
                message: 'This model\'s maximum context length is exceeded. Your prompt began: "Jane Applicant, FNP-BC"',
                type: 'invalid_request_error',
                code: 'context_length_exceeded',
            },
        });

        expect(providerErrorLabel(body)).toBe('invalid_request_error context_length_exceeded');
        expect(providerErrorLabel('<html>Bad gateway</html>')).toBe('unreadable error body');
    });
});

describe('logger in production', () => {
    beforeEach(() => {
        vi.stubEnv('NODE_ENV', 'production');
        vi.stubEnv('SENTRY_DSN', '');
        vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');
    });

    it('writes a scrubbed line with the error summarized and no stack', () => {
        const write = vi.spyOn(console, 'error').mockImplementation(() => undefined);

        logger.error('Profile save failed for pat@acme.example.com', prismaValidationError(), {
            jobId: 'job_9',
            email: 'pat@acme.example.com',
            coverLetter: 'Dear hiring manager',
        });

        expect(write).toHaveBeenCalledTimes(1);
        const line = String(write.mock.calls[0][0]);
        expect(line).not.toMatch(/pat@|Dear hiring manager|Jane|stack|\n {4}at /);
        const parsed = JSON.parse(line) as {
            message: string;
            context: Record<string, unknown>;
            error: { message: string };
        };
        expect(parsed.message).toBe('Profile save failed for [email]');
        expect(parsed.context).toEqual({ jobId: 'job_9', email: '[email]', coverLetter: '[removed]' });
        expect(parsed.error.message).toMatch(/^PrismaClientValidationError: .*\[call details removed\]/);
    });

    it('keeps its JSON line whole through the console scrub', () => {
        const write = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        installConsoleScrub();
        const steps = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`step${i}`, 'ok '.repeat(30).trim()]));

        logger.error('Nightly ingest failed', new Error('timeout'), steps);

        const line = String(write.mock.calls[0][0]);
        expect(line.length).toBeGreaterThan(600);
        expect((JSON.parse(line) as { context: Record<string, unknown> }).context).toMatchObject(steps);
    });

    it('forwards the context to Sentry as a log line carries it', async () => {
        vi.stubEnv('SENTRY_DSN', 'https://public@o0.ingest.sentry.io/0');
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const capture = vi.mocked(Sentry.captureException);
        capture.mockClear();

        logger.error('Application save failed', new Error('timeout'), {
            jobId: 'job_9',
            email: 'pat@acme.example.com',
            coverLetter: 'Dear hiring manager',
        });
        await flushSentryForwards();

        expect(capture).toHaveBeenCalledTimes(1);
        const extra = (capture.mock.calls[0][1] as { extra: Record<string, unknown> }).extra;
        expect(extra).toMatchObject({ jobId: 'job_9', email: '[email]', coverLetter: '[removed]' });
    });
});

describe('Sentry events', () => {
    it('leave without addresses, phone numbers or a failed call\'s values', () => {
        const request: Record<string, unknown> = { url: '/api/profile' };
        request.self = request;
        const event = {
            message: 'Profile save failed for pat@acme.example.com',
            exception: { values: [{ type: 'PrismaClientValidationError', value: prismaValidationError().message }] },
            extra: { callback: 'call (555) 123-4567', jobId: 'job_9' },
            sdkProcessingMetadata: { request },
        };

        const sent = scrubSendableEvent(event);

        expect(sent.message).toBe('Profile save failed for [email]');
        expect(sent.exception.values[0].value).toContain('[call details removed]');
        expect(sent.extra).toEqual({ callback: 'call [phone]', jobId: 'job_9' });
        expect(JSON.stringify({ ...sent, sdkProcessingMetadata: undefined })).not.toMatch(/pat@|Jane|555/);
        expect(sent.sdkProcessingMetadata).toBe(event.sdkProcessingMetadata);
    });

    it('pass the server runtime\'s beforeSend scrubbed', async () => {
        const init = vi.mocked(Sentry.init);
        init.mockClear();

        await import('@/sentry.server.config');

        const options = init.mock.calls[0][0] as { beforeSend: (event: unknown) => unknown };
        const sent = options.beforeSend({ message: 'Lead skipped for pat@acme.example.com' }) as { message: string };
        expect(sent.message).toBe('Lead skipped for [email]');
    });
});

describe('instrumentation', () => {
    it('scrubs every console line in production', async () => {
        vi.stubEnv('NODE_ENV', 'production');
        const errorWrite = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const warnWrite = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const logWrite = vi.spyOn(console, 'log').mockImplementation(() => undefined);
        const { register } = await import('@/instrumentation');

        await register();
        console.error('Checkout failed:', new Error('card declined for jane@acme.example.com'));
        console.warn('Lead skipped for pat@acme.example.com');
        console.log('prisma:error', prismaValidationError().message);

        expect(errorWrite).toHaveBeenCalledWith('Checkout failed:', 'Error: card declined for [email]');
        expect(warnWrite).toHaveBeenCalledWith('Lead skipped for [email]');
        const prismaLine = logWrite.mock.calls.find(([tag]) => tag === 'prisma:error');
        expect(String(prismaLine?.[1])).toContain('[call details removed]');
        expect(String(prismaLine?.[1])).not.toContain('Jane');
    });

    it('scrubs the console in the edge runtime too', async () => {
        vi.stubEnv('NODE_ENV', 'production');
        vi.stubEnv('NEXT_RUNTIME', 'edge');
        const write = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const { register } = await import('@/instrumentation');

        await register();
        console.error('Alert failed for pat@acme.example.com');

        expect(write).toHaveBeenCalledWith('Alert failed for [email]');
    });
});
