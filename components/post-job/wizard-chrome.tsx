'use client';

/**
 * The post-job wizard's frame around its steps: the loading state, the
 * autosave status, the step bar, the signed-out notice, the wrong-account
 * screen and the row of buttons under a step. The page keeps the state, the
 * navigation and the submit, and passes them in.
 *
 * Drawn with the employer kit (components/employer/ui) and the form's own
 * sheet (components/post-job/post-job.css), as Review and checkout are, so the
 * five screens of the flow read as one.
 */
import { useEffect, useState } from 'react';
import Image from 'next/image';
import { Check, ChevronLeft, ChevronRight, Loader2, LogIn, Trash2, TriangleAlert } from 'lucide-react';
import {
  EmpButton,
  EmpButtonLink,
  EmpCard,
  EmpSkeleton,
  EmpSkeletonBlock,
} from '@/components/employer/ui';
import { WHITE_CLAY_CLASS } from '@/components/ui/white-clay';
// The form's sheet comes with its style file (the step bar is also drawn on Review and checkout).
import './form-styles';
import { LAST_FORM_STEP, STEPS, stepLine } from './wizard-steps';

/** The form's shape while the account is being read: the bar, then a step's card. It stands in the page's column. */
export function LoadingFallback() {
  return (
    <EmpSkeleton label="Loading the form">
      <EmpSkeletonBlock height={72} />
      <EmpSkeletonBlock height={420} />
    </EmpSkeleton>
  );
}

/*
 * The saved status: quiet words that are always there, as LinkedIn and Indeed
 * show them. States:
 *   idle: nothing saved yet ("Changes save as you type")
 *   saving: request in flight ("Saving...")
 *   saved: the most recent save succeeded ("Saved 12s ago")
 *   error: the most recent save failed; the autosave tries again after
 *     SAVE_RETRY_MS (use-draft-effects.ts), and the words say so.
 * Each state is words with an icon, never a dot or a colour alone.
 */

export const SAVE_FAILED_LABEL = 'Not saved yet. Trying again in a moment.';
export function SavedIndicator({
  status,
  lastSavedAt,
  deviceOnly = false,
}: {
  status: 'idle' | 'saving' | 'saved' | 'error';
  lastSavedAt: Date | null;
  /** Signed out: the draft is kept in this browser only, never on the server. */
  deviceOnly?: boolean;
}) {
  // The clock the label is read against. It is state, not a clock read during
  // render: it moves every 30s while a save is showing, so "Saved 5s ago"
  // rolls forward to "Saved 35s ago" without manual intervention. A save newer
  // than this clock reads as "Saved just now" until the next tick.
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (status !== 'saved' || !lastSavedAt) return;
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, [status, lastSavedAt]);

  const savedAgo = status === 'saved' && lastSavedAt !== null;
  const label = (() => {
    if (status === 'saving') return 'Saving...';
    if (status === 'error') return SAVE_FAILED_LABEL;
    if (savedAgo) {
      const seconds = Math.floor((nowMs - lastSavedAt.getTime()) / 1000);
      if (seconds < 5) return 'Saved just now';
      if (seconds < 60) return `Saved ${seconds}s ago`;
      const minutes = Math.floor(seconds / 60);
      if (minutes < 60) return `Saved ${minutes}m ago`;
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return `Saved ${hours}h ago`;
      return 'Saved earlier today';
    }
    return deviceOnly ? 'Saved on this device' : 'Changes save as you type';
  })();

  return (
    <span role="status" aria-live="polite" className="pj-saved" data-status={savedAgo || status !== 'saved' ? status : 'idle'}>
      {status === 'saving' && <Loader2 size={14} className="animate-spin motion-reduce:animate-none" aria-hidden />}
      {savedAgo && <Check size={14} aria-hidden />}
      {status === 'error' && <TriangleAlert size={14} aria-hidden />}
      {label}
    </span>
  );
}

/**
 * The step bar: a button for each step of this page, and Review and pay, the
 * page that follows, as a plain mark. Each step shows its number, or a check
 * once it is done. Under 768px the names do not fit beside the marks, so a
 * line names the step ("Step 1 of 4: The role") over all four marks.
 */
export function StepProgressBar({ currentStep, onStepClick, completedSteps }: {
  currentStep: number;
  onStepClick: (step: number) => void;
  completedSteps: Set<number>;
}) {
  return (
    <EmpCard className="pj-steps">
      <p className="pj-steps-line">{stepLine(currentStep)}</p>
      <ol className="pj-steps-list">
        {STEPS.map((step, i) => {
          const isActive = step.id === currentStep;
          const isCompleted = completedSteps.has(step.id);
          const onThisPage = step.id <= LAST_FORM_STEP;
          const isClickable = onThisPage && (isCompleted || step.id <= currentStep);
          const content = (
            <>
              <span className="pj-step-mark" aria-hidden="true">
                {isCompleted && !isActive ? <Check size={14} strokeWidth={3} /> : step.id}
              </span>
              <span className="pj-step-name">{step.label}</span>
            </>
          );
          return (
            <li key={step.id} className="pj-step" data-state={isActive ? 'current' : isCompleted ? 'done' : 'todo'}>
              {onThisPage ? (
                <button
                  type="button"
                  onClick={() => isClickable && onStepClick(step.id)}
                  className="pj-step-btn"
                  // Under 768px the name is hidden beside the mark: the label
                  // keeps the button named for a screen reader at every width.
                  aria-label={`Step ${step.id}: ${step.label}`}
                  aria-current={isActive ? 'step' : undefined}
                  aria-disabled={isClickable ? undefined : true}
                >
                  {content}
                </button>
              ) : (
                <span className="pj-step-btn" aria-current={isActive ? 'step' : undefined}>{content}</span>
              )}
              {i < STEPS.length - 1 && (
                // The path between two coins, not an accent: the kit's track,
                // which fills with the action teal once the step before it is
                // done (post-job.css, data-done). Named in
                // tests/regressions/no-accent-bars.test.ts.
                <div aria-hidden className="pj-step-rule" data-done={isCompleted ? '' : undefined} style={{
                  height: '4px', borderRadius: '999px',
                  background: 'var(--emp-track)',
                }} />
              )}
            </li>
          );
        })}
      </ol>
    </EmpCard>
  );
}

/** The clay picture over the signed-out notice's title: a draft sheet with a saved check. */
export const START_ICON = { src: '/illustrations/post-job/icon-draft-saved.webp', size: 60 } as const;

/**
 * What a signed-out visitor reads above the form: no account is needed yet,
 * where the draft is kept, and when the account comes in, with the way to log
 * in for one who has an account. A white clay card, centered: the picture, the
 * title, the sentence, then the key. The words were on the page from the start,
 * so it is a note, not an announcement. The picture says nothing the title
 * does not, so its alt text is empty.
 */
export function SignedOutNotice({ loginHref }: { loginHref: string }) {
  return (
    <div role="note" className={`${WHITE_CLAY_CLASS} ek-card pj-start`}>
      <Image
        src={START_ICON.src}
        alt=""
        width={START_ICON.size}
        height={START_ICON.size}
        sizes={`${START_ICON.size}px`}
        className="pj-start-icon"
      />
      <p className="pj-start-title">No account needed to start</p>
      <p className="pj-start-text">
        Fill in your post and preview it. It is saved on this device as you type, and you create your employer account before you pay.
      </p>
      <EmpButtonLink href={loginHref} variant="secondary" size="sm" icon={<LogIn size={16} />} className="pj-start-key">
        I have an account: log in
      </EmpButtonLink>
    </div>
  );
}

/** The screen for a signed-in account that is not an employer's, with the way to switch. */
export function WrongAccountNotice({ userRole, onSwitchAccount }: {
  userRole: string | null;
  onSwitchAccount: () => void;
}) {
  const roleLabel = userRole === 'job_seeker'
    ? 'a job seeker'
    : userRole
      ? `${userRole.charAt(0).toUpperCase()}${userRole.slice(1)}`
      : null;
  return (
    <EmpCard>
      <h2 className="ek-h2">This account cannot post a job</h2>
      <p className="ek-body ek-muted mt-2">
        {roleLabel
          ? <>You are logged in as <strong>{roleLabel}</strong>. Posting a job needs an employer account.</>
          : 'Posting a job needs an employer account.'}
      </p>
      <div className="ek-actions mt-4" data-stack="">
        <EmpButton onClick={onSwitchAccount}>Sign out and create an employer account</EmpButton>
        <EmpButtonLink href="/jobs" variant="secondary">Browse jobs instead</EmpButtonLink>
      </div>
    </EmpCard>
  );
}

/**
 * The buttons under a step. In the page in the order of their weight, and
 * drawn the other way round on a wide screen (components/post-job/post-job.css):
 * the step's way on at the far side (Continue, or on the last step of the form
 * Continue to review, which submits it for the Review and pay step), Back and
 * Clear draft at the near side. An employer who came from Review gets "Back to
 * review" as the main button on every step: it checks the whole form, keeps it
 * and returns; Continue still goes on.
 */
export function WizardNav({
  currentStep,
  onBack,
  onClear,
  onNext,
  checkingListing,
  isSubmitting,
  backToReview = false,
}: {
  currentStep: number;
  onBack: () => void;
  onClear: () => void;
  onNext: () => void;
  /** Step 1's Continue is asking the server about the title. */
  checkingListing: boolean;
  isSubmitting: boolean;
  /** The employer came from Review (its Edit link, or a field to fix). */
  backToReview?: boolean;
}) {
  const lastStep = currentStep >= LAST_FORM_STEP;
  // Busy buttons keep their place and take no press (the kit's `loading`).
  const submitButton = (
    <EmpButton
      type="submit" form="job-post-form"
      loading={isSubmitting}
      className="wizard-next-btn"
      trailingIcon={backToReview || isSubmitting ? undefined : <ChevronRight size={16} />}
    >
      {isSubmitting ? 'Opening review...' : backToReview ? 'Back to review' : 'Continue to review'}
    </EmpButton>
  );
  const continueButton = (
    <EmpButton
      onClick={onNext}
      loading={checkingListing}
      variant={backToReview ? 'secondary' : 'primary'}
      className="wizard-next-btn"
      trailingIcon={checkingListing ? undefined : <ChevronRight size={16} />}
    >
      {checkingListing ? 'Checking...' : 'Continue'}
    </EmpButton>
  );

  return (
    <div className="pj-nav">
      {/* The step's way on. The last step of the form goes on to Review and
          pay: the preview, then the checkout. */}
      <div className="pj-nav-on">
        {(lastStep || backToReview) && submitButton}
        {!lastStep && continueButton}
      </div>
      {/* Back and Clear draft. The autosave replaced "Save Draft". */}
      <div className="pj-nav-back">
        {currentStep > 1 && (
          <EmpButton onClick={onBack} variant="secondary" icon={<ChevronLeft size={16} />}>Back</EmpButton>
        )}
        <EmpButton onClick={onClear} variant="ghost" icon={<Trash2 size={16} />}>Clear draft</EmpButton>
      </div>
    </div>
  );
}
