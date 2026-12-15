/**
 * The people-only counting migration reaches the PRODUCTION database through
 * `prisma migrate deploy` in the next Vercel build, while the previous
 * deployment still serves. So it must be additive and safe on live tables:
 *   - 20261216000000_add_people_only_counting adds the bot flag columns to
 *     job_view_events and apply_clicks (nullable, no default: NULL means a
 *     row recorded before the release) and jobs.human_view_count (a constant
 *     default, which PostgreSQL adds without rewriting the table), and
 *     changes no row: no backfill, no update, nothing dropped;
 *   - a 5 second lock timeout is set first with SET LOCAL, and jobs, which
 *     every page reads, is altered last;
 *   - the file is UTF-8 without a byte order mark.
 * prisma/schema.prisma has to say the same.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { between, readRepo, ROOT } from '../support/docs-vs-code';

const FOLDER = '20261216000000_add_people_only_counting';
const migrationPath = `prisma/migrations/${FOLDER}/migration.sql`;

/** The SQL without its comments, so prose about a statement never counts as one. */
const statements = readRepo(migrationPath).replace(/--[^\n]*/g, '').trim();
const schema = readRepo('prisma/schema.prisma');

describe(`migration ${FOLDER}`, () => {
    it('sets a lock timeout for its own transaction, then adds the six columns, jobs last', () => {
        const lines = statements.split('\n').map((line) => line.trim()).filter(Boolean);

        expect(lines).toEqual([
            "SET LOCAL lock_timeout = '5s';",
            'ALTER TABLE "job_view_events" ADD COLUMN "is_bot" BOOLEAN,',
            'ADD COLUMN "bot_reason" VARCHAR(40),',
            'ADD COLUMN "country" VARCHAR(2);',
            'ALTER TABLE "apply_clicks" ADD COLUMN "is_bot" BOOLEAN,',
            'ADD COLUMN "bot_reason" VARCHAR(40);',
            'ALTER TABLE "jobs" ADD COLUMN "human_view_count" INTEGER NOT NULL DEFAULT 0;',
        ]);
    });

    it('is additive: no row is written, nothing is dropped, renamed or altered', () => {
        expect(statements).not.toMatch(/\b(DROP|DELETE|UPDATE|TRUNCATE|RENAME|INSERT)\b/i);
        expect(statements).not.toMatch(/ALTER COLUMN/i);
    });

    it('gives a default only to the counter, so every older event row keeps is_bot NULL, which means never checked', () => {
        expect(statements.match(/\bDEFAULT\b/g)).toHaveLength(1);
        expect(statements).toMatch(/"human_view_count" INTEGER NOT NULL DEFAULT 0;/);
    });

    it('is UTF-8 without a byte order mark', () => {
        const bytes = fs.readFileSync(path.join(ROOT, migrationPath));

        expect(bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf).toBe(false);
    });
});

describe('prisma/schema.prisma', () => {
    it('maps Job.humanViewCount to human_view_count, defaulting to 0, and keeps view_count as history', () => {
        const job = between(schema, 'model Job {', '\n}');

        expect(job).toMatch(/\n\s+humanViewCount\s+Int\s+@default\(0\)\s+@map\("human_view_count"\)\n/);
        expect(job).toMatch(/\n\s+viewCount\s+Int\s+@default\(0\)\s+@map\("view_count"\)\n/);
    });

    it('maps the nullable bot flag, its reason and the country on JobViewEvent', () => {
        const model = between(schema, 'model JobViewEvent {', '\n}');

        expect(model).toMatch(/\n\s+isBot\s+Boolean\?\s+@map\("is_bot"\)\n/);
        expect(model).toMatch(/\n\s+botReason\s+String\?\s+@map\("bot_reason"\)\s+@db\.VarChar\(40\)\n/);
        expect(model).toMatch(/\n\s+country\s+String\?\s+@db\.VarChar\(2\)\n/);
    });

    it('maps the nullable bot flag and its reason on ApplyClick', () => {
        const model = between(schema, 'model ApplyClick {', '\n}');

        expect(model).toMatch(/\n\s+isBot\s+Boolean\?\s+@map\("is_bot"\)\n/);
        expect(model).toMatch(/\n\s+botReason\s+String\?\s+@map\("bot_reason"\)\s+@db\.VarChar\(40\)\n/);
    });
});
