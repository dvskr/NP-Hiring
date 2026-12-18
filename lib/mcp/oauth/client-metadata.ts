import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { Redis } from '@upstash/redis';
import { brand } from '@/config/brand';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { redisKey } from '@/lib/redis-key';
import { isAcceptableRedirectUri, type StoredClient } from './clients';
import { fetchPublicJson } from './safe-fetch';

export const CLIENT_METADATA_CACHE_MIN_SECONDS = 5 * 60;
export const CLIENT_METADATA_CACHE_MAX_SECONDS = 60 * 60;
const SHARED_SECRET_METHODS: ReadonlySet<string> = new Set([
  'client_secret_basic',
  'client_secret_post',
  'client_secret_jwt',
]);

function redisClient(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

export function parseClientIdUrl(raw: string): URL | null {
  if (!raw || raw.length > 500 || raw.includes('?') || raw.includes('#')) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.href !== raw || url.protocol !== 'https:' || url.port !== '' || url.username !== '' || url.password !== '') {
    return null;
  }
  if (url.pathname === '/') return null;
  const host = url.hostname.toLowerCase();
  if (host.startsWith('[') || isIP(host) !== 0 || !host.includes('.') || host.endsWith('.')) return null;
  if (host === 'localhost' || host.endsWith('.localhost')) return null;
  if (host === brand.domain.toLowerCase() || host.endsWith(`.${brand.domain.toLowerCase()}`)) return null;
  return url;
}

function cacheTtlSeconds(cacheControl: string | null): number {
  if (!cacheControl) return CLIENT_METADATA_CACHE_MIN_SECONDS;
  const m = /max-age=(\d+)/i.exec(cacheControl);
  if (!m) return CLIENT_METADATA_CACHE_MIN_SECONDS;
  const parsed = Number.parseInt(m[1], 10);
  if (Number.isNaN(parsed)) return CLIENT_METADATA_CACHE_MIN_SECONDS;
  return Math.max(CLIENT_METADATA_CACHE_MIN_SECONDS, Math.min(CLIENT_METADATA_CACHE_MAX_SECONDS, parsed));
}

export async function resolveMetadataClient(rawClientId: string): Promise<StoredClient | null> {
  const url = parseClientIdUrl(rawClientId);
  if (!url) return null;

  const redis = redisClient();
  const cacheKey = redisKey(`oauth:cimd:v1:${createHash('sha256').update(url.href).digest('hex')}`);

  try {
    if (redis) {
      const cached = await redis.get<{ clientName: string; clientUri: string | null; redirectUris: string[] }>(cacheKey);
      if (cached && Array.isArray(cached.redirectUris) && cached.redirectUris.length > 0) {
        const upserted = await prisma.oAuthClient.upsert({
          where: { clientId: url.href },
          update: {
            clientName: cached.clientName.slice(0, 120),
            clientUri: cached.clientUri,
            redirectUris: cached.redirectUris,
          },
          create: {
            clientId: url.href,
            clientName: cached.clientName.slice(0, 120),
            clientUri: cached.clientUri,
            redirectUris: cached.redirectUris,
            tokenEndpointAuthMethod: 'none',
            grantTypes: ['authorization_code', 'refresh_token'],
          },
        });
        return upserted as unknown as StoredClient;
      }
    }
  } catch (err) {
    logger.warn('[OAuth CIMD] Redis cache read failed', { err: String(err) });
  }

  const fetched = await fetchPublicJson(url);
  if (!fetched.ok) {
    logger.warn('[OAuth CIMD] document fetch rejected', { clientId: url.href, reason: fetched.reason });
    return null;
  }

  const doc = fetched.json;
  if (doc.client_id !== url.href) return null;
  const authMethod = typeof doc.token_endpoint_auth_method === 'string' ? doc.token_endpoint_auth_method : 'none';
  if (SHARED_SECRET_METHODS.has(authMethod)) return null;

  const rawUris = Array.isArray(doc.redirect_uris) ? doc.redirect_uris : [];
  const redirectUris = rawUris.filter((u): u is string => isAcceptableRedirectUri(u));
  if (redirectUris.length === 0 || redirectUris.length !== rawUris.length || redirectUris.length > 10) {
    return null;
  }

  const clientName = typeof doc.client_name === 'string' && doc.client_name.trim()
    ? doc.client_name.trim().slice(0, 120)
    : url.hostname;
  const clientUri = typeof doc.client_uri === 'string' && /^https:\/\//i.test(doc.client_uri)
    ? doc.client_uri.slice(0, 500)
    : null;

  if (redis) {
    await redis
      .set(cacheKey, { clientName, clientUri, redirectUris }, { ex: cacheTtlSeconds(fetched.cacheControl) })
      .catch(() => undefined);
  }

  const stored = await prisma.oAuthClient.upsert({
    where: { clientId: url.href },
    update: { clientName, clientUri, redirectUris },
    create: {
      clientId: url.href,
      clientName,
      clientUri,
      redirectUris,
      tokenEndpointAuthMethod: 'none',
      grantTypes: ['authorization_code', 'refresh_token'],
    },
  });

  return stored as unknown as StoredClient;
}
