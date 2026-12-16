/**
 * The candidate phone migrations reach the PRODUCTION database through `prisma migrate deploy` in the next Vercel
 * build, while the previous deployment still serves. So they must be additive and safe on live tables:
 *   - 20261216000001_add_candidate_phone_consent adds user_profiles.phone_call_consent (false by default: no account
 *     is switched on by the migration) and phone_call_consent_at, and creates candidate_phone_reveals with a cascading
 *     key to each account, so the rows go when either account is erased; a 5 second lock timeout is set first with
 *     SET LOCAL, and user_profiles is altered last;
 *   - 20261216000002_candidate_phone_reveals_rls turns row level security on for that table, with no policy (service
 *     role only), and does nothing else; supabase/rls-policies.sql lists it the same way;
 *   - no row is written, nothing is dropped, renamed or altered;
 *   - both files are UTF-8 without a byte order mark.
 * prisma/schema.prisma has to say the same.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { between, readRepo, ROOT } from '../support/docs-vs-code';

const TABLE_FOLDER = '20261216000001_add_candidate_phone_consent';
const RLS_FOLDER = '20261216000002_candidate_phone_reveals_rls';
const tablePath = `prisma/migrations/${TABLE_FOLDER}/migration.sql`;
const rlsPath = `prisma/migrations/${RLS_FOLDER}/migration.sql`;

/** The SQL without its comments, so prose about a statement never counts as one. */
const statementsOf = (sql: string): string => sql.replace(/\r\n/g, '\n').replace(/--[^\n]*/g, '').trim();

const tableSql = statementsOf(readRepo(tablePath));
const rlsSql = statementsOf(readRepo(rlsPath));
// A checkout may carry either line ending.
const schema = readRepo('prisma/schema.prisma').replace(/\r\n/g, '\n');

function startsWithBom(rel: string): boolean {
    const bytes = fs.readFileSync(path.join(ROOT, rel));
    return bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
}

describe(`migration ${TABLE_FOLDER}`, () => {
    it('sets a 5 second lock timeout first, for its own transaction only, and alters user_profiles last', () => {
        expect(tableSql).toMatch(/^SET LOCAL lock_timeout = '5s';/);
        expect(tableSql).not.toMatch(/\bSET\s+SESSION\b/i);
        const lastStatement = tableSql.slice(tableSql.lastIndexOf(';', tableSql.length - 2) + 1).trim();
        expect(lastStatement).toMatch(/^ALTER TABLE "user_profiles"/);
    });

    it('adds the switch off for every account, and its date with no value', () => {
        expect(tableSql).toContain('ADD COLUMN "phone_call_consent" BOOLEAN NOT NULL DEFAULT false');
        expect(tableSql).toContain('ADD COLUMN "phone_call_consent_at" TIMESTAMP(3)');
    });

    it('creates exactly one table, the reveal log, with no column for the number', () => {
        expect([...tableSql.matchAll(/CREATE TABLE "(\w+)"/g)].map((match) => match[1])).toEqual(['candidate_phone_reveals']);
        const body = between(tableSql, 'CREATE TABLE "candidate_phone_reveals" (', '\n);');
        // The columns by name (the table's and its key's names say phone; no column may).
        const columns = [...body.matchAll(/^\s*"([a-z_]+)"\s/gm)].map((m) => m[1]);
        expect(columns).toEqual(['id', 'viewer_id', 'candidate_id', 'via', 'application_id', 'created_at']);
        expect(body).toContain('"viewer_id" TEXT NOT NULL,');
        expect(body).toContain('"candidate_id" TEXT NOT NULL,');
        expect(body).toContain('"via" VARCHAR(16) NOT NULL,');
        expect(body).toContain('"application_id" TEXT,');
        expect(body).toContain('"created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,');
        expect(body).toContain('CONSTRAINT "candidate_phone_reveals_pkey" PRIMARY KEY ("id")');
    });

    it('deletes an account\'s rows with the account, as the employer and as the job seeker', () => {
        for (const column of ['viewer_id', 'candidate_id']) {
            expect(tableSql.replace(/\s+/g, ' ')).toContain(
                `ADD CONSTRAINT "candidate_phone_reveals_${column}_fkey" FOREIGN KEY ("${column}") REFERENCES "user_profiles"("supabase_id") ON DELETE CASCADE ON UPDATE CASCADE;`,
            );
        }
    });

    it('indexes what the daily cap and the job seeker\'s rows are read by', () => {
        expect(tableSql).toContain('CREATE INDEX "candidate_phone_reveals_viewer_id_created_at_idx" ON "candidate_phone_reveals"("viewer_id", "created_at");');
        expect(tableSql).toContain('CREATE INDEX "candidate_phone_reveals_candidate_id_created_at_idx" ON "candidate_phone_reveals"("candidate_id", "created_at");');
    });

    it('alters only the new table and user_profiles', () => {
        expect([...new Set([...tableSql.matchAll(/ALTER TABLE "(\w+)"/g)].map((match) => match[1]))]).toEqual(['candidate_phone_reveals', 'user_profiles']);
        expect(tableSql).not.toMatch(/ALTER TABLE\s+(?!")/i);
    });

    it('is additive: no row is written, nothing is dropped, renamed or altered', () => {
        expect(tableSql).not.toMatch(/\b(DROP|RENAME|TRUNCATE)\b/i);
        expect(tableSql).not.toMatch(/ALTER\s+COLUMN/i);
        expect(tableSql).not.toMatch(/^\s*(?:UPDATE|DELETE|INSERT)\b/im);
    });

    it('leaves row level security to the next migration', () => {
        expect(tableSql).not.toMatch(/ROW LEVEL SECURITY/i);
    });
});

describe(`migration ${RLS_FOLDER}`, () => {
    it('enables row level security on candidate_phone_reveals, with no policy, and nothing else', () => {
        expect(rlsSql).toBe('ALTER TABLE "candidate_phone_reveals" ENABLE ROW LEVEL SECURITY;');
        expect(rlsSql).not.toMatch(/CREATE POLICY/i);
    });

    it('sorts right after the table it protects, and after every earlier migration', () => {
        expect(RLS_FOLDER > TABLE_FOLDER).toBe(true);
        expect(TABLE_FOLDER > '20261216000000_add_people_only_counting').toBe(true);
        const folders = fs.readdirSync(path.join(ROOT, 'prisma', 'migrations')).filter((name) => /^\d{14}_/.test(name)).sort();
        expect(folders.slice(-2)).toEqual([TABLE_FOLDER, RLS_FOLDER]);
    });

    it('is listed with the service-role-only tables in supabase/rls-policies.sql', () => {
        const policies = readRepo('supabase/rls-policies.sql');
        expect(policies).toContain('ALTER TABLE candidate_phone_reveals ENABLE ROW LEVEL SECURITY;');
        expect(policies).not.toMatch(/CREATE POLICY \w+ ON candidate_phone_reveals/);
    });
});

describe('encoding', () => {
    it.each([tablePath, rlsPath])('%s is UTF-8 without a byte order mark', (rel) => {
        expect(startsWithBom(rel)).toBe(false);
    });
});

describe('prisma/schema.prisma agrees with it', () => {
    it('maps the switch, off by default, and its date on UserProfile', () => {
        const model = between(schema, 'model UserProfile {', '\n}');
        expect(model).toMatch(/\n\s+phoneCallConsent\s+Boolean\s+@default\(false\)\s+@map\("phone_call_consent"\)\n/);
        expect(model).toMatch(/\n\s+phoneCallConsentAt\s+DateTime\?\s+@map\("phone_call_consent_at"\)\n/);
    });

    it('maps the reveal log, each account by its Supabase id, cascading', () => {
        const model = between(schema, 'model CandidatePhoneReveal {', '\n}');
        expect(model).toContain('@@map("candidate_phone_reveals")');
        expect(model).toMatch(/viewer\s+UserProfile\s+@relation\("PhoneRevealViewer", fields: \[viewerId\], references: \[supabaseId\], onDelete: Cascade\)/);
        expect(model).toMatch(/candidate\s+UserProfile\s+@relation\("PhoneRevealCandidate", fields: \[candidateId\], references: \[supabaseId\], onDelete: Cascade\)/);
        expect(model).toContain('@@index([viewerId, createdAt])');
        expect(model).toContain('@@index([candidateId, createdAt])');
        expect(model).not.toMatch(/\bphone\s+String/);
    });
});
