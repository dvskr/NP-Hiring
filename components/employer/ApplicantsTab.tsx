'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { ChevronDown, User, Clock, FileText, X, Mail, Download, Eye, EyeOff, CheckSquare, Square, AlertTriangle, RefreshCw, ExternalLink } from 'lucide-react';
import { formatDate } from '@/lib/utils';
import { useToast } from '@/components/ui/ToastProvider';
import ComposeMessageModal from './ComposeMessageModal';
import { PersonAvatar } from '@/components/avatars/PersonAvatar';
import { tokenTone } from '@/lib/avatars/catalog';
import { DeskDialog, DeskEmpty, DeskPane } from '@/components/employer/desk/EmployerDeskKit';
import { ApplicantsPipelineStrip } from '@/components/employer/applicants/ApplicantsPipelineStrip';
import { ShowPhoneButton, type ButtonLook } from './ShowPhoneButton';

const STATUSES = [
    { value: 'applied', label: 'Applied', color: '#6B7280', bg: '#F3F4F6' },
    { value: 'screening', label: 'Screening', color: '#D97706', bg: '#FEF3C7' },
    { value: 'interview', label: 'Interview', color: '#2563EB', bg: '#DBEAFE' },
    { value: 'offered', label: 'Offered', color: '#7C3AED', bg: '#EDE9FE' },
    { value: 'hired', label: 'Hired', color: '#059669', bg: '#D1FAE5' },
    { value: 'rejected', label: 'Rejected', color: '#DC2626', bg: '#FEE2E2' },
    { value: 'withdrawn', label: 'Withdrawn', color: '#9CA3AF', bg: '#F3F4F6' },
] as const;

interface Applicant {
    id: string;
    status: string;
    notes: string | null;
    coverLetter: string | null;
    coverLetterUrl: string | null;
    resumeUrl: string | null;
    appliedAt: string;
    statusUpdatedAt: string | null;
    aiMatchScore: number | null;
    aiMatchReasons: string[];
    aiMissingItems: string[];
    screeningAnswers: { questionId: string; questionText: string; answer: string }[] | null;
    candidate: {
        id: string;
        name: string;
        initials: string;
        avatarUrl: string | null;
        headline: string | null;
        yearsExperience: number | null;
        certifications: string | null;
        licenseStates: string | null;
        specialties: string | null;
        bio: string | null;
        skills: string[];
        education: { degreeType: string; fieldOfStudy: string | null; schoolName: string; graduationDate: string | null }[];
        workExperience: { jobTitle: string; employerName: string; startDate: string | null; endDate: string | null; isCurrent: boolean; practiceSetting: string | null }[];
        certificationRecords: { name: string; body: string | null; expirationDate: string | null }[];
        licenses: { type: string; state: string; status: string }[];
        /**
         * Whether to offer Show phone number on this application (lib/candidate-phone/reveal-rule.ts):
         * the candidate turned on calls from employers and the application is open. Never the number,
         * and never a column of the CSV export.
         */
        canShowPhone?: boolean;
    };
    job: {
        id: string;
        title: string;
        /** One of the employer's active postings, so a new message can name it. */
        isActive: boolean;
    };
}

interface JobOption {
    id: string;
    title: string;
}

/**
 * Encode one CSV cell safely (exported for regression tests):
 *   - RFC 4180: wrap in quotes and double any embedded quotes, so commas,
 *     quotes, and newlines in candidate-supplied text can't corrupt rows.
 *   - Formula-injection guard: cells starting with = + - @ (or tab/CR) get a
 *     leading apostrophe so spreadsheet apps treat them as text, not formulas
 *     (candidate names / cover letters are attacker-controlled input).
 */
export function csvCell(raw: string): string {
    const guarded = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${guarded.replace(/"/g, '""')}"`;
}

/* ═══ Clay Design Tokens ═══ */
const cardBase: React.CSSProperties = {
    background: '#FFFFFF',
    borderRadius: '20px',
    border: '1px solid rgba(0,0,0,0.06)',
    boxShadow: '6px 6px 16px rgba(0,0,0,0.06), -3px -3px 10px rgba(255,255,255,0.8), inset 1px 1px 2px rgba(255,255,255,0.6), inset -1px -1px 1px rgba(0,0,0,0.02)',
    transition: 'all 0.2s ease',
};

const clayBtn: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: '5px',
    padding: '7px 14px', borderRadius: '12px',
    fontSize: '12px', fontWeight: 600,
    border: '1px solid rgba(255,255,255,0.5)',
    boxShadow: '3px 3px 8px rgba(0,0,0,0.05), -2px -2px 6px rgba(255,255,255,0.7), inset 1px 1px 2px rgba(255,255,255,0.6)',
    cursor: 'pointer', transition: 'all 0.2s ease',
    textDecoration: 'none',
};

const recessedPill: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: '6px',
    padding: '6px 14px', borderRadius: '20px',
    fontSize: '12px', fontWeight: 600,
    border: '1px solid rgba(0,0,0,0.06)',
    boxShadow: 'inset 2px 2px 4px rgba(0,0,0,0.06), inset -1px -1px 2px rgba(255,255,255,0.4)',
    cursor: 'pointer', transition: 'all 0.2s ease',
};

const selectBase: React.CSSProperties = {
    ...clayBtn,
    padding: '8px 14px',
    background: '#FFFFFF',
    color: '#374151',
    appearance: 'auto' as const,
};

/** Show phone number is a contact action, pink like the card's Message button; it sits among the row's buttons. */
const PHONE_BUTTON_LOOK: ButtonLook = {
    className: 'app-action-btn',
    style: { ...clayBtn, background: '#FDF2F8', color: '#BE185D', border: '1px solid #FCE7F3' },
    iconSize: 12,
};

export default function ApplicantsTab() {
    const { toast } = useToast();
    const [applicants, setApplicants] = useState<Applicant[]>([]);
    const [jobs, setJobs] = useState<JobOption[]>([]);
    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [statusFilter, setStatusFilter] = useState('all');
    const [jobFilter, setJobFilter] = useState('all');
    const [editingNotes, setEditingNotes] = useState<string | null>(null);
    const [notesValue, setNotesValue] = useState('');
    const [messagingApplicant, setMessagingApplicant] = useState<Applicant | null>(null);
    const [expandedCoverLetter, setExpandedCoverLetter] = useState<string | null>(null);
    const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name' | 'status' | 'aiScore'>('newest');
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [bulkUpdating, setBulkUpdating] = useState(false);
    const [expandedInsights, setExpandedInsights] = useState<string | null>(null);
    const [expandedScreening, setExpandedScreening] = useState<string | null>(null);
    const [expandedProfile, setExpandedProfile] = useState<string | null>(null);
    const [inspectedApplicantId, setInspectedApplicantId] = useState<string | null>(null);
    const deepLinkAppliedRef = useRef(false);

    useEffect(() => {
        if (deepLinkAppliedRef.current || applicants.length === 0 || typeof window === 'undefined') return;
        const params = new URLSearchParams(window.location.search);
        const targetId = params.get('applicant') || params.get('applicationId');
        if (!targetId) return;
        const match = applicants.find((a) => a.id === targetId);
        if (match) {
            deepLinkAppliedRef.current = true;
            setInspectedApplicantId(match.id);
            requestAnimationFrame(() => {
                document.getElementById(`applicant-row-${match.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            });
        }
    }, [applicants]);
    const [pendingStatusChange, setPendingStatusChange] = useState<{ app: Applicant; newStatus: string } | null>(null);
    const [savingPendingStatus, setSavingPendingStatus] = useState(false);

    const fetchApplicants = useCallback(async () => {
        setLoading(true);
        setFetchError(null);
        try {
            const params = new URLSearchParams();
            if (statusFilter !== 'all') params.set('status', statusFilter);
            if (jobFilter !== 'all') params.set('jobId', jobFilter);

            const res = await fetch(`/api/employer/applicants?${params}`);
            if (!res.ok) {
                throw new Error(`Applicants request failed (${res.status})`);
            }
            const text = await res.text();
            if (!text) {
                throw new Error('Applicants request returned an empty response');
            }
            const data = JSON.parse(text);
            setApplicants(data.applicants || []);
            setJobs(data.jobs || []);
        } catch (err) {
            // A failed fetch must never render as "no applicants yet" — an
            // employer reviewing candidates on a paid posting would be told
            // nobody applied. Surface an error panel with Retry instead.
            console.error('Error fetching applicants:', err);
            setApplicants([]);
            setJobs([]);
            setFetchError('Your applicants are still there. Select Retry to load them again.');
        } finally {
            setLoading(false);
        }
    }, [statusFilter, jobFilter]);

    useEffect(() => {
        fetchApplicants();
    }, [fetchApplicants]);

    // Core status PATCH with an optimistic update and an explicit rollback on
    // failure. Returns whether the server accepted the change so bulk callers
    // can count partial failures. Does NOT toast — callers decide how to
    // report (single change vs. "2 of 5 failed").
    const performStatusChange = async (applicationId: string, newStatus: string, notifyCandidate = true): Promise<boolean> => {
        const target = applicants.find(a => a.id === applicationId);
        if (!target) return false;
        const previous = { status: target.status, statusUpdatedAt: target.statusUpdatedAt };

        // Optimistic: reflect the change immediately so the dropdown doesn't lag.
        setApplicants(prev =>
            prev.map(a => a.id === applicationId
                ? { ...a, status: newStatus, statusUpdatedAt: new Date().toISOString() }
                : a
            )
        );

        try {
            const res = await fetch('/api/employer/applicants', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ applicationId, status: newStatus, notifyCandidate }),
            });
            if (!res.ok) {
                const data = await res.json().catch(() => ({} as { error?: string }));
                throw new Error(data.error || `Status update failed (${res.status})`);
            }
            return true;
        } catch (err) {
            console.error('Error updating status:', err);
            // Roll back the optimistic change — never leave the UI claiming a
            // status the server rejected.
            setApplicants(prev =>
                prev.map(a => a.id === applicationId
                    ? { ...a, status: previous.status, statusUpdatedAt: previous.statusUpdatedAt }
                    : a
                )
            );
            return false;
        }
    };

    const handleStatusChange = (applicationId: string, newStatus: string) => {
        const app = applicants.find(a => a.id === applicationId);
        if (!app || app.status === newStatus) return;
        setPendingStatusChange({ app, newStatus });
    };

    const confirmPendingStatusChange = async (notifyCandidate: boolean) => {
        if (!pendingStatusChange) return;
        setSavingPendingStatus(true);
        const { app, newStatus } = pendingStatusChange;
        try {
            const ok = await performStatusChange(app.id, newStatus, notifyCandidate);
            if (!ok) {
                toast('Couldn’t update applicant status. Please try again.', 'error');
            } else {
                toast(
                    notifyCandidate
                        ? `Updated ${app.candidate.name} to ${getStatusInfo(newStatus).label} and notified candidate.`
                        : `Updated ${app.candidate.name} to ${getStatusInfo(newStatus).label} silently.`,
                    'success',
                );
            }
        } finally {
            setSavingPendingStatus(false);
            setPendingStatusChange(null);
        }
    };

    const handleSaveNotes = async (applicationId: string) => {
        try {
            const res = await fetch('/api/employer/applicants', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ applicationId, notes: notesValue }),
            });
            if (!res.ok) {
                const data = await res.json().catch(() => ({} as { error?: string }));
                throw new Error(data.error || `Notes save failed (${res.status})`);
            }
            setApplicants(prev =>
                prev.map(a => a.id === applicationId
                    ? { ...a, notes: notesValue }
                    : a
                )
            );
            setEditingNotes(null);
        } catch (err) {
            console.error('Error saving notes:', err);
            // Keep the editor open so the typed note isn't lost on failure.
            toast('Couldn’t save notes. Please try again.', 'error');
        }
    };

    const getStatusInfo = (status: string) => {
        return STATUSES.find(s => s.value === status) || STATUSES[0];
    };

    // Bulk status change — reports partial failures honestly instead of
    // silently dropping them, and keeps the failed rows selected for retry.
    const handleBulkStatusChange = async (newStatus: string) => {
        if (selectedIds.size === 0) return;
        setBulkUpdating(true);
        try {
            const ids = Array.from(selectedIds);
            const results = await Promise.all(ids.map(id => performStatusChange(id, newStatus)));
            const failedIds = ids.filter((_, i) => !results[i]);
            if (failedIds.length > 0) {
                toast(
                    `${failedIds.length} of ${ids.length} status updates failed. The failed applicants are still selected so you can retry.`,
                    'error',
                );
                setSelectedIds(new Set(failedIds));
            } else {
                setSelectedIds(new Set());
            }
        } finally {
            setBulkUpdating(false);
        }
    };

    const toggleSelect = (id: string) => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
        });
    };

    const toggleSelectAll = () => {
        if (selectedIds.size === applicants.length) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(applicants.map(a => a.id)));
        }
    };

    // CSV export
    const handleExportCsv = () => {
        const rows = applicants.map(app => ({
            Name: app.candidate.name,
            Job: app.job.title,
            Status: getStatusInfo(app.status).label,
            'Applied Date': new Date(app.appliedAt).toLocaleDateString(),
            'Cover Letter': app.coverLetter?.replace(/[\n\r]+/g, ' ') || '',
            'Has Resume': app.resumeUrl ? 'Yes' : 'No',
            'Has Cover Letter PDF': app.coverLetterUrl ? 'Yes' : 'No',
        }));
        const headers = Object.keys(rows[0] || {});
        const csv = [
            headers.map(csvCell).join(','),
            ...rows.map(r => headers.map(h => csvCell((r as Record<string, string>)[h] || '')).join(','))
        ].join('\r\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `applicants-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    // Group applicants by status for summary
    const statusCounts = STATUSES.reduce((acc, s) => {
        acc[s.value] = applicants.filter(a => a.status === s.value).length;
        return acc;
    }, {} as Record<string, number>);

    if (loading) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '48px 0' }}>
                <div style={{
                    width: '32px', height: '32px', borderRadius: '50%',
                    border: '3px solid #E5E7EB', borderTopColor: '#BE185D',
                    animation: 'spin 0.8s linear infinite',
                }} />
            </div>
        );
    }

    return (
        <>
            <div>
                {/* Pipeline Summary — Clay Recessed Pills */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '20px' }}>
                    {STATUSES.map(s => (
                        <button
                            key={s.value}
                            onClick={() => setStatusFilter(statusFilter === s.value ? 'all' : s.value)}
                            className="app-pipeline-pill"
                            style={{
                                ...recessedPill,
                                backgroundColor: statusFilter === s.value ? s.color : s.bg,
                                color: statusFilter === s.value ? '#fff' : s.color,
                                opacity: statusCounts[s.value] === 0 ? 0.5 : 1,
                                boxShadow: statusFilter === s.value
                                    ? `3px 3px 8px rgba(0,0,0,0.1), inset 2px 2px 4px rgba(0,0,0,0.15), inset -1px -1px 2px rgba(255,255,255,0.2)`
                                    : recessedPill.boxShadow,
                            }}
                        >
                            {s.label}
                            <span style={{ fontWeight: 800 }}>{statusCounts[s.value]}</span>
                        </button>
                    ))}
                </div>

                {/* Filters & Sorting — Clay Controls */}
                <div className="appl-filters" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
                    {jobs.length > 1 && (
                        <select
                            value={jobFilter}
                            onChange={(e) => setJobFilter(e.target.value)}
                            style={selectBase}
                        >
                            <option value="all">All Jobs</option>
                            {jobs.map(j => (
                                <option key={j.id} value={j.id}>{j.title}</option>
                            ))}
                        </select>
                    )}
                    <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                        style={selectBase}
                    >
                        <option value="newest">Newest First</option>
                        <option value="oldest">Oldest First</option>
                        <option value="aiScore">AI Score (Highest)</option>
                        <option value="name">Name (A to Z)</option>
                        <option value="status">By Status</option>
                    </select>

                    {/* Export CSV button */}
                    {applicants.length > 0 && (
                        <button
                            onClick={handleExportCsv}
                            style={{ ...clayBtn, background: '#FFFFFF', color: '#374151' }}
                        >
                            <Download size={13} /> Export CSV
                        </button>
                    )}
                </div>

                {/* Bulk Actions Bar */}
                {selectedIds.size > 0 && (
                    <div style={{
                        ...cardBase, padding: '12px 16px', marginBottom: '16px',
                        display: 'flex', alignItems: 'center', gap: '12px',
                        background: '#FDF2F8', border: '1px solid #FBCFE8',
                    }}>
                        <span style={{ fontSize: '13px', fontWeight: 600, color: '#BE185D' }}>{selectedIds.size} selected</span>
                        <select
                            onChange={(e) => { if (e.target.value) handleBulkStatusChange(e.target.value); e.target.value = ''; }}
                            disabled={bulkUpdating}
                            style={{ ...selectBase, fontSize: '12px', padding: '6px 10px' }}
                            defaultValue=""
                        >
                            <option value="" disabled>Change status to...</option>
                            {STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                        </select>
                        <button onClick={() => setSelectedIds(new Set())} style={{ fontSize: '12px', color: '#8A9BA6', background: 'none', border: 'none', cursor: 'pointer' }}>Clear</button>
                    </div>
                )}

                {/* Sort applicants */}
                {(() => {
                    const sorted = [...applicants].sort((a, b) => {
                        switch (sortBy) {
                            case 'oldest':
                                return new Date(a.appliedAt).getTime() - new Date(b.appliedAt).getTime();
                            case 'name':
                                return a.candidate.name.localeCompare(b.candidate.name);
                            case 'status': {
                                const statusOrder: string[] = STATUSES.map(s => s.value);
                                return statusOrder.indexOf(a.status) - statusOrder.indexOf(b.status);
                            }
                            case 'aiScore':
                                return (b.aiMatchScore ?? -1) - (a.aiMatchScore ?? -1);
                            default: // newest
                                return new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime();
                        }
                    });
                    // Re-assign for the list below
                    applicants.splice(0, applicants.length, ...sorted);
                    return null;
                })()}

                {/* Fetch Error Panel — distinct from the genuinely-empty state */}
                {fetchError ? (
                    <div style={{
                        ...cardBase, padding: '48px 24px', textAlign: 'center',
                        border: '1px solid #FECACA',
                    }}>
                        <AlertTriangle size={36} style={{ color: '#DC2626', margin: '0 auto 12px' }} />
                        <p style={{ fontSize: '16px', fontWeight: 700, fontFamily: 'var(--font-lora), Georgia, serif', color: '#1A2E35', margin: '0 0 4px' }}>
                            Couldn&apos;t load applicants
                        </p>
                        <p style={{ fontSize: '13px', color: '#8A9BA6', margin: '0 0 16px' }}>
                            {fetchError}
                        </p>
                        <button
                            onClick={() => { void fetchApplicants(); }}
                            style={{
                                ...clayBtn, background: 'linear-gradient(145deg, #BE185D, #9D174D)',
                                color: '#fff', border: 'none',
                                boxShadow: '3px 3px 8px rgba(190,24,93,0.2), inset 0 1px 0 rgba(255,255,255,0.15)',
                            }}
                        >
                            <RefreshCw size={13} /> Retry
                        </button>
                    </div>
                ) : applicants.length === 0 ? (
                    <DeskEmpty
                        artSrc="/illustrations/applicants/applicants-empty.webp"
                        title={`No applicants ${statusFilter !== 'all' ? `with status "${getStatusInfo(statusFilter).label}"` : 'yet'}`}
                        description="When clinicians apply to your postings, their full profiles, screening answers, and resumes appear here, free to open and message."
                        action={
                            <Link href="/employer/candidates" className="dk-btn dk-btn-secondary">
                                Browse Talent Pool
                            </Link>
                        }
                    />
                ) : (
                    <div className={inspectedApplicantId ? 'dk-split' : undefined} style={{ alignItems: 'start' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', minWidth: 0 }}>
                        {/* Select All */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '0 8px' }}>
                            <button onClick={toggleSelectAll} style={{ padding: '2px', color: '#8A9BA6', background: 'none', border: 'none', cursor: 'pointer' }}>
                                {selectedIds.size === applicants.length && applicants.length > 0 ? <CheckSquare size={16} /> : <Square size={16} />}
                            </button>
                            <span style={{ fontSize: '12px', color: '#8A9BA6' }}>Select all</span>
                        </div>
                        {applicants.map(app => {
                            const statusInfo = getStatusInfo(app.status);
                            // Show phone number: only when the candidate turned on calls from
                            // employers and this application is open. The number comes from the
                            // button's own POST, never from this list.
                            const offersPhone = app.candidate.canShowPhone === true && app.status !== 'withdrawn';
                            return (
                                <div
                                    key={app.id}
                                    className="app-card"
                                    style={{
                                        ...cardBase,
                                        padding: '20px',
                                        border: selectedIds.has(app.id) ? '1.5px solid #BE185D' : '1px solid rgba(0,0,0,0.06)',
                                    }}
                                >
                                    {/* Row 1: Candidate info + Actions */}
                                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '16px' }}>
                                        {/* Candidate Info */}
                                        <div className="appl-who" style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', flex: 1, minWidth: 0 }}>
                                            {/* Select Checkbox */}
                                            <button
                                                onClick={() => toggleSelect(app.id)}
                                                style={{ flexShrink: 0, marginTop: '4px', color: selectedIds.has(app.id) ? '#BE185D' : '#B0BEC5', background: 'none', border: 'none', cursor: 'pointer' }}
                                            >
                                                {selectedIds.has(app.id) ? <CheckSquare size={16} /> : <Square size={16} />}
                                            </button>
                                            {/* Clay PersonAvatar */}
                                            <PersonAvatar
                                                seed={app.candidate.id}
                                                avatarUrl={app.candidate.avatarUrl}
                                                size="md"
                                            />

                                            <div style={{ minWidth: 0, flex: 1 }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                                                    <Link
                                                        href={`/employer/candidates/${app.candidate.id}`}
                                                        className="app-name-link"
                                                        style={{ fontSize: '15px', fontWeight: 700, fontFamily: 'var(--font-lora), Georgia, serif', color: '#1A2E35', textDecoration: 'none' }}
                                                    >
                                                        {app.candidate.name}
                                                    </Link>
                                                    <span style={{
                                                        ...recessedPill, padding: '3px 10px', fontSize: '11px',
                                                        backgroundColor: statusInfo.bg, color: statusInfo.color,
                                                    }}>
                                                        {statusInfo.label}
                                                    </span>
                                                    {app.aiMatchScore !== null && (
                                                        <span style={{
                                                            ...recessedPill, padding: '3px 10px', fontSize: '11px', fontWeight: 700,
                                                            backgroundColor:
                                                                app.aiMatchScore >= 80 ? '#D1FAE5' :
                                                                app.aiMatchScore >= 50 ? '#FEF3C7' : '#FEE2E2',
                                                            color:
                                                                app.aiMatchScore >= 80 ? '#059669' :
                                                                app.aiMatchScore >= 50 ? '#D97706' : '#DC2626',
                                                        }}>
                                                            {app.aiMatchScore >= 80 ? '🟢' : app.aiMatchScore >= 50 ? '🟡' : '🔴'} {app.aiMatchScore}% match
                                                        </span>
                                                    )}
                                                </div>

                                                {app.candidate.headline && (
                                                    <p style={{ fontSize: '13px', color: '#6B7F8A', margin: '0 0 4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                        {app.candidate.headline}
                                                    </p>
                                                )}

                                                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px', fontSize: '12px', color: '#8A9BA6' }}>
                                                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                        <Clock size={12} />
                                                        Applied {formatDate(app.appliedAt)}
                                                    </span>
                                                    <span>for {app.job.title}</span>
                                                    {app.candidate.yearsExperience && (
                                                        <span>{app.candidate.yearsExperience}+ yrs exp</span>
                                                    )}
                                                </div>

                                                {/* Notes */}
                                                {editingNotes === app.id ? (
                                                    <div className="appl-notes" style={{ marginTop: '12px', display: 'flex', gap: '8px' }}>
                                                        <input
                                                            type="text"
                                                            value={notesValue}
                                                            onChange={(e) => setNotesValue(e.target.value)}
                                                            placeholder="Add private notes..."
                                                            style={{
                                                                flex: 1, padding: '8px 12px', borderRadius: '12px',
                                                                fontSize: '13px', color: '#1A2E35',
                                                                background: '#F5F6F8',
                                                                border: '1px solid rgba(0,0,0,0.06)',
                                                                boxShadow: 'inset 2px 2px 4px rgba(0,0,0,0.05), inset -1px -1px 2px rgba(255,255,255,0.5)',
                                                            }}
                                                            autoFocus
                                                        />
                                                        <button
                                                            onClick={() => handleSaveNotes(app.id)}
                                                            style={{
                                                                ...clayBtn, background: 'linear-gradient(145deg, #BE185D, #9D174D)',
                                                                color: '#fff', border: 'none',
                                                                boxShadow: '3px 3px 8px rgba(190,24,93,0.2), inset 0 1px 0 rgba(255,255,255,0.15)',
                                                            }}
                                                        >
                                                            Save
                                                        </button>
                                                        <button onClick={() => setEditingNotes(null)} style={{ ...clayBtn, background: '#F5F6F8', color: '#8A9BA6', padding: '6px 8px' }}>
                                                            <X size={14} />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <button
                                                        onClick={() => { setEditingNotes(app.id); setNotesValue(app.notes || ''); }}
                                                        className="app-notes-btn"
                                                        style={{
                                                            marginTop: '8px', display: 'flex', alignItems: 'center', gap: '4px',
                                                            fontSize: '12px', color: app.notes ? '#6B7F8A' : '#B0BEC5',
                                                            background: 'none', border: 'none', cursor: 'pointer', padding: 0,
                                                        }}
                                                    >
                                                        <FileText size={12} />
                                                        {app.notes || 'Add notes'}
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        {/* Actions — stays pinned right */}
                                        <div className="appl-side" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, flexWrap: 'wrap' }}>
                                            <button
                                                type="button"
                                                onClick={() => setInspectedApplicantId(inspectedApplicantId === app.id ? null : app.id)}
                                                className="app-action-btn"
                                                style={{
                                                    ...clayBtn,
                                                    background: inspectedApplicantId === app.id ? '#FBE3EC' : '#FFF8F2',
                                                    color: inspectedApplicantId === app.id ? '#9D174D' : '#3A1626',
                                                }}
                                            >
                                                <Eye size={13} /> {inspectedApplicantId === app.id ? 'Close file' : 'Quick file'}
                                            </button>
                                            {/* Message Button — always free for your own applicants */}
                                            <button
                                                onClick={() => setMessagingApplicant(app)}
                                                title={`Message ${app.candidate.name} (Free for applicants)`}
                                                className="app-msg-btn"
                                                style={{
                                                    ...clayBtn, padding: '7px 12px', background: '#DCEFE3', color: '#1E5B40',
                                                }}
                                            >
                                                <Mail size={14} /> Message
                                            </button>

                                            {/* Status Dropdown — Clay */}
                                            <div style={{ position: 'relative' }}>
                                                <select
                                                    value={app.status}
                                                    onChange={(e) => handleStatusChange(app.id, e.target.value)}
                                                    style={{
                                                        ...recessedPill, padding: '8px 30px 8px 12px',
                                                        backgroundColor: statusInfo.bg, color: statusInfo.color,
                                                        appearance: 'none' as const, WebkitAppearance: 'none' as const,
                                                        cursor: 'pointer', fontWeight: 600,
                                                    }}
                                                >
                                                    {STATUSES.map(s => (
                                                        <option key={s.value} value={s.value}>{s.label}</option>
                                                    ))}
                                                </select>
                                                <ChevronDown
                                                    size={13}
                                                    style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: statusInfo.color }}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Row 2: Show phone number, Resume & Cover Letter buttons. Tops aligned:
                                        a shown number carries a line of small text under it. */}
                                    {(offersPhone || app.resumeUrl || app.coverLetter || app.coverLetterUrl) && (
                                        <div style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px solid rgba(0,0,0,0.05)', display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: '8px' }}>
                                            {/* Keyed by the candidate, so a number shown for one never stays on screen for another. */}
                                            {offersPhone && (
                                                <ShowPhoneButton key={app.candidate.id} candidateId={app.candidate.id} look={PHONE_BUTTON_LOOK} />
                                            )}
                                            {app.resumeUrl && (
                                                <a
                                                    href={app.resumeUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="app-action-btn"
                                                    style={{ ...clayBtn, background: '#FDF2F8', color: '#BE185D', border: '1px solid #FCE7F3' }}
                                                >
                                                    <Download size={12} /> View Resume
                                                </a>
                                            )}
                                            {app.coverLetter && (
                                                <button
                                                    onClick={() => setExpandedCoverLetter(expandedCoverLetter === app.id ? null : app.id)}
                                                    className="app-action-btn"
                                                    style={{ ...clayBtn, background: '#EEF2FF', color: '#4F46E5', border: '1px solid #C7D2FE' }}
                                                >
                                                    {expandedCoverLetter === app.id ? <EyeOff size={12} /> : <Eye size={12} />}
                                                    {expandedCoverLetter === app.id ? 'Hide' : 'View'} Cover Letter
                                                </button>
                                            )}
                                            {app.coverLetterUrl && (
                                                <a
                                                    href={app.coverLetterUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="app-action-btn"
                                                    style={{ ...clayBtn, background: '#EEF2FF', color: '#4F46E5', border: '1px solid #C7D2FE' }}
                                                >
                                                    <Download size={12} /> Cover Letter PDF
                                                </a>
                                            )}
                                        </div>
                                    )}

                                    {/* Row 3: Expanded Cover Letter */}
                                    {expandedCoverLetter === app.id && app.coverLetter && (
                                        <div style={{
                                            marginTop: '12px', padding: '14px 16px', borderRadius: '14px',
                                            fontSize: '13px', color: '#4A5568', lineHeight: 1.6,
                                            whiteSpace: 'pre-wrap',
                                            background: '#F5F6F8',
                                            border: '1px solid rgba(0,0,0,0.05)',
                                            boxShadow: 'inset 2px 2px 4px rgba(0,0,0,0.04), inset -1px -1px 2px rgba(255,255,255,0.5)',
                                            maxHeight: '200px', overflowY: 'auto',
                                        }}>
                                            {app.coverLetter}
                                        </div>
                                    )}

                                    {/* Row 4: AI Insights */}
                                    {(app.aiMatchReasons?.length > 0 || app.aiMissingItems?.length > 0) && (
                                        <>
                                            <button
                                                onClick={() => setExpandedInsights(expandedInsights === app.id ? null : app.id)}
                                                className="app-expand-btn"
                                                style={{ marginTop: '10px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600, color: '#7C3AED', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                                            >
                                                <ChevronDown size={12} style={{ transition: 'transform 0.2s', transform: expandedInsights === app.id ? 'rotate(180deg)' : 'none' }} />
                                                {expandedInsights === app.id ? 'Hide' : 'View'} AI Insights
                                            </button>
                                            {expandedInsights === app.id && (
                                                <div style={{
                                                    marginTop: '8px', padding: '14px', borderRadius: '14px',
                                                    background: '#FAF5FF', border: '1px solid #E9D5FF',
                                                    boxShadow: 'inset 1px 1px 2px rgba(124,58,237,0.04)',
                                                    display: 'flex', flexDirection: 'column', gap: '10px',
                                                }}>
                                                    {app.aiMatchReasons.length > 0 && (
                                                        <div>
                                                            <p style={{ fontSize: '12px', fontWeight: 700, color: '#059669', margin: '0 0 4px' }}>✅ Strengths</p>
                                                            {app.aiMatchReasons.map((r, i) => (
                                                                <p key={i} style={{ fontSize: '12px', color: '#4A5568', margin: '0 0 2px', paddingLeft: '16px' }}>• {r}</p>
                                                            ))}
                                                        </div>
                                                    )}
                                                    {app.aiMissingItems.length > 0 && (
                                                        <div>
                                                            <p style={{ fontSize: '12px', fontWeight: 700, color: '#D97706', margin: '0 0 4px' }}>⚠️ Gaps</p>
                                                            {app.aiMissingItems.map((m, i) => (
                                                                <p key={i} style={{ fontSize: '12px', color: '#4A5568', margin: '0 0 2px', paddingLeft: '16px' }}>• {m}</p>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </>
                                    )}

                                    {/* Row 5: Screening Answers */}
                                    {app.screeningAnswers && Array.isArray(app.screeningAnswers) && app.screeningAnswers.length > 0 && (
                                        <>
                                            <button
                                                onClick={() => setExpandedScreening(expandedScreening === app.id ? null : app.id)}
                                                className="app-expand-btn"
                                                style={{ marginTop: '10px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600, color: '#EA580C', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                                            >
                                                <ChevronDown size={12} style={{ transition: 'transform 0.2s', transform: expandedScreening === app.id ? 'rotate(180deg)' : 'none' }} />
                                                {expandedScreening === app.id ? 'Hide' : 'View'} Screening Answers ({app.screeningAnswers.length})
                                            </button>
                                            {expandedScreening === app.id && (
                                                <div style={{
                                                    marginTop: '8px', padding: '14px', borderRadius: '14px',
                                                    background: '#FFF7ED', border: '1px solid #FED7AA',
                                                    boxShadow: 'inset 1px 1px 2px rgba(234,88,12,0.04)',
                                                    display: 'flex', flexDirection: 'column', gap: '10px',
                                                }}>
                                                    {(app.screeningAnswers as { questionText: string; answer: string }[]).map((sa, i) => (
                                                        <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                                                            <span style={{ fontSize: '12px', fontWeight: 600, color: '#8A9BA6', flexShrink: 0 }}>Q:</span>
                                                            <div>
                                                                <p style={{ fontSize: '12px', color: '#6B7F8A', margin: 0 }}>{sa.questionText}</p>
                                                                <p style={{ fontSize: '12px', fontWeight: 700, color: '#1A2E35', margin: '2px 0 0' }}>→ {sa.answer || '(no answer)'}</p>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </>
                                    )}

                                    {/* Row 6: Profile Details */}
                                    {(app.candidate.education?.length > 0 || app.candidate.workExperience?.length > 0 || app.candidate.certificationRecords?.length > 0 || app.candidate.licenses?.length > 0 || app.candidate.specialties || app.candidate.skills?.length > 0) && (
                                        <>
                                            <button
                                                onClick={() => setExpandedProfile(expandedProfile === app.id ? null : app.id)}
                                                className="app-expand-btn"
                                                style={{ marginTop: '10px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600, color: '#BE185D', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                                            >
                                                <ChevronDown size={12} style={{ transition: 'transform 0.2s', transform: expandedProfile === app.id ? 'rotate(180deg)' : 'none' }} />
                                                {expandedProfile === app.id ? 'Hide' : 'View'} Profile Details
                                            </button>
                                            {expandedProfile === app.id && (
                                                <div style={{
                                                    marginTop: '8px', padding: '14px', borderRadius: '14px',
                                                    background: '#F5F6F8', border: '1px solid rgba(0,0,0,0.05)',
                                                    boxShadow: 'inset 1px 1px 2px rgba(0,0,0,0.03)',
                                                    display: 'flex', flexDirection: 'column', gap: '12px',
                                                }}>
                                                    {/* Specialties & Skills */}
                                                    {(app.candidate.specialties || app.candidate.skills?.length > 0) && (
                                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                                            {app.candidate.specialties && app.candidate.specialties.split(',').map((s, i) => (
                                                                <span key={`s-${i}`} style={{ ...recessedPill, padding: '3px 10px', fontSize: '11px', background: '#FAF5FF', color: '#7C3AED' }}>{s.trim()}</span>
                                                            ))}
                                                            {app.candidate.skills?.map((s, i) => (
                                                                <span key={`sk-${i}`} style={{ ...recessedPill, padding: '3px 10px', fontSize: '11px', background: '#F5F6F8', color: '#6B7F8A' }}>{s}</span>
                                                            ))}
                                                        </div>
                                                    )}

                                                    {/* Education */}
                                                    {app.candidate.education?.length > 0 && (
                                                        <div>
                                                            <p style={{ fontSize: '12px', fontWeight: 700, color: '#1A2E35', margin: '0 0 4px' }}>📚 Education</p>
                                                            {app.candidate.education.map((edu, i) => (
                                                                <p key={i} style={{ fontSize: '12px', color: '#6B7F8A', margin: '0 0 2px', paddingLeft: '16px' }}>
                                                                    {edu.degreeType}{edu.fieldOfStudy ? ` in ${edu.fieldOfStudy}` : ''}, {edu.schoolName}
                                                                    {edu.graduationDate && ` (${new Date(edu.graduationDate).getFullYear()})`}
                                                                </p>
                                                            ))}
                                                        </div>
                                                    )}

                                                    {/* Work Experience */}
                                                    {app.candidate.workExperience?.length > 0 && (
                                                        <div>
                                                            <p style={{ fontSize: '12px', fontWeight: 700, color: '#1A2E35', margin: '0 0 4px' }}>💼 Experience</p>
                                                            {app.candidate.workExperience.map((exp, i) => (
                                                                <p key={i} style={{ fontSize: '12px', color: '#6B7F8A', margin: '0 0 2px', paddingLeft: '16px' }}>
                                                                    {exp.jobTitle} at {exp.employerName}
                                                                    {exp.startDate && ` (${new Date(exp.startDate).getFullYear()} to ${exp.isCurrent ? 'Present' : exp.endDate ? new Date(exp.endDate).getFullYear() : '?'})`}
                                                                    {exp.practiceSetting && ` · ${exp.practiceSetting}`}
                                                                </p>
                                                            ))}
                                                        </div>
                                                    )}

                                                    {/* Certifications */}
                                                    {app.candidate.certificationRecords?.length > 0 && (
                                                        <div>
                                                            <p style={{ fontSize: '12px', fontWeight: 700, color: '#1A2E35', margin: '0 0 4px' }}>🏅 Certifications</p>
                                                            {app.candidate.certificationRecords.map((cert, i) => (
                                                                <p key={i} style={{ fontSize: '12px', color: '#6B7F8A', margin: '0 0 2px', paddingLeft: '16px' }}>
                                                                    {cert.name}{cert.body ? ` (${cert.body})` : ''}
                                                                    {cert.expirationDate && ` · Exp: ${new Date(cert.expirationDate).toLocaleDateString()}`}
                                                                </p>
                                                            ))}
                                                        </div>
                                                    )}

                                                    {/* Licenses */}
                                                    {app.candidate.licenses?.length > 0 && (
                                                        <div>
                                                            <p style={{ fontSize: '12px', fontWeight: 700, color: '#1A2E35', margin: '0 0 4px' }}>🔑 Licenses</p>
                                                            {app.candidate.licenses.map((lic, i) => (
                                                                <p key={i} style={{ fontSize: '12px', color: '#6B7F8A', margin: '0 0 2px', paddingLeft: '16px' }}>
                                                                    {lic.type}, {lic.state} ({lic.status})
                                                                </p>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                    {(() => {
                        const inspected = applicants.find(a => a.id === inspectedApplicantId);
                        if (!inspected) return null;
                        return (
                            <DeskPane
                                tone={tokenTone(inspected.candidate.id)}
                                onClose={() => setInspectedApplicantId(null)}
                                header={
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                        <PersonAvatar
                                            seed={inspected.candidate.id}
                                            avatarUrl={inspected.candidate.avatarUrl}
                                            size="lg"
                                        />
                                        <div style={{ minWidth: 0 }}>
                                            <h3 style={{ margin: 0, fontFamily: 'var(--dk-font-heading)', fontSize: 18, fontWeight: 700, color: 'var(--dk-ink)' }}>
                                                {inspected.candidate.name}
                                            </h3>
                                            <p style={{ margin: '2px 0 6px', fontSize: 12.5, color: 'var(--dk-ink-soft)' }}>
                                                Applied for {inspected.job.title}
                                            </p>
                                            <span className="dk-pill dk-pill-leaf">Applicant · Free to open &amp; message</span>
                                        </div>
                                    </div>
                                }
                            >
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                                    {inspected.candidate.headline && (
                                        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--dk-ink)', lineHeight: 1.5 }}>
                                            {inspected.candidate.headline}
                                        </p>
                                    )}
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                        <button
                                            type="button"
                                            onClick={() => setMessagingApplicant(inspected)}
                                            className="dk-btn dk-btn-primary"
                                            style={{ fontSize: 13, padding: '8px 14px' }}
                                        >
                                            <Mail size={14} aria-hidden /> Message (Free)
                                        </button>
                                        <Link
                                            href={`/employer/candidates/${inspected.candidate.id}`}
                                            className="dk-btn dk-btn-secondary"
                                            style={{ fontSize: 13, padding: '8px 14px' }}
                                        >
                                            Full Profile <ExternalLink size={13} aria-hidden />
                                        </Link>
                                    </div>
                                    {inspected.resumeUrl && (
                                        <a
                                            href={inspected.resumeUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="dk-btn dk-btn-secondary"
                                            style={{ justifyContent: 'center', fontSize: 13 }}
                                        >
                                            <Download size={14} aria-hidden /> View / Download Resume
                                        </a>
                                    )}
                                    {inspected.screeningAnswers && inspected.screeningAnswers.length > 0 && (
                                        <div>
                                            <p style={{ margin: '0 0 8px', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--dk-muted)' }}>
                                                Screening answers
                                            </p>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                                {inspected.screeningAnswers.map((qa, idx) => (
                                                    <div key={qa.questionId || idx} style={{ padding: '10px 12px', borderRadius: 12, background: 'var(--dk-paper-soft)', border: '1px solid var(--dk-line)' }}>
                                                        <p style={{ margin: '0 0 3px', fontSize: 12, fontWeight: 700, color: 'var(--dk-ink)' }}>{qa.questionText}</p>
                                                        <p style={{ margin: 0, fontSize: 13, color: 'var(--dk-ink-soft)' }}>{qa.answer}</p>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                    {inspected.coverLetter && (
                                        <div>
                                            <p style={{ margin: '0 0 6px', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--dk-muted)' }}>
                                                Cover note
                                            </p>
                                            <p style={{ margin: 0, fontSize: 13, color: 'var(--dk-ink-soft)', lineHeight: 1.55, whiteSpace: 'pre-line' }}>
                                                {inspected.coverLetter}
                                            </p>
                                        </div>
                                    )}
                                    {inspected.candidate.licenses.length > 0 && (
                                        <div>
                                            <p style={{ margin: '0 0 6px', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--dk-muted)' }}>
                                                Licenses
                                            </p>
                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                                {inspected.candidate.licenses.map((lic, i) => (
                                                    <span key={i} className="dk-pill dk-pill-neutral">{lic.type} · {lic.state}</span>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </DeskPane>
                        );
                    })()}
                    </div>
                )
                }
            </div>

            {/* Hover Styles */}
            <style>{`
                .app-card:hover {
                    box-shadow: 8px 8px 20px rgba(0,0,0,0.08), -4px -4px 12px rgba(255,255,255,0.9), inset 1px 1px 2px rgba(255,255,255,0.6), inset -1px -1px 1px rgba(0,0,0,0.02) !important;
                    transform: translateY(-1px);
                }
                /* A phone: the candidate's words take the card's width (they
                   had 70 pixels beside the buttons), the buttons stand under
                   them, and the job filter stops at the screen's edge. */
                @media (max-width: 760px) {
                    .appl-filters > select { min-width: 0; max-width: 100%; }
                    .appl-who { flex: 1 1 100% !important; }
                    .appl-side { flex: 1 1 100%; justify-content: flex-end; }
                    .appl-notes { flex-wrap: wrap; }
                    .appl-notes > input { flex: 1 1 100% !important; min-width: 0; }
                }
                .app-name-link:hover { color: #BE185D !important; }
                .app-notes-btn:hover { color: #BE185D !important; }
                .app-pipeline-pill:hover { transform: translateY(-1px); }
                .app-action-btn:hover {
                    transform: translateY(-1px);
                    box-shadow: 4px 4px 10px rgba(0,0,0,0.07), -3px -3px 8px rgba(255,255,255,0.8), inset 1px 1px 2px rgba(255,255,255,0.6) !important;
                }
                .app-msg-btn:hover { transform: translateY(-1px); }
                .app-expand-btn:hover { opacity: 0.8; }
                @keyframes spin {
                    to { transform: rotate(360deg); }
                }
            `}</style>

            {/* Ask before emailing candidate dialog */}
            <DeskDialog
                open={Boolean(pendingStatusChange)}
                onClose={() => { if (!savingPendingStatus) setPendingStatusChange(null); }}
                artSrc="/illustrations/applicants/applicants-desk.webp"
                title={
                    pendingStatusChange
                        ? `Move ${pendingStatusChange.app.candidate.name} to ${getStatusInfo(pendingStatusChange.newStatus).label}?`
                        : ''
                }
                description={pendingStatusChange ? `Email preview: "Update on your application for ${pendingStatusChange.app.job.title}". Choose whether to notify ${pendingStatusChange.app.candidate.name} by email or update silently.` : 'Choose whether to email the candidate about this stage update, or update your internal tracker silently.'}
                actions={
                    <>
                        <button
                            type="button"
                            disabled={savingPendingStatus}
                            onClick={() => void confirmPendingStatusChange(true)}
                            className="dk-btn dk-btn-primary"
                        >
                            Update &amp; email candidate
                        </button>
                        <button
                            type="button"
                            disabled={savingPendingStatus}
                            onClick={() => void confirmPendingStatusChange(false)}
                            className="dk-btn dk-btn-secondary"
                        >
                            Update silently (no email)
                        </button>
                        <button
                            type="button"
                            disabled={savingPendingStatus}
                            onClick={() => setPendingStatusChange(null)}
                            className="dk-btn dk-btn-ghost"
                        >
                            Cancel
                        </button>
                    </>
                }
            />

            {/* Compose Message Modal */}
            {messagingApplicant && (
                <ComposeMessageModal
                    recipientId={messagingApplicant.candidate.id}
                    recipientName={messagingApplicant.candidate.name}
                    jobId={messagingApplicant.job.id}
                    jobTitle={messagingApplicant.job.title}
                    onClose={() => setMessagingApplicant(null)}
                    onSent={() => setMessagingApplicant(null)}
                />
            )}
        </>
    );
}
