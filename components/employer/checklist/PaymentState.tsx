/**
 * The page after payment while it is not yet the checklist (unit C2): one heading per state, as Board Prep's success
 * page does, each with its own sentence and actions. The words come from the post checklist's copy; the state from
 * lib/employer/checkout-outcome.ts.
 *
 *   checking      Confirming your payment              (nothing to press)
 *   going_live    Payment received. Going live.        Go to dashboard
 *   not_paid      Your payment did not go through      Back to payment, Contact us
 *   unreachable   We could not confirm your payment    Check again, Go to dashboard
 *
 * Since the round of 2026-12-13 each state is the employer screens' deep teal band alone (DeskBand): the state's
 * own clay picture, the heading, the sentence and the actions, with nothing else on the screen to compete with it.
 *
 * The heading sits inside one polite live region that stays on the page from the first state to the last, so each
 * change is heard; the page also moves focus to the heading (titleRef). The dashboard link is the plain one: the
 * retired token address sent a signed-in employer through the log-in page.
 *
 * PaidWithoutChecklist is the paid state when this browser cannot open the checklist (another browser, an expired
 * cookie, or a failed read): the paid heading and one way to the checklist.
 */
import type { Ref } from 'react';
import { CircleCheck } from 'lucide-react';
import { checklistEyebrow, livePageHeading, livePageLede, pageActionLabels } from '@/lib/employer/post-checklist';
import { paymentWordsFor, type CheckoutState } from '@/lib/employer/checkout-outcome';
import { EmpButton, EmpButtonLink, EmpPage, EmpStateMark } from '@/components/employer/ui';
import { DeskBand } from '@/components/employer/desk';
import '@/components/employer/desk/desk.css';
import { STAGE_ART } from './station-art';
import './checklist.css';

export type PaymentViewState = Extract<CheckoutState, 'checking' | 'going_live' | 'not_paid' | 'unreachable'>;

const DASHBOARD = '/employer/dashboard';
const CHECKOUT = '/post-job/checkout';
const CONTACT = '/contact';

/** Each state's own clay picture. */
const ART: Readonly<Record<PaymentViewState, string>> = {
  checking: '/illustrations/post-job/step-pay.webp',
  going_live: STAGE_ART,
  not_paid: '/illustrations/employer/icon-price-tag.webp',
  unreachable: '/illustrations/post-job/step-pay.webp',
};

/** The kit's mark of a post that is live, for a screen still drawn with the kit's page header. */
export const LIVE_MARK = <EmpStateMark tone="teal" icon={<CircleCheck size={26} />} />;

export interface PaymentStateViewProps {
  state: PaymentViewState;
  onCheckAgain: () => void;
  /** True while a "Check again" is on its way. */
  checking?: boolean;
  titleRef?: Ref<HTMLHeadingElement>;
}

function Actions({ state, labels, onCheckAgain, checking }: { state: PaymentViewState; labels: string[]; onCheckAgain: () => void; checking: boolean }) {
  if (state === 'going_live') {
    return (
      <EmpButtonLink href={DASHBOARD} variant="secondary">
        {labels[0]}
      </EmpButtonLink>
    );
  }
  if (state === 'not_paid') {
    return (
      <>
        <EmpButtonLink href={CHECKOUT}>{labels[0]}</EmpButtonLink>
        <EmpButtonLink href={CONTACT} variant="secondary">
          {labels[1]}
        </EmpButtonLink>
      </>
    );
  }
  if (state === 'unreachable') {
    return (
      <>
        <EmpButton onClick={onCheckAgain} loading={checking}>
          {labels[0]}
        </EmpButton>
        <EmpButtonLink href={DASHBOARD} variant="secondary">
          {labels[1]}
        </EmpButtonLink>
      </>
    );
  }
  return null;
}

export function PaymentStateView({ state, onCheckAgain, checking = false, titleRef }: PaymentStateViewProps) {
  const words = paymentWordsFor(state);
  if (!words) return null;
  return (
    <EmpPage className="dk-page ec-page ec-state-page">
      <div aria-live="polite">
        <DeskBand
          art={ART[state]}
          title={words.heading}
          lede={words.text}
          titleRef={titleRef}
          className="ec-state-stage"
          actions={words.actions.length > 0 ? <Actions state={state} labels={words.actions} onCheckAgain={onCheckAgain} checking={checking} /> : undefined}
        />
      </div>
    </EmpPage>
  );
}

export interface PaidWithoutChecklistProps {
  jobTitle: string | null;
  /** The post's checklist page when its id is known, else the dashboard. */
  href: string;
  titleRef?: Ref<HTMLHeadingElement>;
}

export function PaidWithoutChecklist({ jobTitle, href, titleRef }: PaidWithoutChecklistProps) {
  return (
    <EmpPage className="dk-page ec-page ec-state-page">
      <DeskBand
        art={STAGE_ART}
        eyebrow={checklistEyebrow()}
        title={livePageHeading()}
        lede={jobTitle ? livePageLede(jobTitle, null) : undefined}
        titleRef={titleRef}
        display
        className="ec-state-stage"
        actions={<EmpButtonLink href={href}>{pageActionLabels().openYourChecklist}</EmpButtonLink>}
      />
    </EmpPage>
  );
}
