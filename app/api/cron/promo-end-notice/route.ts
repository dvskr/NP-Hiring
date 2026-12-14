import { NextRequest, NextResponse } from 'next/server';
import { brand } from '@/config/brand';
import { verifyCronOrAdmin } from '@/lib/auth/verify-cron-or-admin';
import { withCronTracking } from '@/lib/cron/track';
import { sendCronFailureAlert } from '@/lib/discord-notifier';
import { logger } from '@/lib/logger';
import { isOutboundPaused } from '@/lib/outbound-kill-switch';
import { buildSegmentRecipients } from '@/lib/admin/broadcast-recipients';
import { promoEndMailer } from '@/lib/promo-end-notice/mailer';
import { isRenewalCheckoutOpen } from '@/lib/promo-end-notice/renewal-open';
import { runPromoEndNotice } from '@/lib/promo-end-notice/run';
import { prismaPromoEndStore } from '@/lib/promo-end-notice/store';

/**
 * Four times a day (15, 17, 19 and 21 UTC): tells this board's employers that
 * free posting ends on config.promoEndsLabel, once, and reminds those who
 * have not posted since, once, from December 29 (lib/promo-end-notice/run.ts).
 *
 * Built off: until the owner approves both texts
 * (PROMO_END_NOTICE_APPROVED in lib/promo-end-notice/settings.ts) a run reads
 * nothing and sends nothing, and it does nothing once the promo is over or
 * while automated sending is paused. Every run is recorded as a cron run, so
 * the cron watchdog sees it succeed each day.
 *
 * The run stops taking recipients after PROMO_END_TIME_BUDGET_MS, inside
 * this limit; the next run goes on with the rest. A run that the email
 * provider stops (five sends in a row not taken) alerts like a failed cron.
 */
export const maxDuration = 300;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export async function GET(request: NextRequest) {
    const authError = await verifyCronOrAdmin(request);
    if (authError) return authError;

    try {
        return await withCronTracking('promo-end-notice', async () => {
            const run = await runPromoEndNotice({
                store: prismaPromoEndStore,
                mailer: promoEndMailer,
                audience: () => buildSegmentRecipients('employers'),
                clock: () => new Date(),
                isPaused: isOutboundPaused,
                renewalCheckoutOpen: isRenewalCheckoutOpen,
                teamInbox: brand.email.support,
                // A run the provider stopped alerts as a failed cron does.
                alert: (message) => sendCronFailureAlert('promo-end-notice', new Error(message)),
                sleep,
            });
            logger.info('promo-end-notice complete', { outcome: run.outcome });
            const metrics = run.outcome === 'ran'
                ? { outcome: run.outcome, started: run.started, steps: run.steps }
                : { outcome: run.outcome };
            return { response: NextResponse.json({ success: true, ...metrics }), metrics };
        });
    } catch (error) {
        await sendCronFailureAlert('promo-end-notice', error);
        logger.error('Cron promo-end-notice error', error);
        return NextResponse.json({ error: 'Promo-end notice run failed' }, { status: 500 });
    }
}
