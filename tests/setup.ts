/**
 * Test Setup
 * 
 * Configures Prisma mocking and other test utilities.
 */

import { vi, beforeEach } from 'vitest';

// Mock Prisma client
vi.mock('@/lib/prisma', () => {
    return {
        prisma: {
            job: {
                findMany: vi.fn(),
                findUnique: vi.fn(),
                findFirst: vi.fn(),
                create: vi.fn(),
                update: vi.fn(),
                delete: vi.fn(),
                count: vi.fn(),
                groupBy: vi.fn(),
                aggregate: vi.fn(),
                upsert: vi.fn(),
                updateMany: vi.fn(),
                deleteMany: vi.fn(),
            },
            // The ingest renewal reads the newest health row of a job that
            // is down, to tell what took it down.
            jobHealthCheck: {
                findFirst: vi.fn(),
                findMany: vi.fn(),
                createMany: vi.fn(),
            },
            emailLead: {
                findUnique: vi.fn(),
                create: vi.fn(),
                update: vi.fn(),
                deleteMany: vi.fn(),
            },
            jobAlert: {
                findMany: vi.fn(),
                create: vi.fn(),
                update: vi.fn(),
                updateMany: vi.fn(),
                delete: vi.fn(),
                deleteMany: vi.fn(),
            },
            employerJob: {
                findFirst: vi.fn(),
                findUnique: vi.fn(),
                findMany: vi.fn(),
                count: vi.fn(),
                create: vi.fn(),
                update: vi.fn(),
                updateMany: vi.fn(),
                groupBy: vi.fn(),
            },
            profileView: {
                count: vi.fn(),
                findUnique: vi.fn(),
                findMany: vi.fn(),
                upsert: vi.fn(),
                create: vi.fn(),
            },
            // The Show phone number log (lib/candidate-phone/reveal-log.ts):
            // empty unless a test says otherwise.
            candidatePhoneReveal: {
                count: vi.fn().mockResolvedValue(0),
                findMany: vi.fn().mockResolvedValue([]),
                create: vi.fn(),
            },
            conversation: {
                count: vi.fn(),
                findFirst: vi.fn(),
                findMany: vi.fn(),
                create: vi.fn(),
            },
            employerMessage: {
                count: vi.fn(),
                findMany: vi.fn(),
                create: vi.fn(),
            },
            processedStripeEvent: {
                create: vi.fn(),
                findUnique: vi.fn(),
                delete: vi.fn(),
                // Two-phase dedupe: reclaim a stale 'processing' claim / mark 'done'.
                updateMany: vi.fn().mockResolvedValue({ count: 0 }),
            },
            jobCharge: {
                create: vi.fn(),
                findFirst: vi.fn(),
                findUnique: vi.fn(),
                findMany: vi.fn(),
                update: vi.fn(),
            },
            jobDraft: {
                deleteMany: vi.fn(),
            },
            userProfile: {
                findUnique: vi.fn(),
                findFirst: vi.fn(),
                findMany: vi.fn(),
                create: vi.fn(),
                update: vi.fn(),
                delete: vi.fn(),
            },
            employerLead: {
                findUnique: vi.fn(),
                findMany: vi.fn(),
                create: vi.fn(),
                update: vi.fn(),
                delete: vi.fn(),
            },
            company: {
                findUnique: vi.fn(),
                findMany: vi.fn(),
                create: vi.fn(),
                update: vi.fn(),
                delete: vi.fn(),
            },
            siteStat: {
                findUnique: vi.fn(),
                findMany: vi.fn(),
                create: vi.fn(),
                update: vi.fn(),
                delete: vi.fn(),
            },
            aiCallLog: {
                create: vi.fn(),
                findMany: vi.fn(),
                count: vi.fn(),
                aggregate: vi.fn(),
            },
            aiEvalSnapshot: {
                create: vi.fn(),
                findMany: vi.fn(),
                count: vi.fn(),
            },
            aiFeatureFlagOverride: {
                findMany: vi.fn(),
                create: vi.fn(),
                update: vi.fn(),
                delete: vi.fn(),
                upsert: vi.fn(),
                deleteMany: vi.fn(),
            },
            candidateRecommendation: {
                findFirst: vi.fn(),
                findMany: vi.fn(),
                create: vi.fn(),
                update: vi.fn(),
                updateMany: vi.fn(),
                deleteMany: vi.fn(),
            },
            candidateEmbedding: {
                delete: vi.fn(),
                deleteMany: vi.fn(),
                upsert: vi.fn(),
                findUnique: vi.fn(),
            },
            emailSend: {
                create: vi.fn(),
                createMany: vi.fn(),
                findFirst: vi.fn(),
                delete: vi.fn(),
                findMany: vi.fn(),
                update: vi.fn(),
                updateMany: vi.fn(),
                deleteMany: vi.fn(),
            },
            cronRun: {
                create: vi.fn().mockResolvedValue({ id: 'cron-run-test' }),
                update: vi.fn(),
            },
            jobScreeningQuestion: {
                deleteMany: vi.fn(),
                create: vi.fn(),
            },
            shortLinkClick: {
                findFirst: vi.fn(),
                findMany: vi.fn(),
                create: vi.fn(),
                count: vi.fn(),
                groupBy: vi.fn(),
                deleteMany: vi.fn(),
            },
            savedJob: {
                findMany: vi.fn(),
                upsert: vi.fn(),
                deleteMany: vi.fn(),
            },
            pushSubscription: {
                findMany: vi.fn(),
                upsert: vi.fn(),
                deleteMany: vi.fn(),
            },
            candidateTag: {
                findMany: vi.fn(),
                create: vi.fn(),
                count: vi.fn(),
                deleteMany: vi.fn(),
            },
            // The deprecated employer_plans table: the Employer plan is retired
            // and its code deleted (phase 4 of the 2027 re-price), so nothing
            // reads or writes it. The reads stay mocked for the guards that
            // assert a route never touches it; a write would throw here.
            employerPlan: {
                findUnique: vi.fn(),
                findFirst: vi.fn(),
                findMany: vi.fn(),
                count: vi.fn(),
            },
            // 5-post pack rows (2027 re-price, phase 2): lib/post-packs.ts and
            // app/api/webhooks/stripe/post-pack-checkout.ts. The table is empty
            // unless a test says otherwise: reads find nothing, counts are 0 and
            // a conditional write matches no row.
            employerPostPack: {
                findUnique: vi.fn().mockResolvedValue(null),
                findFirst: vi.fn().mockResolvedValue(null),
                findMany: vi.fn().mockResolvedValue([]),
                count: vi.fn().mockResolvedValue(0),
                create: vi.fn(),
                update: vi.fn(),
                updateMany: vi.fn().mockResolvedValue({ count: 0 }),
            },
            // Guides store rows (lib/guides): the Stripe webhook checks every
            // unmatched refund and dispute against them, and the purge cron
            // anonymizes them. Empty unless a test says otherwise.
            guidePurchase: {
                findUnique: vi.fn().mockResolvedValue(null),
                findFirst: vi.fn().mockResolvedValue(null),
                findMany: vi.fn().mockResolvedValue([]),
                count: vi.fn().mockResolvedValue(0),
                create: vi.fn(),
                upsert: vi.fn(),
                update: vi.fn(),
                updateMany: vi.fn().mockResolvedValue({ count: 0 }),
            },
            $queryRaw: vi.fn(),
            // Batch form only (array of PrismaPromises). Test files that need
            // the interactive callback form define their own module mock.
            $transaction: vi.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
        },
    };
});

// Mock Sentry — its real getEnv() pulls SUPABASE_SERVICE_ROLE_KEY / CRON_SECRET
// which aren't set in unit tests. Stub the surface the codebase uses.
vi.mock('@/lib/sentry', () => {
    return {
        initSentry: vi.fn(),
        captureException: vi.fn(),
        captureMessage: vi.fn(),
        setUser: vi.fn(),
        addBreadcrumb: vi.fn(),
        withSentry: <T extends (...args: unknown[]) => Promise<unknown>>(fn: T) => fn,
        default: {
            init: vi.fn(),
            captureException: vi.fn(),
            captureMessage: vi.fn(),
            setUser: vi.fn(),
            addBreadcrumb: vi.fn(),
            withSentry: <T extends (...args: unknown[]) => Promise<unknown>>(fn: T) => fn,
        },
    };
});

// Mock email service
vi.mock('@/lib/email-service', () => {
    return {
        sendWelcomeEmail: vi.fn().mockResolvedValue({ success: true }),
        isEmailSuppressed: vi.fn().mockResolvedValue(false),
        sendConfirmationEmail: vi.fn().mockResolvedValue({ success: true }),
        sendRenewalConfirmationEmail: vi.fn().mockResolvedValue({ success: true }),
        sendExpiryWarningEmail: vi.fn().mockResolvedValue({ success: true }),
        // 5-post pack purchase notice (2027 re-price, phase 2): the pack webhook.
        sendPostPackPurchasedEmail: vi.fn().mockResolvedValue({ success: true }),
    };
});

// Reset all mocks before each test
beforeEach(() => {
    vi.clearAllMocks();
});

// Mock environment variables
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
// Service-role key — some modules (e.g. lib/supabase-storage.ts) instantiate a
// service client at import time; without this they throw "supabaseKey is
// required" during test collection. DB calls are mocked, so the value is inert.
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';
process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000';
// NODE_ENV is set via vitest config
