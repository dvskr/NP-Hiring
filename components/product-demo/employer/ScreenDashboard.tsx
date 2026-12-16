'use client';

/**
 * The dashboard, as the employer's desk draws it today (components/employer/
 * EmployerDashboardClient.tsx): the mint band with the practice's name, the
 * page's title and "3 posts, 2 live.", the instruments on the white console
 * (applicants waiting, unread replies, and what is left of the profile unlocks
 * and messages across the live posts), then the tab rail on the band's lower
 * edge (Posts, Saved candidates) and the chosen tab's sheet.
 *
 * Each post is its row of the Posts sheet (dashboard/JobCard.tsx): the ring of
 * its days left, its title and state, its figures (only above zero), its one
 * next step, what it has used, and Edit, Pause and More. The dashboard's own
 * rules decide all of it from the post's dates (lib/employer/dashboard): the
 * main post is two days from its end, so Renew is its next step and its days
 * read amber. Renew and Pause open the dashboard's own dialogs with their
 * words; nothing here charges, pauses for real or downloads. Saved candidates
 * is the shortlist: tags, a private note, the post each was saved for.
 *
 * Edited down for the window: the band's talent pool row and the post offer
 * stand further down the real band, and the figures across the posts head the
 * real sheet; the window keeps the instruments and the first post in view.
 * Brio holds the briefcase, watches the clock on Renew and stays calm on a pause.
 */
import { useEffect, useState, type MouseEvent } from 'react';
import { ArrowRight, Archive, ChevronDown, ExternalLink, FileText, KeyRound, Mail, MapPin, NotebookPen, Pause, Pencil, Play, Receipt, Tag, Trash2, UserRound, X } from 'lucide-react';
import { config } from '@/lib/config';
import { displayJobTitle } from '@/lib/display-job-title';
import {
    PAUSE_REASONS,
    cardActionLabels,
    dashboardLede,
    dashboardTitle,
    instrumentWords,
    pauseDialogWords,
    postsHeading,
    renewDialogWords,
    tabLabels,
    usageExplainer,
    usageLabels,
} from '@/lib/employer/dashboard/copy';
import { lifeRing, splitFigure } from '@/lib/employer/dashboard/desk';
import { statusLine, statusOf, toDate, hasEnded } from '@/lib/employer/dashboard/job-status';
import { canOfferRenewal, renewalDaysFor } from '@/lib/employer/dashboard/renewal-window';
import {
    activeNoteText,
    allowanceText,
    applicantsFigureText,
    applyClicksText,
    externalClicksText,
    externalCountNote,
    moneyText,
    nextStepLabel,
    pageActionLabels,
    postedText,
    renewWords,
    viewsText,
} from '@/lib/employer/post-checklist/copy';
import { experienceLine } from '@/components/employer/search/candidate-format';
import {
    ADD_NOTE,
    ALL_POSTS,
    ALL_TAGS,
    EDIT_NOTE,
    EDIT_TAGS,
    MESSAGE,
    NEW_TAG,
    NOTE_LABEL,
    NO_POST_OPTION,
    POST_FILTER_LABEL,
    REMOVE,
    TAG_FILTER_LABEL,
    UNLOCK,
    VIEW_PROFILE,
    rowUnlockCost,
    savedCountLine,
    savedFor,
    savedOn,
} from '@/components/employer/search/copy';
import { tagLook } from '@/components/employer/search/tag-colors';
import { MAIN_POST_TITLE, PRACTICE, SAVED, TAGS, TALENT, UNLOCKED, USAGE, type TagName } from '@/components/product-demo/employer/sample';
import { JOBS, allowanceOf, applicationsOf, lifetime, postRecord, postedOn, type DemoJob } from '@/components/product-demo/employer/sample-jobs';
import { band, consolePanel, dial, dialogLayer, gauge, person, railTabs, sheet, statePill } from '@/components/product-demo/employer/desk';
import type { ScreenProps } from '@/components/product-demo/employer/types';
import { useTourRestart } from '@/components/product-demo/employer/use-tour-restart';

type Tab = 'jobs' | 'saved';
type Dialog = { readonly kind: 'renew' | 'pause'; readonly job: DemoJob } | null;

const DIALOG_TITLE = 'edemo-dash-dialog';
const DAY_MS = 24 * 60 * 60 * 1000;
const NONE: readonly string[] = [];
const INITIAL_PAUSED: readonly string[] = JOBS.filter((job) => job.state === 'paused').map((job) => job.id);
const INITIAL_TAGS: Readonly<Record<string, readonly TagName[]>> = Object.fromEntries(SAVED.map((s) => [s.id, s.tags]));
const LIVE_POSTS = JOBS.filter((job) => job.state === 'live').length;
const ALL_APPLICATIONS = JOBS.reduce((sum, job) => sum + applicationsOf(job).total, 0);
const WAITING = JOBS.reduce((sum, job) => sum + applicationsOf(job).fresh, 0);
/** Casey's question is still unread once Morgan's reply has been read in Messages. */
const UNREAD = 1;

const isTag = (value: string): value is TagName => TAGS.some((t) => t.name === value);
const tagColor = (name: TagName): string => TAGS.find((t) => t.name === name)?.color ?? TAGS[0].color;

/**
 * "1,843 views" with its number set larger than its words, as the post's figures draw it. The number takes the
 * thousands separator the post page's console prints (PostCard: toLocaleString); the dashboard's own row prints
 * "1843 views" (countText).
 */
function figure(text: string) {
    const parts = splitFigure(text);
    if (!parts) return text;
    const number = Number(parts.number.replace(/,/g, ''));
    return (
        <>
            <span className="edd-fig-num">{Number.isFinite(number) ? number.toLocaleString('en-US') : parts.number}</span> {parts.words}
        </>
    );
}

export function ScreenDashboard({ autoplay, onPose, onAnnounce, onUsage, onGo, onPath, today }: ScreenProps) {
    const [tab, setTab] = useState<Tab>('jobs');
    const [dialog, setDialog] = useState<Dialog>(null);
    const [reason, setReason] = useState('');
    const [paused, setPaused] = useState<readonly string[]>(INITIAL_PAUSED);
    const [more, setMore] = useState<string | null>(null);
    const [tagFilter, setTagFilter] = useState<TagName | 'all'>('all');
    const [postFilter, setPostFilter] = useState('all');
    const [tags, setTags] = useState<Readonly<Record<string, readonly TagName[]>>>(INITIAL_TAGS);
    const [choosing, setChoosing] = useState<string | null>(null);

    useEffect(() => {
        onPose('briefcase');
        onUsage(USAGE.afterInMail);
        onPath(null);
    }, [onPose, onUsage, onPath]);

    useTourRestart(autoplay, () => {
        setTab('jobs');
        setDialog(null);
        setReason('');
        setPaused(INITIAL_PAUSED);
        setMore(null);
        setTagFilter('all');
        setPostFilter('all');
        setTags(INITIAL_TAGS);
        setChoosing(null);
        onPose('briefcase');
        onUsage(USAGE.afterInMail);
        onPath(null);
    });

    function pickTab(next: Tab) {
        setTab(next);
        setDialog(null);
        setMore(null);
        onPath(next === 'saved' ? '/employer/dashboard?tab=saved' : null);
        if (next === 'saved') onPose('notes');
    }

    function open(kind: 'renew' | 'pause', job: DemoJob, event: MouseEvent<HTMLButtonElement>) {
        // The key under the dialog gives up focus, so the dialog's own keys are next (a synthetic press may carry no target).
        event.currentTarget?.blur();
        setReason('');
        setMore(null);
        setDialog({ kind, job });
        onPose(kind === 'renew' ? 'timer' : 'calm');
        onAnnounce(kind === 'renew' ? `${renewDialogWords().title}: ${displayJobTitle(job.title)}.` : pauseDialogWords(displayJobTitle(job.title)).title);
    }

    function close() {
        setDialog(null);
        onPose('briefcase');
    }

    function pause(job: DemoJob) {
        setPaused([...paused, job.id]);
        setDialog(null);
        onAnnounce(`${displayJobTitle(job.title)} is paused.`);
    }

    const words = cardActionLabels();
    const instruments = instrumentWords();
    const labels = usageLabels();
    const allowanceLimit = (limit: number) => limit * LIVE_POSTS;

    const desk = consolePanel(
        <div className="edd-instruments">
            {dial({
                index: 0,
                tone: 'cream',
                label: instruments.waiting,
                value: WAITING,
                fraction: ALL_APPLICATIONS > 0 ? WAITING / ALL_APPLICATIONS : 0,
                line: WAITING > 0 ? instruments.waitingLine(WAITING, ALL_APPLICATIONS) : instruments.waitingNone,
                action: (
                    <button type="button" className="edk-band-link" onClick={() => onGo('applicants')}>
                        {instruments.review} <ArrowRight size={14} aria-hidden />
                    </button>
                ),
            })}
            {dial({
                index: 1,
                tone: 'mint',
                label: instruments.unread,
                value: UNREAD,
                line: UNREAD > 0 ? instruments.unreadLine(UNREAD) : instruments.unreadNone,
                action: (
                    <button type="button" className="edk-band-link" onClick={() => onGo('messages')}>
                        {instruments.openMessages} <ArrowRight size={14} aria-hidden />
                    </button>
                ),
            })}
            {gauge({ label: labels.unlocks, used: USAGE.afterInMail.unlocks, limit: allowanceLimit(config.limits.candidateUnlocksPerPosting), tone: 'apricot', leftLine: instruments.left, layout: 'stack', index: 2 })}
            {gauge({ label: labels.messages, used: USAGE.afterInMail.inmails, limit: allowanceLimit(config.limits.inmailsPerPosting), tone: 'mint', leftLine: instruments.left, layout: 'stack', index: 3 })}
        </div>,
        { foot: usageExplainer(), className: 'edd-console' },
    );

    const postRow = (job: DemoJob, index: number) => {
        const isPaused = paused.includes(job.id);
        const record = postRecord(job, today, isPaused);
        const status = statusOf(record, today);
        const line = statusLine(record, today);
        // The renewal window is the checklist's closing window: the ring reads amber inside it, and Renew is the next step.
        const renew = status === 'live' && canOfferRenewal(record, today);
        const ringOf = lifeRing(record, today, renew);
        const stats = lifetime(job);
        const apps = applicationsOf(job);
        const renewal = renew ? renewWords({ endsOn: toDate(record.expiresAt), ended: hasEnded(record, today), days: renewalDaysFor(record, today) }) : null;
        const title = displayJobTitle(job.title);
        return (
            <li key={job.id} className="edd-post" data-status={status}>
                <span className="edd-life" data-life={ringOf.tone} aria-hidden>
                    <span className="edd-life-ring">
                        <svg viewBox="0 0 64 64" width={64} height={64} focusable="false">
                            <circle className="edd-life-track" cx={32} cy={32} r={28.5} strokeWidth={7} />
                            {ringOf.fraction > 0 ? (
                                <circle
                                    className="edd-life-arc"
                                    cx={32}
                                    cy={32}
                                    r={28.5}
                                    strokeWidth={7}
                                    strokeDasharray={2 * Math.PI * 28.5}
                                    strokeDashoffset={2 * Math.PI * 28.5 * (1 - ringOf.fraction)}
                                    transform="rotate(-90 32 32)"
                                />
                            ) : null}
                        </svg>
                        {ringOf.days !== null ? <span className="edd-life-num">{ringOf.days}</span> : null}
                    </span>
                    <span className="edd-life-caption">{ringOf.caption}</span>
                </span>
                <div className="edd-post-main">
                    <div className="edd-post-head">
                        <p className="edd-post-title">{title}</p>
                        <p className="edd-post-state">
                            {statePill(status === 'paused' ? 'paused' : status === 'live' ? 'live' : 'ended')}
                            {status === 'live' && line ? (
                                <>
                                    {' '}
                                    <span className="edd-days" data-closing={renew ? '' : undefined}>
                                        {line.text}
                                    </span>
                                </>
                            ) : null}
                        </p>
                    </div>
                    <ul className="edd-figs">
                        <li className="edd-fig edd-fig-date">{postedText(postedOn(job, today))}</li>
                        {stats.views > 0 ? <li className="edd-fig">{figure(viewsText(stats.views))}</li> : null}
                        {stats.clicks > 0 ? <li className="edd-fig">{figure(job.external ? externalClicksText(stats.clicks) : applyClicksText(stats.clicks))}</li> : null}
                        {apps.total > 0 ? (
                            <li className="edd-fig" data-tone="teal">
                                <button type="button" className="edd-fig-link" onClick={() => onGo('applicants')}>
                                    {figure(applicantsFigureText(apps.total, apps.fresh))}
                                </button>
                            </li>
                        ) : null}
                    </ul>
                    {job.external ? <p className="edd-post-quiet">{externalCountNote()}</p> : null}
                    {status !== 'live' && line ? <p className="edd-post-reason">{line.text}</p> : null}
                    {renewal ? (
                        <div className="edd-next">
                            <span className="edd-next-words">
                                <span className="edd-next-eyebrow">{nextStepLabel()}</span>
                                <span className="edd-next-title">{renewal.title}</span>
                            </span>
                            <span className="edd-next-keys">
                                <button type="button" className="edk-key" data-tour="job-renew" onClick={(e) => open('renew', job, e)}>
                                    {renewal.actionLabel}
                                </button>
                                <button type="button" className="edk-link" onClick={() => onAnnounce('The post checklist opens on its own page in the app.')}>
                                    {pageActionLabels().openChecklist}
                                </button>
                            </span>
                        </div>
                    ) : null}
                    {status === 'live' && !renewal ? (
                        <p className="edd-post-quiet">
                            {activeNoteText()}{' '}
                            <button type="button" className="edk-link" onClick={() => onAnnounce('The post checklist opens on its own page in the app.')}>
                                {pageActionLabels().openChecklist}
                            </button>
                        </p>
                    ) : null}
                    {status === 'live' ? <p className="edd-post-allowance">{allowanceText(allowanceOf(job, USAGE.afterInMail))}</p> : null}
                    <div className="edd-post-actions">
                        <button type="button" className="edk-key edk-key-sm" data-variant="secondary" onClick={() => onAnnounce('Editing opens the post in the app.')}>
                            <Pencil size={16} aria-hidden /> {words.edit}
                        </button>
                        {status === 'live' ? (
                            <button type="button" className="edk-key edk-key-sm" data-variant="ghost" data-tour={index === 0 ? 'job-pause' : undefined} onClick={(e) => open('pause', job, e)}>
                                <Pause size={16} aria-hidden /> {words.pause}
                            </button>
                        ) : (
                            <button type="button" className="edk-key edk-key-sm" data-variant="ghost" onClick={() => setPaused(paused.filter((id) => id !== job.id))}>
                                <Play size={16} aria-hidden /> {words.unpause}
                            </button>
                        )}
                        <span className="edd-more">
                            <button type="button" className="edk-key edk-key-sm" data-variant="ghost" aria-expanded={more === job.id} onClick={() => setMore(more === job.id ? null : job.id)}>
                                {words.more} <ChevronDown size={16} aria-hidden />
                                <span className="edk-sr">{words.moreFor(title)}</span>
                            </button>
                            {more === job.id ? (
                                <span className="edd-more-menu">
                                    {status === 'live' ? (
                                        <button type="button" onClick={() => onAnnounce('In the demo, the post does not open.')}>
                                            <ExternalLink size={16} aria-hidden /> {words.viewPost}
                                        </button>
                                    ) : null}
                                    <button type="button" onClick={() => onAnnounce('In the demo, nothing downloads.')}>
                                        <FileText size={16} aria-hidden /> {words.invoice}
                                    </button>
                                    <button type="button" onClick={() => onAnnounce('In the demo, nothing downloads.')}>
                                        <Receipt size={16} aria-hidden /> {words.receipt}
                                    </button>
                                    <button type="button" onClick={() => onAnnounce('Archiving takes a post off the job board.')}>
                                        <Archive size={16} aria-hidden /> {words.archive}
                                    </button>
                                </span>
                            ) : null}
                        </span>
                    </div>
                </div>
            </li>
        );
    };

    const posts = sheet({
        title: postsHeading(),
        className: 'edd-posts-sheet',
        children: (
            <>
                <ul className="edd-posts">{JOBS.map((job, i) => postRow(job, i))}</ul>
                {/* A phone shows the post the tour renews, then how many more. */}
                <p className="eda-rest edd-rest">{`${JOBS.length - 1} more ${JOBS.length - 1 === 1 ? 'post' : 'posts'}`}</p>
            </>
        ),
    });

    const unlocksLeft = config.limits.candidateUnlocksPerPosting - USAGE.afterInMail.unlocks;
    const savedRows = SAVED.filter((s) => (tagFilter === 'all' || (tags[s.id] ?? NONE).includes(tagFilter)) && postFilter !== 'none');
    const savedRow = (entry: (typeof SAVED)[number]) => {
        const candidate = TALENT.find((c) => c.id === entry.id) ?? TALENT[0];
        const own = tags[entry.id] ?? NONE;
        const unlocked = entry.id === UNLOCKED.id;
        const savedDate = new Date(today.getTime() - entry.savedDaysAgo * DAY_MS).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/Chicago' });
        return (
            <li key={entry.id} className="edd-saved">
                <div className="edd-saved-card">
                    {person(candidate.id, candidate.avatarKey)}
                    <span className="edd-saved-main">
                        <span className="edd-saved-name">
                            <b>{candidate.displayName}</b> <span>{experienceLine(candidate.years)}</span>
                        </span>
                        <span className="edd-saved-headline">{candidate.headline}</span>
                        <span className="edd-saved-facts">
                            <MapPin size={13} aria-hidden />
                            {candidate.licenseStates.map((s) => (
                                <span key={s} className="edk-statechip">
                                    {s}
                                </span>
                            ))}
                            <span className="edd-saved-mode">{candidate.workMode}</span>
                        </span>
                    </span>
                    <span className="edd-saved-side">
                        {unlocked ? (
                            <>
                                <button type="button" className="edk-key edk-key-sm" data-variant="secondary" onClick={() => onGo('messages')}>
                                    <Mail size={15} aria-hidden /> {MESSAGE}
                                </button>
                                <button type="button" className="edk-key edk-key-sm" data-variant="ghost" onClick={() => onAnnounce('The full profile opens on its own page in the app.')}>
                                    <UserRound size={15} aria-hidden /> {VIEW_PROFILE}
                                </button>
                            </>
                        ) : (
                            <button type="button" className="edk-key edk-unlock" data-variant="warm" onClick={() => onAnnounce('This is a sample practice: nothing is unlocked in the demo.')}>
                                <KeyRound size={15} aria-hidden />
                                <span>
                                    <b>{UNLOCK}</b>
                                    <small>{rowUnlockCost(unlocksLeft)}</small>
                                </span>
                            </button>
                        )}
                    </span>
                </div>
                <div className="edd-saved-tools">
                    <span className="edd-tag-row">
                        {own.map((name) => (
                            <span key={name} className="edd-tag" style={tagLook(tagColor(name))}>
                                {name}
                            </span>
                        ))}
                        <button type="button" className="edk-key edk-key-sm" data-variant="ghost" aria-expanded={choosing === entry.id} onClick={() => setChoosing(choosing === entry.id ? null : entry.id)}>
                            <Tag size={15} aria-hidden /> {EDIT_TAGS}
                        </button>
                    </span>
                    {choosing === entry.id ? (
                        <span className="edd-tag-row" role="group" aria-label={`${EDIT_TAGS}: ${candidate.displayName}`}>
                            {TAGS.map((t) => (
                                <button
                                    key={t.name}
                                    type="button"
                                    className="edd-tag edd-tag-choice"
                                    aria-pressed={own.includes(t.name)}
                                    style={tagLook(t.color)}
                                    onClick={() => setTags({ ...tags, [entry.id]: own.includes(t.name) ? own.filter((n) => n !== t.name) : [...own, t.name] })}
                                >
                                    {t.name}
                                </button>
                            ))}
                        </span>
                    ) : null}
                    {entry.note ? (
                        <span className="edd-saved-note">
                            <span className="edd-saved-label">{NOTE_LABEL}</span>
                            {entry.note}
                        </span>
                    ) : null}
                    <span className="edd-saved-foot">
                        <button type="button" className="edk-key edk-key-sm" data-variant="ghost" onClick={() => onAnnounce('Notes are kept with the candidate in the app.')}>
                            <NotebookPen size={15} aria-hidden /> {entry.note ? EDIT_NOTE : ADD_NOTE}
                        </button>
                        <span className="edd-saved-when">
                            {savedFor(MAIN_POST_TITLE)}. {savedOn(savedDate)}
                        </span>
                        <button type="button" className="edk-key edk-key-sm" data-variant="ghost" onClick={() => onAnnounce('In the demo, the list keeps everyone.')}>
                            <Trash2 size={15} aria-hidden /> {REMOVE}
                        </button>
                    </span>
                </div>
            </li>
        );
    };

    const saved = sheet({
        title: savedCountLine(savedRows.length),
        className: 'edd-saved-sheet',
        tools: (
            <div className="edd-saved-filters">
                <label className="edk-field">
                    <span>{POST_FILTER_LABEL}</span>
                    <select className="edk-select" value={postFilter} onChange={(e) => setPostFilter(e.target.value)}>
                        <option value="all">{ALL_POSTS}</option>
                        <option value="main">{MAIN_POST_TITLE}</option>
                        <option value="none">{NO_POST_OPTION}</option>
                    </select>
                </label>
                <label className="edk-field">
                    <span>{TAG_FILTER_LABEL}</span>
                    <select className="edk-select" data-tour="saved-tag-filter" value={tagFilter} onChange={(e) => setTagFilter(isTag(e.target.value) ? e.target.value : 'all')}>
                        <option value="all">{ALL_TAGS}</option>
                        {TAGS.map((t) => (
                            <option key={t.name} value={t.name}>
                                {t.name}
                            </option>
                        ))}
                    </select>
                </label>
                <span className="edd-tagbar">
                    {TAGS.map((t) => (
                        <span key={t.name} className="edd-tag" style={tagLook(t.color)}>
                            {t.name}
                            <X size={13} aria-hidden />
                        </span>
                    ))}
                    <button type="button" className="edk-key edk-key-sm" data-variant="ghost" onClick={() => onAnnounce('In the demo, the tags stay as they are.')}>
                        + {NEW_TAG}
                    </button>
                </span>
            </div>
        ),
        children: (
            <>
                <ul className="edd-saved-list">{savedRows.map(savedRow)}</ul>
                {/* A phone shows the first saved candidate, then how many more. */}
                {savedRows.length > 1 ? <p className="eda-rest edd-rest">{`${savedRows.length - 1} more saved`}</p> : null}
            </>
        ),
    });

    const renewWordsFor = (job: DemoJob) => {
        const record = postRecord(job, today, false);
        return renewWords({ endsOn: toDate(record.expiresAt), ended: hasEnded(record, today), days: renewalDaysFor(record, today) });
    };

    return (
        <div
            className="ed-s ed-desk edd"
            onKeyDown={(e) => {
                if (e.key === 'Escape') {
                    if (dialog) close();
                    setMore(null);
                }
            }}
        >
            <div className="edk-covered" inert={dialog ? true : undefined}>
                {band({
                    art: '/illustrations/employer/desk-hero.webp',
                    eyebrow: PRACTICE.name,
                    title: dashboardTitle(),
                    lede: dashboardLede(JOBS.length, LIVE_POSTS),
                    rail: true,
                    children: desk,
                })}
                {railTabs<Tab>(tabLabels().list, [{ id: 'jobs', label: tabLabels().posts, count: JOBS.length }, { id: 'saved', label: tabLabels().saved, tour: 'dash-saved' }], tab, pickTab)}
                <div className="edk-paper" data-stagger="" key={tab}>
                    {tab === 'jobs' ? posts : saved}
                </div>
            </div>

            {dialog?.kind === 'renew'
                ? dialogLayer({
                      labelId: DIALOG_TITLE,
                      art: '/illustrations/employer/icon-days-live.webp',
                      title: renewDialogWords().title,
                      text: displayJobTitle(dialog.job.title),
                      children: (
                          <>
                              <p className="edk-dialog-body">{renewWordsFor(dialog.job).detail}</p>
                              <p className="edk-dialog-quiet">{renewDialogWords().saving}</p>
                          </>
                      ),
                      actions: (
                          <>
                              <button type="button" className="edk-key" data-variant="secondary" data-tour="dialog-cancel" onClick={close}>
                                  {renewDialogWords().cancel}
                              </button>
                              <button type="button" className="edk-key" onClick={() => onAnnounce('This is a sample practice: nothing is charged in the demo.')}>
                                  {renewDialogWords().confirm(moneyText(config.renewalPrice))}
                              </button>
                          </>
                      ),
                  })
                : null}
            {dialog?.kind === 'pause'
                ? dialogLayer({
                      labelId: DIALOG_TITLE,
                      art: '/illustrations/employer/post-paused.webp',
                      title: pauseDialogWords(displayJobTitle(dialog.job.title)).title,
                      text: pauseDialogWords(displayJobTitle(dialog.job.title)).text,
                      children: (
                          <fieldset className="edd-reasons">
                              <legend>{pauseDialogWords('').legend}</legend>
                              {PAUSE_REASONS.map((option) => (
                                  <label key={option.value} className="edd-reason">
                                      <input type="radio" name="edemo-pause-reason" value={option.value} checked={reason === option.value} onChange={() => setReason(option.value)} />
                                      <span>{option.label}</span>
                                  </label>
                              ))}
                          </fieldset>
                      ),
                      actions: (
                          <>
                              <button type="button" className="edk-key" data-variant="secondary" data-tour="dialog-cancel" onClick={close}>
                                  {pauseDialogWords('').cancel}
                              </button>
                              <button type="button" className="edk-key" onClick={() => pause(dialog.job)}>
                                  {pauseDialogWords('').confirm}
                              </button>
                          </>
                      ),
                  })
                : null}
        </div>
    );
}
