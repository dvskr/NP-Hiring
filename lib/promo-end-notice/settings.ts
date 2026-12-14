/**
 * The owner's approval of the promo-end notice and its reminder.
 *
 * Both emails (lib/promo-end-notice/copy.ts) tell employers that posting is
 * free through config.promoEndsLabel and what posting costs after it. The
 * owner approves each text by reading it: both are in the admin email
 * preview (/api/email-preview: "Promo End Notice" twice, with and without the
 * renewal line, and "Promo End Reminder").
 *
 * While PROMO_END_NOTICE_APPROVED is false the cron
 * (app/api/cron/promo-end-notice/route.ts) reads no audience, writes no row
 * and sends nothing: runPromoEndNotice (lib/promo-end-notice/run.ts) returns
 * before its first read. On the owner's yes, one commit sets it to true and
 * sets PROMO_END_NOTICE_APPROVED_ON to the day he said it (YYYY-MM-DD), and
 * updates tests/api/promo-end-notice-cron.test.ts, which pins both as shipped.
 */

/** True only once the owner has read and approved both texts. */
export const PROMO_END_NOTICE_APPROVED: boolean = false;

/** The day the owner approved them, YYYY-MM-DD; null until he does. */
export const PROMO_END_NOTICE_APPROVED_ON: string | null = null;
