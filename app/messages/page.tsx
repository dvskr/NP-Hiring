'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
    Clock, Building2, Briefcase,
    Loader2, Inbox, Send, MessageSquare, ChevronLeft,
    Paperclip, FileText, X, Trash2, MoreVertical, Pencil, Check,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useToast } from '@/components/ui/ToastProvider';
// Employer names are employer-authored and often carry dashes as separators;
// they render through normalizeDisplayText (lib/display-text.ts). Job titles
// render through displayJobTitle (lib/display-job-title.ts), which also drops a
// feed's breadcrumb.
import { normalizeDisplayText } from '@/lib/display-text';
import { displayJobTitle } from '@/lib/display-job-title';
import { useFocusTrap } from '@/lib/hooks/useFocusTrap';
import { PersonAvatar } from '@/components/avatars/PersonAvatar';

/** Query param carrying the open thread, so browser Back closes it in place. */
const THREAD_PARAM = 'c';

function readThreadParam(): string | null {
    if (typeof window === 'undefined') return null;
    return new URL(window.location.href).searchParams.get(THREAD_PARAM);
}

function messagesUrl(convId: string | null): string {
    return convId ? `/messages?${THREAD_PARAM}=${encodeURIComponent(convId)}` : '/messages';
}

/** Format date as actual date/time for messaging (not relative like "Just posted") */
function formatMessageDate(date: string | Date): string {
    const d = typeof date === 'string' ? new Date(date) : date;
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday = d.toDateString() === yesterday.toDateString();

    const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

    if (isToday) return `Today ${time}`;
    if (isYesterday) return `Yesterday ${time}`;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + `, ${time}`;
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  */
/*  Types                                                                 */
/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  */

interface OtherUser {
    id: string;
    supabaseId: string;
    name: string;
    company: string | null;
    role: string;
    avatarUrl: string | null;
    headline: string | null;
    specialties: string | null;
    licenseStates: string | null;
    initials: string;
}

interface Conversation {
    id: string;
    otherUser: OtherUser;
    subject: string;
    jobTitle: string | null;
    jobSlug: string | null;
    lastMessage: {
        preview: string;
        sentAt: string;
        isFromMe: boolean;
    } | null;
    unreadCount: number;
    lastMessageAt: string;
}

interface ThreadMessage {
    id: string;
    body: string;
    sentAt: string;
    isFromMe: boolean;
    readAt: string | null;
    editedAt: string | null;
    attachmentUrl: string | null;
    attachmentName: string | null;
    isDeleted?: boolean;
}

interface ConversationDetail {
    id: string;
    subject: string;
    jobTitle: string | null;
    jobSlug: string | null;
    otherUser: OtherUser;
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  */
/*  Styles                                                                */
/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  */

const cardBg = '#F7FBF8';
const borderVal = '1px solid rgba(213, 232, 224, 0.6)';

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  */
/*  Avatar                                                                */
/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  */

function Avatar({ user, size = 40 }: { user: OtherUser; size?: number }) {
    return (
        <PersonAvatar
            seed={user.supabaseId || user.id}
            avatarUrl={user.avatarUrl}
            size={size >= 46 ? 'md' : 'sm'}
        />
    );
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  */
/*  Main Page                                                             */
/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  */

export default function MessagesPage() {
    const { toast: notifyToast } = useToast();
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    // A signed-out visitor who taps Messages (it is on the phone tab bar for
    // everyone) stays on this page and is asked to sign in here, instead of
    // being sent straight to an auth form (owner, 2026-12-02).
    const [signedOut, setSignedOut] = useState(false);
    const [totalUnread, setTotalUnread] = useState(0);

    // Thread state
    const [activeConvId, setActiveConvId] = useState<string | null>(null);
    const [convDetail, setConvDetail] = useState<ConversationDetail | null>(null);
    const [thread, setThread] = useState<ThreadMessage[]>([]);
    const [threadLoading, setThreadLoading] = useState(false);
    const [threadError, setThreadError] = useState(false);

    // Reply state
    const [replyText, setReplyText] = useState('');
    const [sending, setSending] = useState(false);
    const [sendError, setSendError] = useState<string | null>(null);
    const threadEndRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Attachment state (path = storage path for DB, url = temp signed URL for preview)
    const [pendingAttachment, setPendingAttachment] = useState<{ path: string; url: string; name: string } | null>(null);
    const [uploading, setUploading] = useState(false);

    // Delete state
    const [deleteModal, setDeleteModal] = useState<{
        type: 'conversation' | 'message';
        id: string;
        convId: string;
        isRead?: boolean;
    } | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [toast, setToast] = useState<string | null>(null);
    const [convMenuId, setConvMenuId] = useState<string | null>(null);
    const [inboxFilter, setInboxFilter] = useState<'all' | 'unread' | 'jobs'>('all');
    // Synchronous double-submit guard: two Enter keydowns in one tick both see
    // `sending === false` because state has not re-rendered yet.
    const sendingRef = useRef(false);
    // True while the open thread owns a history entry we pushed, so the
    // in-app Back button can pop it instead of stacking another entry.
    const threadHistoryPushedRef = useRef(false);

    // Edit state
    const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
    const [editText, setEditText] = useState('');
    const [saving, setSaving] = useState(false);

    // Focus the options trigger for a conversation (after its popup or the
    // delete confirmation closes) so keyboard focus is never dropped on <body>.
    const focusConvMenuTrigger = useCallback((convId: string) => {
        window.requestAnimationFrame(() => {
            const trigger = Array.from(
                document.querySelectorAll<HTMLButtonElement>('[data-conv-menu-trigger]'),
            ).find(el => el.dataset.convMenuTrigger === convId);
            trigger?.focus();
        });
    }, []);

    const dismissDeleteModal = useCallback(() => {
        if (deleting) return;
        const current = deleteModal;
        setDeleteModal(null);
        if (current?.type === 'conversation') focusConvMenuTrigger(current.id);
    }, [deleteModal, deleting, focusConvMenuTrigger]);

    // Delete confirmation is a modal dialog: focus moves inside, Tab is
    // trapped, Escape dismisses (not while a delete is in flight).
    const deleteDialogRef = useFocusTrap<HTMLDivElement>({
        isOpen: deleteModal !== null,
        onEscape: dismissDeleteModal,
    });

    // Conversation options popup closes on Escape and hands focus back to
    // its trigger.
    useEffect(() => {
        if (!convMenuId) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            e.preventDefault();
            setConvMenuId(null);
            focusConvMenuTrigger(convMenuId);
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [convMenuId, focusConvMenuTrigger]);

    // Auth check
    useEffect(() => {
        (async () => {
            const supabase = createClient();
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                setSignedOut(true);
                setLoading(false);
            }
        })();
    }, []);

    // Fetch conversations — a failed fetch sets loadError so the UI can
    // distinguish "could not load" from a genuinely empty inbox.
    const fetchConversations = useCallback(async () => {
        setLoading(true);
        setLoadError(false);
        try {
            const res = await fetch('/api/conversations');
            if (res.status === 401) {
                // Signed out: the sign-in card shows, not a load error.
                setConversations([]);
                setSignedOut(true);
                return;
            }
            if (!res.ok) {
                setConversations([]);
                setLoadError(true);
                return;
            }
            const data = await res.json();
            setConversations(data.conversations || []);
            setTotalUnread(data.totalUnread || 0);
        } catch (err) {
            console.error('Error fetching conversations:', err);
            setConversations([]);
            setLoadError(true);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchConversations();
    }, [fetchConversations]);

    // Fetch thread messages
    const loadConversation = useCallback(async (convId: string) => {
        setActiveConvId(convId);
        setThreadLoading(true);
        setThreadError(false);
        setReplyText('');
        setSendError(null);
        try {
            const res = await fetch(`/api/conversations/${convId}`);
            if (!res.ok) {
                setThreadError(true);
                notifyToast('Could not open conversation. Please try again.', 'error');
                return;
            }
            const data = await res.json();
            setConvDetail(data.conversation);
            setThread(data.messages || []);

            // Update unread count in conversation list
            setConversations(prev => prev.map(c =>
                c.id === convId ? { ...c, unreadCount: 0 } : c
            ));
            setTotalUnread(prev => {
                const conv = conversations.find(c => c.id === convId);
                return Math.max(0, prev - (conv?.unreadCount || 0));
            });
        } catch (err) {
            console.error('Error fetching thread:', err);
            setThreadError(true);
            notifyToast('Could not open conversation. Please try again.', 'error');
        } finally {
            setThreadLoading(false);
        }
    }, [conversations, notifyToast]);

    const closeThread = useCallback(() => {
        setActiveConvId(null);
        setThreadError(false);
        setConvDetail(null);
        setThread([]);
    }, []);

    // The open thread lives in the URL (?c=<id>). Opening from the list pushes
    // a history entry, so the browser or hardware Back gesture closes the
    // thread and stays inside Messages; switching threads replaces the entry.
    const openConversation = useCallback((convId: string) => {
        if (readThreadParam() !== convId) {
            const url = messagesUrl(convId);
            if (threadHistoryPushedRef.current) {
                window.history.replaceState(null, '', url);
            } else {
                window.history.pushState(null, '', url);
                threadHistoryPushedRef.current = true;
            }
        }
        loadConversation(convId);
    }, [loadConversation]);

    // In-app "Back to conversations": pop our own history entry when we made
    // one (popstate then closes the thread); otherwise close in place.
    const leaveThread = useCallback(() => {
        if (threadHistoryPushedRef.current && readThreadParam()) {
            window.history.back();
            return;
        }
        closeThread();
    }, [closeThread]);

    const loadConversationRef = useRef(loadConversation);
    useEffect(() => {
        loadConversationRef.current = loadConversation;
    }, [loadConversation]);

    useEffect(() => {
        // A reload starts from a clean inbox: drop a stale thread param.
        if (readThreadParam()) {
            window.history.replaceState(null, '', messagesUrl(null));
        }
        const onPopState = () => {
            const convId = readThreadParam();
            if (convId) {
                threadHistoryPushedRef.current = true;
                loadConversationRef.current(convId);
            } else {
                threadHistoryPushedRef.current = false;
                closeThread();
            }
        };
        window.addEventListener('popstate', onPopState);
        return () => window.removeEventListener('popstate', onPopState);
    }, [closeThread]);

    useEffect(() => {
        if (threadEndRef.current) {
            const container = threadEndRef.current.parentElement;
            if (container) {
                container.scrollTop = container.scrollHeight;
            }
        }
    }, [thread]);

    // Handle file attachment upload
    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = ''; // reset so same file can be re-selected

        const allowed = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
        if (!allowed.includes(file.type)) {
            notifyToast('Only PDF, DOC, and DOCX files are allowed.', 'error');
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            notifyToast('File must be under 5MB.', 'error');
            return;
        }

        setUploading(true);
        try {
            const formData = new FormData();
            formData.append('file', file);
            const res = await fetch('/api/upload/message-attachment', { method: 'POST', body: formData });
            if (!res.ok) {
                const data = await res.json();
                notifyToast(data.error || 'Upload failed.', 'error');
                return;
            }
            const data = await res.json();
            setPendingAttachment({ path: data.path, url: data.url, name: data.name });
        } catch (err) {
            console.error('File upload error:', err);
            notifyToast('Upload failed. Please try again.', 'error');
        } finally {
            setUploading(false);
        }
    };

    // Send reply — on failure the composer text and attachment are kept so the
    // user can retry from the inline error banner without retyping.
    const handleSendReply = async () => {
        if ((!replyText.trim() && !pendingAttachment) || !activeConvId || sending || sendingRef.current) return;
        sendingRef.current = true;
        setSending(true);
        setSendError(null);
        try {
            const payload: Record<string, string> = {};
            if (replyText.trim()) payload.body = replyText.trim();
            if (pendingAttachment) {
                payload.attachmentUrl = pendingAttachment.path; // Store storage path, not signed URL
                payload.attachmentName = pendingAttachment.name;
            }

            const res = await fetch(`/api/conversations/${activeConvId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            if (!res.ok) {
                let data: { awaitingReply?: boolean; error?: string } | null = null;
                try { data = await res.json(); } catch { /* non-JSON error body */ }
                if (data?.awaitingReply) {
                    showToast('⏳ Please wait for the employer to respond before sending another message.');
                } else {
                    setSendError(data?.error || 'Please try again.');
                }
                return;
            }
            const data = await res.json();
            setThread(prev => [...prev, data.message]);
            setReplyText('');
            setPendingAttachment(null);

            // Update conversation list
            const previewText = replyText.trim() || (pendingAttachment ? `📎 ${pendingAttachment.name}` : '');
            setConversations(prev => prev.map(c =>
                c.id === activeConvId ? {
                    ...c,
                    lastMessage: { preview: previewText.substring(0, 120), sentAt: new Date().toISOString(), isFromMe: true },
                    lastMessageAt: new Date().toISOString(),
                } : c
            ));
        } catch (err) {
            console.error('Error sending reply:', err);
            setSendError('Please try again.');
        } finally {
            sendingRef.current = false;
            setSending(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendReply();
        }
    };

    // Show toast briefly
    const showToast = (msg: string) => {
        setToast(msg);
        setTimeout(() => setToast(null), 3000);
    };

    // Delete a message
    const handleDeleteMessage = async () => {
        if (!deleteModal || deleteModal.type !== 'message' || deleting) return;
        setDeleting(true);
        try {
            const res = await fetch(`/api/conversations/${deleteModal.convId}/messages/${deleteModal.id}`, { method: 'DELETE' });
            if (!res.ok) {
                const data = await res.json();
                notifyToast(data.error || 'Failed to delete. Please try again.', 'error');
                return;
            }
            const data = await res.json();
            // Remove from thread (optimistic)
            setThread(prev => prev.filter(m => m.id !== deleteModal.id));
            showToast(data.deletedForBoth ? 'Message deleted for everyone' : 'Message removed from your view');
        } catch (err) {
            console.error('Delete message error:', err);
        } finally {
            setDeleting(false);
            setDeleteModal(null);
        }
    };

    // Delete a conversation
    const handleDeleteConversation = async () => {
        if (!deleteModal || deleteModal.type !== 'conversation' || deleting) return;
        setDeleting(true);
        try {
            const res = await fetch(`/api/conversations/${deleteModal.id}`, { method: 'DELETE' });
            if (!res.ok) {
                const data = await res.json();
                notifyToast(data.error || 'Failed to delete. Please try again.', 'error');
                return;
            }
            // Remove from list
            setConversations(prev => prev.filter(c => c.id !== deleteModal.id));
            if (activeConvId === deleteModal.id) {
                // The deleted thread must not be reachable via Back/Forward.
                if (readThreadParam()) {
                    window.history.replaceState(null, '', messagesUrl(null));
                }
                threadHistoryPushedRef.current = false;
                closeThread();
            }
            showToast('Conversation deleted');
        } catch (err) {
            console.error('Delete conversation error:', err);
        } finally {
            setDeleting(false);
            setDeleteModal(null);
        }
    };

    // Edit a message
    const handleEditMessage = async (msgId: string) => {
        if (!activeConvId || saving || editText.trim().length === 0) return;
        setSaving(true);
        try {
            const res = await fetch(`/api/conversations/${activeConvId}/messages/${msgId}/edit`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ body: editText.trim() }),
            });
            if (!res.ok) {
                const data = await res.json();
                notifyToast(data.error || 'Failed to edit. Please try again.', 'error');
                return;
            }
            const data = await res.json();
            // Update thread optimistically
            setThread(prev => prev.map(m =>
                m.id === msgId
                    ? { ...m, body: data.message.body, editedAt: data.message.editedAt }
                    : m
            ));
            showToast(data.message.wasRead ? 'Message edited (recipient will see it was edited)' : 'Message edited');
        } catch (err) {
            console.error('Edit message error:', err);
        } finally {
            setSaving(false);
            setEditingMsgId(null);
            setEditText('');
        }
    };

    /* ──── Responsive: show list or thread on mobile ──── */
    const showMobileThread = activeConvId !== null;

    return (
        <div className="msg-page-container" suppressHydrationWarning>
            {/* Header — hidden on mobile, shown on desktop */}
            <div className="msg-page-header" style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
                <h1 style={{ fontSize: '24px', fontWeight: 800, fontFamily: 'var(--font-lora), Georgia, serif', color: '#1A2E35', margin: 0 }}>
                    Messages
                </h1>
                {totalUnread > 0 && (
                    <span style={{
                        backgroundColor: '#EF4444', color: '#fff',
                        fontSize: '12px', fontWeight: 700,
                        padding: '2px 8px', borderRadius: '12px',
                        boxShadow: '2px 2px 6px rgba(239,68,68,0.2)',
                    }}>
                        {totalUnread}
                    </span>
                )}
            </div>

            {signedOut ? (
                <section aria-labelledby="messages-signed-out-title" style={{
                    textAlign: 'center', padding: '48px 24px',
                    backgroundColor: '#F7FBF8', border: borderVal, borderRadius: '20px',
                    boxShadow: '6px 6px 16px rgba(0,0,0,0.05), -3px -3px 10px rgba(255,255,255,0.8), inset 2px 2px 4px rgba(255,255,255,0.6)',
                }}>
                    <MessageSquare size={36} aria-hidden="true" style={{ color: '#BE185D', marginBottom: '14px' }} />
                    <h2 id="messages-signed-out-title" style={{ fontSize: '20px', fontWeight: 700, color: '#1A2E35', margin: '0 0 8px' }}>
                        Sign in to see your messages
                    </h2>
                    <p style={{ fontSize: '15px', lineHeight: 1.6, color: '#4A5568', margin: '0 auto 24px', maxWidth: '360px' }}>
                        Your conversations with employers and candidates are kept here. Sign in to read and reply.
                    </p>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                        <Link
                            href="/login?next=/messages"
                            style={{
                                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                minWidth: '220px', minHeight: '48px', padding: '12px 28px', borderRadius: '14px',
                                background: 'linear-gradient(145deg, #9D174D, #BE185D)',
                                color: '#fff', fontWeight: 600, fontSize: '15px', textDecoration: 'none',
                                boxShadow: '4px 4px 12px rgba(190,24,93,0.25), inset 0 1px 1px rgba(255,255,255,0.2)',
                            }}
                        >
                            Sign in
                        </Link>
                        <Link
                            href="/signup?next=/messages"
                            style={{
                                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                minWidth: '220px', minHeight: '48px', padding: '12px 28px', borderRadius: '14px',
                                backgroundColor: '#FFFFFF', border: '1px solid rgba(190,24,93,0.35)',
                                color: '#9D174D', fontWeight: 600, fontSize: '15px', textDecoration: 'none',
                            }}
                        >
                            Create an account
                        </Link>
                    </div>
                </section>
            ) : loading ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '64px 0' }}>
                    <Loader2 size={32} className="animate-spin" style={{ color: '#F472B6' }} />
                </div>
            ) : loadError ? (
                <div role="alert" style={{
                    textAlign: 'center', padding: '64px 24px',
                    backgroundColor: '#F7FBF8', border: borderVal, borderRadius: '20px',
                    boxShadow: '6px 6px 16px rgba(0,0,0,0.05), -3px -3px 10px rgba(255,255,255,0.8), inset 2px 2px 4px rgba(255,255,255,0.6)',
                }}>
                    <p style={{ color: '#EF4444', fontSize: '16px', marginBottom: '12px' }}>
                        Couldn&apos;t load your messages. Please try again.
                    </p>
                    <button
                        onClick={fetchConversations}
                        style={{
                            padding: '12px 28px', borderRadius: '14px',
                            background: 'linear-gradient(145deg, #9D174D, #BE185D)',
                            color: '#fff', fontWeight: 600, fontSize: '14px',
                            border: 'none', cursor: 'pointer',
                            boxShadow: '4px 4px 12px rgba(190,24,93,0.25), inset 0 1px 1px rgba(255,255,255,0.2)',
                        }}
                    >
                        Try Again
                    </button>
                </div>
            ) : conversations.length === 0 ? (
                <div style={{
                    textAlign: 'center', padding: '64px 24px',
                    backgroundColor: '#F7FBF8', border: borderVal, borderRadius: '20px',
                    boxShadow: '6px 6px 16px rgba(0,0,0,0.05), -3px -3px 10px rgba(255,255,255,0.8), inset 2px 2px 4px rgba(255,255,255,0.6)',
                }}>
                    <img src="/illustrations/empty-messages.png" alt="" style={{ width: '100px', height: '100px', margin: '0 auto 16px', objectFit: 'contain', opacity: 0.85 }} />
                    <h2 style={{ fontSize: '18px', fontWeight: 700, fontFamily: 'var(--font-lora), Georgia, serif', color: '#1A2E35', margin: 0 }}>
                        No messages yet
                    </h2>
                </div>
            ) : (
                <div className="msg-grid" style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr',
                    gap: '0',
                    overflow: 'hidden',
                    backgroundColor: cardBg,
                    flex: 1,
                    minHeight: 0,
                }}>
                    {/* ═══ Left Panel: Conversation List (LinkedIn-style) ═══ */}
                    <div style={{
                        borderRight: borderVal,
                        overflowY: 'auto',
                        display: showMobileThread ? 'none' : 'block',
                    }} className="messages-list-panel hide-scrollbar">
                        {(() => {
                            const unreadTotal = conversations.filter((c) => c.unreadCount > 0).length;
                            const jobTotal = conversations.filter((c) => Boolean(c.jobTitle)).length;
                            const visibleConversations = conversations.filter((c) => {
                                if (inboxFilter === 'unread') return c.unreadCount > 0;
                                if (inboxFilter === 'jobs') return Boolean(c.jobTitle);
                                return true;
                            });
                            return (
                                <>
                                    <div
                                        role="group"
                                        aria-label="Filter conversations"
                                        style={{
                                            display: 'flex',
                                            gap: '6px',
                                            padding: '10px 12px',
                                            borderBottom: '1px solid var(--border-color)',
                                            background: '#FFF8F2',
                                        }}
                                    >
                                        {([
                                            { id: 'all', label: `All (${conversations.length})` },
                                            { id: 'unread', label: `Unread (${unreadTotal})` },
                                            { id: 'jobs', label: `Job threads (${jobTotal})` },
                                        ] as const).map((tab) => {
                                            const active = inboxFilter === tab.id;
                                            return (
                                                <button
                                                    key={tab.id}
                                                    type="button"
                                                    aria-pressed={active}
                                                    onClick={() => setInboxFilter(tab.id)}
                                                    style={{
                                                        padding: '5px 11px',
                                                        borderRadius: '999px',
                                                        fontSize: '12px',
                                                        fontWeight: 700,
                                                        cursor: 'pointer',
                                                        border: active ? '1px solid #B8185F' : '1px solid rgba(184, 24, 95, 0.22)',
                                                        background: active ? '#B8185F' : '#FFFFFF',
                                                        color: active ? '#FFFFFF' : '#3A1626',
                                                        transition: 'background-color 150ms ease, color 150ms ease',
                                                    }}
                                                >
                                                    {tab.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    {visibleConversations.length === 0 ? (
                                        <p style={{ padding: '24px 16px', margin: 0, fontSize: '13px', color: '#6B4655', textAlign: 'center' }}>
                                            No conversations match this filter.
                                        </p>
                                    ) : null}
                                    {visibleConversations.map(conv => (
                            <div key={conv.id} style={{ position: 'relative' }}
                                onMouseLeave={() => setConvMenuId(null)}
                            >
                                <div
                                    role="button"
                                    tabIndex={0}
                                    className="conv-row"
                                    onClick={() => openConversation(conv.id)}
                                    onKeyDown={(e) => {
                                        // Only act on keys pressed on the row itself, not on
                                        // the nested conversation-options button.
                                        if (e.target !== e.currentTarget) return;
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            openConversation(conv.id);
                                        } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                                            e.preventDefault();
                                            const idx = conversations.findIndex((c) => c.id === conv.id);
                                            const nextIdx = e.key === 'ArrowDown'
                                                ? Math.min(conversations.length - 1, idx + 1)
                                                : Math.max(0, idx - 1);
                                            const target = conversations[nextIdx];
                                            if (target && target.id !== conv.id) openConversation(target.id);
                                        }
                                    }}
                                    style={{
                                        display: 'flex', alignItems: 'flex-start', gap: '12px',
                                        width: '100%', textAlign: 'left',
                                        padding: '14px 16px',
                                        backgroundColor: activeConvId === conv.id
                                            ? 'rgba(244,114,182,0.08)'
                                            : 'transparent',
                                        cursor: 'pointer',
                                        transition: 'background-color 0.15s',
                                        borderBottom: '1px solid var(--border-color)',
                                        outline: activeConvId === conv.id ? '1px solid rgba(184, 24, 95, 0.22)' : 'none',
                                    }}
                                >
                                    <Avatar user={conv.otherUser} size={48} />
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        {/* Row 1: Name + Date */}
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <span style={{
                                                fontSize: '14px',
                                                fontWeight: conv.unreadCount > 0 ? 700 : 600,
                                                color: 'var(--text-primary)',
                                                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                            }}>
                                                {conv.otherUser.name}
                                            </span>
                                            <div style={{
                                                display: 'flex', alignItems: 'center',
                                                flexShrink: 0, marginLeft: '8px', gap: '4px',
                                            }}>
                                                <span style={{
                                                    fontSize: '12px', color: 'var(--text-tertiary)',
                                                }}>
                                                    {formatMessageDate(conv.lastMessageAt)}
                                                </span>
                                                <button
                                                    aria-label="Conversation options"
                                                    aria-haspopup="true"
                                                    aria-expanded={convMenuId === conv.id}
                                                    data-conv-menu-trigger={conv.id}
                                                    onClick={(e) => { e.stopPropagation(); setConvMenuId(convMenuId === conv.id ? null : conv.id); }}
                                                    style={{
                                                        background: 'none', border: 'none',
                                                        cursor: 'pointer', padding: '2px',
                                                        color: 'var(--text-secondary)',
                                                        display: 'flex', alignItems: 'center',
                                                    }}
                                                >
                                                    <MoreVertical size={14} />
                                                </button>
                                            </div>
                                        </div>

                                        {/* Row 2: Subject line */}
                                        <div style={{
                                            fontSize: '13px',
                                            fontWeight: conv.unreadCount > 0 ? 600 : 500,
                                            color: conv.unreadCount > 0 ? 'var(--text-primary)' : 'var(--text-secondary)',
                                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                            marginTop: '2px',
                                        }}>
                                            {conv.subject}
                                        </div>

                                        {/* Row 3: Last message preview */}
                                        {conv.lastMessage && (
                                            <div style={{
                                                fontSize: '12px', color: 'var(--text-tertiary)',
                                                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                                marginTop: '2px',
                                            }}>
                                                {conv.lastMessage.isFromMe ? 'You: ' : ''}{conv.lastMessage.preview}
                                            </div>
                                        )}

                                        {/* Row 4: Job badge + unread dot */}
                                        {(conv.jobTitle || conv.unreadCount > 0) && (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                                                {conv.jobTitle && (
                                                    <span style={{
                                                        fontSize: '10px', padding: '1px 6px', borderRadius: '4px',
                                                        backgroundColor: 'rgba(184,24,95,0.08)', color: '#9D174D',
                                                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                                        maxWidth: '180px',
                                                    }}>
                                                        {displayJobTitle(conv.jobTitle)}
                                                    </span>
                                                )}
                                                {conv.unreadCount > 0 && (
                                                    <span style={{
                                                        width: '8px', height: '8px', borderRadius: '50%',
                                                        backgroundColor: '#F472B6', flexShrink: 0,
                                                    }} />
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                {convMenuId === conv.id && (
                                    <div
                                        onClick={(e) => e.stopPropagation()}
                                        style={{
                                            position: 'absolute', top: '28px', right: '8px',
                                            backgroundColor: 'var(--bg-primary)',
                                            border: borderVal,
                                            borderRadius: '8px',
                                            padding: '4px 0',
                                            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                                            zIndex: 10,
                                            minWidth: '160px',
                                        }}
                                    >
                                        <button
                                            onClick={() => {
                                                setConvMenuId(null);
                                                setDeleteModal({ type: 'conversation', id: conv.id, convId: conv.id });
                                            }}
                                            style={{
                                                display: 'flex', alignItems: 'center', gap: '8px',
                                                width: '100%', padding: '8px 14px',
                                                background: 'none', border: 'none',
                                                cursor: 'pointer', fontSize: '13px',
                                                color: '#EF4444',
                                                textAlign: 'left',
                                            }}
                                        >
                                            <Trash2 size={14} /> Delete conversation
                                        </button>
                                    </div>
                                )}
                            </div>
                        ))}
                                </>
                            );
                        })()}
                    </div>

                    {/* ═══ Right Panel: Thread View (LinkedIn-style) ═══ */}
                    <div style={{
                        display: showMobileThread ? 'flex' : 'none',
                        flexDirection: 'column', height: '100%',
                        overflow: 'hidden', minHeight: 0,
                    }} className="messages-thread-panel">
                        {!activeConvId ? (
                            <div style={{
                                display: 'flex', flexDirection: 'column',
                                alignItems: 'center', justifyContent: 'center',
                                height: '100%', padding: '40px',
                                color: 'var(--text-tertiary)',
                            }}>
                                <MessageSquare size={48} style={{ marginBottom: '16px', opacity: 0.3 }} />
                                <p style={{ fontSize: '15px', fontWeight: 500 }}>Select a conversation to view</p>
                            </div>
                        ) : threadLoading ? (
                            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                                <Loader2 size={28} className="animate-spin" style={{ color: '#F472B6' }} />
                            </div>
                        ) : threadError ? (
                            <div role="alert" style={{
                                display: 'flex', flexDirection: 'column',
                                alignItems: 'center', justifyContent: 'center',
                                height: '100%', padding: '40px', gap: '12px',
                                textAlign: 'center',
                            }}>
                                <p style={{ color: '#EF4444', fontSize: '15px', margin: 0 }}>
                                    Couldn&apos;t open this conversation.
                                </p>
                                <button
                                    onClick={() => { if (activeConvId) openConversation(activeConvId); }}
                                    style={{
                                        padding: '10px 24px', borderRadius: '14px',
                                        background: 'linear-gradient(145deg, #9D174D, #BE185D)',
                                        color: '#fff', fontWeight: 600, fontSize: '14px',
                                        border: 'none', cursor: 'pointer',
                                        boxShadow: '4px 4px 12px rgba(190,24,93,0.25), inset 0 1px 1px rgba(255,255,255,0.2)',
                                    }}
                                >
                                    Try Again
                                </button>
                                <button
                                    onClick={leaveThread}
                                    style={{
                                        background: 'none', border: 'none', cursor: 'pointer',
                                        color: 'var(--text-secondary)', fontSize: '13px',
                                        textDecoration: 'underline', padding: '4px',
                                    }}
                                >
                                    Back to conversations
                                </button>
                            </div>
                        ) : convDetail ? (
                            <>
                                {/* Thread Header — LinkedIn style: name, title/company */}
                                <div style={{
                                    padding: '16px 20px',
                                    borderBottom: borderVal,
                                    display: 'flex', alignItems: 'center', gap: '12px',
                                    backgroundColor: cardBg,
                                    flexShrink: 0,
                                }}>
                                    <button
                                        aria-label="Back to conversations"
                                        onClick={leaveThread}
                                        style={{
                                            background: 'none', border: 'none', cursor: 'pointer',
                                            color: 'var(--text-tertiary)', padding: '4px',
                                        }}
                                        className="thread-back-btn"
                                    >
                                        <ChevronLeft size={20} />
                                    </button>
                                    <Avatar user={convDetail.otherUser} size={40} />
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
                                            {convDetail.otherUser.name}
                                        </div>
                                        <div style={{ fontSize: '13px', color: 'var(--text-tertiary)' }}>
                                            {convDetail.otherUser.role === 'employer'
                                                ? (normalizeDisplayText(convDetail.otherUser.company) || 'Employer')
                                                : (convDetail.otherUser.headline || convDetail.otherUser.specialties || 'Candidate')}
                                        </div>
                                        {convDetail.otherUser.role !== 'employer' && convDetail.otherUser.licenseStates && (
                                            <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                                                Licensed: {convDetail.otherUser.licenseStates}
                                            </div>
                                        )}
                                    </div>
                                    {convDetail.jobSlug && (
                                        <Link
                                            href={`/jobs/${convDetail.jobSlug}`}
                                            style={{
                                                fontSize: '12px', color: '#F472B6',
                                                textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px',
                                                padding: '6px 12px', borderRadius: '8px',
                                                border: '1px solid rgba(244,114,182,0.3)',
                                            }}
                                        >
                                            <Briefcase size={12} /> View Job
                                        </Link>
                                    )}
                                </div>

                                {/* Thread Messages — Clean chat style */}
                                <div className="hide-scrollbar" style={{
                                    flex: 1, overflowY: 'auto',
                                    padding: '16px',
                                    display: 'flex', flexDirection: 'column', gap: '12px',
                                }}>
                                    {/* Subject header — shown once at top */}
                                    {convDetail.subject && (
                                        <div style={{
                                            fontSize: '14px', fontWeight: 600,
                                            color: 'var(--text-secondary)',
                                            padding: '0 0 12px',
                                            borderBottom: borderVal,
                                        }}>
                                            {convDetail.subject}
                                            {convDetail.jobTitle && (
                                                <span style={{
                                                    fontSize: '12px', fontWeight: 400,
                                                    color: '#60A5FA', marginLeft: '8px',
                                                }}>
                                                    · {displayJobTitle(convDetail.jobTitle)}
                                                </span>
                                            )}
                                        </div>
                                    )}

                                    {/* Messages */}
                                    {thread.map(msg => {
                                        // Deleted message from other user → placeholder
                                        if (msg.isDeleted) {
                                            return (
                                                <div key={msg.id} style={{ display: 'flex', justifyContent: 'flex-start' }}>
                                                    <div style={{
                                                        maxWidth: '70%', padding: '10px 14px',
                                                        borderRadius: '14px 14px 14px 4px',
                                                        backgroundColor: 'var(--bg-tertiary, rgba(0,0,0,0.03))',
                                                        border: borderVal,
                                                    }}>
                                                        <p style={{
                                                            fontSize: '13px', fontStyle: 'italic',
                                                            color: 'var(--text-tertiary)', margin: 0,
                                                        }}>
                                                            🚫 This message was deleted
                                                        </p>
                                                        <span style={{ fontSize: '11px', color: 'var(--text-tertiary)', display: 'block', marginTop: '4px' }}>
                                                            {formatMessageDate(msg.sentAt)}
                                                        </span>
                                                    </div>
                                                </div>
                                            );
                                        }

                                        return (
                                            <div
                                                key={msg.id}
                                                className="msg-row"
                                                style={{
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    alignItems: msg.isFromMe ? 'flex-end' : 'flex-start',
                                                }}
                                            >
                                                <div style={{
                                                    maxWidth: '70%',
                                                    padding: '10px 14px',
                                                    borderRadius: msg.isFromMe
                                                        ? '16px 16px 4px 16px'
                                                        : '16px 16px 16px 4px',
                                                    backgroundColor: msg.isFromMe
                                                        ? '#D5F5F1'
                                                        : '#EDF2EE',
                                                    border: msg.isFromMe
                                                        ? '1px solid rgba(190,24,93,0.12)'
                                                        : '1px solid rgba(213,232,224,0.5)',
                                                    boxShadow: '3px 3px 8px rgba(0,0,0,0.04), -2px -2px 6px rgba(255,255,255,0.7), inset 1px 1px 2px rgba(255,255,255,0.5)',
                                                }}>
                                                    {editingMsgId === msg.id ? (
                                                        <div>
                                                            <textarea
                                                                value={editText}
                                                                onChange={(e) => setEditText(e.target.value)}
                                                                style={{
                                                                    width: '100%', minHeight: '60px',
                                                                    fontSize: '14px', lineHeight: 1.6,
                                                                    color: 'var(--text-primary)',
                                                                    backgroundColor: 'var(--bg-primary)',
                                                                    border: '1px solid #F472B6',
                                                                    borderRadius: '8px',
                                                                    padding: '8px',
                                                                    resize: 'vertical',
                                                                    fontFamily: 'inherit',
                                                                    outline: 'none',
                                                                }}
                                                                autoFocus
                                                                onKeyDown={(e) => {
                                                                    if (e.key === 'Enter' && !e.shiftKey) {
                                                                        e.preventDefault();
                                                                        handleEditMessage(msg.id);
                                                                    }
                                                                    if (e.key === 'Escape') {
                                                                        setEditingMsgId(null);
                                                                        setEditText('');
                                                                    }
                                                                }}
                                                            />
                                                            <div style={{ display: 'flex', gap: '6px', marginTop: '6px', justifyContent: 'flex-end' }}>
                                                                <button
                                                                    onClick={() => { setEditingMsgId(null); setEditText(''); }}
                                                                    style={{
                                                                        background: 'none', border: borderVal,
                                                                        borderRadius: '6px', padding: '4px 10px',
                                                                        fontSize: '12px', cursor: 'pointer',
                                                                        color: 'var(--text-secondary)',
                                                                    }}
                                                                >
                                                                    Cancel
                                                                </button>
                                                                <button
                                                                    onClick={() => handleEditMessage(msg.id)}
                                                                    disabled={saving || editText.trim().length === 0}
                                                                    style={{
                                                                        background: '#F472B6', border: 'none',
                                                                        borderRadius: '6px', padding: '4px 10px',
                                                                        fontSize: '12px', cursor: saving ? 'not-allowed' : 'pointer',
                                                                        color: 'white', fontWeight: 600,
                                                                        opacity: saving ? 0.6 : 1,
                                                                        display: 'flex', alignItems: 'center', gap: '4px',
                                                                    }}
                                                                >
                                                                    {saving && <Loader2 size={12} className="animate-spin" />}
                                                                    <Check size={12} /> Save
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <p style={{
                                                            fontSize: '14px', lineHeight: 1.6,
                                                            color: 'var(--text-primary)',
                                                            whiteSpace: 'pre-wrap', margin: 0,
                                                            wordBreak: 'break-word',
                                                        }}>
                                                            {msg.body}
                                                        </p>
                                                    )}
                                                    <div style={{
                                                        display: 'flex', alignItems: 'center', gap: '6px',
                                                        justifyContent: msg.isFromMe ? 'flex-end' : 'flex-start',
                                                        marginTop: '4px',
                                                    }}>
                                                        <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                                                            {formatMessageDate(msg.sentAt)}
                                                        </span>
                                                        {msg.editedAt && (
                                                            <span style={{ fontSize: '10px', color: 'var(--text-tertiary)', fontStyle: 'italic' }}>
                                                                (edited)
                                                            </span>
                                                        )}
                                                        {msg.isFromMe && msg.readAt && (
                                                            <span style={{ fontSize: '10px', color: '#F472B6' }}>✓ Read</span>
                                                        )}
                                                    </div>
                                                    {msg.attachmentUrl && (
                                                        <a
                                                            href={msg.attachmentUrl}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            style={{
                                                                display: 'flex', alignItems: 'center', gap: '6px',
                                                                marginTop: '8px', padding: '8px 12px',
                                                                borderRadius: '8px',
                                                                backgroundColor: msg.isFromMe ? 'rgba(244,114,182,0.08)' : 'var(--bg-secondary, rgba(0,0,0,0.02))',
                                                                border: '1px solid var(--border-color)',
                                                                textDecoration: 'none',
                                                                fontSize: '13px',
                                                                color: 'var(--color-primary)',
                                                                transition: 'opacity 0.15s',
                                                            }}
                                                        >
                                                            <FileText size={14} />
                                                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                                {msg.attachmentName || 'Attachment'}
                                                            </span>
                                                        </a>
                                                    )}
                                                </div>
                                                {/* Action icons — under the bubble */}
                                                {msg.isFromMe && activeConvId && editingMsgId !== msg.id && (
                                                    <div style={{ display: 'flex', gap: '6px', marginTop: '2px' }}>
                                                        {!msg.readAt && (
                                                            <button
                                                                className="msg-action-btn"
                                                                onClick={() => { setEditingMsgId(msg.id); setEditText(msg.body); }}
                                                                style={{
                                                                    background: 'none', border: 'none',
                                                                    cursor: 'pointer', padding: '2px 4px',
                                                                    color: 'var(--text-tertiary)',
                                                                    fontSize: '11px',
                                                                    display: 'flex', alignItems: 'center', gap: '3px',
                                                                }}
                                                                title="Edit message"
                                                            >
                                                                <Pencil size={11} /> Edit
                                                            </button>
                                                        )}
                                                        <button
                                                            className="msg-action-btn"
                                                            onClick={() => setDeleteModal({
                                                                type: 'message', id: msg.id,
                                                                convId: activeConvId,
                                                                isRead: !!msg.readAt,
                                                            })}
                                                            style={{
                                                                background: 'none', border: 'none',
                                                                cursor: 'pointer', padding: '2px 4px',
                                                                color: 'var(--text-tertiary)',
                                                                fontSize: '11px',
                                                                display: 'flex', alignItems: 'center', gap: '3px',
                                                            }}
                                                            title="Delete message"
                                                        >
                                                            <Trash2 size={11} /> Delete
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                    <div ref={threadEndRef} />
                                </div>

                                {/* Reply Input — LinkedIn style "Write a message..." */}
                                {(() => {
                                    // Reply gating: if other user is employer, candidate sent messages, but employer hasn't replied
                                    const otherRole = convDetail?.otherUser?.role;
                                    const candidateSent = thread.some(m => m.isFromMe && !m.isDeleted);
                                    const employerReplied = thread.some(m => !m.isFromMe && !m.isDeleted);
                                    const isAwaitingReply = otherRole === 'employer' && candidateSent && !employerReplied;

                                    if (isAwaitingReply) {
                                        return (
                                            <div style={{
                                                padding: '16px 20px',
                                                borderTop: borderVal,
                                                backgroundColor: cardBg,
                                                flexShrink: 0,
                                                textAlign: 'center',
                                            }}>
                                                <div style={{
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                                                    padding: '12px 16px', borderRadius: '12px',
                                                    backgroundColor: 'rgba(245,158,11,0.08)',
                                                    border: '1px solid rgba(245,158,11,0.2)',
                                                }}>
                                                    <Clock size={16} style={{ color: '#F59E0B', flexShrink: 0 }} />
                                                    <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                                                        Awaiting employer reply. You can respond after they message back.
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    }

                                    return (
                                <div className="msg-composer" style={{
                                    padding: '16px 20px',
                                    borderTop: borderVal,
                                    backgroundColor: cardBg,
                                    flexShrink: 0,
                                }}>
                                    {/* Pending attachment badge */}
                                    {pendingAttachment && (
                                        <div style={{
                                            display: 'flex', alignItems: 'center', gap: '8px',
                                            padding: '6px 12px', marginBottom: '8px',
                                            borderRadius: '8px',
                                            backgroundColor: 'rgba(244,114,182,0.08)',
                                            border: '1px solid rgba(244,114,182,0.2)',
                                            fontSize: '13px', color: 'var(--text-secondary)',
                                        }}>
                                            <FileText size={14} style={{ color: '#F472B6', flexShrink: 0 }} />
                                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                                                {pendingAttachment.name}
                                            </span>
                                            <button
                                                aria-label="Remove attachment"
                                                onClick={() => setPendingAttachment(null)}
                                                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px', color: 'var(--text-tertiary)', flexShrink: 0 }}
                                            >
                                                <X size={14} />
                                            </button>
                                        </div>
                                    )}

                                    {/* Send failure banner — composer text is preserved for retry */}
                                    {sendError && (
                                        <div role="alert" style={{
                                            display: 'flex', alignItems: 'center', gap: '8px',
                                            padding: '8px 12px', marginBottom: '8px',
                                            borderRadius: '8px',
                                            backgroundColor: 'rgba(239,68,68,0.08)',
                                            border: '1px solid rgba(239,68,68,0.25)',
                                            fontSize: '13px', color: '#EF4444',
                                        }}>
                                            <span style={{ flex: 1 }}>Your message was not delivered. {sendError}</span>
                                            <button
                                                onClick={handleSendReply}
                                                disabled={sending}
                                                style={{
                                                    background: 'none',
                                                    border: '1px solid rgba(239,68,68,0.4)',
                                                    borderRadius: '6px', padding: '4px 12px',
                                                    fontSize: '12px', fontWeight: 600,
                                                    color: '#EF4444',
                                                    cursor: sending ? 'wait' : 'pointer',
                                                    flexShrink: 0,
                                                }}
                                            >
                                                Retry
                                            </button>
                                        </div>
                                    )}

                                    <div style={{
                                        display: 'flex', gap: '8px', alignItems: 'flex-end',
                                    }}>
                                        {/* Hidden file input */}
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept=".pdf,.doc,.docx"
                                            style={{ display: 'none' }}
                                            onChange={handleFileSelect}
                                        />

                                        {/* Paperclip attach button */}
                                        <button
                                            onClick={() => fileInputRef.current?.click()}
                                            disabled={uploading}
                                            title="Attach document (PDF, DOC, DOCX)"
                                            style={{
                                                width: '44px', height: '44px',
                                                borderRadius: '50%',
                                                border: 'none',
                                                backgroundColor: 'transparent',
                                                color: uploading ? '#F472B6' : 'var(--text-tertiary)',
                                                cursor: uploading ? 'wait' : 'pointer',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                transition: 'color 0.15s',
                                                flexShrink: 0,
                                            }}
                                        >
                                            {uploading ? (
                                                <Loader2 size={18} className="animate-spin" />
                                            ) : (
                                                <Paperclip size={18} />
                                            )}
                                        </button>

                                        <textarea
                                            value={replyText}
                                            onChange={e => setReplyText(e.target.value)}
                                            onKeyDown={handleKeyDown}
                                            placeholder="Write a message..."
                                            rows={1}
                                            style={{
                                                flex: 1, resize: 'none',
                                                padding: '12px 16px',
                                                borderRadius: '24px',
                                                border: '1px solid rgba(213,232,224,0.5)',
                                                backgroundColor: '#EDF2EE',
                                                color: '#1A2E35',
                                                fontSize: '14px',
                                                fontFamily: 'inherit',
                                                outline: 'none',
                                                minHeight: '44px',
                                                maxHeight: '120px',
                                                boxShadow: 'inset 2px 2px 5px rgba(0,0,0,0.04), inset -1px -1px 3px rgba(255,255,255,0.6)',
                                            }}
                                        />
                                        <button
                                            aria-label="Send message"
                                            onClick={handleSendReply}
                                            disabled={(!replyText.trim() && !pendingAttachment) || sending}
                                            style={{
                                                width: '44px', height: '44px',
                                                borderRadius: '50%',
                                                border: '1px solid rgba(255,255,255,0.3)',
                                                backgroundColor: (replyText.trim() || pendingAttachment) ? '#BE185D' : '#E8F0EB',
                                                color: (replyText.trim() || pendingAttachment) ? '#fff' : '#8A9BA6',
                                                cursor: (replyText.trim() || pendingAttachment) ? 'pointer' : 'not-allowed',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                transition: 'all 0.2s',
                                                flexShrink: 0,
                                                boxShadow: (replyText.trim() || pendingAttachment)
                                                    ? '4px 4px 10px rgba(190,24,93,0.20), -2px -2px 6px rgba(255,255,255,0.3), inset 1px 1px 2px rgba(255,255,255,0.2)'
                                                    : '3px 3px 8px rgba(0,0,0,0.04), -2px -2px 6px rgba(255,255,255,0.7)',
                                            }}
                                        >
                                            {sending ? (
                                                <Loader2 size={16} className="animate-spin" />
                                            ) : (
                                                <Send size={16} />
                                            )}
                                        </button>
                                    </div>
                                </div>
                                    );
                                })()}
                            </>
                        ) : null}
                    </div>
                </div>
            )
            }

            {/* Delete Confirmation Modal */}
            {deleteModal && (
                <div
                    style={{
                        position: 'fixed', inset: 0,
                        backgroundColor: 'rgba(0,0,0,0.5)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        zIndex: 9999,
                    }}
                    onClick={dismissDeleteModal}
                >
                    <div
                        ref={deleteDialogRef}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="delete-confirm-title"
                        aria-describedby="delete-confirm-desc"
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            backgroundColor: 'var(--bg-primary)',
                            borderRadius: '16px',
                            padding: '28px',
                            maxWidth: '420px',
                            width: '90%',
                            boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
                            border: borderVal,
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                            <div style={{
                                width: '40px', height: '40px', borderRadius: '50%',
                                backgroundColor: 'rgba(239,68,68,0.1)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                            }}>
                                <Trash2 size={20} color="#EF4444" aria-hidden="true" />
                            </div>
                            <h3 id="delete-confirm-title" style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)' }}>
                                {deleteModal.type === 'conversation' ? 'Delete conversation?' : 'Delete message?'}
                            </h3>
                        </div>

                        <p id="delete-confirm-desc" style={{ fontSize: '14px', color: 'var(--text-secondary)', margin: '0 0 24px', lineHeight: 1.6 }}>
                            {deleteModal.type === 'conversation'
                                ? 'This conversation will be removed from your inbox. The other person will still be able to see it.'
                                : deleteModal.isRead
                                    ? 'This message has already been read. It will be removed from your view only. The recipient will still see it.'
                                    : "This message hasn't been read yet. It will be deleted for everyone."
                            }
                        </p>

                        <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                            <button
                                onClick={dismissDeleteModal}
                                // Safe default for a destructive confirm; focus lands
                                // in the dialog on mount, before the trap's deferred focus.
                                autoFocus
                                style={{
                                    padding: '10px 20px', borderRadius: '10px',
                                    border: borderVal, background: 'none',
                                    cursor: 'pointer', fontSize: '14px', fontWeight: 600,
                                    color: 'var(--text-primary)',
                                }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={deleteModal.type === 'conversation' ? handleDeleteConversation : handleDeleteMessage}
                                disabled={deleting}
                                style={{
                                    padding: '10px 20px', borderRadius: '10px',
                                    border: 'none',
                                    backgroundColor: '#EF4444',
                                    color: 'white',
                                    cursor: deleting ? 'not-allowed' : 'pointer',
                                    fontSize: '14px', fontWeight: 600,
                                    opacity: deleting ? 0.6 : 1,
                                    display: 'flex', alignItems: 'center', gap: '8px',
                                }}
                            >
                                {deleting && <Loader2 size={14} className="animate-spin" />}
                                {deleteModal.type === 'message' && !deleteModal.isRead ? 'Delete for everyone' : 'Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Toast notification */}
            {toast && (
                <div style={{
                    position: 'fixed', bottom: '24px', left: '50%',
                    transform: 'translateX(-50%)',
                    backgroundColor: 'var(--bg-primary)',
                    color: 'var(--text-primary)',
                    padding: '12px 24px',
                    borderRadius: '12px',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
                    border: borderVal,
                    fontSize: '14px', fontWeight: 500,
                    zIndex: 10000,
                    display: 'flex', alignItems: 'center', gap: '8px',
                    animation: 'slideUp 0.3s ease-out',
                }}>
                    <Trash2 size={14} color="#EF4444" />
                    {toast}
                </div>
            )}

            <style>{`
                @media (min-width: 768px) {
                    .messages-list-panel { display: block !important; }
                    .messages-thread-panel { display: flex !important; }
                    .thread-back-btn { display: none !important; }
                    .msg-page-container {
                        max-width: 1100px;
                        margin: 0 auto;
                        padding: 24px 16px 80px;
                    }
                    .msg-page-header { display: flex !important; }
                    .msg-grid {
                        grid-template-columns: minmax(260px, 340px) 1fr !important;
                        border-radius: 20px !important;
                        border: 1px solid rgba(213,232,224,0.6) !important;
                        box-shadow: 6px 6px 16px rgba(0,0,0,0.05), -3px -3px 10px rgba(255,255,255,0.8), inset 2px 2px 4px rgba(255,255,255,0.6);
                        height: calc(100vh - 180px) !important;
                        max-height: calc(100vh - 180px) !important;
                    }
                }
                @media (max-width: 767px) {
                    .messages-list-panel { border-right: none !important; }
                    .msg-page-container {
                        position: fixed;
                        top: 94px;
                        left: 0;
                        right: 0;
                        bottom: 80px;
                        display: flex;
                        flex-direction: column;
                        overflow: hidden;
                        background: var(--bg-primary);
                        z-index: 30;
                        padding: 0;
                        margin: 0;
                    }
                    .msg-page-header { display: none !important; }
                    .msg-grid {
                        border: none !important;
                        border-radius: 0 !important;
                        flex: 1 !important;
                        min-height: 0 !important;
                        height: 100% !important;
                    }
                    .msg-composer {
                        padding: 8px 12px 4px !important;
                    }
                }
                @keyframes slideUp {
                    from { transform: translateX(-50%) translateY(20px); opacity: 0; }
                    to { transform: translateX(-50%) translateY(0); opacity: 1; }
                }
                .hide-scrollbar {
                    scrollbar-width: none;
                    -ms-overflow-style: none;
                }
                .hide-scrollbar::-webkit-scrollbar {
                    display: none;
                }
                .conv-row:focus-visible {
                    outline: 2px solid #BE185D;
                    outline-offset: -2px;
                }
                .msg-action-btn {
                    opacity: 0;
                    transition: opacity 0.15s;
                }
                .msg-row:hover .msg-action-btn,
                .msg-row:focus-within .msg-action-btn,
                .msg-action-btn:focus-visible {
                    opacity: 1;
                }
            `}</style>
        </div>
    );
}
