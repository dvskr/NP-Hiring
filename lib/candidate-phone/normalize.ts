/**
 * A job seeker's phone number as the call feature keeps it (2026-12-16): one US number, stored as
 * E.164 ("+12125550123"), shown to a person as "(212) 555-0123".
 *
 * The owner's rule: normalize to US E.164 on save, and show an employer only a valid US number. So a
 * number is accepted here only when it is a whole North American number that is in the US:
 *   - ten digits, or eleven with a leading 1; a number written with a + must be +1;
 *   - only digits, spaces, dots, hyphens and parentheses besides that leading +, so an extension
 *     ("x45", "ext. 45", "#45"), letters ("1-800-FLOWERS") or a tel: link are refused;
 *   - an area code and an exchange that can exist: neither starts with 0 or 1, neither is a service
 *     code (211 to 911), and no area code has 9 in the middle (kept back by the numbering plan);
 *   - not a 900 number, which charges whoever calls it;
 *   - not one of the other countries that share +1 (Canada, Bermuda and the Caribbean, listed
 *     below): calling some of them costs the caller international rates. US territories (Puerto
 *     Rico, Guam, the US Virgin Islands, the Northern Mariana Islands, American Samoa) are the US
 *     and are kept.
 *
 * Pure and dependency free: the settings field, the employer's button and the server all import it.
 * Nothing here logs. Copy this file as it is to another board; keep the list current (a code that is
 * missing only lets that number through as a US one).
 */

/** The longest input read at all: a formatted US number with a +1 is 17 characters. */
const MAX_INPUT_LENGTH = 40;

/** What a written US number may hold besides its digits: one leading +, spaces, dots, hyphens, parentheses. */
const WRITTEN_US_NUMBER = /^\+?[\d\s().-]+$/;

/** Area code: 2 to 9, then 0 to 8 (a 9 in the middle is kept back for expansion), then any digit. */
const AREA_CODE = /^[2-9][0-8]\d$/;
/** Exchange: 2 to 9, then any two digits. */
const EXCHANGE = /^[2-9]\d\d$/;
/** 211 to 911: dialed as service codes, never an area code or an exchange. */
const SERVICE_CODE = /^[2-9]11$/;
/** Premium rate: the caller pays per minute. */
const PREMIUM_AREA_CODES: ReadonlySet<string> = new Set(['900']);

/**
 * Area codes of the other countries that share +1, as of 2026-12-16. Calling the Caribbean ones
 * from the US costs international rates (the "one ring" scams use them).
 */
const NON_US_AREA_CODES: ReadonlySet<string> = new Set([
    // Canada
    '204', '226', '236', '249', '250', '257', '263', '289', '306', '343', '354', '365', '367', '368', '382',
    '403', '416', '418', '428', '431', '437', '438', '450', '468', '474', '506', '514', '519', '548', '579',
    '581', '584', '587', '600', '604', '613', '639', '647', '672', '683', '705', '709', '742', '753', '778',
    '780', '782', '807', '819', '825', '867', '873', '879', '902', '905', '942',
    // Bermuda and the Caribbean
    '242', '246', '264', '268', '284', '345', '441', '473', '649', '658', '664', '721', '758', '767', '784',
    '809', '829', '849', '868', '869', '876',
]);

/** The ten digits of a written US number, or null when it is not written as one. */
function tenDigitsOf(raw: string): string | null {
    if (raw.length === 0 || raw.length > MAX_INPUT_LENGTH || !WRITTEN_US_NUMBER.test(raw)) return null;
    const digits = raw.replace(/\D/g, '');
    if (raw.startsWith('+')) return digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : null;
    if (digits.length === 11 && digits.startsWith('1')) return digits.slice(1);
    return digits.length === 10 ? digits : null;
}

/** Whether ten digits can be a US number someone answers. */
function isUsNumber(ten: string): boolean {
    const area = ten.slice(0, 3);
    const exchange = ten.slice(3, 6);
    return AREA_CODE.test(area)
        && !SERVICE_CODE.test(area)
        && !PREMIUM_AREA_CODES.has(area)
        && !NON_US_AREA_CODES.has(area)
        && EXCHANGE.test(exchange)
        && !SERVICE_CODE.test(exchange);
}

/** A US phone number as E.164 (+1 and ten digits), or null when the input is not a valid US number. */
export function normalizeUsPhone(input: string | null | undefined): string | null {
    if (typeof input !== 'string') return null;
    const ten = tenDigitsOf(input.trim());
    return ten !== null && isUsNumber(ten) ? `+1${ten}` : null;
}

const US_E164 = /^\+1(\d{3})(\d{3})(\d{4})$/;

/** "+12125550123" as "(212) 555-0123"; anything that is not a US E.164 number comes back unchanged. */
export function formatUsPhone(value: string): string {
    const parts = US_E164.exec(value);
    return parts ? `(${parts[1]}) ${parts[2]}-${parts[3]}` : value;
}

/**
 * The stored number as an application form is given it (the autofill extension's profile): a US
 * number in the national form forms expect, anything else as it was stored.
 */
export function phoneForForms(stored: string | null | undefined): string | null {
    return typeof stored === 'string' ? formatUsPhone(stored) : null;
}
