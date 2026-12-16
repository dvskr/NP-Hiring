/**
 * buildDraftChecklist(formData, questions): what Review prints under "Set up
 * on this post", from the post form before payment. Pure, and it reads the
 * form the way checkout saves it (lib/employer/posting-checkout.ts): screening
 * questions only with Easy Apply, the first five, each with text; a knockout
 * only declines anyone when it has an answer to compare
 * (lib/applications/submit-direct.ts).
 */
import * as words from './copy';
import type { DraftChecklist } from './types';

/** The form fields Review reads, as JobPostingFormData carries them. */
export interface DraftFormFacts {
  applyOnPlatform?: boolean | null;
  applyUrl?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryPeriod?: string | null;
  contactEmail?: string | null;
  applyByChoice?: 'open' | 'date' | null;
  applyBy?: string | null;
}

/** A screening question as the form holds it. */
export interface DraftQuestion {
  text?: unknown;
  knockout?: boolean | null;
  knockoutAnswer?: string | null;
}

/** Checkout keeps at most this many questions (posting-checkout.ts). */
export const SAVED_QUESTIONS_MAX = 5;

function savedQuestions(questions: readonly DraftQuestion[] | null | undefined): DraftQuestion[] {
  return (questions ?? [])
    .slice(0, SAVED_QUESTIONS_MAX)
    .filter((q) => typeof q?.text === 'string' && q.text !== '');
}

function questionsOf(easyApply: boolean, questions: readonly DraftQuestion[] | null | undefined): DraftChecklist['questions'] {
  if (!easyApply) return null;
  const saved = savedQuestions(questions);
  const knockouts = saved.filter((q) => q.knockout === true && typeof q.knockoutAnswer === 'string' && q.knockoutAnswer.trim() !== '').length;
  return {
    count: saved.length,
    knockouts,
    text: words.screeningSummaryText(saved.length, knockouts),
    actionLabel: words.changeLinkLabel(saved.length > 0),
  };
}

export function buildDraftChecklist(
  formData: DraftFormFacts | null | undefined,
  screeningQuestions: readonly DraftQuestion[] | null | undefined,
): DraftChecklist {
  const form = formData ?? {};
  const easyApply = form.applyOnPlatform === true;
  const payGiven = [form.salaryMin, form.salaryMax].some((n) => typeof n === 'number' && Number.isFinite(n) && n > 0);
  const choice = form.applyByChoice === 'date' ? 'date' : 'open';
  const email = typeof form.contactEmail === 'string' && form.contactEmail.trim() !== '' ? form.contactEmail.trim() : null;
  return {
    applyMethod: easyApply ? 'easy_apply' : 'external',
    applyMethodText: easyApply ? words.easyApplyName() : words.externalApplyText(form.applyUrl),
    hasInbox: easyApply,
    inboxText: words.inboxItemText(easyApply),
    questions: questionsOf(easyApply, screeningQuestions),
    pay: { given: payGiven, text: words.payText(form.salaryMin, form.salaryMax, form.salaryPeriod) },
    contactEmail: email,
    closing: { choice, text: words.closingText(choice, form.applyBy) },
  };
}
