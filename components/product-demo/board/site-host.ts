/**
 * The site's host for a demo window's address, e.g. "nphiring.com".
 * Server only: it reads config/brand.ts, whose legal-only name must never
 * reach a browser bundle (tests/security/client-bundle-brand.test.ts). A page
 * or hero on the server calls this and passes the host to the demo as a prop.
 */
import { brand } from '@/config/brand';

const FALLBACK_HOST = 'nphiring.com';

export function demoSiteHost(): string {
    try {
        return new URL(brand.baseUrl).host.replace(/^www\./, '');
    } catch {
        return FALLBACK_HOST;
    }
}
