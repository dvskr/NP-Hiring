/**
 * Screening questions as the builder holds them, the questions it suggests,
 * and the rules for an automatic decline (components/ScreeningQuestionsBuilder.tsx).
 * Pure, so the rules can be tested without a browser.
 *
 * A suggestion is added as a plain required question. None declines anyone:
 * an automatic decline is turned on by the employer for one question at a
 * time, and the builder then says what happens to the applicant. A question
 * a saved post already declines on keeps its rule.
 *
 * submit-direct (lib/applications/submit-direct.ts) compares an answer with
 * the decline answer without regard to case, so "no" here declines "No".
 */
const US_STATES: Readonly<Record<string, string>> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California',
  CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida',
  GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana',
  IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine',
  MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi',
  MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire',
  NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota',
  OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island',
  SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah',
  VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin',
  WY: 'Wyoming',
};
function extractStateName(text: string): string | null {
  const lower = text.toLowerCase();
  for (const name of Object.values(US_STATES)) {
    if (lower.includes(name.toLowerCase())) return name;
  }
  const m = text.match(/\b([A-Z]{2})\b/);
  return m && US_STATES[m[1]] ? US_STATES[m[1]] : null;
}
import { workModeNeedsState } from '@/lib/employer/location-state';

/** A post asks at most this many (the checkout keeps the first five). */
export const MAX_SCREENING_QUESTIONS = 5;

export type ScreeningQuestionType = 'boolean' | 'text' | 'select' | 'number';

export interface ScreeningQuestion {
  id: string;
  text: string;
  type: ScreeningQuestionType;
  options: string[];
  required: boolean;
  knockout: boolean;
  knockoutAnswer: string;
}

/** A question the builder offers. It carries no decline. */
export interface SuggestedQuestion {
  text: string;
  type: ScreeningQuestionType;
}

const CERTIFICATION: SuggestedQuestion = { text: 'Do you have an active FNP-C certification?', type: 'boolean' };

const GENERAL: readonly SuggestedQuestion[] = [
  { text: 'Do you hold an active DEA license?', type: 'boolean' },
  { text: 'How many years of nurse practitioner experience do you have?', type: 'number' },
  { text: 'Do you have prescriptive authority?', type: 'boolean' },
  { text: 'Are you open to weekend or on-call shifts?', type: 'boolean' },
  { text: 'What is your earliest available start date?', type: 'text' },
  { text: 'Do you have telehealth/telehealth experience?', type: 'boolean' },
];

export function stateLicenseQuestion(state: string): string {
  const place = state === 'District of Columbia' ? 'the District of Columbia' : state;
  return `Are you licensed to practice in ${place}?`;
}

/** The state a hybrid or in-person role is placed in, or null (remote, unknown, no state typed yet). */
function roleState(mode: string | null | undefined, location: string | null | undefined): string | null {
  if (!workModeNeedsState(mode)) return null;
  const text = (location ?? '').trim();
  return text === '' ? null : extractStateName(text);
}

/**
 * The questions to offer for a role. The state license question is offered
 * only for a hybrid or in-person role whose location names its state: a
 * remote role has no one state for it to ask about.
 */
export function suggestedQuestions(role: { mode?: string | null; location?: string | null }): SuggestedQuestion[] {
  const state = roleState(role.mode, role.location);
  const local = state ? [{ text: stateLicenseQuestion(state), type: 'boolean' as const }] : [];
  return [CERTIFICATION, ...local, ...GENERAL];
}

/** A suggestion as a question of the post: required, and declining no one. */
export function questionFromSuggestion(suggestion: SuggestedQuestion, id: string): ScreeningQuestion {
  return { id, text: suggestion.text, type: suggestion.type, options: [], required: true, knockout: false, knockoutAnswer: '' };
}

/** Whether the builder offers the decline switch: on a Yes or No question, or where a saved post already has an answer to decline on. */
export function canDecline(question: Pick<ScreeningQuestion, 'type' | 'knockoutAnswer'>): boolean {
  return question.type === 'boolean' || question.knockoutAnswer.trim() !== '';
}

/**
 * The decline turned on or off. On, a Yes or No question declines on No
 * unless an answer was already chosen; off, the answer is kept so turning it
 * on again restores it (nothing declines while it is off).
 */
export function withKnockout(question: Readonly<ScreeningQuestion>, on: boolean): ScreeningQuestion {
  if (!on) return { ...question, knockout: false };
  const answer = question.knockoutAnswer.trim() || (question.type === 'boolean' ? 'no' : '');
  return { ...question, knockout: true, knockoutAnswer: answer };
}

export function withKnockoutAnswer(question: Readonly<ScreeningQuestion>, answer: string): ScreeningQuestion {
  return { ...question, knockoutAnswer: answer };
}

/** An answer as the applicant sees it: "Yes" and "No" for a Yes or No question, anything else as written. */
export function answerLabel(type: ScreeningQuestionType, answer: string): string {
  if (type !== 'boolean') return answer;
  return answer.trim().toLowerCase() === 'yes' ? 'Yes' : 'No';
}

/** What an automatic decline does to the applicant, said where the employer turns it on. */
export function knockoutConsequence(answer: string): string {
  return `An applicant who answers ${answer} is declined at once. We do not email you about them. They are listed under Applicants as Rejected.`;
}

/** The answer a question takes, in words. */
export function answerTypeLabel(type: ScreeningQuestionType): string {
  switch (type) {
    case 'boolean':
      return 'Yes or no';
    case 'number':
      return 'Number';
    case 'select':
      return 'Choice';
    default:
      return 'Short text';
  }
}
