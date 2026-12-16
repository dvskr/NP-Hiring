/**
 * The few words of the live page, the post page and the page after payment
 * that the post checklist's copy module (lib/employer/post-checklist/copy.ts,
 * unit C1) does not hold. Everything else those screens print comes from
 * there. Same rules: plain words in the company's voice, no long dash, no
 * exclamation mark, no emoji, no promise of results, no audience figure.
 * Day counts come from lib/config.ts. Pure: safe in client components.
 */
import { numberWord } from '@/lib/employer/post-checklist/copy-format';

const capitalised = (word: string): string => `${word.charAt(0).toUpperCase()}${word.slice(1)}`;

export const liveCopy = {
  /** The label over the post's own card. */
  previewLabel: (): string => 'As candidates see it',
  /** The mark the job card carries on a post an employer made here (components/JobCardView.tsx). */
  featuredMark: (): string => 'Featured',
  /** Beside the Live pill: "until February 10, 2027". */
  liveUntil: (day: string | number): string => `until ${day}`,
  /** Over a numbered step that does not count toward the checklist's progress. */
  optionalTag: (): string => 'Optional',
  /** The steps' heading once none is left to do. */
  stepsDoneHeading: (): string => 'Next steps',
  /** The heading over the rows that are not among the numbered steps. */
  restHeading: (afterSteps: boolean | number): string => (afterSteps ? 'Also on your checklist' : 'Your checklist'),
  /** The card beside the checklist on a later visit: the post's state and its figures. */
  summaryHeading: (): string => 'This post so far',
  /** Where the applications tile leads: the people, and the screen that lists them. */
  openApplicants: (): string => 'Open applicants',
  /** The summary of the "Already working for this post" list: "Six things run by themselves". */
  includedSummary: (n: number): string =>
    n === 1 ? 'One thing runs by itself' : `${capitalised(numberWord(n))} things run by themselves`,
  /** Read to a screen reader while the checklist loads after payment. */
  loadingChecklist: (): string => 'Loading your post checklist',
  /** The field that holds the link when the browser refuses the clipboard. */
  shareFieldLabel: (): string => 'Your link to share',
  shareFieldHint: (): string => 'Select it and copy it.',
  /** The way back from a post that is not live. */
  backToDashboard: (): string => 'Back to dashboard',
  /** The status word of a post that is paid but not shown for a reason we do not name. */
  notLiveWord: (): string => 'Not live',
  unpaidReason: (): string => 'Payment for this post was not completed, so candidates cannot see it.',
  removedReason: (): string => 'We took this post down. Write to us if you think this is a mistake.',
  archivedReason: (): string => 'You archived this post, so candidates cannot see it.',
  hiddenReason: (): string => 'Candidates cannot see this post right now. Write to us if you did not expect this.',
  /** What puts a paused or an archived post back up, after its reason. */
  pausedNext: (): string => 'Unpause it from your dashboard to put it back up.',
  archivedNext: (): string => 'Restore it from your dashboard, then unpause it.',
  /** The one question after payment (EMPLOYER-JOURNEY 5.4 C2, item 7). */
  heardAboutQuestion: (): string => 'One question for us: how did you hear about NP Hiring?',
  heardAboutChoose: (): string => 'Choose one',
  heardAboutThanks: (): string => 'Thank you.',
  heardAboutDetailLabel: (): string => 'Where did you hear about us?',
  heardAboutSend: (): string => 'Send',
  heardAboutFailed: (): string => 'We could not save your answer. You can try again, or leave it.',
} as const;
