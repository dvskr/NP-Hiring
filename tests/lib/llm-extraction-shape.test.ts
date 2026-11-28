/**
 * The model's answer is made what LLMExtractResult says it is before a
 * writer sees it (lib/llm-extraction-shape.ts, the same check the reference
 * board has run since 2026-11-12).
 *
 * Seen in this board's production log on 2026-11-28: a Workday posting whose
 * description names two patient groups came back from the model as
 * ["Adults", "Children"]. The answer was cast to the result type without a
 * check, the ingest copied the list into the population column, and the
 * database client refused the whole insert, so the posting was not stored.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const create = vi.fn();
vi.mock('openai', () => ({
    default: class {
        chat = { completions: { create: (...args: unknown[]) => create(...args) } };
    },
}));

import { conformExtraction, joinedLabels, MAX_BENEFITS, MAX_FIELD_CHARS } from '@/lib/llm-extraction-shape';
import { extractWithLLM } from '@/lib/llm-enrichment';

async function extract(fields: unknown) {
    create.mockResolvedValueOnce({
        choices: [{ message: { content: JSON.stringify(fields) } }],
        usage: { prompt_tokens: 10, completion_tokens: 5 },
    });
    const { result } = await extractWithLLM('A long description of a nurse practitioner role.', 'Nurse Practitioner', 'Acme Health', 'Austin, TX');
    return result;
}

const previousKey = process.env.OPENAI_API_KEY;
beforeEach(() => {
    create.mockReset();
    process.env.OPENAI_API_KEY = 'test-key';
});
afterEach(() => {
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousKey;
});

describe('joinedLabels: the text stored for one value or several', () => {
    it.each([
        [['Adults', 'Children'], 'Adults, Children'],
        [['Adults', 'Geriatric'], 'Adults, Geriatric'],
        [['Dual Diagnosis'], 'Dual Diagnosis'],
        [['Skilled Nursing', 'Post-Acute Care', 'Telehealth'], 'Skilled Nursing, Post-Acute Care, Telehealth'],
        ['  Inpatient and Outpatient ', 'Inpatient and Outpatient'],
    ])('%j is stored as %j', (answered, stored) => {
        expect(joinedLabels(answered)).toBe(stored);
    });

    it('names a value once, whatever its capitals, and skips what is not text', () => {
        expect(joinedLabels(['Adults', 'adults', '', '  ', 7, null, { name: 'Veterans' }, 'Geriatric'])).toBe('Adults, Geriatric');
    });

    it.each([[[]], [['', ' ']], [[1, 2]], [42], [{ a: 1 }], [null], [undefined], [true], ['']])('has nothing to store for %j', (answered) => {
        expect(joinedLabels(answered)).toBeUndefined();
    });

    it('keeps the whole values that fit when a list would run longer than a field may be', () => {
        const many = Array.from({ length: 40 }, (_, i) => 'Setting number ' + i);
        const stored = joinedLabels(many) as string;
        expect(stored.startsWith('Setting number 0, Setting number 1')).toBe(true);
        expect(stored.length).toBeLessThanOrEqual(MAX_FIELD_CHARS);
        for (const part of stored.split(', ')) expect(many).toContain(part);
    });
});

describe('conformExtraction: setting and population may be several', () => {
    it('a list becomes one text in each', () => {
        expect(conformExtraction({ clinical_setting: ['Outpatient', 'Inpatient'], patient_population: ['Adults', 'Children'] }))
            .toEqual({ clinical_setting: 'Outpatient, Inpatient', patient_population: 'Adults, Children' });
    });

    it('a text stays a text', () => {
        expect(conformExtraction({ clinical_setting: 'Community Health', patient_population: ' Adults ' }))
            .toEqual({ clinical_setting: 'Community Health', patient_population: 'Adults' });
    });

    it.each([[[]], [[1, 2]], [42], [{ a: 1 }], [null]])('drops %j: there is no text in it', (answered) => {
        expect(conformExtraction({ clinical_setting: answered, patient_population: answered })).toEqual({});
    });
});

describe('conformExtraction: a field that holds one value', () => {
    const ONE_VALUE = ['salary_period', 'job_type', 'work_mode', 'city', 'state', 'experience_level'] as const;

    it.each(ONE_VALUE)('%s keeps a text, and a list of exactly one text', (field) => {
        expect(conformExtraction({ [field]: ' Remote ' })).toEqual({ [field]: 'Remote' });
        expect(conformExtraction({ [field]: ['Remote'] })).toEqual({ [field]: 'Remote' });
    });

    it.each(ONE_VALUE)('%s is dropped when the answer holds several values: picking one would be a guess', (field) => {
        expect(conformExtraction({ [field]: ['Remote', 'Hybrid'] })).toEqual({});
    });

    it.each(ONE_VALUE)('%s is dropped when it is not text', (field) => {
        for (const answered of [5, true, null, {}, [], [5], '', '   ']) {
            expect(conformExtraction({ [field]: answered })).toEqual({});
        }
    });

    it('drops a text too long to be a city', () => {
        expect(conformExtraction({ city: 'x'.repeat(MAX_FIELD_CHARS + 1), state: 'Texas' })).toEqual({ state: 'Texas' });
    });
});

describe('conformExtraction: numbers and benefits', () => {
    it('keeps salary numbers, and reads a number written as text or as a list of one', () => {
        expect(conformExtraction({ salary_min: 140000, salary_max: '165,000' })).toEqual({ salary_min: 140000, salary_max: 165000 });
        expect(conformExtraction({ salary_min: '$150000' })).toEqual({ salary_min: 150000 });
        expect(conformExtraction({ salary_min: [150000], salary_max: ['165000.50'] })).toEqual({ salary_min: 150000, salary_max: 165000.5 });
    });

    it.each([['150k'], ['about 150000'], [''], ['0x10'], ['1e5'], ['-150000'], [[150000, 165000]], [[[150000]]], [{}], [Number.NaN], [Number.POSITIVE_INFINITY], [true]])(
        'drops a salary of %j',
        (answered) => {
            expect(conformExtraction({ salary_min: answered, salary_max: answered })).toEqual({});
        },
    );

    it.each([
        [{ salary_min: 150000, salary_max: 'negotiable' }],
        [{ salary_min: 150000, salary_max: 'up to 200k' }],
        [{ salary_min: 'competitive', salary_max: 165000 }],
        [{ salary_min: 150000, salary_max: '' }],
    ])('drops the whole pair of %j: a figure that is there and cannot be read is not a lone minimum', (salary) => {
        expect(conformExtraction({ ...salary, salary_period: 'year', city: 'Austin' })).toEqual({ city: 'Austin' });
    });

    it('takes a figure that is not stated (null or absent) as not stated', () => {
        expect(conformExtraction({ salary_min: 150000, salary_max: null, salary_period: 'year' }))
            .toEqual({ salary_min: 150000, salary_period: 'year' });
        expect(conformExtraction({ salary_min: null, salary_max: null })).toEqual({});
    });

    it('keeps the texts of a benefits list, each once, and makes one text a list of one', () => {
        expect(conformExtraction({ benefits: ['401k', ' PTO ', '401K', 3, null, ''] })).toEqual({ benefits: ['401k', 'PTO'] });
        expect(conformExtraction({ benefits: 'Health Insurance' })).toEqual({ benefits: ['Health Insurance'] });
    });

    it('keeps no more benefits than a posting is given', () => {
        const many = Array.from({ length: MAX_BENEFITS + 15 }, (_, i) => 'Benefit ' + i);
        expect(conformExtraction({ benefits: many }).benefits).toEqual(many.slice(0, MAX_BENEFITS));
    });

    it.each([[[]], [[1, 2]], [5], [{}], [null]])('drops benefits of %j', (answered) => {
        expect(conformExtraction({ benefits: answered })).toEqual({});
    });
});

describe('conformExtraction: a text is one line the database can hold', () => {
    it('makes a control character or a run of space one space', () => {
        expect(conformExtraction({
            city: 'Jersey\nCity',
            state: 'New\u0000Jersey',
            clinical_setting: ['Community\t Health', 'Tele\u0000\u0000health'],
            benefits: ['Health\r\nInsurance'],
        })).toEqual({
            city: 'Jersey City',
            state: 'New Jersey',
            clinical_setting: 'Community Health, Tele health',
            benefits: ['Health Insurance'],
        });
    });

    it('leaves no NUL in anything it hands on: the database refuses a text that has one', () => {
        const handed = conformExtraction({
            salary_period: 'ye\u0000ar',
            job_type: '\u0000Full-Time',
            work_mode: 'Remote\u0000',
            city: 'A\u0000B',
            state: 'T\u0000X',
            experience_level: 'Mid\u0000 Level',
            clinical_setting: ['Out\u0000patient'],
            patient_population: 'Adu\u0000lts',
            benefits: ['4\u000001k'],
        });
        expect(Object.keys(handed)).toHaveLength(9);
        expect(JSON.stringify(handed)).not.toContain('\\u0000');
    });

    it('drops a text that is only control characters', () => {
        expect(conformExtraction({ city: '\u0000\u0001\n', state: 'Texas' })).toEqual({ state: 'Texas' });
    });
});

describe('conformExtraction: the answer as a whole', () => {
    it.each([[null], [undefined], ['Remote'], [5], [['Remote']], [true]])('an answer of %j is no object, so nothing was found', (answered) => {
        expect(conformExtraction(answered)).toEqual({});
    });

    it('passes on nothing it does not know', () => {
        expect(conformExtraction({ city: 'Austin', confidence: 0.9, notes: ['x'] })).toEqual({ city: 'Austin' });
    });

    it('leaves a sound answer as it was', () => {
        const answer = {
            salary_min: 140000,
            salary_max: 165000,
            salary_period: 'year',
            job_type: 'Full-Time',
            work_mode: 'Remote',
            city: 'Austin',
            state: 'Texas',
            experience_level: 'Mid Level',
            clinical_setting: 'Outpatient',
            patient_population: 'Adults',
            benefits: ['Health Insurance', '401k'],
        };
        expect(conformExtraction(answer)).toEqual(answer);
    });
});


describe('extractWithLLM hands the writers what the result type says', () => {
    it('gives a text for a setting and a population the model answered as lists', async () => {
        const result = await extract({
            work_mode: 'In-Person',
            clinical_setting: ['Outpatient', 'Inpatient'],
            patient_population: ['Adults', 'Children'],
            benefits: ['CME Allowance'],
        });
        expect(result).toEqual({
            work_mode: 'In-Person',
            clinical_setting: 'Outpatient, Inpatient',
            patient_population: 'Adults, Children',
            benefits: ['CME Allowance'],
        });
    });

    it('gives every text field as text, so a writer can trim it or look it up', async () => {
        const result = await extract({
            job_type: ['Full-Time'],
            work_mode: ['Remote', 'Hybrid'],
            city: 7,
            state: ['Texas'],
            experience_level: { level: 'Senior' },
            clinical_setting: ['Telehealth'],
            patient_population: ['Adults', 'Geriatric'],
        });
        expect(result).toEqual({
            job_type: 'Full-Time',
            state: 'Texas',
            clinical_setting: 'Telehealth',
            patient_population: 'Adults, Geriatric',
        });
        for (const value of Object.values(result ?? {})) expect(typeof value).toBe('string');
    });

    it('drops a salary pair when one figure was words, so no lone minimum is published', async () => {
        expect(await extract({ salary_min: 150000, salary_max: 'negotiable', salary_period: 'year', city: 'Austin' })).toEqual({ city: 'Austin' });
    });

    it('answers "nothing found" when nothing usable is left', async () => {
        expect(await extract({ work_mode: ['Remote', 'Hybrid'], city: 12 })).toBeNull();
        expect(await extract({ confidence: 'high' })).toBeNull();
    });
});
