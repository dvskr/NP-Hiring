/**
 * Look up user profiles by email in production: role, company and when each
 * was created and last updated, to diagnose accounts left half made.
 *
 * The addresses come from STRANDED_PROFILE_EMAILS (comma separated), never
 * from this file: the repository is public.
 *
 *   $env:STRANDED_PROFILE_EMAILS = "<address>,<address>"; npx tsx scripts/check-stranded-profiles.ts
 */
import { config } from 'dotenv';
import { readAddressList } from './_env-address-list';
config({ path: '.env.prod' });
if (process.env.PROD_DATABASE_URL) process.env.DATABASE_URL = process.env.PROD_DATABASE_URL;
if (process.env.PROD_DIRECT_DATABASE_URL) process.env.DIRECT_URL = process.env.PROD_DIRECT_DATABASE_URL;

const lookup = readAddressList('STRANDED_PROFILE_EMAILS');
if (!lookup.ok) {
    console.error(`[check-stranded-profiles] ${lookup.message}`);
    process.exit(1);
}
const emails: readonly string[] = lookup.addresses;

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { prisma } = require('@/lib/prisma') as typeof import('@/lib/prisma');

(async (): Promise<void> => {
    const ps = await prisma.userProfile.findMany({
        where: { email: { in: [...emails] } },
        select: { email: true, role: true, company: true, createdAt: true, updatedAt: true },
    });
    for (const p of ps) {
        console.log(`${p.email.padEnd(30)}  role=${p.role}  company=${p.company ?? '(null)'}  updated=${p.updatedAt.toISOString()}`);
    }
    await prisma.$disconnect();
})();
