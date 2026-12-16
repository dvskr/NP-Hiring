/**
 * The post page of a post that is not live (unpaid, taken down, archived, paused, or not shown): the band alone,
 * with the state's own clay picture, the post's name, its state as a pill, the reason in words and the one thing that
 * moves it on (not-live.ts), then the way back. No checklist: nothing on it can be done while the post is down.
 */
import type { ReactNode } from 'react';
import { EyeOff } from 'lucide-react';
import { checklistEyebrow } from '@/lib/employer/post-checklist';
import { EmpButtonLink, EmpPage, EmpPill, EmpStatusPill } from '@/components/employer/ui';
import { DeskBand } from '@/components/employer/desk';
import '@/components/employer/desk/desk.css';
import { liveCopy } from './live-page-copy';
import type { NotLiveState, NotLiveStatus } from './not-live';
import './checklist.css';

const DASHBOARD = '/employer/dashboard';

/** Each state's own clay picture. */
const ART: Readonly<Record<NotLiveStatus, string>> = {
  unpaid: '/illustrations/employer/icon-price-tag.webp',
  removed: '/illustrations/employer/icon-closed-job-signpost.webp',
  archived: '/illustrations/employer/post-archived.webp',
  paused: '/illustrations/employer/post-paused.webp',
  hidden: '/illustrations/talent/talent-empty.webp',
};

function StatePill({ status }: { status: NotLiveStatus }): ReactNode {
  if (status === 'hidden') return <EmpPill icon={<EyeOff size={14} aria-hidden />}>{liveCopy.notLiveWord()}</EmpPill>;
  return <EmpStatusPill status={status} />;
}

export function NotLiveView({ title, state }: { title: string; state: NotLiveState }) {
  return (
    <EmpPage className="dk-page ec-page ec-state-page">
      <DeskBand art={ART[state.status]} eyebrow={checklistEyebrow()} title={title} className="ec-state-stage">
        <div className="ec-state-body">
          <p className="ec-state-pill">
            <StatePill status={state.status} />
          </p>
          <p className="ec-state-note">{state.text}</p>
          <div className="dk-keys">
            {state.action ? <EmpButtonLink href={state.action.href}>{state.action.label}</EmpButtonLink> : null}
            <EmpButtonLink href={DASHBOARD} variant={state.action ? 'secondary' : 'primary'}>
              {liveCopy.backToDashboard()}
            </EmpButtonLink>
          </div>
        </div>
      </DeskBand>
    </EmpPage>
  );
}
