/**
 * License states typed or pasted as a list (employer journey W1): "TX, FL,
 * Arizona" gives TX, FL and AZ. A remote role's states used to be picked one at
 * a time from a 51-item list. Codes and names in any case, separated by commas,
 * semicolons, new lines or "and"; codes alone may also be separated by spaces.
 * What cannot be read is named back, never guessed.
 *
 * licenseStatesText says the picked states back in words, for Review.
 */
import { CANONICAL_STATE_CODES, STATE_CODE_TO_NAME, toStateCode } from '@/lib/us-states';

export interface StateList {
  /** USPS codes, each once, in the order given. */
  codes: string[];
  /** The pieces that name no state, as typed. */
  unknown: string[];
}

const SEPARATORS = /[,;\n\r/&]+|\s+and\s+/i;

/** One piece of the list as codes: a code or a name, or codes separated by spaces. Null when it names no state. */
function piecesCodes(piece: string): string[] | null {
  const plain = piece.replace(/\./g, '').trim();
  const whole = toStateCode(plain);
  if (whole) return [whole];
  const words = plain.split(/\s+/);
  if (words.length < 2 || !words.every((word) => word.length === 2)) return null;
  const codes = words.map((word) => toStateCode(word));
  return codes.every((code): code is string => code !== null) ? codes : null;
}

export function parseStateList(text: string): StateList {
  const codes: string[] = [];
  const unknown: string[] = [];
  for (const raw of text.split(SEPARATORS)) {
    const piece = raw.trim();
    if (!piece) continue;
    const found = piecesCodes(piece);
    if (!found) {
      unknown.push(piece);
      continue;
    }
    for (const code of found) {
      if (!codes.includes(code)) codes.push(code);
    }
  }
  return { codes, unknown };
}

/** What the field says about the words it could not read, or '' when there are none. */
export function unknownStatesMessage(unknown: readonly string[]): string {
  return unknown.length > 0 ? `We did not recognise: ${unknown.join(', ')}.` : '';
}

/** Up to this many states are named in full; a longer list is counted and given as codes. */
const STATES_NAMED_IN_FULL = 6;

/** "Texas", "Texas and Florida", "Texas, Florida and Arizona". */
function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/**
 * The license states of a remote role in words, for Review: "Texas, Florida
 * and Arizona", "8 states: TX, FL, ...", "All 50 states and DC" (the form's own
 * words for every state), or "Not given". Only real states count, each once.
 * `mustReside` adds that the clinician must also live in one of them, which is
 * no limit when every state is accepted and is then left unsaid.
 */
export function licenseStatesText(codes: readonly unknown[] | null | undefined, mustReside = false): string {
  const known: string[] = [];
  for (const raw of codes ?? []) {
    const code = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
    if (STATE_CODE_TO_NAME[code] && !known.includes(code)) known.push(code);
  }
  if (known.length === 0) return 'Not given';
  if (CANONICAL_STATE_CODES.every((code) => known.includes(code))) return 'All 50 states and DC';
  const list = known.length <= STATES_NAMED_IN_FULL
    ? joinNames(known.map((code) => STATE_CODE_TO_NAME[code]))
    : `${known.length} states: ${known.join(', ')}`;
  if (!mustReside) return list;
  return `${list}. The clinician must live ${known.length === 1 ? 'there' : 'in one of them'}.`;
}
