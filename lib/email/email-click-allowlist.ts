import { brand } from '@/config/brand';

export function isAllowedEmailClickTarget(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const ownHost = new URL(brand.baseUrl).hostname.replace(/^www\./, '');
    const targetHost = parsed.hostname.replace(/^www\./, '');
    return targetHost === ownHost || targetHost.endsWith(`.${ownHost}`);
  } catch {
    return false;
  }
}
