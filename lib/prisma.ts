import { PrismaClient, type Prisma } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
// The subpath, not the package root: the root also loads the package's OIDC
// client and the command runner behind it (execa).
import { attachDatabasePool } from '@vercel/functions/db-connections'
import { Pool } from 'pg'
import { resolvePoolSizing } from '@/lib/prisma-pool-config'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
  pool: Pool | undefined
}

if (!globalForPrisma.pool) {
  // IMPORTANT: Use DATABASE_URL (pooled via PgBouncer) for app runtime
  // Only use DIRECT_URL for migrations/scripts that need schema access
  const connectionString = process.env.DATABASE_URL

  if (!connectionString) {
    throw new Error('DATABASE_URL must be set')
  }

  // Pool sizing is runtime-aware (see lib/prisma-pool-config.ts): the old
  // hard-coded max=2 was right for Vercel serverless (one Pool per function
  // instance, burst headroom comes from PgBouncer) but starved a long-lived
  // `next start` server, where a single Pool serves every request and
  // concurrent /jobs loads 500ed with "timeout exceeded when trying to
  // connect". Override with DATABASE_POOL_MAX / DATABASE_POOL_CONNECT_TIMEOUT_MS.
  const sizing = resolvePoolSizing(process.env)

  console.log(`[Prisma] Initializing connection pool (${sizing.runtime}, max ${sizing.max})...`)

  globalForPrisma.pool = new Pool({
    connectionString,
    max: sizing.max,
    idleTimeoutMillis: sizing.idleTimeoutMillis,
    // Bounds both the TCP connect and the wait for a free pool slot.
    connectionTimeoutMillis: sizing.connectionTimeoutMillis,
    allowExitOnIdle: sizing.allowExitOnIdle,
    // NOTE: statement_timeout is NOT supported by PgBouncer in transaction mode.
  })

  // Right after the pool is created, as Vercel documents: it keeps a Vercel
  // function instance running until the pool's idle timer has closed the
  // connections a request opened. Where VERCEL_URL or VERCEL_REGION is not
  // set (tests, scripts, `next start` locally) it holds nothing and starts no
  // timer (tests/lib/prisma-pool.test.ts).
  attachDatabasePool(globalForPrisma.pool)

  // Handle pool errors gracefully
  globalForPrisma.pool.on('error', (err) => {
    console.error('[Prisma] Unexpected error on idle client:', err)
  })
}

const adapter = new PrismaPg(globalForPrisma.pool)

if (!globalForPrisma.prisma) {
  globalForPrisma.prisma = new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  })
}

export const prisma = globalForPrisma.prisma

/** The global client or an interactive transaction's client: what a helper that can run inside a caller's transaction accepts. */
export type Db = Prisma.TransactionClient | typeof prisma
