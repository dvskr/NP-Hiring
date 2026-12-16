/**
 * The page after payment (/success) as a pure function: the last answer of
 * GET /api/verify-checkout-session in, the state to show out (unit C2).
 *
 *   checking      before the first answer
 *   going_live    Stripe says paid; our webhook has not made the post live yet.
 *                 Asked again every CHECK_EVERY_MS for CHECK_FOR_MS, then the
 *                 page rests here: it never says live before the record does
 *   live          paid and live; employerJobId only when the server bound the
 *                 checkout to this browser (its own cookie check)
 *   not_paid      402: Stripe says the session is unpaid
 *   unreachable   no answer, or any answer we cannot read as one of the above
 *                 (while going live, such an answer keeps the page going live
 *                 and asking, since Stripe has already said paid)
 *   no_payment    opened without a checkout session: the page sends the
 *                 visitor to the dashboard (which sends a signed out visitor
 *                 to log in)
 *
 * The local draft is cleared only once Stripe says paid (going_live or live),
 * and never for a post paid from the AI connector (?via=assistant), which did
 * not come from this device's draft. The page owns no wording: each state's
 * words come from the post checklist's copy (paymentWordsFor).
 *
 * Nothing here trusts the address: the posting id comes from the server's
 * answer, and the post's checklist is then read for the signed-in owner only
 * (GET /api/employer/post-checklist).
 */
import { paymentStateWords, type PaymentState } from '@/lib/employer/post-checklist/copy';

/** How often a slow webhook is asked again. */
export const CHECK_EVERY_MS = 5_000;
/** How long the page keeps asking before it rests in "going live". */
export const CHECK_FOR_MS = 120_000;

/** A posting id as the checklist route accepts it. */
const POSTING_ID = /^[A-Za-z0-9_-]{1,64}$/;

const STATUS_NOT_PAID = 402;
const STATUS_ACCEPTED = 202;
const STATUS_OK = 200;

export type CheckoutState = 'checking' | 'going_live' | 'live' | 'not_paid' | 'unreachable' | 'no_payment';

/** One answer of the verify route. `status` 0 means no answer arrived (the network, or a body that was not JSON). */
export interface VerifyAnswer {
  status: number;
  body: unknown;
}

export interface OutcomeContext {
  /** Whether this tab holds a checkout session id at all. */
  hasSession: boolean;
  /** Time since the page started asking. */
  elapsedMs: number;
  /** 'assistant' for a post paid from the AI connector (?via=assistant). */
  channel?: 'web' | 'assistant';
  /** The state shown before this answer. */
  previous?: CheckoutState;
}

export interface CheckoutOutcome {
  state: CheckoutState;
  /** Clear the post draft kept on this device. */
  clearDraft: boolean;
  /** Ask again after this long, or null to stop asking. */
  nextCheckMs: number | null;
  /** The posting this browser paid for, when the server bound it to this browser. */
  employerJobId: string | null;
  jobTitle: string | null;
  jobSlug: string | null;
  /** What Stripe charged, for the purchase event, once Stripe says paid. */
  purchaseCents: number | null;
}

interface VerifyBody {
  paid?: unknown;
  processing?: unknown;
  amountCents?: unknown;
  jobTitle?: unknown;
  jobSlug?: unknown;
  employerJobId?: unknown;
}

const EMPTY: CheckoutOutcome = {
  state: 'checking',
  clearDraft: false,
  nextCheckMs: null,
  employerJobId: null,
  jobTitle: null,
  jobSlug: null,
  purchaseCents: null,
};

function bodyOf(answer: VerifyAnswer): VerifyBody {
  return answer.body !== null && typeof answer.body === 'object' ? (answer.body as VerifyBody) : {};
}

const text = (value: unknown): string | null => (typeof value === 'string' && value.trim() !== '' ? value : null);

function postingId(value: unknown): string | null {
  return typeof value === 'string' && POSTING_ID.test(value) ? value : null;
}

function purchaseCentsOf(body: VerifyBody): number | null {
  return body.paid === true && typeof body.amountCents === 'number' && Number.isFinite(body.amountCents) ? body.amountCents : null;
}

/** Ask again in CHECK_EVERY_MS while that still falls inside CHECK_FOR_MS. */
function nextCheck(elapsedMs: number): number | null {
  return elapsedMs + CHECK_EVERY_MS <= CHECK_FOR_MS ? CHECK_EVERY_MS : null;
}

function paidOutcome(answer: VerifyAnswer, body: VerifyBody, ctx: OutcomeContext): CheckoutOutcome {
  const goingLive = answer.status === STATUS_ACCEPTED || body.processing === true;
  return {
    state: goingLive ? 'going_live' : 'live',
    clearDraft: ctx.channel !== 'assistant',
    nextCheckMs: goingLive ? nextCheck(ctx.elapsedMs) : null,
    employerJobId: goingLive ? null : postingId(body.employerJobId),
    jobTitle: text(body.jobTitle),
    jobSlug: text(body.jobSlug),
    purchaseCents: purchaseCentsOf(body),
  };
}

export function checkoutOutcome(answer: VerifyAnswer | null, ctx: OutcomeContext): CheckoutOutcome {
  if (!ctx.hasSession) return { ...EMPTY, state: 'no_payment' };
  if (answer === null) return EMPTY;
  if (answer.status === STATUS_NOT_PAID) return { ...EMPTY, state: 'not_paid' };
  const body = bodyOf(answer);
  const paidAnswer = answer.status === STATUS_OK || answer.status === STATUS_ACCEPTED;
  if (paidAnswer && body.paid === true) return paidOutcome(answer, body, ctx);
  // Stripe already said paid: one bad answer while going live is a blip, not news. Keep asking.
  if (ctx.previous === 'going_live') {
    return { ...EMPTY, state: 'going_live', clearDraft: ctx.channel !== 'assistant', nextCheckMs: nextCheck(ctx.elapsedMs) };
  }
  return { ...EMPTY, state: 'unreachable' };
}

// ─── The renewal's page (unit X3) ──────────────────────────────────────────

/**
 * /employer/renewal-success reads GET /api/verify-renewal-session, which
 * answers in its own way:
 *
 *   200 { processing: true }    paid; our webhook has not recorded the charge
 *   200 { processing: false }   the renewal is in, with the end date it wrote
 *   400                         not a paid renewal session
 *   anything else               we cannot tell
 *
 * The same states, timings and blip rule as the new post's page. No draft is
 * involved, and the post itself is read for its owner afterwards
 * (app/employer/renewal-success/actions.ts), never from this answer.
 */
export interface RenewalOutcome {
  state: CheckoutState;
  /** Ask again after this long, or null to stop asking. */
  nextCheckMs: number | null;
  jobTitle: string | null;
  jobSlug: string | null;
  /** The end date the renewal wrote, ISO 8601; null until the renewal is in, or when it is not a date. */
  expiresAt: string | null;
  /** What Stripe charged, for the purchase event, once Stripe says paid. */
  purchaseCents: number | null;
}

interface RenewalBody {
  processing?: unknown;
  amountCents?: unknown;
  expiresAt?: unknown;
  jobTitle?: unknown;
  jobSlug?: unknown;
}

const STATUS_BAD_REQUEST = 400;

const RENEWAL_EMPTY: RenewalOutcome = {
  state: 'checking',
  nextCheckMs: null,
  jobTitle: null,
  jobSlug: null,
  expiresAt: null,
  purchaseCents: null,
};

const isoDate = (value: unknown): string | null =>
  typeof value === 'string' && value !== '' && !Number.isNaN(Date.parse(value)) ? value : null;

const cents = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);

export function renewalOutcome(answer: VerifyAnswer | null, ctx: OutcomeContext): RenewalOutcome {
  if (!ctx.hasSession) return { ...RENEWAL_EMPTY, state: 'no_payment' };
  if (answer === null) return RENEWAL_EMPTY;
  if (answer.status === STATUS_BAD_REQUEST) return { ...RENEWAL_EMPTY, state: 'not_paid' };
  const body = (answer.body !== null && typeof answer.body === 'object' ? answer.body : {}) as RenewalBody;
  if (answer.status === STATUS_OK && typeof body.processing === 'boolean') {
    const applying = body.processing;
    return {
      state: applying ? 'going_live' : 'live',
      nextCheckMs: applying ? nextCheck(ctx.elapsedMs) : null,
      jobTitle: text(body.jobTitle),
      jobSlug: text(body.jobSlug),
      expiresAt: applying ? null : isoDate(body.expiresAt),
      purchaseCents: cents(body.amountCents),
    };
  }
  // Stripe already said paid: one bad answer while going live is a blip, not news. Keep asking.
  if (ctx.previous === 'going_live') return { ...RENEWAL_EMPTY, state: 'going_live', nextCheckMs: nextCheck(ctx.elapsedMs) };
  return { ...RENEWAL_EMPTY, state: 'unreachable' };
}

const WORDS_STATE: Partial<Record<CheckoutState, PaymentState>> = {
  checking: 'checking',
  going_live: 'paid_going_live',
  not_paid: 'not_paid',
  unreachable: 'unreachable',
};

/** The heading, sentence and action labels of a payment state; null for the states the checklist shows instead. */
export function paymentWordsFor(state: CheckoutState): ReturnType<typeof paymentStateWords> | null {
  const key = WORDS_STATE[state];
  return key ? paymentStateWords(key) : null;
}
