import { NextRequest, NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';
import { redisKey } from '@/lib/redis-key';
import { readJsonObject } from '@/lib/request-body';

const SAFE_SLUG = /^[a-z0-9-]{2,64}$/;

function redisClient(): Redis | null {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) return null;
    return new Redis({ url, token });
}

export async function POST(request: NextRequest) {
    try {
        const body = await readJsonObject(request);
        const slug = typeof body?.tool === 'string' ? body.tool.trim().toLowerCase() : '';
        if (!SAFE_SLUG.test(slug)) {
            return new NextResponse(null, { status: 400 });
        }

        const redis = redisClient();
        if (redis) {
            const day = new Date().toISOString().slice(0, 10);
            const hasSession = request.cookies.getAll().some((c) => c.name.includes('sb-') && c.name.includes('auth-token'));
            const key = redisKey(`tools:usage:v1:${day}`);
            const signedKey = redisKey(`tools:usage:signed:v1:${day}`);
            await Promise.allSettled([
                redis.hincrby(key, slug, 1),
                redis.expire(key, 60 * 60 * 24 * 120),
                ...(hasSession ? [redis.hincrby(signedKey, slug, 1), redis.expire(signedKey, 60 * 60 * 24 * 120)] : []),
            ]);
        }
        return new NextResponse(null, { status: 204 });
    } catch {
        return new NextResponse(null, { status: 204 });
    }
}
