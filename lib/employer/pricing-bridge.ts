/**
 * Normalizes NP Hiring's native launch-promo + 2027 ladder config (lib/config.ts)
 * for shared employer UI & demo copy modules without altering core pricing rules.
 */
import { config } from '@/lib/config';

export interface CreditPackBrief {
  readonly id: string;
  readonly name: string;
  readonly credits: number;
  readonly price: number;
  readonly priceCents: number;
  readonly savingsPercent: number;
  readonly description: string;
}

const PACK_SAVINGS = Math.round(((config.postingPrice * config.packPosts - config.packPrice) / (config.postingPrice * config.packPosts)) * 100);

export const employerPricing = {
  get durationDays() { return config.durationDays; },
  get firstPostPrice() { return config.introPrice; },
  get postingPrice() { return config.postingPrice; },
  get renewalPrice() { return config.renewalPrice; },
  get proRenewalPrice() { return config.proRenewalPrice; },
  get unlocksPerPost() { return config.limits.candidateUnlocksPerPosting; },
  get messagesPerPost() { return config.limits.inmailsPerPosting; },
  isPromoActive: (now?: Date) => config.isPromoActive(now),
  promoEndsLabel: config.promoEndsLabel,
  ladderStartsLabel: config.ladderStartsLabel,
  firstPostDiscountDollars: () => Math.max(0, config.postingPrice - config.introPrice),
  firstPostDiscountPercent: () => Math.round(((config.postingPrice - config.introPrice) / config.postingPrice) * 100),
  renewalDiscountPercent: () => Math.round(((config.postingPrice - config.renewalPrice) / config.postingPrice) * 100),
  creditPacks: [
    {
      id: 'pack_5',
      name: '5-Post Pack',
      credits: config.packPosts,
      price: config.packPrice,
      priceCents: config.stripePackPriceInCents,
      savingsPercent: PACK_SAVINGS,
      description: 'Five 60-day featured posts, usable over 12 months.',
    },
  ] as readonly CreditPackBrief[],
  largestPack: (): CreditPackBrief => ({
    id: 'pack_5',
    name: '5-Post Pack',
    credits: config.packPosts,
    price: config.packPrice,
    priceCents: config.stripePackPriceInCents,
    savingsPercent: PACK_SAVINGS,
    description: 'Five 60-day featured posts, usable over 12 months.',
  }),
  maxPackSavingsPercent: () => PACK_SAVINGS,
  creditPackPerPostPrice: (pack: CreditPackBrief) => Math.round(pack.price / pack.credits),
};
