import { describe, it, expect } from 'vitest';
import { renewedExpiresAt } from '@/lib/ingestion-service';

/**
 * An undated posting (JazzHR, most Ashby boards) is stamped with the time it
 * was first seen and a 30-day expiry. Before this rule no renewal moved that
 * expiry, so a posting its board still listed came down at day 30. A revive
 * now moves it on, never past 60 days from the stored posting date. A dated
 * posting keeps its single clock.
 */

const NOW = Date.parse('2026-12-13T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const at = (days: number) => new Date(NOW + days * DAY);

describe('renewedExpiresAt', () => {
    it('moves an undated posting on to 30 days from now', () => {
        // First seen 25 days ago, so stored expiry is in 5 days; fresh copy says now + 30.
        const next = renewedExpiresAt(at(5), at(-25), at(30));
        expect(next?.getTime()).toBe(at(30).getTime());
    });

    it('never goes past 60 days from the stored posting date', () => {
        const next = renewedExpiresAt(at(5), at(-45), at(30));
        expect(next?.getTime()).toBe(at(15).getTime());
    });

    it('leaves a dated posting alone (fresh expiry equals the stored one)', () => {
        expect(renewedExpiresAt(at(40), at(-20), at(40))).toBeNull();
    });

    it('never moves an expiry earlier', () => {
        expect(renewedExpiresAt(at(20), at(-10), at(10))).toBeNull();
    });

    it('does nothing without a stored posting date or a usable fresh expiry', () => {
        expect(renewedExpiresAt(at(5), null, at(30))).toBeNull();
        expect(renewedExpiresAt(at(5), at(-25), undefined)).toBeNull();
        expect(renewedExpiresAt(at(5), at(-25), new Date(Number.NaN))).toBeNull();
        expect(renewedExpiresAt(at(5), at(-25), '2026-12-30')).toBeNull();
    });

    it('a stored job with no expiry gets one', () => {
        expect(renewedExpiresAt(null, at(-25), at(30))?.getTime()).toBe(at(30).getTime());
    });
});
