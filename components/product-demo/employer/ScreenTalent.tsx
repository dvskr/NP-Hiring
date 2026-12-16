'use client';

/**
 * The talent pool, as components/employer/search draws it today: the mint
 * band with "Find and reach candidates" and its title, the console naming the
 * post the unlocks and messages come from with its two rings, the search and
 * the filter chips, then the candidates on a white sheet beside the preview
 * of the one chosen. A row shows what an employer sees before an unlock (the
 * masked name, experience, headline, license states, work mode, when they can
 * start, specialties, a resume on file) and its Unlock key with what it costs;
 * the preview offers "Unlock this profile" in the screen's own sentence.
 *
 * Unlock opens the profile in place: the email, the resume and the pay
 * wanted, "Message on NP Hiring", and one unlock fewer on the ring and in
 * the window's top bar. Message opens the composer a candidate gets from the
 * talent pool (components/employer/ComposeMessageModal.tsx): with two live
 * posts it asks which post the message is about, then says what the message
 * uses in its own words (lib/employer/compose-copy.ts), and Send spends one.
 * In the app the candidate gets an email; nothing here sends anything.
 *
 * Shown as it is for every account: AI matching sits behind a switch that is
 * off by default (lib/ai/feature-flags.ts ai.employer.talent_search), so no
 * match tier or reason is drawn. Brio searches with the magnifier and cheers
 * when the profile opens and when the message is out.
 */
import { useEffect, useState } from 'react';
import { ArrowUpRight, Bookmark, Briefcase, CalendarClock, Check, ChevronDown, FileText, Info, KeyRound, LockOpen, Mail, MapPin, MonitorSmartphone, Search, Send, SlidersHorizontal, X } from 'lucide-react';
import { config } from '@/lib/config';
import { COMPOSER_TITLE, CANCEL, CHOOSE_POST_HINT, CHOOSE_POST_LABEL, CLOSE, OPEN_MESSAGES, SEND_MESSAGE, composeState, sentLine, stateWords, type ComposeContext } from '@/lib/employer/compose-copy';
import { availabilityLabel, experienceLabel, experienceLine } from '@/components/employer/search/candidate-format';
import {
    ALL_FILTERS,
    ANY_MODE,
    APPLICANTS_ARE_FREE,
    AVAILABLE,
    CERTIFICATIONS,
    CHOOSE_POST_LABEL as COMES_FROM,
    CLEAR_ALL,
    CLEAR_SELECTION,
    DOWNLOAD_RESUME,
    EACH_UNLOCK_REVEALS,
    EXPERIENCE_LABEL,
    KEYS_HINT,
    LICENSE_STATES,
    MESSAGE,
    MESSAGES_METER,
    MESSAGE_ON_SITE,
    OPEN_FULL_PROFILE,
    PAY_WANTED,
    RESULTS_HEADING,
    RESUME_ON_FILE,
    SEARCH_BUTTON,
    SEARCH_LABEL,
    SHOW_EMAIL,
    SPECIALTIES_LABEL,
    STATES_LABEL,
    TALENT_POOL_EYEBROW,
    TALENT_POOL_LEDE,
    TALENT_POOL_TITLE,
    UNLOCK,
    UNLOCKED_MARK,
    UNLOCKS_METER,
    UNLOCK_PROFILE_BUTTON,
    UNLOCK_PROFILE_TITLE,
    UNLOCK_REVEALS,
    VIEW_PROFILE,
    WORK_MODE_LABEL,
    messagesLeftLine,
    profileUnlockedLine,
    rowUnlockCost,
    saveLabel,
    selectAllLabel,
    selectedLine,
    shownLine,
    unlockManyButton,
    unlockManyLine,
    unlockSpentLine,
    unlockUsesLine,
    unlocksLeftLine,
} from '@/components/employer/search/copy';
import { WORK_MODES } from '@/components/employer/search/search-request';
import { CHILD_POST_TITLE, MAIN_POST_TITLE, SAVED, TALENT, THREAD, UNLOCKED, USAGE, type DemoCandidate } from '@/components/product-demo/employer/sample';
import { band, clay, consolePanel, gauge, person, ring, tonedBy } from '@/components/product-demo/employer/desk';
import type { ScreenProps } from '@/components/product-demo/employer/types';
import { useTourRestart } from '@/components/product-demo/employer/use-tour-restart';

const UNLOCKS = config.limits.candidateUnlocksPerPosting;
const MESSAGES = config.limits.inmailsPerPosting;
/** A phone shows the rows the tour uses, then says how many more there are. */
const PHONE_ROWS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
const NONE: readonly string[] = [];
const SAVED_IDS: readonly string[] = SAVED.map((s) => s.id);
/** Morgan wants a little above the bottom of the post's range: their own figure, rounded to $5,000 as profiles show it. */
const WANTS_ABOVE_MIN = 5_000;
/** The posts a message can be about, in the composer's picker. */
const POSTS = [
    { jobId: 'telehealth', title: MAIN_POST_TITLE },
    { jobId: 'child', title: CHILD_POST_TITLE },
] as const;

type Compose = 'closed' | 'open' | 'sent';

const dollars = (amount: number): string => `$${Math.round(amount).toLocaleString('en-US')}`;

export function ScreenTalent({ autoplay, onPose, onAnnounce, onUsage, onGo, onPath, samplePay, today }: ScreenProps) {
    const [mode, setMode] = useState('');
    const [resumeOnly, setResumeOnly] = useState(false);
    const [query, setQuery] = useState('');
    const [searched, setSearched] = useState('');
    const [chosen, setChosen] = useState<string | null>(null);
    // On a phone the preview opens as a sheet over the list once a row is opened; wider, it is always beside the list.
    const [previewOpen, setPreviewOpen] = useState(false);
    const [unlocked, setUnlocked] = useState<readonly string[]>(NONE);
    const [ticked, setTicked] = useState<readonly string[]>(NONE);
    const [saved, setSaved] = useState<readonly string[]>(SAVED_IDS);
    const [emailShown, setEmailShown] = useState(false);
    const [compose, setCompose] = useState<Compose>('closed');
    const [post, setPost] = useState('');
    const [bulkAsk, setBulkAsk] = useState(false);
    const [sent, setSent] = useState(0);

    useEffect(() => {
        onPose('magnifier');
        onUsage(USAGE.start);
        onPath(null);
    }, [onPose, onUsage, onPath]);

    useTourRestart(autoplay, () => {
        setMode('');
        setResumeOnly(false);
        setQuery('');
        setSearched('');
        setChosen(null);
        setPreviewOpen(false);
        setUnlocked(NONE);
        setTicked(NONE);
        setSaved(SAVED_IDS);
        setEmailShown(false);
        setCompose('closed');
        setPost('');
        setBulkAsk(false);
        setSent(0);
        onPose('magnifier');
        onUsage(USAGE.start);
        onPath(null);
    });

    const unlocksLeft = UNLOCKS - unlocked.length;
    const messagesLeft = MESSAGES - sent;
    const words = searched.trim().toLowerCase();
    const shown = TALENT.filter((c) => (!mode || mode === 'Any' || c.workMode === mode) && (!resumeOnly || c.hasResume)).filter(
        (c) => !words || [c.displayName, c.headline, c.workMode, ...c.specialties].some((field) => field.toLowerCase().includes(words)),
    );
    // The preview always shows someone: the chosen candidate while listed, else the first (workspace.ts selectionAfter).
    const activeId = chosen !== null && shown.some((c) => c.id === chosen) ? chosen : (shown[0]?.id ?? null);
    const active = TALENT.find((c) => c.id === activeId) ?? null;
    const lockedShown = shown.filter((c) => !unlocked.includes(c.id));
    const allTicked = lockedShown.length > 0 && lockedShown.every((c) => ticked.includes(c.id));

    function unlock(ids: readonly string[]) {
        const fresh = ids.filter((id) => !unlocked.includes(id)).slice(0, unlocksLeft);
        if (fresh.length === 0) return;
        const next = [...unlocked, ...fresh];
        setUnlocked(next);
        setTicked(NONE);
        setBulkAsk(false);
        onUsage({ unlocks: next.length, inmails: sent });
        onPose('cheer');
        const first = TALENT.find((c) => c.id === fresh[0]);
        onAnnounce(fresh.length === 1 && first ? profileUnlockedLine(first.displayName) : `${fresh.length} profiles unlocked.`);
    }

    function openComposer() {
        setPost('');
        setCompose('open');
        onPose('envelope');
    }

    function send() {
        setCompose('sent');
        setSent(sent + 1);
        onUsage({ unlocks: unlocked.length, inmails: sent + 1 });
        onPose('cheer');
        onAnnounce(sentLine(UNLOCKED.firstName));
    }

    const context: ComposeContext = {
        firstName: UNLOCKED.firstName,
        acceptsMessages: true,
        threadJobIds: [],
        postings: POSTS.map((p) => ({ jobId: p.jobId, title: p.title, left: p.jobId === 'telehealth' ? messagesLeft : MESSAGES, limit: MESSAGES, applied: false, live: true })),
    };
    const state = composeState(context, post || null);
    const notice = stateWords(state, context);
    const posting = context.postings.find((p) => p.jobId === post) ?? null;

    const postConsole = consolePanel(
        <div className="edt-console">
            <span className="edt-post">
                <span className="edt-post-coin" aria-hidden>
                    <Briefcase size={19} />
                </span>
                <span className="edt-post-words">
                    <span className="edt-post-label">{COMES_FROM}</span>
                    <span className="edt-post-title">
                        {MAIN_POST_TITLE} <ChevronDown size={16} aria-hidden />
                    </span>
                </span>
            </span>
            <span className="edt-gauges">
                {gauge({ label: UNLOCKS_METER, used: unlocked.length, limit: UNLOCKS, tone: 'apricot', leftLine: unlocksLeftLine })}
                {gauge({ label: MESSAGES_METER, used: sent, limit: MESSAGES, tone: 'mint', leftLine: messagesLeftLine })}
            </span>
        </div>,
        { foot: `${EACH_UNLOCK_REVEALS} ${APPLICANTS_ARE_FREE}`, className: 'edt-console-panel' },
    );

    const search = (
        <div className="edt-find">
            <span className="edt-search">
                <Search size={18} aria-hidden />
                <input
                    className="edt-search-input"
                    type="search"
                    aria-label={SEARCH_LABEL}
                    placeholder={SEARCH_LABEL}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') setSearched(query);
                    }}
                />
                <button type="button" className="edk-key edt-search-key" onClick={() => setSearched(query)}>
                    <Search size={16} aria-hidden /> <span className="edt-search-word">{SEARCH_BUTTON}</span>
                </button>
            </span>
            <span className="edt-chips">
                <button type="button" className="edt-chip edt-chip-wide" onClick={() => onAnnounce('Licensed states open in a sheet in the app.')}>
                    <MapPin size={15} aria-hidden /> {STATES_LABEL}: any
                </button>
                <span className="edt-chip edt-chip-select" data-on={mode && mode !== 'Any' ? '' : undefined}>
                    {mode && mode !== 'Any' ? <Check size={15} strokeWidth={3} aria-hidden /> : null}
                    <select className="edt-chip-native" data-tour="talent-mode" aria-label={WORK_MODE_LABEL} value={mode} onChange={(e) => setMode(e.target.value)}>
                        <option value="">{WORK_MODE_LABEL}</option>
                        <option value="Any">{ANY_MODE}</option>
                        {WORK_MODES.filter((m) => m !== 'Any').map((m) => (
                            <option key={m} value={m}>
                                {m}
                            </option>
                        ))}
                    </select>
                    <ChevronDown size={15} aria-hidden />
                </span>
                <button type="button" className="edt-chip edt-chip-wide" onClick={() => onAnnounce('Experience opens a list in the app.')}>
                    {EXPERIENCE_LABEL} <ChevronDown size={15} aria-hidden />
                </button>
                <button type="button" className="edt-chip edt-chip-wide" onClick={() => onAnnounce('Specialties open a sheet in the app.')}>
                    {SPECIALTIES_LABEL}
                </button>
                <button type="button" className="edt-chip edt-chip-wide" aria-pressed={resumeOnly} onClick={() => setResumeOnly(!resumeOnly)}>
                    {resumeOnly ? <Check size={15} strokeWidth={3} aria-hidden /> : <FileText size={15} aria-hidden />} {RESUME_ON_FILE}
                </button>
                <button type="button" className="edt-chip" data-strong="" onClick={() => onAnnounce('All filters open in a sheet in the app.')}>
                    <SlidersHorizontal size={15} aria-hidden /> {ALL_FILTERS}
                </button>
            </span>
            {(mode && mode !== 'Any') || resumeOnly || searched ? (
                <span className="edt-active">
                    {mode && mode !== 'Any' ? (
                        <span className="edt-active-chip">
                            {mode}
                            <button type="button" aria-label={`Remove ${mode}`} onClick={() => setMode('')}>
                                <X size={13} aria-hidden />
                            </button>
                        </span>
                    ) : null}
                    <button
                        type="button"
                        className="edt-clear"
                        onClick={() => {
                            setMode('');
                            setResumeOnly(false);
                            setQuery('');
                            setSearched('');
                        }}
                    >
                        {CLEAR_ALL}
                    </button>
                </span>
            ) : null}
        </div>
    );

    const row = (c: DemoCandidate) => {
        const isOpen = unlocked.includes(c.id);
        const isActive = c.id === activeId;
        const isTicked = ticked.includes(c.id);
        const isSaved = saved.includes(c.id);
        const available = availabilityLabel(new Date(today.getTime() + c.availableInDays * DAY_MS).toISOString(), today);
        return (
            <li key={c.id} className="edt-row" data-active={isActive ? '' : undefined} data-ticked={isTicked ? '' : undefined}>
                {isOpen ? (
                    <span aria-hidden />
                ) : (
                    <button
                        type="button"
                        role="checkbox"
                        className="eda-pick"
                        aria-checked={isTicked}
                        aria-label={`Select ${c.displayName}`}
                        onClick={() => setTicked(isTicked ? ticked.filter((t) => t !== c.id) : [...ticked, c.id])}
                    >
                        <span className="eda-box" aria-hidden>
                            {isTicked ? <Check size={13} strokeWidth={3} /> : null}
                        </span>
                    </button>
                )}
                {person(c.id, c.avatarKey)}
                <button type="button" className="edt-main" aria-pressed={isActive} onClick={() => { setChosen(c.id); setPreviewOpen(true); }}>
                    <span className="edt-name">
                        <b>{c.displayName}</b> <span>{experienceLine(c.years)}</span>
                    </span>
                    <span className="edt-headline">{c.headline}</span>
                    <span className="edt-facts">
                        <MapPin size={13} aria-hidden />
                        {c.licenseStates.map((s) => (
                            <span key={s} className="edk-statechip">
                                {s}
                            </span>
                        ))}
                        <span className="edt-fact">
                            <MonitorSmartphone size={13} aria-hidden /> {c.workMode}
                        </span>
                        {available ? (
                            <span className="edt-fact">
                                <CalendarClock size={13} aria-hidden /> {available}
                            </span>
                        ) : null}
                        {c.specialties.map((s) => (
                            <span key={s} className="edt-spec">
                                {s}
                            </span>
                        ))}
                        {isOpen ? (
                            <span className="edt-badge" data-tone="unlocked">
                                <LockOpen size={13} aria-hidden /> {UNLOCKED_MARK}
                            </span>
                        ) : null}
                        {c.hasResume ? (
                            <span className="edt-badge" data-tone="resume">
                                <FileText size={13} aria-hidden /> {RESUME_ON_FILE}
                            </span>
                        ) : null}
                    </span>
                </button>
                <span className="edt-side">
                    {isOpen ? (
                        <span className="edt-open-keys">
                            <button type="button" className="edk-key edk-key-sm" data-variant="secondary" data-tour={c.id === UNLOCKED.id ? 'talent-message' : undefined} onClick={openComposer}>
                                <Mail size={15} aria-hidden /> {MESSAGE}
                            </button>
                            <button type="button" className="edk-key edk-key-sm" data-variant="secondary" onClick={() => onAnnounce('The full profile opens on its own page in the app.')}>
                                {VIEW_PROFILE}
                            </button>
                        </span>
                    ) : (
                        <button type="button" className="edk-key edk-unlock" data-variant="warm" data-tour={c.id === UNLOCKED.id ? 'talent-unlock' : undefined} onClick={() => unlock([c.id])}>
                            <KeyRound size={15} aria-hidden />
                            <span>
                                <b>{UNLOCK}</b>
                                <small>{rowUnlockCost(unlocksLeft)}</small>
                            </span>
                        </button>
                    )}
                    <button type="button" className="edt-save" aria-pressed={isSaved} aria-label={saveLabel(c.displayName)} onClick={() => setSaved(isSaved ? saved.filter((s) => s !== c.id) : [...saved, c.id])}>
                        <Bookmark size={19} aria-hidden />
                    </button>
                </span>
            </li>
        );
    };

    const paneFor = (c: DemoCandidate) => {
        const isOpen = unlocked.includes(c.id);
        const available = availabilityLabel(new Date(today.getTime() + c.availableInDays * DAY_MS).toISOString(), today);
        const wants = isOpen && samplePay ? `${dollars(Math.min(samplePay.max, samplePay.min + WANTS_ABOVE_MIN))} to ${dollars(samplePay.max)} a year` : null;
        const facts = [
            wants ? { label: PAY_WANTED, value: wants } : null,
            { label: EXPERIENCE_LABEL, value: experienceLabel(c.years) ?? '' },
            { label: WORK_MODE_LABEL, value: c.workMode },
            { label: SPECIALTIES_LABEL, value: c.specialties.join(', ') },
            { label: CERTIFICATIONS, value: c.certifications.join(', ') },
            { label: LICENSE_STATES, value: c.licenseStates.join(', ') },
            available ? { label: AVAILABLE, value: available } : null,
        ].filter((f): f is { label: string; value: string } => f !== null);
        return (
            <div className="edt-pane" data-open={previewOpen ? '' : undefined}>
                <div className={`edt-pane-head ${tonedBy(c.id).className}`} data-tone={tonedBy(c.id)['data-tone']}>
                    <button type="button" className="eda-pane-close" aria-label={`Close ${c.displayName}`} onClick={() => setPreviewOpen(false)}>
                        <X size={18} aria-hidden />
                    </button>
                    {person(c.id, c.avatarKey, 'lg')}
                    <span className="edt-pane-name">{c.displayName}</span>
                    <span className="edt-pane-years">{experienceLine(c.years)}</span>
                    <span className="edt-pane-badges">
                        {isOpen ? (
                            <span className="edt-badge" data-tone="unlocked">
                                <LockOpen size={13} aria-hidden /> {UNLOCKED_MARK}
                            </span>
                        ) : null}
                        {c.hasResume ? (
                            <span className="edt-badge" data-tone="resume">
                                <FileText size={13} aria-hidden /> {RESUME_ON_FILE}
                            </span>
                        ) : null}
                    </span>
                </div>
                <div className="edt-pane-body">
                    {isOpen ? (
                        <>
                            <span className="edt-unlocked">
                                {clay('/illustrations/talent/talent-unlock.webp', 48, 'edt-unlocked-art')}
                                <span>
                                    <b>{profileUnlockedLine(c.displayName)}</b>{' '}
                                    {unlockSpentLine(MAIN_POST_TITLE)}
                                </span>
                            </span>
                            <button type="button" className="edk-key" data-block="" onClick={openComposer}>
                                <Mail size={16} aria-hidden /> {MESSAGE_ON_SITE}
                            </button>
                            <span className="edt-contact">
                                {emailShown && c.id === UNLOCKED.id ? (
                                    <span className="edt-email">
                                        <Mail size={15} aria-hidden /> {UNLOCKED.email}
                                    </span>
                                ) : (
                                    <button type="button" className="edk-key edk-key-sm" data-variant="secondary" onClick={() => setEmailShown(true)}>
                                        {SHOW_EMAIL}
                                    </button>
                                )}
                                <button type="button" className="edk-key edk-key-sm" data-variant="ghost" onClick={() => onAnnounce('In the demo, nothing downloads.')}>
                                    <FileText size={15} aria-hidden /> {DOWNLOAD_RESUME}
                                </button>
                            </span>
                        </>
                    ) : (
                        <span className="edt-unlock-card">
                            <span className="edt-unlock-words">
                                <span className="edt-padlock" aria-hidden>
                                    <svg viewBox="0 0 56 56" width={40} height={40} focusable="false">
                                        <path d="M18 25v-6a10 10 0 0 1 20 0v6" fill="none" stroke="#9fb7b2" strokeWidth={5} strokeLinecap="round" />
                                        <rect x={11} y={24} width={34} height={25} rx={8} fill="#138a80" />
                                        <circle cx={28} cy={35} r={3.6} fill="#fbf3e6" />
                                        <rect x={26.4} y={36} width={3.2} height={7} rx={1.6} fill="#fbf3e6" />
                                    </svg>
                                </span>
                                <span>
                                    <b>{UNLOCK_PROFILE_TITLE}</b>{' '}
                                    {unlockUsesLine(unlocksLeft, MAIN_POST_TITLE)} {UNLOCK_REVEALS}
                                </span>
                            </span>
                            <button type="button" className="edk-key" data-block="" onClick={() => unlock([c.id])}>
                                {UNLOCK_PROFILE_BUTTON}
                            </button>
                        </span>
                    )}
                    <dl className="edt-facts-grid">
                        {facts.map((f) => (
                            <div key={f.label} data-wide={f.value.length > 20 ? '' : undefined}>
                                <dt>{f.label}</dt>
                                <dd>{f.value}</dd>
                            </div>
                        ))}
                    </dl>
                    <button type="button" className="edk-key" data-variant="secondary" data-block="" onClick={() => onAnnounce('The full profile opens on its own page in the app.')}>
                        {OPEN_FULL_PROFILE} <ArrowUpRight size={16} aria-hidden />
                    </button>
                    <span className="edt-keys-hint">{KEYS_HINT}</span>
                </div>
            </div>
        );
    };

    const composer =
        compose === 'closed' ? null : (
            <div className="edk-layer">
                <div className="edt-composer" role="dialog" aria-labelledby="edemo-compose-title">
                    <div className={`edt-composer-head ${tonedBy(UNLOCKED.id).className}`} data-tone={tonedBy(UNLOCKED.id)['data-tone']}>
                        <button type="button" className="edt-composer-close" aria-label={CLOSE} onClick={() => setCompose('closed')}>
                            <X size={18} aria-hidden />
                        </button>
                        {person(UNLOCKED.id, TALENT[0].avatarKey, 'pick')}
                        <p id="edemo-compose-title" className="edt-composer-title">
                            {COMPOSER_TITLE}
                        </p>
                        <span className="edt-composer-to">To {UNLOCKED.displayName}</span>
                    </div>
                    {compose === 'sent' ? (
                        <div className="edt-composer-body edt-composer-sent">
                            {clay('/illustrations/employer/after-reach-out.webp', 96, 'edt-sent-art')}
                            <span className="edt-sent-line" role="status">
                                <Check size={16} strokeWidth={3} aria-hidden /> {sentLine(UNLOCKED.firstName)}
                            </span>
                            <span className="edt-sent-keys">
                                <button type="button" className="edk-link" onClick={() => onGo('messages')}>
                                    {OPEN_MESSAGES}
                                </button>
                                <button type="button" className="edk-key" onClick={() => setCompose('closed')}>
                                    {CLOSE}
                                </button>
                            </span>
                        </div>
                    ) : (
                        <div className="edt-composer-body">
                            <label className="edk-field">
                                <span>{CHOOSE_POST_LABEL}</span>
                                <select className="edk-select edt-composer-select" data-tour="talent-post" value={post} onChange={(e) => setPost(e.target.value)}>
                                    <option value="" disabled>
                                        Choose a post
                                    </option>
                                    {POSTS.map((p) => (
                                        <option key={p.jobId} value={p.jobId}>
                                            {p.title}
                                        </option>
                                    ))}
                                </select>
                                <span className="edt-hint">{CHOOSE_POST_HINT}</span>
                            </label>
                            {notice && posting ? (
                                <span className="edt-allowance">
                                    <span className="edt-allowance-ring">
                                        {ring({ tone: 'mint', surface: 'paper', size: 'sm', figure: posting.left, segments: { count: posting.limit, on: posting.left } })}
                                        <span>
                                            <b>{MESSAGES_METER}</b>{' '}
                                            {messagesLeftLine(posting.left, posting.limit)}
                                        </span>
                                    </span>
                                    <span className="edt-allowance-notice">
                                        <Info size={16} aria-hidden />
                                        <span>
                                            <b>{notice.title}</b>{' '}
                                            {notice.text ?? ''}
                                        </span>
                                    </span>
                                </span>
                            ) : null}
                            <span className="edt-field">
                                <span className="edt-field-label">Subject</span>
                                <span className="edt-field-box">{THREAD.subject}</span>
                            </span>
                            <span className="edt-field">
                                <span className="edt-field-label">Message</span>
                                <span className="edt-field-box edt-field-area">{THREAD.message}</span>
                                <span className="edt-hint">{`${THREAD.message.length} of 2000 characters`}</span>
                            </span>
                            <span className="edt-composer-keys">
                                <button type="button" className="edk-key" data-variant="ghost" onClick={() => setCompose('closed')}>
                                    {CANCEL}
                                </button>
                                <button type="button" className="edk-key" data-tour="talent-send" disabled={state.kind !== 'cost'} onClick={send}>
                                    <Send size={16} aria-hidden /> {SEND_MESSAGE}
                                </button>
                            </span>
                        </div>
                    )}
                </div>
            </div>
        );

    return (
        <div className="ed-s ed-desk edt">
            <div className="edk-covered" inert={compose !== 'closed' || bulkAsk ? true : undefined}>
                {band({ art: '/illustrations/talent/talent-pool.webp', eyebrow: TALENT_POOL_EYEBROW, title: TALENT_POOL_TITLE, lede: TALENT_POOL_LEDE, children: postConsole })}
                <div className="edt-band-part">{search}</div>
                <div className="edk-paper edt-work">
                    <div className="edt-list">
                        <div className="edt-list-head">
                            <span className="edt-list-title">{RESULTS_HEADING}</span>
                            <span className="edt-list-tools">
                                {lockedShown.length > 0 ? (
                                    <button
                                        type="button"
                                        role="checkbox"
                                        className="eda-pick eda-all"
                                        aria-checked={allTicked}
                                        onClick={() => setTicked(allTicked ? NONE : lockedShown.slice(0, unlocksLeft).map((c) => c.id))}
                                    >
                                        <span className="eda-box" aria-hidden>
                                            {allTicked ? <Check size={13} strokeWidth={3} /> : null}
                                        </span>
                                        {selectAllLabel(Math.min(lockedShown.length, unlocksLeft))}
                                    </button>
                                ) : null}
                                <span className="edt-shown">{shownLine(shown.length)}</span>
                            </span>
                        </div>
                        <ul className="edt-rows" data-stagger="">
                            {shown.map(row)}
                        </ul>
                        {shown.length > PHONE_ROWS ? <p className="eda-rest">{`${shown.length - PHONE_ROWS} more ${shown.length - PHONE_ROWS === 1 ? 'candidate' : 'candidates'}`}</p> : null}
                    </div>
                    {active ? paneFor(active) : null}
                </div>
                {ticked.length > 0 ? (
                    <div className="eda-bulk edt-bulk">
                        <span className="edt-bulk-words">
                            <span className="eda-bulk-count">{selectedLine(ticked.length)}</span>
                            <span className="edt-bulk-line">{unlockManyLine(ticked.length, unlocksLeft, MAIN_POST_TITLE)}</span>
                        </span>
                        <button type="button" className="eda-bulk-clear" onClick={() => setTicked(NONE)}>
                            {CLEAR_SELECTION}
                        </button>
                        <button type="button" className="edk-key" data-variant="warm" onClick={() => setBulkAsk(true)}>
                            <LockOpen size={16} aria-hidden /> {unlockManyButton(ticked.length)}
                        </button>
                    </div>
                ) : null}
            </div>
            {bulkAsk ? (
                <div className="edk-layer">
                    <div className="edk-dialog" role="dialog" aria-labelledby="edemo-bulk-title">
                        {clay('/illustrations/talent/talent-unlock.webp', 76, 'edk-dialog-art')}
                        <p id="edemo-bulk-title" className="edk-dialog-title">
                            {unlockManyButton(ticked.length)}?
                        </p>
                        <p className="edk-dialog-text">
                            {unlockManyLine(ticked.length, unlocksLeft, MAIN_POST_TITLE)} {EACH_UNLOCK_REVEALS}
                        </p>
                        <div className="edk-dialog-keys">
                            <button type="button" className="edk-key" data-variant="secondary" onClick={() => setBulkAsk(false)}>
                                {CANCEL}
                            </button>
                            <button type="button" className="edk-key" onClick={() => unlock(ticked)}>
                                {unlockManyButton(ticked.length)}
                            </button>
                        </div>
                    </div>
                </div>
            ) : null}
            {composer}
        </div>
    );
}
