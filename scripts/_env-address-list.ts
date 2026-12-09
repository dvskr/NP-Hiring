/**
 * Email addresses a script takes at run time from one environment variable,
 * comma separated.
 *
 * The repository is public, so an address written into a script or a runbook
 * is published with it. A script that needs a team inbox (a test recipient)
 * or a list of accounts to look up reads them from the environment instead,
 * for example from .env.local, which is never committed.
 */

export type AddressListResult =
  | { readonly ok: true; readonly addresses: readonly string[] }
  | { readonly ok: false; readonly message: string };

/** One address: a local part, an @ and a dotted domain, with no spaces or commas. */
const ADDRESS = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;

export function readAddressList(
  name: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
): AddressListResult {
  const entries = (env[name] ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);

  if (entries.length === 0) {
    return {
      ok: false,
      message: `${name} is not set. Set it to the addresses to use, comma separated (for example in .env.local, which is never committed).`,
    };
  }

  const invalid = entries.filter((entry) => !ADDRESS.test(entry)).length;
  if (invalid > 0) {
    return {
      ok: false,
      message: `${name} has ${invalid} ${invalid === 1 ? 'entry that is' : 'entries that are'} not an email address. Use plain addresses, comma separated.`,
    };
  }

  return { ok: true, addresses: entries };
}
