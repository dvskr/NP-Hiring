/**
 * IndexNow proves key ownership by fetching the request's keyLocation and
 * reading back the request's key. The key is served by middleware.ts from
 * the INDEXNOW_KEY (or INDEXNOW_API_KEY) environment variable through
 * lib/indexnow-key-file.ts, the same resolver lib/indexnow.ts submits with.
 *
 * History: on 2026-10-01 a key file was committed under public/ on the
 * assumption that the Vercel variable held the same value. It did not, so the
 * committed file named a key the engines never accepted, and a manual ping
 * with it answered 422 on 2026-11-23. A static key file can only drift from
 * the environment, so none may be committed; the round trip between the
 * pinger and the middleware is pinned in indexnow-key-round-trip.test.ts.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const PUBLIC_DIR = path.resolve(__dirname, '../../public');
/** A file the protocol could treat as a key file: 8 to 128 key characters, then .txt. */
const KEY_SHAPED_FILE = /^[A-Za-z0-9-]{8,128}\.txt$/;

/** .txt files under public/ that are not IndexNow key files. */
const KNOWN_TEXT_FILES = new Set(['ai.txt', 'humans.txt', 'llms.txt', 'llms-full.txt', 'security.txt']);

describe('IndexNow key file', () => {
    it('no key file is committed under public/: the key comes from the environment only', () => {
        const keyShaped = fs
            .readdirSync(PUBLIC_DIR)
            .filter((name) => KEY_SHAPED_FILE.test(name) && !KNOWN_TEXT_FILES.has(name));
        expect(keyShaped).toEqual([]);
    });

    it('no committed text file holds nothing but its own name (the shape of a key file)', () => {
        const selfNamed = fs
            .readdirSync(PUBLIC_DIR)
            .filter((name) => name.endsWith('.txt'))
            .filter((name) => fs.readFileSync(path.join(PUBLIC_DIR, name), 'utf8').trim() === name.replace(/\.txt$/, ''));
        expect(selfNamed).toEqual([]);
    });
});
