/**
 * Guest Easy Apply puts no one on the mailing list.
 *
 * A guest applies without an account: lib/applications/guest-apply.ts makes an
 * auth user marked app_metadata.created_via 'easy_apply' and builds its profile
 * with ensureProfileFromAuth (lib/auth/ensure-profile.ts), whose create branch
 * runs completeSignupOptIns. For a job seeker that upserted the mailing list
 * entry with isSubscribed true on create and on update, so every guest was
 * subscribed, and an address that had unsubscribed was subscribed again,
 * though the guest agreed only to share the application with that employer.
 *
 * Now an account with the Easy Apply mark gets:
 *   - at a new address, an entry created unsubscribed (source 'easy_apply', no
 *     newsletter), which no broadcast audience reaches;
 *   - at an address already on the list, its entry exactly as it was;
 *   - no job alert, and nothing sent to Beehiiv.
 * The undo of a failed application (removeNewGuestAccount) deletes the entry
 * the attempt made and no entry that was there before it. Sign-ups without the
 * mark are unchanged: subscribed.
 *
 * The fake database keeps rows in memory. Its upsert applies update or create
 * the way Prisma does: a field set to undefined is skipped, and the column
 * defaults of the EmailLead model (prisma/schema.prisma) fill in the rest,
 * isSubscribed true among them, so a create that left that field out would
 * show as subscribed. Its deleteMany applies the code's own where clause to
 * the rows (tests/helpers/fake-row-where.ts). All fixtures are fictional.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@supabase/supabase-js';
import type { PrismaClient } from '@prisma/client';
import { rowMatches, type Row } from '../helpers/fake-row-where';

const h = vi.hoisted(() => ({
  leads: [] as Array<Record<string, unknown>>,
  profiles: [] as Array<Record<string, unknown>>,
  db: {
    emailLead: { findUnique: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() },
    userProfile: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
    jobAlert: { findFirst: vi.fn(), create: vi.fn() },
    employerLead: { findFirst: vi.fn(), create: vi.fn() },
  },
  createUser: vi.fn(),
  deleteUser: vi.fn(),
  deleteFile: vi.fn(),
}));

// guest-apply.ts imports prisma itself, and the functions of ensure-profile.ts
// take it as an argument: both get this one fake database.
vi.mock('@/lib/prisma', () => ({ prisma: h.db }));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({ auth: { admin: { createUser: h.createUser, deleteUser: h.deleteUser } } }),
}));
vi.mock('@/lib/supabase-storage', () => ({ deleteFile: h.deleteFile }));
vi.mock('@/lib/beehiiv', () => ({ syncToBeehiiv: vi.fn() }));
vi.mock('@/lib/logger', () => ({ logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

import { syncToBeehiiv } from '@/lib/beehiiv';
import { logger } from '@/lib/logger';
import { MAILING_LIST_LEADS, NEWSLETTER_LEADS, OPTED_OUT_LEADS } from '@/lib/admin/broadcast-audience';
import {
  completeSignupOptIns,
  ensureProfileFromAuth,
  type AuthMetadataDerivedFields,
} from '@/lib/auth/ensure-profile';
import {
  createGuestAccount,
  emailLeadExists,
  guestProfileFor,
  removeNewGuestAccount,
} from '@/lib/applications/guest-apply';

const client = h.db as unknown as PrismaClient;

const GUEST = { id: 'auth-guest-1', email: 'guest.applicant@clinic.example' };
const SEEKER = { id: 'auth-seeker-1', email: 'new.seeker@clinic.example' };
const OTHER_EMAIL = 'someone.else@clinic.example';

/** The write a guest's new account makes: an entry created unsubscribed, an existing one left alone. */
const GUEST_ENTRY_UPSERT = {
  where: { email: GUEST.email },
  update: {},
  create: { email: GUEST.email, source: 'easy_apply', isSubscribed: false, newsletterOptIn: false },
};

/** A job seeker's sign-up fields with every opt-in on, so a guest path that fell through would show. */
const SEEKER_WITH_OPT_INS: AuthMetadataDerivedFields = {
  role: 'job_seeker',
  company: null,
  firstName: 'Guest',
  lastName: 'Applicant',
  wantJobHighlights: true,
  highlightsFrequency: 'weekly',
  newsletterOptIn: true,
};

let lastId = 0;
const newId = (table: string): string => `${table}-${++lastId}`;

/** The column defaults of the EmailLead model (prisma/schema.prisma). */
const leadDefaults = (): Row => ({
  source: null,
  isSubscribed: true,
  isSuppressed: false,
  suppressedAt: null,
  suppressionReason: null,
  newsletterOptIn: false,
  preferences: {},
});

/** Prisma skips a field whose value is undefined. */
const definedFields = (data: Row): Row =>
  Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined));

const firstMatch = (rows: Row[], where: unknown): Row | null =>
  rows.find((row) => rowMatches(row, where)) ?? null;

function withoutMatches(rows: Row[], where: unknown): { kept: Row[]; count: number } {
  const kept = rows.filter((row) => !rowMatches(row, where));
  return { kept, count: rows.length - kept.length };
}

beforeEach(() => {
  h.leads = [];
  h.profiles = [];

  h.db.emailLead.findUnique.mockImplementation(async ({ where }: { where: Row }) => firstMatch(h.leads, where));
  h.db.emailLead.upsert.mockImplementation(
    async ({ where, update, create }: { where: Row; update: Row; create: Row }) => {
      const existing = firstMatch(h.leads, where);
      if (existing) {
        const updated = { ...existing, ...definedFields(update) };
        h.leads = h.leads.map((row) => (row === existing ? updated : row));
        return updated;
      }
      const created = { id: newId('lead'), ...leadDefaults(), ...definedFields(create) };
      h.leads = [...h.leads, created];
      return created;
    },
  );
  h.db.emailLead.deleteMany.mockImplementation(async ({ where }: { where: Row }) => {
    const { kept, count } = withoutMatches(h.leads, where);
    h.leads = kept;
    return { count };
  });

  h.db.userProfile.findUnique.mockImplementation(async ({ where }: { where: Row }) => firstMatch(h.profiles, where));
  h.db.userProfile.findFirst.mockImplementation(async ({ where }: { where: Row }) => firstMatch(h.profiles, where));
  h.db.userProfile.create.mockImplementation(async ({ data }: { data: Row }) => {
    const created = { id: newId('profile'), ...data };
    h.profiles = [...h.profiles, created];
    return created;
  });
  h.db.userProfile.deleteMany.mockImplementation(async ({ where }: { where: Row }) => {
    const { kept, count } = withoutMatches(h.profiles, where);
    h.profiles = kept;
    return { count };
  });

  h.db.jobAlert.findFirst.mockResolvedValue(null);
  h.db.jobAlert.create.mockImplementation(async ({ data }: { data: Row }) => ({ id: newId('alert'), ...data }));
  h.db.employerLead.findFirst.mockResolvedValue(null);
  h.db.employerLead.create.mockImplementation(async ({ data }: { data: Row }) => ({ id: newId('employer-lead'), ...data }));

  // The user Supabase makes from the call: it adds its provider fields to the
  // app_metadata the caller sets.
  h.createUser.mockImplementation(
    async (attributes: { email: string; user_metadata: Row; app_metadata: Row }) => ({
      data: {
        user: {
          id: GUEST.id,
          email: attributes.email,
          last_sign_in_at: null,
          user_metadata: attributes.user_metadata,
          app_metadata: { provider: 'email', providers: ['email'], ...attributes.app_metadata },
        },
      },
      error: null,
    }),
  );
  h.deleteUser.mockResolvedValue({ data: { user: null }, error: null });
  h.deleteFile.mockResolvedValue(undefined);
});

/** A mailing list entry already in the table. The copy it returns is for comparing against later. */
function seedLead(own: Row): Row {
  const id = newId('lead');
  const row = (): Row => ({ id, ...leadDefaults(), ...own });
  h.leads = [...h.leads, row()];
  return row();
}

/** An auth user as Supabase hands it over, with no profile yet. */
function authUser(appMetadata: unknown, userMetadata: Row = {}, who = GUEST): User {
  return {
    id: who.id,
    email: who.email,
    user_metadata: { role: 'job_seeker', ...userMetadata },
    app_metadata: appMetadata,
  } as unknown as User;
}

/** The guest route's first steps at an address with no account: the account, then its profile. */
async function makeGuestAccountAndProfile(): Promise<User> {
  const made = await createGuestAccount({ email: GUEST.email, firstName: 'Guest', lastName: 'Applicant' });
  if (!made.ok) throw new Error('the fake admin client did not make the account');
  expect(await guestProfileFor(made.user)).toMatchObject({ supabaseId: GUEST.id, role: 'job_seeker' });
  return made.user;
}

/**
 * The entry reaches no broadcast: it is in neither list audience, and it is on
 * the opted-out list that keeps the account out of the account audiences.
 */
function expectOutOfEveryBroadcast(entry: Row): void {
  const relations = { jobAlerts: () => [] };
  expect(rowMatches(entry, MAILING_LIST_LEADS, relations)).toBe(false);
  expect(rowMatches(entry, NEWSLETTER_LEADS, relations)).toBe(false);
  expect(rowMatches(entry, OPTED_OUT_LEADS, relations)).toBe(true);
}

/** Opt-in failures and best-effort cleanup steps are logged and passed over, so a failure there would go unseen. */
function expectNothingFailedQuietly(): void {
  expect(vi.mocked(logger.warn)).not.toHaveBeenCalled();
  expect(vi.mocked(logger.error)).not.toHaveBeenCalled();
}

describe('completeSignupOptIns for an Easy Apply guest at a new address', () => {
  it('creates the entry unsubscribed, source easy_apply, no newsletter, with an empty update', async () => {
    await completeSignupOptIns(client, GUEST.email, SEEKER_WITH_OPT_INS, { easyApplyGuest: true });

    expect(h.db.emailLead.upsert).toHaveBeenCalledTimes(1);
    expect(h.db.emailLead.upsert).toHaveBeenCalledWith(GUEST_ENTRY_UPSERT);
    // As stored: the column default (subscribed) did not fill isSubscribed in.
    expect(h.leads).toEqual([
      expect.objectContaining({ email: GUEST.email, source: 'easy_apply', isSubscribed: false, newsletterOptIn: false }),
    ]);
    expectOutOfEveryBroadcast(h.leads[0]);
  });

  it('makes no job alert and sends nothing to Beehiiv, though the sign-up fields ask for both', async () => {
    await completeSignupOptIns(client, GUEST.email, SEEKER_WITH_OPT_INS, { easyApplyGuest: true });

    expect(h.db.jobAlert.findFirst).not.toHaveBeenCalled();
    expect(h.db.jobAlert.create).not.toHaveBeenCalled();
    expect(vi.mocked(syncToBeehiiv)).not.toHaveBeenCalled();
    expect(h.db.employerLead.create).not.toHaveBeenCalled();
  });

  it('control: the same fields without the guest flag still subscribe, sync and make the alert', async () => {
    // The call every guest got before the fix, and the one an ordinary sign-up still gets.
    await completeSignupOptIns(client, GUEST.email, SEEKER_WITH_OPT_INS);

    expect(h.leads).toEqual([
      expect.objectContaining({ email: GUEST.email, source: 'signup', isSubscribed: true, newsletterOptIn: true }),
    ]);
    expect(vi.mocked(syncToBeehiiv)).toHaveBeenCalledWith(GUEST.email, { utmSource: 'signup' });
    expect(h.db.jobAlert.create).toHaveBeenCalledTimes(1);
  });
});

describe('an address already on the list: the guest path leaves its entry as it was', () => {
  it.each<[string, Row]>([
    ['had unsubscribed', { source: 'newsletter', isSubscribed: false, newsletterOptIn: false }],
    ['is subscribed', { source: 'newsletter', isSubscribed: true, newsletterOptIn: true }],
  ])('an address that %s keeps exactly its entry', async (_label, state) => {
    const before = seedLead({ email: GUEST.email, ...state });

    await makeGuestAccountAndProfile();

    // The profile was made, so the opt-in step ran and wrote through the upsert.
    expect(h.db.emailLead.upsert).toHaveBeenCalledWith(GUEST_ENTRY_UPSERT);
    expect(h.leads).toEqual([before]);
    expectNothingFailedQuietly();
  });

  it('control: without the guest flag, the same unsubscribed entry is subscribed again', async () => {
    // Shows the fake applies an update the way Prisma does, so the case above can fail.
    seedLead({ email: GUEST.email, source: 'newsletter', isSubscribed: false, newsletterOptIn: false });

    await completeSignupOptIns(client, GUEST.email, SEEKER_WITH_OPT_INS);

    expect(h.leads).toEqual([expect.objectContaining({ email: GUEST.email, isSubscribed: true })]);
  });
});

describe('ensureProfileFromAuth: the Easy Apply mark decides the entry of a new profile', () => {
  it('a user with app_metadata created_via easy_apply gets the unsubscribed entry, whatever its user_metadata asks', async () => {
    const profile = await ensureProfileFromAuth(
      client,
      authUser(
        { created_via: 'easy_apply' },
        { want_job_highlights: true, highlights_frequency: 'weekly', newsletter_opt_in: true },
      ),
    );

    expect(profile).toMatchObject({ supabaseId: GUEST.id, email: GUEST.email, role: 'job_seeker' });
    expect(h.db.userProfile.create).toHaveBeenCalledTimes(1);
    expect(h.db.emailLead.upsert).toHaveBeenCalledTimes(1);
    expect(h.db.emailLead.upsert).toHaveBeenCalledWith(GUEST_ENTRY_UPSERT);
    expect(h.db.jobAlert.create).not.toHaveBeenCalled();
    expect(vi.mocked(syncToBeehiiv)).not.toHaveBeenCalled();
    expectNothingFailedQuietly();
  });

  it.each<[string, unknown, Row]>([
    ['no app_metadata', undefined, {}],
    ['an email sign-up', { provider: 'email', providers: ['email'] }, {}],
    ['a Google sign-in', { provider: 'google', providers: ['google'] }, {}],
    ['another created_via', { created_via: 'invite' }, {}],
    ['the mark only in user_metadata, which the account holder writes', {}, { created_via: 'easy_apply' }],
  ])('a user with %s gets the ordinary subscribed entry', async (_label, appMetadata, userMetadata) => {
    await ensureProfileFromAuth(client, authUser(appMetadata, userMetadata, SEEKER));

    expect(h.db.emailLead.upsert).toHaveBeenCalledTimes(1);
    expect(h.db.emailLead.upsert).toHaveBeenCalledWith({
      where: { email: SEEKER.email },
      update: expect.objectContaining({ isSubscribed: true }),
      create: expect.objectContaining({ email: SEEKER.email, source: 'signup', isSubscribed: true }),
    });
    expect(h.leads).toEqual([expect.objectContaining({ email: SEEKER.email, isSubscribed: true })]);
    expectNothingFailedQuietly();
  });
});

describe('removeNewGuestAccount: the undo of a guest application that failed', () => {
  const undo = (leadExisted: boolean) =>
    removeNewGuestAccount(GUEST.id, { email: GUEST.email, uploadedPath: null, leadExisted });

  beforeEach(() => {
    h.profiles = [{ id: 'profile-guest', supabaseId: GUEST.id, email: GUEST.email, role: 'job_seeker' }];
  });

  it.each<[string, boolean]>([
    // Made by the attempt now: unsubscribed.
    ['easy_apply', false],
    // Made before guest entries had their own source: subscribed.
    ['signup', true],
  ])('with leadExisted false, deletes the address entry with source %s and no other entry', async (source, isSubscribed) => {
    seedLead({ email: GUEST.email, source, isSubscribed });
    const othersEntry = seedLead({ email: OTHER_EMAIL, source, isSubscribed });

    await undo(false);

    expect(h.leads).toEqual([othersEntry]);
    expect(h.profiles).toEqual([]);
    expect(h.deleteUser).toHaveBeenCalledWith(GUEST.id);
    expectNothingFailedQuietly();
  });

  it('with leadExisted false, keeps an entry at the address with another source', async () => {
    // Made some other way while the attempt ran (a newsletter sign-up), not by the attempt.
    const newsletterEntry = seedLead({ email: GUEST.email, source: 'newsletter', isSubscribed: true, newsletterOptIn: true });

    await undo(false);

    expect(h.leads).toEqual([newsletterEntry]);
    expectNothingFailedQuietly();
  });

  it('with leadExisted true, deletes no entry, not even one with the easy_apply source', async () => {
    const before = seedLead({ email: GUEST.email, source: 'easy_apply', isSubscribed: false });

    await undo(true);

    expect(h.db.emailLead.deleteMany).not.toHaveBeenCalled();
    expect(h.leads).toEqual([before]);
    // The profile and the auth user still go.
    expect(h.profiles).toEqual([]);
    expect(h.deleteUser).toHaveBeenCalledWith(GUEST.id);
    expectNothingFailedQuietly();
  });
});

describe('a failed guest application, in the route order, leaves the list as it found it', () => {
  it('a new address: the undo deletes the entry the attempt made', async () => {
    const leadExisted = await emailLeadExists(GUEST.email);
    const user = await makeGuestAccountAndProfile();
    expect(leadExisted).toBe(false);
    expect(h.leads).toEqual([
      expect.objectContaining({ email: GUEST.email, source: 'easy_apply', isSubscribed: false }),
    ]);

    await removeNewGuestAccount(user.id, { email: GUEST.email, uploadedPath: null, leadExisted });

    expect(h.leads).toEqual([]);
    expect(h.profiles).toEqual([]);
    expect(h.deleteUser).toHaveBeenCalledWith(GUEST.id);
    expectNothingFailedQuietly();
  });

  it('an address that had unsubscribed: its entry is the same before, during and after', async () => {
    const before = seedLead({ email: GUEST.email, source: 'newsletter', isSubscribed: false, newsletterOptIn: false });

    const leadExisted = await emailLeadExists(GUEST.email);
    const user = await makeGuestAccountAndProfile();
    expect(leadExisted).toBe(true);
    expect(h.leads).toEqual([before]);

    await removeNewGuestAccount(user.id, { email: GUEST.email, uploadedPath: null, leadExisted });

    expect(h.leads).toEqual([before]);
    expect(h.profiles).toEqual([]);
    expectNothingFailedQuietly();
  });
});
