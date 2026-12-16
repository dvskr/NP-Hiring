/**
 * Whether an employer's post names the US state it is in.
 * Pure & client-safe: zero database/server imports so Client Components can safely import it.
 */

export const LOCATION_STATE_MESSAGE = 'Add the state after a comma, for example "Sarasota, FL"';

const US_STATE_CODES: ReadonlySet<string> = new Set([
  'AL','AK','AZ','AR','CA','CO','CT','DE','DC','FL','GA','HI','ID','IL','IN',
  'IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH',
  'NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT',
  'VT','VA','WA','WV','WI','WY',
]);

const US_STATE_NAMES = new RegExp(
  '\\b(?:' +
    [
      'alabama','alaska','arizona','arkansas','california','colorado','connecticut','delaware',
      'district of columbia','florida','georgia','hawaii','idaho','illinois','indiana','iowa',
      'kansas','kentucky','louisiana','maine','maryland','massachusetts','michigan','minnesota',
      'mississippi','missouri','montana','nebraska','nevada','new hampshire','new jersey',
      'new mexico','new york','north carolina','north dakota','ohio','oklahoma','oregon',
      'pennsylvania','rhode island','south carolina','south dakota','tennessee','texas','utah',
      'vermont','virginia','washington','west virginia','wisconsin','wyoming',
    ].join('|') +
    ')\\b',
  'i',
);

const TERRITORY_NAME = /\b(?:puerto rico|guam|virgin islands|american samoa|northern mariana islands)\b/i;
const COUNTRY_AT_END = /(?:,\s*|\s+)(?:usa?|u\.s\.(?:a\.)?|united states(?: of america)?)\s*$/i;
const TERRITORY_CODE_AFTER_COMMA = /,\s*(?:pr|gu|vi|usvi|as|mp)(?:\s+\d{5}(?:-\d{4})?)?\s*$/i;
const TERRITORY_CODE_LAST_WORD = /\s(?:PR|GU|VI|AS|MP)(?:\s+\d{5}(?:-\d{4})?)?\s*$/;

function namesTerritory(location: string): boolean {
  const place = location.replace(COUNTRY_AT_END, '');
  return TERRITORY_NAME.test(place)
    || TERRITORY_CODE_AFTER_COMMA.test(place)
    || TERRITORY_CODE_LAST_WORD.test(place);
}

function hasState(location: string): boolean {
  const place = location.replace(COUNTRY_AT_END, '').trim();
  if (US_STATE_NAMES.test(place)) return true;
  const afterComma = place.match(/,\s*([A-Za-z]{2})(?:\s+\d{5}(?:-\d{4})?)?\s*$/);
  if (afterComma && US_STATE_CODES.has(afterComma[1].toUpperCase())) return true;
  const lastWord = place.match(/(?:^|\s)([A-Z]{2})(?:\s+\d{5}(?:-\d{4})?)?\s*$/);
  if (lastWord && US_STATE_CODES.has(lastWord[1])) return true;
  return false;
}

/** Hybrid and in-person roles are placed by their state; a remote role is not. */
export function workModeNeedsState(mode: string | null | undefined): boolean {
  const key = (mode ?? '').toLowerCase().replace(/[^a-z]/g, '');
  return key === 'hybrid' || key === 'inperson' || key === 'onsite';
}

/** True when a location names a US state, DC or a territory, whatever the work mode. */
export function locationNamesState(location: string | null | undefined): boolean {
  const text = (location ?? '').trim();
  return text !== '' && (hasState(text) || namesTerritory(text));
}

/** True when a hybrid or in-person post's location names no US state or territory. */
export function locationLacksState(mode: string | null | undefined, location: string | null | undefined): boolean {
  const text = (location ?? '').trim();
  return workModeNeedsState(mode)
    && text !== ''
    && !hasState(text)
    && !namesTerritory(text);
}

export function hasLocationAndMode(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const { location, mode } = value as { location?: unknown; mode?: unknown };
  return typeof location === 'string' && typeof mode === 'string';
}
