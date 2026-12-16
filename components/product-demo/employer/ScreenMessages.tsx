'use client';

/**
 * Messages, as an employer's inbox draws it today (components/messages): the
 * compact mint band with "Conversations with candidates", the title and its
 * unread count in words, and the line that says what does not count; then
 * the white sheet over the band's foot, the conversations down its left (the
 * person, the time, the subject, the last words, "1 unread") and the open
 * conversation beside them (its head tinted by the person, the subject in a
 * pill, the messages, the reply box).
 *
 * The inbox opens with no conversation chosen, as the real one does. Morgan
 * answered the message the talent pool sent: opening the conversation reads
 * it (the band's count drops), and Send puts the employer's answer in the
 * thread. A reply is free (lib/employer/compose-copy.ts REPLY_LINE), so the
 * window's meters stay where the talent pool left them. In the app the
 * candidate gets an email; nothing here sends anything. Every word is the
 * inbox's own (components/messages/inbox-copy.ts); the times are the
 * sample's.
 *
 * Brio holds the envelope, listens to the reply and cheers when the answer is out.
 */
import { useEffect, useState } from 'react';
import { ArrowLeft, Briefcase, FileText, Paperclip, Send, Trash2, UserRound } from 'lucide-react';
import {
    ATTACH_LABEL,
    INBOX_TITLE,
    LIST_HEADING,
    PICK_CONVERSATION,
    THREAD_TOOLS,
    conversationsText,
    deleteConversationLabel,
    namesJob,
    replyLabel,
    stageWords,
    unreadText,
} from '@/components/messages/inbox-copy';
import { APPLICANTS, CONVERSATIONS, MAIN_POST_TITLE, TALENT, THREAD, UNLOCKED, USAGE } from '@/components/product-demo/employer/sample';
import { band, clay, person, tonedBy } from '@/components/product-demo/employer/desk';
import type { ScreenProps } from '@/components/product-demo/employer/types';
import { useTourRestart } from '@/components/product-demo/employer/use-tour-restart';

const DAY_MS = 24 * 60 * 60 * 1000;
const MORGAN = TALENT.find((c) => c.id === UNLOCKED.id) ?? TALENT[0];
const START_UNREAD: Readonly<Record<string, number>> = Object.fromEntries(CONVERSATIONS.map((c) => [c.id, c.unread]));

/** "Dec 12", on the sample's clock, in the time zone the employer screens print dates in. */
const shortDay = (date: Date): string => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/Chicago' });

export function ScreenMessages({ autoplay, onPose, onAnnounce, onUsage, onGo, onPath, today }: ScreenProps) {
    const [openId, setOpenId] = useState<string | null>(null);
    const [unread, setUnread] = useState<Readonly<Record<string, number>>>(START_UNREAD);
    const [answered, setAnswered] = useState(false);

    useEffect(() => {
        onPose('envelope');
        onUsage(USAGE.afterInMail);
        onPath(null);
    }, [onPose, onUsage, onPath]);

    useTourRestart(autoplay, () => {
        setOpenId(null);
        setUnread(START_UNREAD);
        setAnswered(false);
        onPose('envelope');
        onUsage(USAGE.afterInMail);
        onPath(null);
    });

    function open(id: string) {
        setOpenId(id);
        setUnread({ ...unread, [id]: 0 });
        onPath(`/messages?c=${id}`);
        if (id === UNLOCKED.id) onPose('listen');
    }

    function send() {
        if (answered) return;
        setAnswered(true);
        onPose('cheer');
        onAnnounce(`${replyLabel(UNLOCKED.displayName)}: sent.`);
    }

    const total = Object.values(unread).reduce((sum, n) => sum + n, 0);
    const words = stageWords(true);
    const when = (c: (typeof CONVERSATIONS)[number]): string =>
        'time' in c.when ? c.when.time : c.when.daysAgo === 1 ? 'Yesterday' : shortDay(new Date(today.getTime() - c.when.daysAgo * DAY_MS));

    const list = (
        <div className="edm-list">
            <div className="edm-list-head">
                <span className="edm-list-title">{LIST_HEADING}</span>
                <span className="edm-list-count">{conversationsText(CONVERSATIONS.length)}</span>
            </div>
            <ul className="edm-rows">
                {CONVERSATIONS.map((c) => {
                    const count = unread[c.id] ?? 0;
                    const preview = c.id === UNLOCKED.id && answered ? THREAD.answer : c.preview;
                    const mine = c.id === UNLOCKED.id && answered ? true : c.mine;
                    return (
                        <li key={c.id} className="edm-row" data-active={openId === c.id ? '' : undefined} data-unread={count > 0 ? '' : undefined}>
                            <button type="button" className="edm-open" data-tour={c.id === UNLOCKED.id ? 'msg-open' : undefined} aria-pressed={openId === c.id} onClick={() => open(c.id)}>
                                {person(c.id, c.avatarKey)}
                                <span className="edm-row-words">
                                    <span className="edm-row-line">
                                        <b>{c.name}</b>
                                        <span className="edm-time">{c.id === UNLOCKED.id && answered ? '3:10 PM' : when(c)}</span>
                                    </span>
                                    <span className="edm-row-line">
                                        <span className="edm-subject">{c.subject}</span>
                                        {count > 0 ? <span className="edm-unread">{unreadText(count)}</span> : null}
                                    </span>
                                    <span className="edm-preview">
                                        {mine ? 'You: ' : ''}
                                        {preview}
                                    </span>
                                </span>
                            </button>
                            <button type="button" className="edm-delete" aria-label={deleteConversationLabel(c.name)} onClick={() => onAnnounce('In the demo, conversations stay.')}>
                                <Trash2 size={16} aria-hidden />
                            </button>
                        </li>
                    );
                })}
            </ul>
        </div>
    );

    const threadFor = (c: (typeof CONVERSATIONS)[number]) => {
        const isMorgan = c.id === UNLOCKED.id;
        const applicant = APPLICANTS.find((a) => a.id === c.id) ?? null;
        const headline = isMorgan ? MORGAN.headline : (applicant?.headline ?? '');
        return (
            <div className="edm-thread">
                <div className={`edm-thread-head ${tonedBy(c.id).className}`} data-tone={tonedBy(c.id)['data-tone']}>
                    {/* A phone shows the list or one conversation, as the inbox does there: this goes back to the list. */}
                    <button type="button" className="edm-back" aria-label="Back to conversations" onClick={() => setOpenId(null)}>
                        <ArrowLeft size={18} aria-hidden />
                    </button>
                    {person(c.id, c.avatarKey)}
                    <span className="edm-thread-who">
                        <span className="edm-thread-name">{c.name}</span>
                        <span className="edm-thread-headline">{headline}</span>
                        {isMorgan ? <span className="edm-thread-licensed">Licensed: {MORGAN.licenseStates.join(', ')}</span> : null}
                    </span>
                    <span className="edm-tools">
                        {applicant ? (
                            <button type="button" className="edm-tool" onClick={() => onGo('applicants')}>
                                <FileText size={16} aria-hidden /> {THREAD_TOOLS.application.full}
                            </button>
                        ) : null}
                        <button type="button" className="edm-tool" onClick={() => onGo(applicant ? 'applicants' : 'talent')}>
                            <UserRound size={16} aria-hidden /> {THREAD_TOOLS.profile.full}
                        </button>
                        <button type="button" className="edm-tool" onClick={() => onAnnounce('In the demo, the post does not open.')}>
                            <Briefcase size={16} aria-hidden /> {THREAD_TOOLS.job.full}
                        </button>
                    </span>
                </div>
                <div className="edm-scroll">
                    <span className="edm-subject-pill">
                        {c.subject}
                        {namesJob(c.subject, MAIN_POST_TITLE) ? null : <span className="edm-subject-job">{MAIN_POST_TITLE}</span>}
                    </span>
                    {isMorgan ? (
                        <>
                            <div className="edm-bubble" data-from="me">
                                <p>{THREAD.message}</p>
                                <span className="edm-meta">
                                    <span>Today 11:20 AM</span>
                                    <b>Read {shortDay(today)}</b>
                                </span>
                            </div>
                            <div className="edm-bubble" data-from="them" data-tour="msg-reply">
                                <p>{THREAD.reply}</p>
                                <span className="edm-meta">
                                    <span>Today 2:45 PM</span>
                                </span>
                            </div>
                            {answered ? (
                                <div className="edm-bubble" data-from="me" data-new="">
                                    <p>{THREAD.answer}</p>
                                    <span className="edm-meta">
                                        <span>Today 3:10 PM</span>
                                    </span>
                                </div>
                            ) : null}
                        </>
                    ) : (
                        <div className="edm-bubble" data-from={c.mine ? 'me' : 'them'}>
                            <p>{c.preview}</p>
                            <span className="edm-meta">
                                <span>{when(c)}</span>
                            </span>
                        </div>
                    )}
                </div>
                <div className="edm-composer">
                    <span className="edm-composer-pill">
                        <button type="button" className="edm-attach" aria-label={ATTACH_LABEL} onClick={() => onAnnounce('In the demo, nothing is attached.')}>
                            <Paperclip size={18} aria-hidden />
                        </button>
                        <span className="edm-draft" aria-label={replyLabel(c.name)} data-empty={!isMorgan || answered ? '' : undefined}>
                            {isMorgan && !answered ? THREAD.answer : 'Write a message...'}
                        </span>
                        <button type="button" className="edm-send" data-tour={isMorgan ? 'msg-send' : undefined} aria-label="Send message" disabled={!isMorgan || answered} onClick={send}>
                            <Send size={18} aria-hidden />
                        </button>
                    </span>
                </div>
            </div>
        );
    };

    const open_ = CONVERSATIONS.find((c) => c.id === openId) ?? null;
    const thread = open_ ? (
        threadFor(open_)
    ) : (
        <div className="edm-thread edm-pick">
            {clay('/illustrations/employer/icon-messages.webp', 120, 'edm-pick-art')}
            <span className="edm-pick-line">{PICK_CONVERSATION}</span>
        </div>
    );

    return (
        <div className="ed-s ed-desk edm">
            {band({
                art: '/illustrations/messages/inbox-band.webp',
                eyebrow: words.eyebrow,
                title: INBOX_TITLE,
                titleAside: total > 0 ? <span className="edk-count">{unreadText(total)}</span> : undefined,
                lede: words.lede,
                className: 'edm-band',
            })}
            <div className="edm-desk" data-open={openId ? '' : undefined}>
                {list}
                {thread}
            </div>
        </div>
    );
}
