/**
 * While `next build` renders pages it waits longer for a database connection
 * than a deployment serving visitors does. Nobody is waiting for an answer in
 * a build, and a read that gives up leaves that page without its data until
 * it is rendered again: the NP build of 2026-12-02 (4dbc647) logged three
 * connect timeouts on two category landings at 10 seconds. PMHNP has waited
 * 30 seconds in builds since 6738b684.
 */
import { describe, expect, it } from 'vitest';
import {
  BUILD_CONNECT_TIMEOUT_MS,
  SERVERLESS_CONNECT_TIMEOUT_MS,
  SERVERLESS_IDLE_TIMEOUT_MS,
  SERVERLESS_POOL_MAX,
  resolvePoolSizing,
} from '@/lib/prisma-pool-config';

const BUILD = 'phase-production-build';

describe('the connect wait while next build renders pages', () => {
  it('is thirty seconds in a Vercel build', () => {
    expect(BUILD_CONNECT_TIMEOUT_MS).toBe(30_000);
    expect(resolvePoolSizing({ VERCEL: '1', NEXT_PHASE: BUILD }).connectionTimeoutMillis).toBe(30_000);
  });

  it('stays ten seconds when the same deployment serves visitors', () => {
    expect(resolvePoolSizing({ VERCEL: '1', NEXT_PHASE: 'phase-production-server' }).connectionTimeoutMillis).toBe(
      SERVERLESS_CONNECT_TIMEOUT_MS,
    );
    expect(resolvePoolSizing({ VERCEL: '1' }).connectionTimeoutMillis).toBe(SERVERLESS_CONNECT_TIMEOUT_MS);
  });

  it('still gives way to DATABASE_POOL_CONNECT_TIMEOUT_MS', () => {
    expect(
      resolvePoolSizing({ VERCEL: '1', NEXT_PHASE: BUILD, DATABASE_POOL_CONNECT_TIMEOUT_MS: '15000' }).connectionTimeoutMillis,
    ).toBe(15_000);
  });

  it('changes nothing else about the pool in a build', () => {
    const sizing = resolvePoolSizing({ VERCEL: '1', NEXT_PHASE: BUILD });
    expect(sizing.max).toBe(SERVERLESS_POOL_MAX);
    expect(sizing.idleTimeoutMillis).toBe(SERVERLESS_IDLE_TIMEOUT_MS);
    expect(sizing.allowExitOnIdle).toBe(true);
    expect(sizing.runtime).toBe('serverless');
  });
});
