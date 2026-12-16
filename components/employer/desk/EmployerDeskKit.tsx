'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, X } from 'lucide-react';
import { EmpZone as RealEmpZone } from '@/components/employer/ui';
import { DeskBand, DeskRingFace, DeskEmpty as RealDeskEmpty, DeskDialogCard } from '@/components/employer/desk';
import '@/components/employer/desk/desk.css';

export function EmpZone({ children }: { children: ReactNode }) {
  return <RealEmpZone>{children}</RealEmpZone>;
}

export interface DeskStageProps {
  eyebrow?: string;
  title: string;
  lede?: string;
  artSrc?: string;
  backHref?: string;
  backLabel?: string;
  actions?: ReactNode;
  wide?: boolean;
  console?: ReactNode;
  rail?: ReactNode;
  children?: ReactNode;
}

export function DeskStage({
  eyebrow,
  title,
  lede,
  artSrc,
  backHref,
  backLabel = 'Back to Dashboard',
  actions,
  wide = false,
  console: consoleSlot,
  rail,
  children,
}: DeskStageProps) {
  const inner = consoleSlot ?? children;
  return (
    <div className={wide ? 'ek-page dk-page dk-measure-wide' : 'ek-page dk-page'} style={{ paddingBottom: 0 }}>
      <DeskBand
        art={artSrc ?? '/illustrations/employer/desk-hero.webp'}
        eyebrow={eyebrow}
        title={title}
        lede={lede}
        back={backHref ? { href: backHref, label: backLabel } : undefined}
        actions={actions}
        rail={Boolean(rail)}
      >
        {inner ? <div className="dk-console">{inner}</div> : null}
        {rail ? <div className="dk-rail">{rail}</div> : null}
      </DeskBand>
    </div>
  );
}

export interface DeskRailTab {
  readonly id: string;
  readonly label: string;
  readonly count?: number;
}

export function DeskRail({
  tabs,
  items,
  ariaLabel,
  activeId,
  onSelect,
}: {
  tabs?: readonly DeskRailTab[];
  items?: readonly DeskRailTab[];
  ariaLabel?: string;
  activeId: string;
  onSelect: (id: string) => void;
}) {
  const list = tabs ?? items ?? [];
  return (
    <div className="dk-rail-track" role="tablist" aria-label={ariaLabel}>
      {list.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            className="ek-tab"
            onClick={() => onSelect(tab.id)}
          >
            {tab.label}
            {tab.count !== undefined ? <span className="ek-tab-count">{tab.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

export interface DeskRingProps {
  used?: number;
  limit?: number;
  value?: number;
  max?: number;
  label: string;
  sublabel?: string;
  tone?: 'primary' | 'accent' | 'warm' | 'leaf';
}

export function DeskRing({ used, limit, value, max, label, sublabel, tone = 'accent' }: DeskRingProps) {
  const isGauge = used !== undefined && limit !== undefined;
  const displayNum = isGauge ? Math.max(0, limit - used) : (value ?? 0);
  const totalCap = isGauge ? Math.max(0, limit) : Math.max(0, max ?? 0);
  const ringTone = tone === 'warm' ? 'apricot' : tone === 'leaf' ? 'cream' : 'mint';
  const showSegments = isGauge && totalCap > 0 && totalCap <= 40;
  const fraction = totalCap > 0 ? Math.max(0, Math.min(1, displayNum / totalCap)) : displayNum > 0 ? 1 : 0;

  return (
    <div className="dk-gauge" data-layout="row">
      <DeskRingFace
        tone={ringTone}
        surface="stage"
        figure={displayNum}
        segments={showSegments ? { count: totalCap, on: displayNum } : null}
        fraction={fraction}
        empty={isGauge && totalCap > 0 && displayNum === 0}
        quiet={displayNum === 0}
      />
      <span className="dk-gauge-words">
        <span className="dk-gauge-label">{label}</span>{' '}
        <span className="dk-gauge-line">
          {sublabel ?? (isGauge && totalCap > 0 ? `${displayNum} of ${totalCap} left` : `${displayNum} total`)}
        </span>
      </span>
    </div>
  );
}

export function DeskBody({ wide = false, children }: { wide?: boolean; children: ReactNode }) {
  return (
    <div
      className={wide ? 'ek-page dk-page dk-measure-wide' : 'ek-page dk-page'}
      style={{ paddingTop: 28, paddingBottom: 72, gap: 24 }}
    >
      {children}
    </div>
  );
}

export function DeskSheet({
  title,
  lede,
  action,
  children,
}: {
  title?: string;
  lede?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="dk-sheet">
      {title || lede || action ? (
        <div className="dk-sheet-head" style={{ marginBottom: 20 }}>
          {title ? <h2 className="dk-sheet-title">{title}</h2> : null}
          {lede ? <p className="dk-sheet-lede">{lede}</p> : null}
          {action ? <div className="dk-keys" style={{ marginTop: 10 }}>{action}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function DeskPane({
  tone = 0,
  header,
  onClose,
  children,
}: {
  tone?: number;
  header?: ReactNode;
  onClose?: () => void;
  children: ReactNode;
}) {
  return (
    <aside className="dk-pane">
      {header ? (
        <div className="dk-pane-head dk-toned" data-tone={String(tone % 7)} style={{ position: 'relative' }}>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="ek-icon-btn"
              style={{ position: 'absolute', top: 10, right: 10 }}
            >
              <X size={16} />
            </button>
          ) : null}
          {header}
        </div>
      ) : null}
      <div className="dk-pane-body">{children}</div>
    </aside>
  );
}

export function DeskEmpty({
  artSrc,
  title,
  lede,
  description,
  actionHref,
  actionLabel,
  action,
}: {
  artSrc: string;
  title: string;
  lede?: string;
  description?: string;
  actionHref?: string;
  actionLabel?: string;
  action?: ReactNode;
}) {
  const body = lede ?? description;
  return (
    <RealDeskEmpty
      art={artSrc}
      title={title}
      action={
        action ??
        (actionHref && actionLabel ? (
          <Link href={actionHref} className="ek-btn">
            {actionLabel}
          </Link>
        ) : undefined)
      }
    >
      {body}
    </RealDeskEmpty>
  );
}

export function DeskDialog({
  open,
  onClose,
  title,
  lede,
  description,
  artSrc,
  children,
  footer,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  lede?: string;
  description?: string;
  artSrc?: string;
  children?: ReactNode;
  footer?: ReactNode;
  actions?: ReactNode;
}) {
  if (!open) return null;
  const text = lede ?? description;
  const actionSlot = footer ?? actions ?? null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="desk-dialog-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: 'rgba(18, 12, 16, 0.48)',
        backdropFilter: 'blur(4px)',
        display: 'grid',
        placeItems: 'center',
        padding: 16,
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div style={{ position: 'relative', width: '100%', maxWidth: 480 }}>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="ek-icon-btn"
          style={{ position: 'absolute', top: 12, right: 12, zIndex: 2 }}
        >
          <X size={18} />
        </button>
        <DeskDialogCard titleId="desk-dialog-title" art={artSrc} title={title} text={text} actions={actionSlot}>
          {children}
        </DeskDialogCard>
      </div>
    </div>
  );
}

export function DeskBackLink({ href, label = 'Back to Dashboard' }: { href: string; label?: string }) {
  return (
    <Link href={href} className="dk-back">
      <ArrowLeft size={15} aria-hidden="true" />
      <span>{label}</span>
    </Link>
  );
}
