/**
 * The post checklist while it loads (round 2026-12-13): the band, then the route in the route's own shape (a ring,
 * three stops on their line), a sheen passing over the bones. Used by "Your post is live" on /success while the
 * checklist is read (it keeps the paid headline), and by the post page's own loading screen (a stage of bones).
 * A screen reader hears one line: "Loading your post checklist". Server component (no script).
 */
import { useId, type Ref } from 'react';
import { checklistEyebrow } from '@/lib/employer/post-checklist';
import { EmpPage } from '@/components/employer/ui';
import { DeskBand, DeskStage } from '@/components/employer/desk';
import '@/components/employer/desk/desk.css';
import { liveCopy } from './live-page-copy';
import { STAGE_ART } from './station-art';
import './checklist.css';

function RouteBones() {
  return (
    <div className="dk-sheet ec-route ec-bones" aria-hidden="true">
      <div className="ec-bones-head">
        <span className="dk-bone" data-shape="steps" />
        <span className="dk-bone" data-shape="title" />
      </div>
      <div className="ec-bones-stops">
        {[0, 1, 2].map((n) => (
          <div key={n} className="ec-bones-stop">
            <span className="dk-bone" data-shape="num" />
            <span className="dk-bone" data-shape="coin" />
            <span className="ec-bones-lines">
              <span className="dk-bone" data-shape="line" />
              <span className="dk-bone" data-shape="short" />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export interface ChecklistLoadingProps {
  /** The headline to keep while the checklist loads ("Your post is live."); bones without one. */
  heading?: string;
  lede?: string;
  titleRef?: Ref<HTMLHeadingElement>;
}

export function ChecklistLoading({ heading, lede, titleRef }: ChecklistLoadingProps) {
  const loadingId = useId();
  return (
    <EmpPage className="dk-page ec-page ec-live">
      {heading ? (
        <DeskBand art={STAGE_ART} eyebrow={checklistEyebrow()} title={heading} lede={lede} display titleRef={titleRef} />
      ) : (
        <DeskStage className="ec-stage-bones" labelledBy={loadingId}>
          <h1 id={loadingId} className="ek-sr-only">{liveCopy.loadingChecklist()}</h1>
          <div className="dk-head ec-head-bones" aria-hidden="true">
            <span className="dk-bone" data-shape="art" />
            <span className="dk-bone" data-shape="eyebrow" />
            <span className="dk-bone" data-shape="heading" />
            <span className="dk-bone" data-shape="lede" />
          </div>
        </DeskStage>
      )}
      <p className="ek-sr-only" role="status">
        {liveCopy.loadingChecklist()}
      </p>
      <RouteBones />
    </EmpPage>
  );
}
