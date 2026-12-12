/**
 * Next.js Instrumentation Hook
 *
 * Runs at server startup BEFORE any API route modules are loaded. Three jobs:
 *   1. Initialize Sentry for the active runtime (nodejs / edge). No-op without
 *      SENTRY_DSN, so dev stays quiet.
 *   2. In production, scrub every console line (ours and the packages',
 *      Prisma's included) before it reaches the Vercel log (lib/log-scrub.ts).
 *   3. Polyfill browser globals (DOMMatrix, Path2D, ImageData) that pdfjs-dist
 *      (used by pdf-parse) requires but aren't available in Node.js.
 */

// Forwards App Router server/render errors to Sentry. Wraps the SDK's
// captureRequestError (a no-op when Sentry isn't initialized) to skip errors
// that logger.error already forwarded (F35) — otherwise a caught, logged, and
// rethrown error would produce two Sentry events.
import { captureRequestError } from '@sentry/nextjs';
import { isSentryCaptured } from '@/lib/logger';

export function onRequestError(
    ...args: Parameters<typeof captureRequestError>
): ReturnType<typeof captureRequestError> {
    if (isSentryCaptured(args[0])) {
        return;
    }
    return captureRequestError(...args);
}

export async function register() {
    // Load the matching Sentry runtime config. Importing the file runs its
    // Sentry.init(). Guarded by NEXT_RUNTIME so we don't pull the Node SDK into
    // the edge bundle or vice-versa.
    if (process.env.NEXT_RUNTIME === 'nodejs') {
        await import('./sentry.server.config');

        // B107/B108: validate required secrets at server startup — AFTER
        // Sentry init so failures can be alerted. Log-and-alert in
        // production; warn-and-continue in development; never crash startup.
        try {
            const { validateEnvironmentAtStartup } = await import('./lib/env');
            const report = validateEnvironmentAtStartup();
            const isProd = process.env.NODE_ENV === 'production';

            if (!report.ok) {
                const detail = report.issues.map((i) => `  - ${i}`).join('\n');
                if (isProd) {
                    console.error(`[instrumentation] ❌ Invalid environment variables:\n${detail}`);
                    const Sentry = await import('@sentry/nextjs');
                    Sentry.captureException(
                        new Error(`Invalid environment variables at startup: ${report.issues.join('; ')}`),
                        { tags: { area: 'env-validation' } },
                    );
                } else {
                    console.warn(`[instrumentation] ⚠️ Invalid environment variables (continuing in dev):\n${detail}`);
                }
            }

            for (const warning of report.warnings) {
                console.error(`[instrumentation] ⚠️ ${warning}`);
            }
        } catch (envErr) {
            // Env validation must never take the server down.
            console.error('[instrumentation] Environment validation failed to run:', envErr);
        }
    } else if (process.env.NEXT_RUNTIME === 'edge') {
        await import('./sentry.edge.config');
    }

    // No email address, phone number, private token or person's own text in a
    // production console line, and an error prints as its type, code and a
    // short message, never its stack. After Sentry's init, so Sentry's console
    // hooks see the scrubbed line too.
    if (process.env.NODE_ENV === 'production') {
        const { installConsoleScrub } = await import('./lib/log-scrub');
        installConsoleScrub();
    }

    if (typeof globalThis.DOMMatrix === 'undefined') {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (globalThis as any).DOMMatrix = class DOMMatrix {
            m11 = 1; m12 = 0; m13 = 0; m14 = 0;
            m21 = 0; m22 = 1; m23 = 0; m24 = 0;
            m31 = 0; m32 = 0; m33 = 1; m34 = 0;
            m41 = 0; m42 = 0; m43 = 0; m44 = 1;
            a = 1; b = 0; c = 0; d = 1; e = 0; f = 0;
            is2D = true;
            isIdentity = true;
            inverse() { return new DOMMatrix(); }
            multiply() { return new DOMMatrix(); }
            translate() { return new DOMMatrix(); }
            scale() { return new DOMMatrix(); }
            rotate() { return new DOMMatrix(); }
            transformPoint() { return { x: 0, y: 0, z: 0, w: 1 }; }
        };
    }
    if (typeof globalThis.Path2D === 'undefined') {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (globalThis as any).Path2D = class Path2D {
            addPath() { }
            closePath() { }
            moveTo() { }
            lineTo() { }
            bezierCurveTo() { }
            quadraticCurveTo() { }
            arc() { }
            arcTo() { }
            rect() { }
        };
    }
    if (typeof globalThis.ImageData === 'undefined') {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (globalThis as any).ImageData = class ImageData {
            data: Uint8ClampedArray;
            width: number;
            height: number;
            constructor(w: number = 1, h: number = 1) {
                this.width = w;
                this.height = h;
                this.data = new Uint8ClampedArray(w * h * 4);
            }
        };
    }

    console.log('[instrumentation] Browser globals polyfilled for pdf-parse compatibility');
}
