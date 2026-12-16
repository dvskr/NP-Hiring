import { lookup as dnsLookup, type LookupAddress, type LookupOptions } from 'node:dns';
import type { IncomingMessage } from 'node:http';
import { Agent, request } from 'node:https';
import { isIP } from 'node:net';
import { brand } from '@/config/brand';
import { isPublicAddress } from './public-address';

export const SAFE_FETCH_TIMEOUT_MS = 5_000;
export const SAFE_FETCH_MAX_BYTES = 64 * 1024;
export const NON_PUBLIC_ADDRESS = 'ERR_NON_PUBLIC_ADDRESS';

const USER_AGENT = `${brand.name.replace(/\s+/g, '-')}-OAuth/1.0 (+${brand.baseUrl}/ai-assistants)`;
const JSON_MEDIA_TYPE = /^application\/(?:[a-z0-9!#$&^_.+-]+\+)?json\s*(?:;|$)/i;
const DNS_FAILURES: ReadonlySet<string> = new Set(['ENOTFOUND', 'EAI_AGAIN', 'ENODATA', 'EAI_FAIL']);

export type SafeFetchFailure =
  | 'blocked_address'
  | 'dns'
  | 'timeout'
  | 'network'
  | 'status'
  | 'content_type'
  | 'too_large'
  | 'invalid_json';

export type SafeFetchResult =
  | { ok: true; json: Record<string, unknown>; cacheControl: string | null }
  | { ok: false; reason: SafeFetchFailure };

type LookupCallback = (error: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void;

export function publicOnlyLookup(hostname: string, options: LookupOptions, callback: LookupCallback): void {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) {
      callback(error, '');
      return;
    }
    if (addresses.length === 0 || addresses.some((entry) => !isPublicAddress(entry.address))) {
      const refused: NodeJS.ErrnoException = new Error(`${hostname} resolves to an address that is not public`);
      refused.code = NON_PUBLIC_ADDRESS;
      callback(refused, '');
      return;
    }
    if (options.all) callback(null, addresses);
    else callback(null, addresses[0].address, addresses[0].family);
  });
}

function isFetchableUrl(url: URL): boolean {
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '') return false;
  return isIP(url.hostname.replace(/^\[(.*)\]$/, '$1')) === 0;
}

function reasonFor(error: NodeJS.ErrnoException): SafeFetchFailure {
  if (error.code === NON_PUBLIC_ADDRESS) return 'blocked_address';
  if (error.code && DNS_FAILURES.has(error.code)) return 'dns';
  return 'network';
}

export function fetchPublicJson(url: URL): Promise<SafeFetchResult> {
  if (!isFetchableUrl(url)) return Promise.resolve({ ok: false, reason: 'blocked_address' });

  return new Promise((resolve) => {
    let settled = false;
    const done = (result: SafeFetchResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };

    const agent = new Agent({ keepAlive: false });
    const req = request(
      url,
      {
        method: 'GET',
        agent,
        lookup: publicOnlyLookup as never,
        headers: {
          Accept: 'application/json',
          'Accept-Encoding': 'identity',
          'User-Agent': USER_AGENT,
        },
      },
      (res: IncomingMessage) => {
        if (res.statusCode !== 200) {
          res.resume();
          done({ ok: false, reason: 'status' });
          return;
        }
        const ct = String(res.headers['content-type'] ?? '');
        if (!JSON_MEDIA_TYPE.test(ct)) {
          res.resume();
          done({ ok: false, reason: 'content_type' });
          return;
        }
        const chunks: Buffer[] = [];
        let total = 0;
        res.on('data', (chunk: Buffer) => {
          total += chunk.length;
          if (total > SAFE_FETCH_MAX_BYTES) {
            res.destroy();
            done({ ok: false, reason: 'too_large' });
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8').replace(/^\uFEFF/, ''));
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
              done({ ok: false, reason: 'invalid_json' });
              return;
            }
            const cc = res.headers['cache-control'];
            done({
              ok: true,
              json: parsed as Record<string, unknown>,
              cacheControl: Array.isArray(cc) ? cc.join(', ') : (cc ?? null),
            });
          } catch {
            done({ ok: false, reason: 'invalid_json' });
          }
        });
        res.on('error', () => done({ ok: false, reason: 'network' }));
      },
    );

    const timer = setTimeout(() => {
      req.destroy();
      done({ ok: false, reason: 'timeout' });
    }, SAFE_FETCH_TIMEOUT_MS);

    req.on('error', (err: NodeJS.ErrnoException) => done({ ok: false, reason: reasonFor(err) }));
    req.end();
  });
}
