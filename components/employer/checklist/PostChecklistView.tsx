/**
 * "Your post is live" and the post page (unit C2, redrawn in the round of 2026-12-13): one post's checklist
 * (lib/employer/post-checklist, unit C1) drawn in the talent pool's language. It holds no data logic: what is done,
 * what comes next and every sentence come from the checklist and its copy module; the pictures and what each step
 * gets the employer come from station-art.ts.
 *
 *   The band     the employer screens' deep teal band (components/employer/desk) with the clay checklist, the
 *                centred eyebrow, title and lede. On the first
 *                arrival after payment (/success, or the post page with ?posted=) it is a moment: "Your post is
 *                live." with the post as candidates see it, a white job card standing on the stage. On a later visit
 *                it is the post's own console: the way back, the post's state and its public page, its figures and
 *                its two allowances as gauges.
 *   The route    the numbered next steps as stops on one line, each with its clay picture, its sentence, what doing
 *                it gets, and its control; the progress ring over them counts the steps that count. The first stop
 *                holds the screen's one solid button.
 *   The rest     every row not among the numbered steps, on one sheet under its group's name, done rows stamped
 *                Done.
 *   The tray     "Already working for this post": the services that run by themselves, as Review's package tray.
 *
 * One screen never shows a step twice: a row on the route is left out of the sheet below it. A step that does not
 * count toward the progress says "Optional", so the count and the steps add up. The active phase (a post getting
 * applications) has no route unless something waits for a reply or a review.
 *
 * The page is written in the order of the work (what to do next, then the rest, then what already runs), so a
 * keyboard and a screen reader meet it the same way on every width; from 1100px the tray stands beside the route.
 *
 * Server and client: the post page renders it on the server, /success in the browser. Only the share controls hold
 * state.
 */
import type { ReactNode, Ref } from 'react';
import {
  activeNoteText,
  allStepsDoneText,
  checklistEyebrow,
  endedText,
  groupHeading,
  laterVisitLede,
  livePageHeading,
  livePageLede,
  nextStepsHeading,
  pageActionLabels,
  progressText,
  quietProgressText,
  type ChecklistGroup,
  type ChecklistRow,
  type PostChecklist,
} from '@/lib/employer/post-checklist';
import { postAgainLabel } from '@/lib/employer/dashboard/copy';
import { postAgainHref } from '@/lib/employer/dashboard/job-status';
import { EmpButtonLink, EmpLink, EmpPage, EmpStatusPill } from '@/components/employer/ui';
import { InViewOnce } from '@/components/post-job/InViewOnce';
import { DeskBand, DeskSectionHead, DeskStepsRing } from '@/components/employer/desk';
import '@/components/employer/desk/desk.css';
import { ChecklistLine, INVITE_PANEL_ID, RouteStop } from './ChecklistRowItem';
import { IncludedList } from './IncludedList';
import { liveCopy } from './live-page-copy';
import { PostCard, PostConsole, postHrefOf } from './PostCard';
import type { PostFunding, PostPreviewData } from './preview';
import { STAGE_ART } from './station-art';
import './checklist.css';

export type ChecklistVariant = 'live' | 'page';

export interface PostChecklistViewProps {
  checklist: PostChecklist;
  variant: ChecklistVariant;
  /** How the post was paid for, from its record: the live lede's second sentence. */
  funding?: PostFunding;
  /** The post as candidates see it; without it the card shows the title and the state only. */
  preview?: PostPreviewData | null;
  /** Under the numbered steps: the invitation panel on the first arrival, while invitations are on. */
  afterSteps?: ReactNode;
  /** The one optional question after payment. */
  question?: ReactNode;
  /** For moving focus to the headline when the page arrives after payment. */
  titleRef?: Ref<HTMLHeadingElement>;
  /**
   * The live view's own headline and the sentence under it, for an arrival that is not a first post: a renewal says
   * "Your post is live again." and what the renewal started. Both default to the first arrival's words ("Your post
   * is live." and the lede built from the title, the end date and how the post was paid for). The page variant
   * ignores them.
   */
  heading?: string;
  lede?: string;
  /**
   * The live view's card shows the post's own figures under its state: for an arrival with a history behind it (a
   * renewal). The page variant has its own figures on its stage and ignores it.
   */
  showFigures?: boolean;
}

const GROUPS: readonly ChecklistGroup[] = ['setup', 'reach', 'respond'];
const DASHBOARD = '/employer/dashboard';
/** Said under the route's heading: how a step gets its tick. */
const ROUTE_LEDE = 'Each step is checked off here once it is done.';
/** The stage's picture once a post has ended: the closed sign. */
const ENDED_ART = '/illustrations/employer/icon-closed-job-signpost.webp';

const dateOf = (iso: string | null): Date | null => (iso ? new Date(iso) : null);

function pageLede(checklist: PostChecklist): string {
  const endsOn = dateOf(checklist.endsAt);
  if (checklist.phase === 'ended' && endsOn) return `${endedText(endsOn)}.`;
  return laterVisitLede(endsOn, checklist.daysLeft);
}

/** A post getting applications with nothing waiting: the plain word, and the checklist's count. */
function ActiveNote({ checklist }: { checklist: PostChecklist }) {
  const { done, total } = checklist.progress;
  return (
    <section className="dk-sheet ec-route ec-route-quiet" role="note" aria-label={activeNoteText()}>
      <div className="ec-route-head">
        <span className="ec-route-art" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/illustrations/talent/talent-ai-match.webp" alt="" width={96} height={96} />
        </span>
        <p className="ec-route-quiet-title">{activeNoteText()}</p>
        {total > 0 ? <p className="dk-section-lede ek-num">{quietProgressText(done, total)}</p> : null}
      </div>
    </section>
  );
}

/** The numbered next steps on their route, or the plain word when a post needs none. */
function Route({ checklist, invitePanelHere }: { checklist: PostChecklist; invitePanelHere: boolean }) {
  const steps = checklist.nextSteps;
  const { done, total } = checklist.progress;
  if (steps.length === 0 && checklist.phase === 'active') return <ActiveNote checklist={checklist} />;
  const counting = checklist.phase === 'setup' || checklist.phase === 'short';
  const heading = steps.length > 0 ? nextStepsHeading(steps.length) : liveCopy.stepsDoneHeading();
  const showRing = counting && total > 0;
  return (
    <InViewOnce as="section" className="dk-sheet ec-route" aria-labelledby="ec-route-title">
      <DeskSectionHead
        id="ec-route-title"
        art={
          showRing ? (
            <DeskStepsRing done={done} total={total} label={checklistEyebrow()} valueText={progressText(done, total)} />
          ) : null
        }
        title={heading}
        lede={steps.length > 0 ? ROUTE_LEDE : counting ? allStepsDoneText(total) : undefined}
      />
      {steps.length > 0 ? (
        <ol className="ec-stops" data-steps={steps.length}>
          {steps.map((row, index) => (
            <RouteStop
              key={row.id}
              row={row}
              share={checklist.share}
              allowance={checklist.allowance}
              number={index + 1}
              options={{ invitePanelHere, lead: index === 0 }}
            />
          ))}
        </ol>
      ) : null}
    </InViewOnce>
  );
}

/** Every row that is not among the numbered steps, on one sheet, under its group's name. */
function RestOfChecklist({ checklist }: { checklist: PostChecklist }) {
  const inSteps = new Set(checklist.nextSteps.map((row) => row.id));
  const byGroup = (group: ChecklistGroup): ChecklistRow[] => checklist.rows.filter((row) => row.group === group && !inSteps.has(row.id));
  const groups = GROUPS.map((group) => ({ group, rows: byGroup(group) })).filter((entry) => entry.rows.length > 0);
  if (groups.length === 0) return null;
  return (
    <InViewOnce as="section" className="ec-rest-section" aria-labelledby="ec-rest-title">
      <DeskSectionHead id="ec-rest-title" title={liveCopy.restHeading(checklist.nextSteps.length > 0)} />
      <div className="dk-sheet ec-rest">
        {groups.map(({ group, rows }) => (
          <div key={group} className="ec-group">
            <h3 className="ec-group-title">{groupHeading(group)}</h3>
            <ul className="ec-lines" aria-label={groupHeading(group)}>
              {rows.map((row) => (
                <ChecklistLine key={row.id} row={row} share={checklist.share} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </InViewOnce>
  );
}

function AfterSteps({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <div id={INVITE_PANEL_ID} className="ec-after">
      {children}
    </div>
  );
}

/** The work under the stage: the route, what follows it, the rest, and beside them from 1100px the tray. */
function Body({ checklist, afterSteps, question }: Pick<PostChecklistViewProps, 'checklist' | 'afterSteps' | 'question'>) {
  return (
    <div className="ec-body" data-has-tray={checklist.included.length > 0 ? 'true' : undefined}>
      <div className="ec-main">
        <Route checklist={checklist} invitePanelHere={Boolean(afterSteps)} />
        <AfterSteps>{afterSteps}</AfterSteps>
        {question}
        <RestOfChecklist checklist={checklist} />
      </div>
      {checklist.included.length > 0 ? (
        <div className="ec-side">
          <IncludedList lines={checklist.included} />
        </div>
      ) : null}
    </div>
  );
}

function LivePage({ checklist, funding, preview, afterSteps, question, titleRef, heading, lede, showFigures = false }: Omit<PostChecklistViewProps, 'variant'>) {
  return (
    <EmpPage className="dk-page ec-page ec-live">
      <DeskBand
        art={STAGE_ART}
        eyebrow={checklistEyebrow()}
        title={heading ?? livePageHeading()}
        lede={lede ?? livePageLede(checklist.jobTitle, dateOf(checklist.endsAt), { funding: funding ?? 'card' })}
        display
        titleRef={titleRef}
      >
        <PostCard checklist={checklist} preview={preview ?? null} showFigures={showFigures} />
      </DeskBand>
      <Body checklist={checklist} afterSteps={afterSteps} question={question} />
      <p className="ec-foot">
        <EmpLink href={DASHBOARD} standalone>
          {pageActionLabels().dashboard}
        </EmpLink>
      </p>
    </EmpPage>
  );
}

function PostPage({ checklist, afterSteps, question }: Omit<PostChecklistViewProps, 'variant'>) {
  const labels = pageActionLabels();
  const href = postHrefOf(checklist);
  const ended = checklist.phase === 'ended';
  const hasRenew = checklist.nextSteps.some((row) => row.id === 'renew');
  return (
    <EmpPage className="dk-page ec-page">
      <DeskBand
        back={{ href: DASHBOARD, label: 'Dashboard' }}
        art={ended ? ENDED_ART : STAGE_ART}
        eyebrow={checklistEyebrow()}
        title={checklist.jobTitle}
        lede={pageLede(checklist)}
        actions={
          <>
            <EmpStatusPill status={ended ? 'ended' : 'live'} />
            {href ? (
              <EmpButtonLink href={href} variant="secondary" newTab>
                {labels.viewPost}
              </EmpButtonLink>
            ) : ended ? (
              <EmpButtonLink href={postAgainHref(checklist.jobId)} variant={hasRenew ? 'secondary' : 'primary'}>
                {postAgainLabel()}
              </EmpButtonLink>
            ) : null}
          </>
        }
      >
        <PostConsole checklist={checklist} />
      </DeskBand>
      <Body checklist={checklist} afterSteps={afterSteps} question={question} />
    </EmpPage>
  );
}

export function PostChecklistView({ variant, ...rest }: PostChecklistViewProps) {
  return variant === 'live' ? <LivePage {...rest} /> : <PostPage {...rest} />;
}
