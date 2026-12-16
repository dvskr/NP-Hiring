/**
 * The post itself, in the two ways the checklist screens show it on their stage (round 2026-12-13).
 *
 * PostPreviewCard is for the first arrival ("Your post is live."): the post as candidates see it on the job board,
 * a white job card standing on the stage (the employer's initial, the title, the employer and the place, the
 * Featured mark, the pay, the job type and work mode the public card carries), then its state as a status: the Live
 * pill, the day it runs until, the days it has left, and the way to see it.
 *
 * PostConsole is for a later visit, on the band under the title (the desk's glass console): the post's own figures
 * and what it has left of its allowance, as the desk's rings that count. Views and apply clicks are two figures; applications are a key of
 * their own, which opens the applicants of this post and says how many are new; the two allowances are gauges that
 * count what is left, in the talent pool's words.
 *
 * Every figure comes from our records. A figure we do not have is left out, and so is any count at zero (views, apply
 * clicks, applications; the owner: "Hide all zeros"): on a quiet post the next step speaks instead of a nought. A
 * count is "applications"; "applicants" are the people and the screen that lists them.
 *
 * Views are people's views since 2026-12-16 (lib/people-counting.ts). Where the console or the renewal card shows
 * the post's figures, one plain line says once what they count (viewsNote): when the post shows views, or went live
 * before that day and so lost its earlier views (lib/employer/people-views.ts). The console says it in its foot, the
 * card right under its figures.
 */
import Link from 'next/link';
import { Fragment, useId, type ReactNode } from 'react';
import { ArrowRight, Star } from 'lucide-react';
import {
  applicantsFigureText,
  applyClicksText,
  daysLeftText,
  externalClicksText,
  externalCountNote,
  formatDay,
  pageActionLabels,
  postedOrRenewedText,
  viewsText,
  type PostChecklist,
} from '@/lib/employer/post-checklist';
import { allowanceMeterLabels, statsWords } from '@/lib/employer/dashboard/copy';
import { liveBeforePeopleCounting } from '@/lib/employer/people-views';
import { viewsNote } from '@/lib/people-counting';
import { messagesLeftLine, unlocksLeftLine } from '@/components/employer/search/copy';
import { EmpButtonLink, EmpPill, EmpStatusPill } from '@/components/employer/ui';
import { DeskConsole, DeskGauge } from '@/components/employer/desk';
import { liveCopy } from './live-page-copy';
import type { PostPreviewData } from './preview';
import './checklist.css';

const TALENT_POOL = '/employer/candidates';

const dateOf = (iso: string | null): Date | null => (iso ? new Date(iso) : null);

/**
 * Short pieces side by side, each its own item of a row that wraps, with a real space between them: the row sets
 * them apart for the eye, the space for a screen reader, which would otherwise run two pieces together.
 */
function spaced(parts: readonly string[]): ReactNode {
  return parts.map((part, index) => (
    <Fragment key={part}>
      {index > 0 ? ' ' : null}
      <span>{part}</span>
    </Fragment>
  ));
}

/** The public address of a live post, or null when it has none to open. */
export function postHrefOf(checklist: PostChecklist): string | null {
  const live = checklist.phase === 'setup' || checklist.phase === 'short' || checklist.phase === 'active';
  return live && checklist.jobSlug ? `/jobs/${encodeURIComponent(checklist.jobSlug)}` : null;
}

interface PostPreviewCardProps {
  checklist: PostChecklist;
  preview: PostPreviewData | null;
  /** The post's own figures, one line under its state (the renewal page's card). */
  figures?: readonly string[];
  /** What those figures' views count (viewsNote), right under them; only with figures. */
  figuresNote?: string | null;
  className?: string;
}

/**
 * Whether the post's figures say what Views count: it shows a views figure, or went live before views counted people
 * only, so its earlier views no longer show. A post that went live since, with no view yet, has nothing to explain.
 */
export function showsPostViewsNote(checklist: PostChecklist): boolean {
  return checklist.figures.views > 0 || liveBeforePeopleCounting(checklist.postedAt);
}

/** "Posted Oct 6", or "Renewed Nov 25" once renewed: its days left count from the renewal. Null with no posted day. */
function dayText(checklist: PostChecklist): string | null {
  const postedOn = dateOf(checklist.postedAt);
  return postedOn ? postedOrRenewedText(postedOn, dateOf(checklist.renewedAt)) : null;
}

/** The post's figures as one line of short pieces: posted (or renewed), then views, apply clicks and applications, each above zero. */
function figureLine(checklist: PostChecklist): string[] {
  const { views, applyClicks, applications, newApplications } = checklist.figures;
  const external = applications === null;
  return [
    dayText(checklist),
    views > 0 ? viewsText(views) : null,
    applyClicks > 0 ? (external ? externalClicksText(applyClicks) : applyClicksText(applyClicks)) : null,
    !external && applications > 0 ? applicantsFigureText(applications, newApplications ?? 0) : null,
  ].filter((part): part is string => part !== null);
}

interface PostCardProps {
  checklist: PostChecklist;
  preview: PostPreviewData | null;
  /** Views, apply clicks and applications under the post's state. */
  showFigures: boolean;
  className?: string;
}

/**
 * The live view's card (PostChecklistView): the post as candidates see it and, with `showFigures`, its figures under
 * its state, for an arrival with a history behind it (the renewal page, unit X3).
 */
export function PostCard({ checklist, preview, showFigures, className }: PostCardProps) {
  const figuresNote = showFigures && showsPostViewsNote(checklist) ? viewsNote() : null;
  return (
    <PostPreviewCard
      checklist={checklist}
      preview={preview}
      figures={showFigures ? figureLine(checklist) : undefined}
      figuresNote={figuresNote}
      className={className}
    />
  );
}

export function PostPreviewCard({ checklist, preview, figures, figuresNote, className }: PostPreviewCardProps) {
  const titleId = useId();
  const endsOn = dateOf(checklist.endsAt);
  const href = postHrefOf(checklist);
  const place = [preview?.employer, preview?.location].filter((part): part is string => Boolean(part));
  const marks = [preview?.jobType, preview?.mode].filter((part): part is string => Boolean(part));
  const initial = (preview?.employer ?? checklist.jobTitle).trim().charAt(0).toUpperCase();
  return (
    <section aria-labelledby={titleId} className={['ec-jobcard-wrap', className].filter(Boolean).join(' ')}>
      <p className="ec-jobcard-label">{liveCopy.previewLabel()}</p>
      <div className="ec-jobcard">
        <div className="ec-post">
          <span className="ec-post-initial" aria-hidden="true">
            {initial}
          </span>
          <div className="ec-post-text">
            <h2 id={titleId} className="ec-post-title">
              {checklist.jobTitle}
            </h2>
            {place.length > 0 ? <p className="ec-post-place ec-row">{spaced(place)}</p> : null}
            {preview?.featured || preview?.pay || marks.length > 0 ? (
              <div className="ec-row ec-post-marks">
                {preview?.featured ? (
                  <EmpPill tone="amber" icon={<Star size={14} aria-hidden />}>
                    {liveCopy.featuredMark()}
                  </EmpPill>
                ) : null}
                {preview?.featured && (preview.pay || marks.length > 0) ? ' ' : null}
                {preview?.pay ? <span className="ec-post-pay ek-num">{preview.pay}</span> : null}
                {preview?.pay && marks.length > 0 ? ' ' : null}
                {marks.length > 0 ? <span className="ec-post-marks-words ec-row">{spaced(marks)}</span> : null}
              </div>
            ) : null}
          </div>
        </div>
        <div className="ec-post-status">
          <p className="ec-row ec-post-state">
            <EmpStatusPill status="live" />
            {endsOn ? <> <span className="ek-num">{liveCopy.liveUntil(formatDay(endsOn))}</span></> : null}
            {checklist.daysLeft === null ? null : <> <span className="ec-post-days ek-num">{daysLeftText(checklist.daysLeft)}</span></>}
          </p>
          {href ? (
            <EmpButtonLink href={href} variant="secondary" size="sm" newTab>
              {pageActionLabels().viewPost}
            </EmpButtonLink>
          ) : null}
        </div>
        {figures && figures.length > 0 ? <p className="ec-post-figures ek-num ec-row">{spaced(figures)}</p> : null}
        {figures && figures.length > 0 && figuresNote ? <p className="ec-post-figures-note">{figuresNote}</p> : null}
      </div>
    </section>
  );
}

/**
 * The applications of a post, as a key that opens its applicants. Never drawn for a count of zero. It says the count
 * in the words the dashboard card and the emails use ("2 applications, 1 new").
 */
function ApplicationsKey({ jobId, total, fresh }: { jobId: string; total: number; fresh: number }) {
  return (
    <Link href={`/employer/applicants?jobId=${encodeURIComponent(jobId)}`} className="ec-apps-key">
      <span className="ec-apps-count ek-num">{applicantsFigureText(total, fresh)}</span>{' '}
      <span className="ec-apps-go">
        {liveCopy.openApplicants()}
        <ArrowRight size={16} aria-hidden />
      </span>
    </Link>
  );
}

/** The post's figures and allowance, on the stage of a later visit. */
export function PostConsole({ checklist }: { checklist: PostChecklist }) {
  const titleId = useId();
  const words = statsWords();
  const labels = allowanceMeterLabels();
  const day = dayText(checklist);
  const { views, applyClicks, applications, newApplications } = checklist.figures;
  const external = applications === null;
  const allowance = checklist.allowance;
  // Each figure only above zero (the owner: "Hide all zeros"); on a quiet post the next steps under the band speak.
  const figures = [
    { id: 'views', label: words.views, value: views },
    { id: 'clicks', label: words.clicks, value: applyClicks },
  ].filter((figure) => figure.value > 0);
  // A post's allowance is always a count; one with no limit has nothing to tick down, and draws no ring.
  const counted = (limit: number): boolean => limit >= 0;
  // What the views count, once, in the foot under the figures (showsPostViewsNote).
  const viewsLine = showsPostViewsNote(checklist) ? viewsNote() : null;
  const foot = (
    <>
      {day ? <span className="ek-num">{day}.</span> : null}
      {external ? <> {externalCountNote()}</> : null}
      {viewsLine ? <> {viewsLine}</> : null}
      {allowance ? (
        <>
          {' '}
          <Link href={TALENT_POOL} className="ek-link">
            Open the talent pool
          </Link>
        </>
      ) : null}
    </>
  );
  return (
    <DeskConsole className="ec-console" labelledBy={titleId} foot={foot}>
      <h2 id={titleId} className="ek-sr-only">
        {liveCopy.summaryHeading()}
      </h2>
      {figures.length > 0 ? (
        <dl className="ec-figures">
          {figures.map((figure) => (
            <div key={figure.id} className="ec-figure">
              <dt>{figure.label}</dt>
              <dd className="ek-num">{figure.value.toLocaleString('en-US')}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {!external && applications !== null && applications > 0 ? <ApplicationsKey jobId={checklist.jobId} total={applications} fresh={newApplications ?? 0} /> : null}
      {allowance ? (
        <div className="dk-gauges">
          {counted(allowance.unlocksLimit) ? (
            <DeskGauge label={labels.unlocks} used={allowance.unlocksUsed} limit={allowance.unlocksLimit} leftLine={unlocksLeftLine} tone="apricot" index={0} />
          ) : null}
          {counted(allowance.messagesLimit) ? (
            <DeskGauge label={labels.messages} used={allowance.messagesUsed} limit={allowance.messagesLimit} leftLine={messagesLeftLine} tone="mint" index={1} />
          ) : null}
        </div>
      ) : null}
    </DeskConsole>
  );
}
