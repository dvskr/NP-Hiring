/**
 * An address at a personal mailbox provider.
 *
 * The repository is public, so a team member's personal inbox written into a
 * script, a runbook or the app is published with it. A test that guards
 * against such an address matches this pattern; it never quotes the address
 * it keeps out.
 */
export const PERSONAL_MAILBOX =
    /[A-Za-z0-9._%+-]+@(?:gmail|googlemail|yahoo|ymail|rocketmail|outlook|hotmail|live|msn|icloud|me|mac|aol|proton|protonmail|pm|gmx|yandex|fastmail|hey|tutanota|comcast|att|verizon|sbcglobal|cox|charter|earthlink|duck)\.(?:com|net|me|co\.uk|co\.in|ca|de|fr)\b/i;

/** An address shortened to its first two letters, for a failure message in a public log. */
export function maskAddress(address: string): string {
    const at = address.indexOf('@');
    return at === -1 ? '***' : `${address.slice(0, Math.min(2, at))}***${address.slice(at)}`;
}
