import { brand } from '@/config/brand';

/**
 * Resolves the safe origin for transactional auth links (recovery / confirmation).
 * Prefers the configured canonical baseUrl in production and allows localhost in dev.
 */
export function authLinkOrigin(requestUrl?: string): string {
  if (requestUrl) {
    try {
      const parsed = new URL(requestUrl);
      if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
        return parsed.origin;
      }
    } catch {
      // Fall through to canonical brand base URL.
    }
  }
  return brand.baseUrl.replace(/\/+$/, '');
}
