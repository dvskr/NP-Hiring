/**
 * One post checklist row, as a stop on the route of next steps or as a line of the full checklist (round
 * 2026-12-13), as the checklist built it: its title and sentence change with `done`, and `done` comes from our
 * records only (unit C1). Each row carries its own clay picture and, while it is still to do, what doing it gets the
 * employer (station-art.ts). This file adds no logic of its own beyond three rules of presentation:
 *
 * - the share row gets the three share controls instead of a link, so the employer never opens their own tracked
 *   link and ticks the row themselves;
 * - a step that does not count toward the progress (the company profile, screening questions) says "Optional"
 *   over its title, so the count beside the steps and the steps themselves add up;
 * - when the invitation panel is open on the same screen, the invitation step leads to it (an address on this
 *   page), not to the invite page.
 */
import type { CSSProperties, ReactNode } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import type { ChecklistAllowance, ChecklistRow, ShareLinks } from '@/lib/employer/post-checklist';
import { EmpButtonLink } from '@/components/employer/ui';
import { liveCopy } from './live-page-copy';
import { ShareButtons } from './ShareButtons';
import { DONE_WORD, GAIN_WORD, ROW_ART, gainOf } from './station-art';

/** The id of the invitation panel's place on a screen that shows it under the steps. */
export const INVITE_PANEL_ID = 'invite-matches';

export interface RowActionOptions {
  /** The invitation panel is open on this screen, under the steps. */
  invitePanelHere?: boolean;
  /** The first of the numbered steps: its control is the screen's one solid button. */
  lead?: boolean;
  /** A line of the full checklist: a quieter, smaller control. */
  quiet?: boolean;
}

/** The control a row offers: the share controls, a link to the panel on this page, or the row's own link. */
export function rowActionOf(row: ChecklistRow, share: ShareLinks | null, options: RowActionOptions = {}): ReactNode {
  if (row.id === 'share') return share ? <ShareButtons links={share} lead={options.lead} /> : null;
  if (!row.action) return null;
  const href = row.id === 'invite_matches' && options.invitePanelHere ? `#${INVITE_PANEL_ID}` : row.action.href;
  return (
    <EmpButtonLink
      href={href}
      variant={options.lead ? 'primary' : 'secondary'}
      size={options.lead ? 'md' : 'sm'}
      trailingIcon={options.quiet ? undefined : <ArrowRight size={16} />}
    >
      {row.action.label}
    </EmpButtonLink>
  );
}

/** The row's clay picture on its coin, with a check over it once the row is done. */
function Token({ row, size }: { row: ChecklistRow; size: 'stop' | 'line' }) {
  return (
    <span className="ec-token" data-size={size} data-done={row.done ? 'true' : undefined} aria-hidden="true">
      {/* A plain img: these sit inside a list a server renders many times, at a fixed small size. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={ROW_ART[row.id]} alt="" width={size === 'stop' ? 64 : 40} height={size === 'stop' ? 64 : 40} />
      {row.done ? (
        <span className="ec-token-check">
          <Check size={size === 'stop' ? 15 : 12} strokeWidth={3} />
        </span>
      ) : null}
    </span>
  );
}

export interface RouteStopProps {
  row: ChecklistRow;
  share: ShareLinks | null;
  allowance: ChecklistAllowance | null;
  /** The stop's place on the route, from 1. */
  number: number;
  options?: RowActionOptions;
}

/** A numbered next step on the route: its number on the line, its picture, its words, what it gets, its control. */
export function RouteStop({ row, share, allowance, number, options = {} }: RouteStopProps) {
  const optional = !row.counted && row.group !== 'respond';
  const gain = gainOf(row, allowance);
  const action = rowActionOf(row, share, options);
  return (
    <li className="ec-stop" data-next-step="" data-lead={options.lead ? 'true' : undefined} style={{ '--n': number - 1 } as CSSProperties}>
      <span className="ec-stop-num ek-num" aria-hidden="true">{number}</span>
      <Token row={row} size="stop" />
      <div className="ec-stop-words">
        {optional ? <p className="ec-stop-tag"><span className="ec-stamp" data-tone="optional">{liveCopy.optionalTag()}</span></p> : null}
        <h3 className="ec-stop-title">{row.title}</h3>
        <p className="ec-stop-text">{row.detail}</p>
        {gain ? (
          <p className="ec-stop-gain">
            <span className="ec-stamp" data-tone="gain">{GAIN_WORD}</span> <span>{gain}</span>
          </p>
        ) : null}
      </div>
      {action ? <div className="ec-stop-action">{action}</div> : null}
    </li>
  );
}

/** A line of the full checklist: done lines stamped Done, open lines with their quieter control. */
export function ChecklistLine({ row, share }: { row: ChecklistRow; share: ShareLinks | null }) {
  // A finished step never competes with an open one: its link is plain words; the share controls stay as they are.
  const action =
    row.done && row.id !== 'share' && row.action ? (
      <EmpButtonLink href={row.action.href} variant="ghost" size="sm">
        {row.action.label}
      </EmpButtonLink>
    ) : (
      rowActionOf(row, share, { quiet: true })
    );
  return (
    <li className="ec-line" data-state={row.done ? 'done' : 'todo'}>
      <Token row={row} size="line" />
      <div className="ec-line-words">
        <p className="ec-line-title">
          {row.done ? null : <span className="ek-sr-only">To do: </span>}
          {row.title}
          {row.done ? (
            <>
              {' '}
              <span className="ec-stamp">
                <Check size={12} strokeWidth={3} aria-hidden />
                {DONE_WORD}
              </span>
            </>
          ) : null}
        </p>
        <p className="ec-line-text">{row.detail}</p>
      </div>
      {action ? <div className="ec-line-action">{action}</div> : null}
    </li>
  );
}
