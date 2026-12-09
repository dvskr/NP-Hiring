/**
 * scripts/_env-address-list.ts: the addresses a script takes at run time.
 * The repository is public, so a test inbox or an account to look up comes
 * from the environment, never from a script or a runbook.
 */
import { afterEach, describe, it, expect, vi } from 'vitest';
import { readAddressList } from '../../scripts/_env-address-list';

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('readAddressList', () => {
    it('reads a comma separated list, trimming spaces and skipping empty entries', () => {
        const result = readAddressList('PD_WAVE_TEST_TO', { PD_WAVE_TEST_TO: ' first@clinic.example, ,second@clinic.example ' });

        expect(result).toEqual({ ok: true, addresses: ['first@clinic.example', 'second@clinic.example'] });
    });

    it('stops with a message naming the variable when it is unset or blank', () => {
        for (const env of [{}, { PD_WAVE_TEST_TO: '' }, { PD_WAVE_TEST_TO: ' , ' }]) {
            const result = readAddressList('PD_WAVE_TEST_TO', env);

            expect(result.ok, JSON.stringify(env)).toBe(false);
            if (!result.ok) expect(result.message).toMatch(/^PD_WAVE_TEST_TO is not set\./);
        }
    });

    it('refuses an entry that is not an address, and does not echo the list', () => {
        const result = readAddressList('PD_WAVE_TEST_TO', { PD_WAVE_TEST_TO: "first@clinic.example,<the team's test inbox>" });

        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.message).toContain('1 entry that is not an email address');
            expect(result.message).not.toContain('first@clinic.example');
        }
    });

    it('reads the process environment by default', () => {
        vi.stubEnv('ADDRESS_LIST_FIXTURE', 'reader@clinic.example');

        expect(readAddressList('ADDRESS_LIST_FIXTURE')).toEqual({ ok: true, addresses: ['reader@clinic.example'] });
    });
});
