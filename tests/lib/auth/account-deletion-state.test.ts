/**
 * What the login form tells an account a guard turned away because of its
 * deletion (lib/auth/account-deletion-state.ts).
 *
 * The deletion_scheduled message told everyone to sign in with their email
 * and password to restore the account. Only a sign-in on the login form
 * restores it (components/auth/LoginContent.tsx posts
 * /api/auth/restore-account after signInWithPassword, and since December 2026
 * after an emailed sign-in code too; the Google callback never does), so an
 * account that signs in with Google alone was told to do something it cannot
 * do. The message now says how a password account restores itself and sends
 * everyone else to the board's support address, from the brand config. The
 * emailed code leaves that advice standing: a deleted account is mailed no
 * code (app/api/auth/email-code), so a person without the password still
 * needs support.
 */
import { describe, expect, it } from 'vitest';
import type { User } from '@supabase/supabase-js';
import { brand } from '@/config/brand';
import { checkEmailCode, type CodeVerifier } from '@/components/auth/email-code-flow';
import { readCode } from '../../helpers/source';
import {
    DELETION_SCHEDULED_MESSAGE,
    LOGIN_ERROR_CODES,
    accountDeletionState,
    deletedAccountLoginPath,
    loginErrorMessage,
} from '@/lib/auth/account-deletion-state';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('the deletion_scheduled message', () => {
    const message = loginErrorMessage(LOGIN_ERROR_CODES.deletionScheduled);

    it('is the message the form shows for that code', () => {
        expect(message).toBe(DELETION_SCHEDULED_MESSAGE);
    });

    it('says how a password account restores itself', () => {
        expect(message).toMatch(/sign in below with its email and password/);
    });

    it('gives an account that signs in with Google, or has lost its password, the support address from the brand config', () => {
        expect(message).toMatch(/Google/);
        expect(message).toMatch(/no longer have the password/);
        expect(message).toContain(brand.email.support);
    });

    it('reads as house copy: no dashes, no other board named', () => {
        expect(message).not.toMatch(/[–—]|\s-\s/);
        expect(message).not.toMatch(/PMHNP/);
    });
});

describe('the restore it promises is the one the login form makes', () => {
    it('restores after each of the form\'s two sign-ins, and nowhere else on the form', () => {
        const form = readCode('components/auth/LoginContent.tsx');
        const restores = [...form.matchAll(/fetch\('\/api\/auth\/restore-account'/g)].map((m) => m.index ?? -1);
        const passwordSignIn = form.indexOf('signInWithPassword(');
        // EmailCodeSignIn calls onSignedIn once its code has signed the account in (next test).
        const codeSignIn = form.indexOf('onSignedIn={async');

        expect(form.match(/\/api\/auth\/restore-account/g)).toHaveLength(2);
        expect(restores).toHaveLength(2);
        expect(passwordSignIn).toBeGreaterThan(-1);
        expect(restores[0]).toBeGreaterThan(passwordSignIn);
        expect(codeSignIn).toBeGreaterThan(restores[0]);
        expect(restores[1]).toBeGreaterThan(codeSignIn);
    });

    it('the code form hands over only an account its code signed in', async () => {
        const codeForm = readCode('components/auth/EmailCodeSignIn.tsx');
        const check = codeForm.indexOf('await checkEmailCode(');
        const refused = codeForm.indexOf("if (checked.kind === 'refused')");
        expect(check).toBeGreaterThan(-1);
        expect(refused).toBeGreaterThan(check);
        expect(codeForm.match(/onSignedIn\(/g)).toHaveLength(1);
        expect(codeForm.indexOf('onSignedIn(')).toBeGreaterThan(refused);

        // A code that opened no session is refused, never handed over.
        const user = { id: 'user-1' } as User;
        const answering = (session: unknown, error: { status: number } | null = null): CodeVerifier => ({
            verifyOtp: async () => ({ data: { user: error ? null : user, session }, error }),
        });
        expect((await checkEmailCode(answering(null, { status: 403 }), 'a@example.com', '123456')).kind).toBe('refused');
        expect((await checkEmailCode(answering(null), 'a@example.com', '123456')).kind).toBe('refused');
        expect(await checkEmailCode(answering({ access_token: 't' }), 'a@example.com', '123456')).toEqual({ kind: 'signed-in', user });
    });

    it('a deleted account is mailed no sign-in code, so the message still sends a person without the password to support', () => {
        const codeRoute = readCode('app/api/auth/email-code/route.ts');
        expect(codeRoute).toMatch(/if \(found\.profile\?\.deletedAt\) return false;/);
    });

    it('the Google callback does not restore, which is why the message names support', () => {
        const callback = readCode('app/auth/callback/route.ts');
        expect(callback).not.toMatch(/restore-account|deletedAt:\s*null/);
    });
});

describe('the other codes and states are unchanged', () => {
    it('explains a closed window, and nothing for an unknown code', () => {
        expect(loginErrorMessage(LOGIN_ERROR_CODES.accountUnavailable)).toMatch(/restore window has closed/);
        expect(loginErrorMessage('something_else')).toBeNull();
        expect(loginErrorMessage(null)).toBeNull();
    });

    it('reads the window from deletedAt and purgeAt', () => {
        const now = new Date('2026-11-25T12:00:00.000Z');
        expect(accountDeletionState(null, now)).toBe('active');
        expect(accountDeletionState({ deletedAt: new Date(now.getTime() - DAY_MS), purgeAt: new Date(now.getTime() + DAY_MS) }, now)).toBe('deletion_scheduled');
        expect(accountDeletionState({ deletedAt: new Date(now.getTime() - DAY_MS), purgeAt: now }, now)).toBe('purge_pending');
        expect(deletedAccountLoginPath('deletion_scheduled', '/admin')).toBe('/login?error=deletion_scheduled&next=%2Fadmin');
    });
});
