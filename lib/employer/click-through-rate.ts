/**
 * Apply clicks per 100 views, to one decimal, as every employer analytics
 * surface shows it.
 *
 * Capped at 100. Views count real browsers only (bots and repeat loads are
 * left out) while one visitor can press Apply more than once, so on a small
 * posting the raw ratio can pass 100 percent, which reads as broken.
 */
export function clickThroughRatePercent(clicks: number, views: number): number {
  if (!(views > 0)) return 0;
  const rate = Math.round((Math.max(0, clicks) / views) * 1000) / 10;
  return Math.min(100, rate);
}
