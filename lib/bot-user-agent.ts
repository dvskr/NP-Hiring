import { classifyUserAgent } from '@/lib/bot-detection';

/**
 * True for a missing, implausibly short or known automated user agent.
 *
 * Kept for older callers; the rules live in lib/bot-detection.ts, the one
 * classifier every counter reads.
 */
export function isBotUserAgent(userAgent: string | null): boolean {
  return classifyUserAgent(userAgent).isBot;
}
