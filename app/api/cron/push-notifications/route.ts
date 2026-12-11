import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import webpush from 'web-push'
import { verifyCronOrAdmin } from '@/lib/auth/verify-cron-or-admin';
import { sendCronFailureAlert } from '@/lib/discord-notifier';
import { withCronTracking } from '@/lib/cron/track';
import { logger } from '@/lib/logger';
import { brand } from '@/config/brand';
import { displayJobTitle } from '@/lib/display-job-title';
import { isOutboundPaused } from '@/lib/outbound-kill-switch';
import { outboundPausedRun } from '@/lib/cron/outbound-pause';

export const maxDuration = 120 // 2 minutes — push notifications to subscribers

// Set VAPID details (NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY)
const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || ''
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || ''

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
    webpush.setVapidDetails(
        `mailto:${brand.email.contact}`,
        VAPID_PUBLIC_KEY,
        VAPID_PRIVATE_KEY
    )
}

/** The metrics, and the skipped field of the body, of a run without the keys. */
const NOT_CONFIGURED = 'not configured'

/**
 * The run when the VAPID keys are not set: push notifications are not
 * switched on, which is a state and not a failure. It used to answer 500 every
 * day, and the batch dispatcher reported that as a failed cron. It now answers
 * 200 and is recorded as a successful run that sent nothing, with one info
 * line. It reads no rows and sends nothing; a real failure still answers 500.
 */
function notConfiguredRun() {
    logger.info('[CRON:push-notifications] Skipped: not configured (NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY are not both set)')
    return {
        response: NextResponse.json({
            success: true,
            skipped: NOT_CONFIGURED,
            reason: 'VAPID keys not configured',
            sent: 0,
        }),
        metrics: { skipped: NOT_CONFIGURED, sent: 0 },
    }
}

export async function GET(request: NextRequest) {
    const authError = await verifyCronOrAdmin(request);
    if (authError) return authError;

    try {
        return await withCronTracking('push-notifications', async () => {
            // Emergency brake (lib/outbound-kill-switch.ts). Push notifications
            // are not email, so sendAndLog never sees them: this check is their
            // only brake. First in the tracked run, before the VAPID keys and
            // the job query, so a pause costs nothing and is recorded as a run
            // that sent nothing (lib/cron/outbound-pause.ts).
            if (isOutboundPaused()) return outboundPausedRun()

            if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return notConfiguredRun()

            // Get top 3 new jobs from last 24 hours
            const oneDayAgo = new Date()
            oneDayAgo.setDate(oneDayAgo.getDate() - 1)

            const newJobs = await prisma.job.findMany({
                where: {
                    isPublished: true,
                    // Never a free copy of a live paid post (lib/paid-post-twins.ts).
                    shadowedByJobId: null,
                    createdAt: { gt: oneDayAgo },
                    OR: [
                        { expiresAt: null },
                        { expiresAt: { gt: new Date() } },
                    ],
                },
                orderBy: [
                    { isFeatured: 'desc' },
                    { createdAt: 'desc' },
                ],
                take: 3,
                select: { id: true, title: true, employer: true, location: true },
            })

            if (newJobs.length === 0) {
                return {
                    response: NextResponse.json({ success: true, message: 'No new jobs', sent: 0 }),
                    metrics: { newJobs: 0, sent: 0 },
                }
            }

            const payload = JSON.stringify({
                title: `${newJobs.length} New ${brand.niche.short} Job${newJobs.length > 1 ? 's' : ''}`,
                body: newJobs.map(j => `${displayJobTitle(j.title)} at ${j.employer}`).join('\n'),
                url: '/jobs',
                icon: '/icon-192x192.png',
                badge: '/favicon-48x48.png',
            })

            // Get all subscriptions
            const subscriptions = await prisma.pushSubscription.findMany()

            let sent = 0
            const staleIds: string[] = []

            for (const sub of subscriptions) {
                try {
                    await webpush.sendNotification(
                        {
                            endpoint: sub.endpoint,
                            keys: { p256dh: sub.p256dh, auth: sub.auth },
                        },
                        payload
                    )
                    sent++
                } catch (error: unknown) {
                    const statusCode = (error as { statusCode?: number })?.statusCode
                    // Remove expired/invalid subscriptions
                    if (statusCode === 410 || statusCode === 404) {
                        staleIds.push(sub.id)
                    }
                }
            }

            // Clean up stale subscriptions
            if (staleIds.length > 0) {
                await prisma.pushSubscription.deleteMany({
                    where: { id: { in: staleIds } },
                })
            }

            return {
                response: NextResponse.json({
                    success: true,
                    sent,
                    staleRemoved: staleIds.length,
                    totalSubscriptions: subscriptions.length,
                    timestamp: new Date().toISOString(),
                }),
                metrics: {
                    newJobs: newJobs.length,
                    sent,
                    staleRemoved: staleIds.length,
                    totalSubscriptions: subscriptions.length,
                },
            }
        })
    } catch (error) {
        await sendCronFailureAlert('push-notifications', error);
        logger.error('Push notification cron error', error)
        return NextResponse.json({ error: 'Push notification failed' }, { status: 500 })
    }
}
