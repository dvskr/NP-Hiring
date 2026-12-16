/**
 * The employer's own share links for a post, tracked through the per-job
 * short links (/r/ plus a platform letter plus the first 8 hex digits of the
 * job id, lib/shortlinks/job-links.ts) with the tag ?r=employer-share. The
 * short link route records each visit in shortlink_clicks under that tag,
 * which is the proof the checklist's share row reads. No new table.
 *
 *   Copy link   /r/s{8 hex}   platform copied-link
 *   LinkedIn    /r/l{8 hex}   platform linkedin
 *   Email       /r/e{8 hex}   platform email
 *
 * The path shape is jobLinkPath's, written out here so this file stays pure
 * (job-links.ts also holds the database lookup); share-links.test.ts pins
 * that the two agree.
 */
import { PLATFORM_BY_LETTER } from '@/lib/shortlinks/campaigns';
import { shareEmailBody, shareEmailSubject } from './copy-email';
import { EMPLOYER_SHARE_TAG } from './policy';
import type { ShareLinks } from './types';

export const SHARE_LETTERS = { copy: 's', linkedin: 'l', email: 'e' } as const;

const ID_PREFIX = /^[0-9a-f]{8}/;

/** The first 8 hex digits of a job id, lowercased, or null when it has none. */
function idPrefix(jobId: string): string | null {
  return typeof jobId === 'string' ? jobId.toLowerCase().match(ID_PREFIX)?.[0] ?? null : null;
}

/** The short link codes the employer's visits are stored under, as shortlink_clicks.code holds them. */
export function employerShareCodes(jobId: string): string[] {
  const prefix = idPrefix(jobId);
  if (!prefix) return [];
  return Object.values(SHARE_LETTERS)
    .filter((letter) => PLATFORM_BY_LETTER[letter])
    .map((letter) => `${letter}${prefix}`);
}

function trackedUrl(base: string, letter: string, prefix: string): string {
  return `${base}/r/${letter}${prefix}?r=${EMPLOYER_SHARE_TAG}`;
}

/**
 * The three links for a post, or null for an id the short link cannot carry
 * (a short link the route cannot resolve must never be handed out).
 */
export function employerShareLinks(jobId: string, title: string, baseUrl: string): ShareLinks | null {
  const prefix = idPrefix(jobId);
  if (!prefix) return null;
  const base = baseUrl.replace(/\/+$/, '');
  const linkedinTarget = trackedUrl(base, SHARE_LETTERS.linkedin, prefix);
  const emailTarget = trackedUrl(base, SHARE_LETTERS.email, prefix);
  return {
    copy: trackedUrl(base, SHARE_LETTERS.copy, prefix),
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(linkedinTarget)}`,
    email: `mailto:?subject=${encodeURIComponent(shareEmailSubject(title))}&body=${encodeURIComponent(shareEmailBody(title, emailTarget))}`,
  };
}
