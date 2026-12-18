import { NextRequest, NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';
import { prisma } from '@/lib/prisma';
import { requireApiAdmin } from '@/lib/auth/require-api-admin';
import { redisKey } from '@/lib/redis-key';

function redisClient(): Redis | null {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) return null;
    return new Redis({ url, token });
}

function recentDayKeys(days: number): string[] {
    const out: string[] = [];
    const now = new Date();
    for (let i = 0; i < days; i += 1) {
        const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
        out.push(d.toISOString().slice(0, 10));
    }
    return out;
}

export async function GET(request: NextRequest) {
    const authError = await requireApiAdmin(request);
    if (authError) return authError;

    const rawPeriod = new URL(request.url).searchParams.get('period') ?? '30';
    const days = rawPeriod === '7' ? 7 : rawPeriod === '90' ? 90 : rawPeriod === '1' ? 1 : 30;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    try {
        const [alertsCreated, applicationsSubmitted, oauthGrants, emailsSent] = await Promise.all([
            prisma.jobAlert.count({ where: { createdAt: { gte: since } } }).catch(() => null),
            prisma.jobApplication.count({ where: { appliedAt: { gte: since } } }).catch(() => null),
            prisma.oAuthGrant.count({ where: { createdAt: { gte: since } } }).catch(() => null),
            prisma.emailSend.count({ where: { createdAt: { gte: since } } }).catch(() => null),
        ]);

        const toolPageCounts = new Map<string, { uses: number; signedInUses: number }>();
        const redis = redisClient();
        if (redis) {
            const dayKeys = recentDayKeys(days);
            const [allHashes, signedHashes] = await Promise.all([
                Promise.all(dayKeys.map((d) => redis.hgetall<Record<string, number>>(redisKey(`tools:usage:v1:${d}`)).catch(() => null))),
                Promise.all(dayKeys.map((d) => redis.hgetall<Record<string, number>>(redisKey(`tools:usage:signed:v1:${d}`)).catch(() => null))),
            ]);
            for (const h of allHashes) {
                if (!h) continue;
                for (const [slug, count] of Object.entries(h)) {
                    const prev = toolPageCounts.get(slug) ?? { uses: 0, signedInUses: 0 };
                    prev.uses += Number(count) || 0;
                    toolPageCounts.set(slug, prev);
                }
            }
            for (const h of signedHashes) {
                if (!h) continue;
                for (const [slug, count] of Object.entries(h)) {
                    const prev = toolPageCounts.get(slug) ?? { uses: 0, signedInUses: 0 };
                    prev.signedInUses += Number(count) || 0;
                    toolPageCounts.set(slug, prev);
                }
            }
        }

        const platformRows = [
            { key: 'job-alerts', name: 'Job Alerts', group: 'Core platform tools', counts: 'New alerts created', uses: alertsCreated, signedInUses: null, href: '/job-alerts' },
            { key: 'easy-apply', name: 'On-Platform Easy Apply', group: 'Core platform tools', counts: 'Applications submitted', uses: applicationsSubmitted, signedInUses: null, href: '/jobs' },
            { key: 'mcp-connect', name: 'AI Assistant Connectors (MCP)', group: 'Connect', counts: 'OAuth grants approved', uses: oauthGrants, signedInUses: oauthGrants, href: '/ai-assistants' },
            { key: 'emails-sent', name: 'Automated & Alert Emails', group: 'Email engine', counts: 'Messages delivered', uses: emailsSent, signedInUses: null, href: '/admin/email' },
        ];

        const beaconRows = [...toolPageCounts.entries()]
            .sort((a, b) => b[1].uses - a[1].uses)
            .map(([slug, counts]) => ({
                key: `tool-${slug}`,
                name: slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
                group: 'Free calculators & tools',
                counts: 'Tool page sessions',
                uses: counts.uses,
                signedInUses: counts.signedInUses,
                href: `/tools/${slug}`,
            }));

        return NextResponse.json({
            period: { key: String(days), label: days === 1 ? 'Last 24 hours' : `Last ${days} days` },
            rows: [...platformRows, ...beaconRows],
        });
    } catch (err) {
        return NextResponse.json(
            { error: err instanceof Error ? err.message : 'Failed to load tools usage' },
            { status: 500 },
        );
    }
}
