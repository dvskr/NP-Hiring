'use client';

import type { KeyboardEvent, Ref } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Bookmark, CheckSquare, FileText, Lock, LockOpen, Sparkles, Square, UserCheck } from 'lucide-react';
import { PersonAvatar } from '@/components/avatars/PersonAvatar';
import './candidate-preview-pane.css';

export interface PreviewCandidateLike {
    id: string;
    displayName: string;
    avatarUrl?: string | null;
    avatarKey?: string | null;
    headline?: string | null;
    yearsExperience?: number | null;
    certifications?: string[];
    licenseStates?: string[];
    specialties?: string[];
    preferredWorkMode?: string | null;
    availableDate?: string | null;
    hasResume?: boolean;
    reason?: string;
    matchPercent?: number;
    appliedToJobTitle?: string | null;
    isApplicantFreeAccess?: boolean;
}

export interface CandidatePreviewPaneProps {
    candidate: PreviewCandidateLike | null;
    isSaved: boolean;
    isViewed: boolean;
    isSelected: boolean;
    fromPage: number;
    selectedPostingId?: string;
    headRef?: Ref<HTMLHeadingElement>;
    onToggleSave: (id: string) => void;
    onToggleSelect: (id: string) => void;
    onEscape: () => void;
}

function formatExperience(years: number | null | undefined): string | null {
    if (years === null || years === undefined) return null;
    if (years === 0) return 'New grad';
    return years === 1 ? '1 year experience' : `${years} years experience`;
}

function formatAvailability(iso: string | null | undefined): string | null {
    if (!iso) return null;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    if (d <= new Date()) return 'Available now';
    return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function CandidatePreviewPane({
    candidate,
    isSaved,
    isViewed,
    isSelected,
    fromPage,
    selectedPostingId,
    headRef,
    onToggleSave,
    onToggleSelect,
    onEscape,
}: CandidatePreviewPaneProps) {
    if (!candidate) return null;

    const params = new URLSearchParams();
    if (fromPage > 1) params.set('fromPage', String(fromPage));
    if (selectedPostingId) params.set('postingId', selectedPostingId);
    const qs = params.toString();
    const profileHref = qs ? `/employer/candidates/${candidate.id}?${qs}` : `/employer/candidates/${candidate.id}`;

    const isOpen = isViewed || Boolean(candidate.isApplicantFreeAccess);
    const exp = formatExperience(candidate.yearsExperience);
    const avail = formatAvailability(candidate.availableDate);
    const states = (candidate.licenseStates ?? []).slice(0, 6).join(', ');
    const specs = (candidate.specialties ?? []).slice(0, 4).join(', ');
    const certs = (candidate.certifications ?? []).slice(0, 4).join(', ');

    const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            onEscape();
        }
    };

    return (
        <aside
            className="tp-preview-pane"
            aria-label="Candidate quick preview"
            onKeyDown={handleKeyDown}
        >
            <header className="tp-preview-head">
                <PersonAvatar
                    seed={candidate.id}
                    avatarKey={candidate.avatarKey}
                    avatarUrl={candidate.avatarUrl}
                    size="lg"
                />
                <div>
                    <h2 ref={headRef} tabIndex={-1} className="tp-preview-name">
                        {candidate.displayName}
                    </h2>
                    {candidate.headline ? (
                        <p className="tp-preview-headline">{candidate.headline}</p>
                    ) : null}
                </div>
                <div className="tp-preview-badges">
                    {typeof candidate.matchPercent === 'number' ? (
                        <span className="tp-preview-badge" data-tone="accent">
                            <Sparkles size={12} aria-hidden /> {Math.round(candidate.matchPercent)}% match
                        </span>
                    ) : null}
                    {candidate.isApplicantFreeAccess ? (
                        <span className="tp-preview-badge">
                            <UserCheck size={12} aria-hidden /> Applied to your role
                        </span>
                    ) : isViewed ? (
                        <span className="tp-preview-badge">
                            <LockOpen size={12} aria-hidden /> Unlocked
                        </span>
                    ) : (
                        <span className="tp-preview-badge">
                            <Lock size={12} aria-hidden /> Locked preview
                        </span>
                    )}
                    {candidate.hasResume ? (
                        <span className="tp-preview-badge">
                            <FileText size={12} aria-hidden /> Resume on file
                        </span>
                    ) : null}
                </div>
            </header>

            <div className="tp-preview-body">
                {candidate.reason ? (
                    <div className="tp-preview-reason">
                        <strong style={{ display: 'block', fontSize: '11px', marginBottom: '3px', letterSpacing: '0.04em' }}>
                            Why this match
                        </strong>
                        {candidate.reason}
                    </div>
                ) : null}

                <dl className="tp-preview-facts">
                    {exp ? (
                        <div className="tp-preview-fact">
                            <dt>EXPERIENCE</dt>
                            <dd>{exp}</dd>
                        </div>
                    ) : null}
                    {candidate.preferredWorkMode ? (
                        <div className="tp-preview-fact">
                            <dt>WORK MODE</dt>
                            <dd>{candidate.preferredWorkMode}</dd>
                        </div>
                    ) : null}
                    {avail ? (
                        <div className="tp-preview-fact">
                            <dt>AVAILABILITY</dt>
                            <dd>{avail}</dd>
                        </div>
                    ) : null}
                    {states ? (
                        <div className="tp-preview-fact" data-wide={states.length > 14 ? 'true' : undefined}>
                            <dt>LICENSED STATES</dt>
                            <dd>{states}</dd>
                        </div>
                    ) : null}
                    {specs ? (
                        <div className="tp-preview-fact" data-wide="true">
                            <dt>SPECIALTIES</dt>
                            <dd>{specs}</dd>
                        </div>
                    ) : null}
                    {certs ? (
                        <div className="tp-preview-fact" data-wide="true">
                            <dt>CREDENTIALS</dt>
                            <dd>{certs}</dd>
                        </div>
                    ) : null}
                </dl>

                <div className="tp-preview-actions">
                    <Link href={profileHref} className="tp-preview-primary">
                        {isOpen ? 'Open full profile & contact' : 'Open profile to unlock'}
                        <ArrowUpRight size={15} aria-hidden />
                    </Link>

                    <div className="tp-preview-row-btns">
                        <button
                            type="button"
                            className="tp-preview-secondary"
                            data-active={isSaved ? 'true' : undefined}
                            onClick={() => onToggleSave(candidate.id)}
                        >
                            <Bookmark size={14} fill={isSaved ? 'currentColor' : 'none'} aria-hidden />
                            {isSaved ? 'Saved' : 'Save'}
                        </button>

                        {!isOpen ? (
                            <button
                                type="button"
                                className="tp-preview-secondary"
                                data-active={isSelected ? 'true' : undefined}
                                onClick={() => onToggleSelect(candidate.id)}
                            >
                                {isSelected ? <CheckSquare size={14} aria-hidden /> : <Square size={14} aria-hidden />}
                                {isSelected ? 'Selected' : 'Queue unlock'}
                            </button>
                        ) : (
                            <Link href={`${profileHref}#message`} className="tp-preview-secondary">
                                Message
                            </Link>
                        )}
                    </div>
                </div>

                <p className="tp-preview-hint">
                    Use Up and Down arrows to step rows, Enter to inspect, Escape to return.
                </p>
            </div>
        </aside>
    );
}
