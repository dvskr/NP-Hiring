import { publicBrand } from '@/config/brand-public';

export type ReviewLineId = 'L1' | 'L2';

export interface ReviewLineView {
  readonly line: ReviewLineId;
  readonly site: string;
  readonly href: string;
}

export const WRITE_A_REVIEW = 'Write a review';
export const NOT_NOW = 'Not now';
export const NOT_NOW_MONTHS = 6;

export function reviewLineText(line: ReviewLineId, site: string): string {
  return line === 'L1'
    ? `Help other employers decide where to post: review ${publicBrand.name} on ${site}.`
    : `Tell other nurse practitioners what applying here was like: review ${publicBrand.name} on ${site}.`;
}

export function lineStorageKey(line: ReviewLineId): string {
  return `np_hiring:review-line:${line}:hidden-until`;
}

export function hiddenUntil(now: Date): Date {
  const until = new Date(now.getTime());
  until.setUTCMonth(until.getUTCMonth() + NOT_NOW_MONTHS);
  return until;
}

export function isLineHidden(stored: string | null, now: Date): boolean {
  if (!stored) return false;
  const until = Date.parse(stored);
  return Number.isFinite(until) && until > now.getTime();
}
