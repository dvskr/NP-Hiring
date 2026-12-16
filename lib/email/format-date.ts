/**
 * Dates as an email reader should see them: in US Central time, with the zone
 * named.
 *
 * Bare toLocaleDateString() on Vercel formats in UTC, so a posting bought at
 * 9 PM Central and expiring at 02:00 UTC sixty days later was announced as
 * expiring on the next calendar day. Expiry dates in these emails are money
 * adjacent (a renewal deadline, prepaid posts about to lapse), so the zone is
 * fixed and printed. Central matches the support hours the site quotes and
 * the admin panel (lib/format-ct.ts).
 *
 * Imports nothing, so pure template builders can use it.
 */

const TIME_ZONE = 'America/Chicago';
const ZONE_LABEL = 'CT';

/**
 * ICU puts a narrow no-break space before AM/PM; some mail clients render it
 * as a box, so every kind of space becomes a plain one.
 */
function plainSpaces(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** "Wednesday, August 12, 2026 at 6:30 PM CT" */
export function formatCtDateTime(date: Date): string {
  const day = date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: TIME_ZONE,
  });
  const time = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: TIME_ZONE,
  });
  return plainSpaces(`${day} at ${time} ${ZONE_LABEL}`);
}

/** Days since the epoch of the Central calendar date `date` falls on. */
function ctDayNumber(date: Date): number {
  const [year, month, day] = date
    .toLocaleDateString('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: TIME_ZONE })
    .split('-')
    .map(Number);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

/**
 * Whole Central calendar days from `now` to `target`: 0 on the same CT date,
 * 1 when the target is tomorrow in CT. The emails print the CT date next to
 * this count, so it has to be counted on the same calendar; rounding up the
 * hours said "in 2 days, on Thursday" when Thursday was tomorrow.
 */
export function ctCalendarDaysUntil(target: Date, now: Date): number {
  return ctDayNumber(target) - ctDayNumber(now);
}

/** "today", "tomorrow" or "in 5 days", from ctCalendarDaysUntil. */
export function ctDaysPhrase(days: number): string {
  if (days <= 0) return 'today';
  if (days === 1) return 'tomorrow';
  return `in ${days} days`;
}

/** "August 12, 2026", the calendar date in Central time. */
export function formatCtDate(date: Date): string {
  return plainSpaces(
    date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: TIME_ZONE,
    }),
  );
}
