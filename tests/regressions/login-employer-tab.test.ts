/**
 * A9 (2026-12-08): /employer/post-pack sends a signed out visitor to
 * /login?next=/employer/post-pack (requireEmployer, lib/auth/protect.ts),
 * which opened on the Job Seeker tab. The sign in page now forwards a
 * return path in the employer area to the same address with
 * ?role=employer, the parameter /employer/login already sends and
 * LoginContent opens the employer tab for. Every other parameter is kept,
 * an explicit ?role= is left alone, and an unsafe return path never counts.
 */
import { describe, expect, it, vi } from 'vitest';

const redirects = vi.hoisted(() => ({ to: [] as string[] }));

vi.mock('next/navigation', () => ({
    redirect: (to: string) => {
        redirects.to.push(to);
        throw new Error(`NEXT_REDIRECT ${to}`);
    },
}));
vi.mock('@/lib/auth/protect', () => ({ getCurrentUser: async () => null }));
vi.mock('@/components/auth/LoginContent', () => ({ default: () => null }));
vi.mock('@/components/auth/AuthLayout', () => ({
    default: () => null,
    AuthFormWaiting: () => null,
    SIGN_IN_HEADING: 'Sign in',
}));

import LoginPage from '@/app/login/page';

/** Where the sign in page sends a signed out visitor with these parameters, or null to stay. */
async function visit(params: Record<string, string>): Promise<string | null> {
    redirects.to.splice(0);
    try {
        await LoginPage({ searchParams: Promise.resolve(params) });
    } catch (err) {
        if (!String(err).includes('NEXT_REDIRECT')) throw err;
    }
    return redirects.to[0] ?? null;
}

describe('A9: the sign in page opens on the employer tab for the employer area', () => {
    it('forwards ?next=/employer/... to the same address with ?role=employer', async () => {
        expect(await visit({ next: '/employer/post-pack' })).toBe('/login?next=%2Femployer%2Fpost-pack&role=employer');
    });

    it('does the same for ?redirectTo= and keeps every other parameter', async () => {
        expect(await visit({ redirectTo: '/employer/dashboard', error: 'expired' }))
            .toBe('/login?redirectTo=%2Femployer%2Fdashboard&error=expired&role=employer');
    });

    it('leaves an explicit role, a seeker return path and a look-alike path alone', async () => {
        expect(await visit({ next: '/employer/post-pack', role: 'seeker' })).toBeNull();
        expect(await visit({ next: '/employer/post-pack', role: 'employer' })).toBeNull();
        expect(await visit({ next: '/jobs/abc' })).toBeNull();
        expect(await visit({ next: '/employers-guide' })).toBeNull();
        expect(await visit({})).toBeNull();
    });

    it('never counts an unsafe return path', async () => {
        expect(await visit({ next: '//evil.example/employer/x' })).toBeNull();
    });
});
