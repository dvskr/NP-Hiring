/**
 * How the post checklist prints dates, counts and money. Part of the copy
 * module: import it through copy.ts. Dates are calendar days in US Central
 * time, the zone the employer emails print (lib/email/format-date.ts).
 */
import { formatCtDate } from '@/lib/email/format-date';

const TIME_ZONE = 'America/Chicago';
const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/** "February 10, 2027" */
export function formatDay(date: Date): string {
  return formatCtDate(date);
}

/** "Dec 12" */
export function formatShortDay(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: TIME_ZONE });
}

/** "1 visit", "2 visits", "1,843 views" */
export function countText(n: number, one: string, many: string): string {
  return `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
}

/** "$249", "$85.50" */
export function moneyText(dollars: number): string {
  const fraction = Number.isInteger(dollars) ? 0 : 2;
  return `$${dollars.toLocaleString('en-US', { minimumFractionDigits: fraction, maximumFractionDigits: fraction })}`;
}

/** "three" for 3, digits from 11 on. */
export function numberWord(n: number): string {
  return Number.isInteger(n) && n >= 0 && n < NUMBER_WORDS.length ? NUMBER_WORDS[n] : String(n);
}
