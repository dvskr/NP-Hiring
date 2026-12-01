import { describe, expect, it } from 'vitest';
import type { Prisma } from '@prisma/client';
import { DEFAULT_FILTERS } from '@/types/filters';
import { MAX_LOCATION_LENGTH, buildWhereClause, locationClause, parseFiltersFromParams } from '@/lib/filters';

/**
 * The forms people type into the location box (2026-12-01). "Austin TX" with no
 * comma, "Remote, Texas" and "Washington DC" matched nothing: the box looked
 * for a state, a state code or a city of that whole name.
 */
const REMOTE = locationClause('Remote');

describe('the location box reads the forms people type', () => {
  it('"Austin TX" is the city with its state, beside the whole text', () => {
    expect(locationClause('Austin TX')).toEqual({
      OR: [
        {
          city: { equals: 'Austin', mode: 'insensitive' },
          OR: [
            { state: { equals: 'TX', mode: 'insensitive' } },
            { stateCode: { equals: 'TX', mode: 'insensitive' } },
          ],
        },
        {
          OR: [
            { state: { equals: 'Austin TX', mode: 'insensitive' } },
            { stateCode: { equals: 'Austin TX', mode: 'insensitive' } },
            { city: { equals: 'Austin TX', mode: 'insensitive' } },
          ],
        },
      ],
    });
  });

  it('"Charlotte North Carolina" and "Austin, Texas" resolve the state', () => {
    const spoken = JSON.stringify(locationClause('Charlotte North Carolina'));
    expect(spoken).toContain('"city":{"equals":"Charlotte"');
    expect(spoken).toContain('"stateCode":{"equals":"NC"');
    expect(JSON.stringify(locationClause('Austin, Texas'))).toContain('"stateCode":{"equals":"TX"');
  });

  it('does not split a state or a city of two words', () => {
    expect(JSON.stringify(locationClause('West Virginia'))).not.toContain('"equals":"West"');
    expect(JSON.stringify(locationClause('Kansas City'))).not.toContain('"equals":"Kansas"');
    expect(locationClause('Austin')).toEqual({
      OR: [
        { state: { equals: 'Austin', mode: 'insensitive' } },
        { stateCode: { equals: 'Austin', mode: 'insensitive' } },
        { city: { equals: 'Austin', mode: 'insensitive' } },
      ],
    });
  });

  it('"Remote" with a country is the remote flag alone, with a place it is both', () => {
    for (const box of ['Remote, US', 'Remote USA', 'Remote (US)', 'Remote - United States', 'remote,']) {
      expect(locationClause(box), box).toEqual(REMOTE);
    }
    const clause = locationClause('Remote, Texas') as Prisma.JobWhereInput;
    expect(clause.AND).toEqual([REMOTE, locationClause('Texas')]);
  });

  it('"Washington DC" finds the District by its code', () => {
    const clause = locationClause('Washington DC') as Prisma.JobWhereInput;
    expect(clause.OR).toContainEqual({ stateCode: { equals: 'DC', mode: 'insensitive' } });
  });

  it('a long text is cut, from the address or from a request', () => {
    const hostile = `remote${' ,'.repeat(4000)}x`;
    expect(() => locationClause(hostile)).not.toThrow();
    expect(() => buildWhereClause({ ...DEFAULT_FILTERS, location: hostile })).not.toThrow();
    expect(parseFiltersFromParams(new URLSearchParams(`location=${'x'.repeat(5000)}`)).location).toHaveLength(MAX_LOCATION_LENGTH);
  });
});
