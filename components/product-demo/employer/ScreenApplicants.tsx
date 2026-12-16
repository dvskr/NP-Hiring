'use client';

/**
 * Applicants, as the applicants screen draws it today (components/employer/
 * ApplicantsTab.tsx and components/employer/applicants): the mint band with
 * "Hiring pipeline" and the page's title, the pipeline on it (All, then
 * Applied to Hired along one line, Rejected on its spur, each stop its count,
 * its word and the people in it, "Needs review" at Applied), the Job and Sort
 * by controls and Export CSV; then the list of applicants on a white sheet
 * beside the applicant's file.
 *
 * Every rule is the screen's own, run on the sample's records
 * (applicant-rows.ts): the sort (newest first), the pipeline's counts and
 * people, the New mark (unmoved, within three days), the match score's words
 * ("91% match (Strong)"), a decline by a screening question and its reason,
 * the line that says what to do next, and which statuses ask before they
 * move (Interview, Offered, Hired and Rejected open the confirmation, with the
 * email the candidate would get). Opening an applicant, their resume and a
 * message are free: nothing here spends the post's unlocks or messages.
 *
 * Edited down for the window: the band's lede (that opening and messaging are
 * free) is said by the tour's caption, and the file shows its head, its status
 * and its keys first. Brio thinks over the scores, takes notes on the file and
 * cheers when Jordan moves to Interview.
 */
import { useEffect, useState } from 'react';
import { Check, ChevronDown, CircleSlash, Download, FileText, Gauge, Mail, Sparkles, X } from 'lucide-react';
import {
    ALL_APPLICANTS,
    ALL_STOP,
    APPLICANTS_EYEBROW,
    APPLICANTS_TITLE,
    CANCEL,
    CHOOSE_STATUS,
    CLEAR_SELECTION,
    EXPORT_CSV,
    HOW_WE_SCORE,
    HOW_WE_SCORE_SUMMARY,
    KNOCKOUT_LABEL,
    MESSAGE,
    MOVE,
    MOVE_SELECTED_LABEL,
    NEW_MARK,
    NO_EMAIL_HINT,
    NOT_SCORED,
    RESUME_MARK,
    SELECT_ALL,
    VIEW_FULL_PROFILE,
    VIEW_RESUME,
    WAITING_ON_YOU,
    WHAT_WE_FOUND,
    appliedShortLine,
    bulkMovedText,
    confirmOneTitle,
    emailOneLabel,
    emailPreviewLead,
    emailSubjectFor,
    morePeople,
    movedText,
    nextMoveLine,
    selectedText,
    shownText,
    statusFieldLabel,
    statusWord,
} from '@/components/employer/applicants/copy';
import { EMPLOYER_STATUSES, arrangeApplicants, asksFirst, knockoutOf, scoreBand } from '@/components/employer/applicants/view';
import { countFigure, isNewApplicant, trackStops, type TrackStop } from '@/components/employer/applicants/desk';
import type { Applicant, ApplicantSort } from '@/components/employer/applicants/types';
import { experienceLine } from '@/components/employer/search/candidate-format';
import { PRACTICE, USAGE, type ApplicantStatus } from '@/components/product-demo/employer/sample';
import { POST_IDS, POST_TITLES, START_STATUSES, applicantRows } from '@/components/product-demo/employer/applicant-rows';
import { band, dialogLayer, person, tonedBy } from '@/components/product-demo/employer/desk';
import type { ScreenProps } from '@/components/product-demo/employer/types';
import { useTourRestart } from '@/components/product-demo/employer/use-tour-restart';

const DIALOG_TITLE = 'edemo-move-title';
/** The applicant the tour opens and moves on. */
const TOUR_ID = 'jordan';
/** A phone shows the rows the tour uses, then says how many more there are. */
const PHONE_ROWS = 3;
const restText = (n: number): string => `${n} more ${n === 1 ? 'applicant' : 'applicants'}`;

/** The Sort by choices, in the dock's order and words (ApplicantFilters.tsx). */
const SORTS: readonly { readonly value: ApplicantSort; readonly label: string }[] = [
    { value: 'newest', label: 'Newest first' },
    { value: 'oldest', label: 'Oldest first' },
    { value: 'score', label: 'Best match first' },
    { value: 'name', label: 'Name, A to Z' },
    { value: 'status', label: 'Status' },
];

const isStatus = (value: string): value is ApplicantStatus => (EMPLOYER_STATUSES as readonly string[]).includes(value);
const isSort = (value: string): value is ApplicantSort => SORTS.some((s) => s.value === value);
const firstNameOf = (row: Applicant): string | null => row.candidate.firstName;

interface Pending {
    readonly id: string;
    readonly status: ApplicantStatus;
}

/** The score in the screen's words: teal for a strong match, warm grey for the rest. */
function scoreChip(score: number | null, tour?: string) {
    const band = scoreBand(score);
    return (
        <span className="eda-chip" data-tone={band === 'Strong' ? 'strong' : 'plain'} data-tour={tour}>
            <Gauge size={13} aria-hidden /> {band && score !== null ? `${score}% match (${band})` : NOT_SCORED}
        </span>
    );
}

export function ScreenApplicants({ autoplay, onPose, onAnnounce, onUsage, onGo, onPath, today }: ScreenProps) {
    const [statuses, setStatuses] = useState<Readonly<Record<string, ApplicantStatus>>>(START_STATUSES);
    const [moved, setMoved] = useState<readonly string[]>([]);
    const [chosen, setChosen] = useState<string | null>(null);
    const [filter, setFilter] = useState<string>('all');
    const [jobId, setJobId] = useState<string>('all');
    const [sort, setSort] = useState<ApplicantSort>('newest');
    const [pending, setPending] = useState<Pending | null>(null);
    const [emailOn, setEmailOn] = useState(true);
    const [notes, setNotes] = useState<Readonly<Record<string, string>>>({});
    const [ticked, setTicked] = useState<readonly string[]>([]);
    const [howOpen, setHowOpen] = useState(false);
    // On a phone the file opens as a sheet over the list once a person is opened; wider, it is always beside the list.
    const [fileOpen, setFileOpen] = useState(false);

    useEffect(() => {
        onPose('think');
        onUsage(USAGE.start);
        onPath(null);
    }, [onPose, onUsage, onPath]);

    useTourRestart(autoplay, () => {
        setStatuses(START_STATUSES);
        setMoved([]);
        setChosen(null);
        setFilter('all');
        setJobId('all');
        setSort('newest');
        setPending(null);
        setEmailOn(true);
        setNotes({});
        setTicked([]);
        setHowOpen(false);
        setFileOpen(false);
        onPose('think');
        onUsage(USAGE.start);
        onPath(null);
    });

    const rows = applicantRows(today, statuses, moved);
    const view = { status: filter, jobId, sort };
    const order = arrangeApplicants(rows, view);
    const shown = order.map((id) => rows.find((row) => row.id === id)).filter((row): row is Applicant => row !== undefined);
    // The file always shows someone: the chosen applicant while on screen, else the first (desk.ts deskSelection).
    const activeId = chosen !== null && order.includes(chosen) ? chosen : (order[0] ?? null);
    const active = rows.find((row) => row.id === activeId) ?? null;
    const track = trackStops(rows, view);

    function open(id: string) {
        setChosen(id);
        setFileOpen(true);
        onPose('notes');
        const row = rows.find((r) => r.id === id);
        if (row) onAnnounce(`${row.candidate.name}, ${statusWord(row.status)}.`);
    }

    function apply(id: string, status: ApplicantStatus, emailed: boolean) {
        const row = rows.find((r) => r.id === id);
        setStatuses({ ...statuses, [id]: status });
        setMoved(moved.includes(id) ? moved : [...moved, id]);
        setPending(null);
        const words = movedText(status, emailed, row ? firstNameOf(row) : null);
        setNotes({ ...notes, [id]: words });
        onAnnounce(words);
        if (status === 'interview' || status === 'offered' || status === 'hired') onPose('cheer');
    }

    function choose(id: string, value: string) {
        if (!isStatus(value) || value === statuses[id]) return;
        if (asksFirst(value)) {
            setEmailOn(true);
            setPending({ id, status: value });
            return;
        }
        apply(id, value, false);
    }

    function tick(id: string) {
        setTicked(ticked.includes(id) ? ticked.filter((t) => t !== id) : [...ticked, id]);
    }

    function moveTicked(value: string) {
        if (!isStatus(value) || ticked.length === 0) return;
        const next = { ...statuses };
        for (const id of ticked) next[id] = value;
        setStatuses(next);
        setMoved([...new Set([...moved, ...ticked])]);
        onAnnounce(bulkMovedText(ticked.length, value, 0));
        setTicked([]);
    }

    const allTicked = shown.length > 0 && shown.every((r) => ticked.includes(r.id));

    const stop = (s: TrackStop, side: boolean) => {
        const pressed = filter === s.status;
        return (
            <button
                key={s.status}
                type="button"
                className="eda-stop"
                data-status={s.status}
                data-side={side ? '' : undefined}
                data-empty={s.count === 0 ? '' : undefined}
                data-tour={s.status === 'interview' ? 'applicant-stop' : undefined}
                aria-pressed={pressed}
                onClick={() => setFilter(pressed ? 'all' : s.status)}
            >
                <span className="eda-disc" aria-hidden>
                    {countFigure(s.count)}
                </span>
                <span className="eda-stop-word">
                    {statusWord(s.status)}
                    <span className="edk-sr">: {s.count}</span>
                </span>
                {s.status === 'applied' && s.count > 0 ? <span className="eda-waiting">{WAITING_ON_YOU}</span> : null}
                {s.people.length > 0 ? (
                    <span className="eda-stack" aria-hidden>
                        {s.people.map((p) => (
                            <span key={p.id}>{person(p.id, p.avatarKey ?? null, 'xs')}</span>
                        ))}
                        {s.more > 0 ? <span className="eda-more">{morePeople(s.more)}</span> : null}
                    </span>
                ) : null}
            </button>
        );
    };

    const pipeline = (
        <div className="eda-pipeline">
            <div className="eda-track" role="group" aria-label="Show applicants by status">
                <button type="button" className="eda-stop" data-status="all" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
                    <span className="eda-disc" aria-hidden>
                        {track.all}
                    </span>
                    <span className="eda-stop-word">
                        {ALL_STOP}
                        <span className="edk-sr">: {track.all}</span>
                    </span>
                </button>
                <span className="eda-route">
                    <span className="eda-line" aria-hidden />
                    {track.route.map((s) => stop(s, false))}
                </span>
                <span className="eda-spur">{track.side.map((s) => stop(s, true))}</span>
            </div>
            <div className="eda-dock">
                <label className="edk-field eda-job">
                    <span>Job</span>
                    <select className="edk-select" value={jobId} onChange={(e) => setJobId(e.target.value)}>
                        <option value="all">All jobs</option>
                        <option value={POST_IDS.main}>{POST_TITLES[POST_IDS.main]}</option>
                        <option value={POST_IDS.child}>{POST_TITLES[POST_IDS.child]}</option>
                    </select>
                </label>
                <label className="edk-field eda-sort">
                    <span>Sort by</span>
                    <select className="edk-select" value={sort} onChange={(e) => setSort(isSort(e.target.value) ? e.target.value : 'newest')}>
                        {SORTS.map((s) => (
                            <option key={s.value} value={s.value}>
                                {s.label}
                            </option>
                        ))}
                    </select>
                </label>
                <button type="button" className="edk-key" data-variant="ghost" onClick={() => onAnnounce('In the demo, nothing downloads.')}>
                    <Download size={16} aria-hidden /> {EXPORT_CSV}
                </button>
            </div>
        </div>
    );

    const row = (r: Applicant) => {
        const isActive = r.id === activeId;
        const knockout = knockoutOf(r);
        const isTicked = ticked.includes(r.id);
        const status = r.status as ApplicantStatus;
        return (
            <li key={r.id} className="eda-row" data-active={isActive ? '' : undefined} data-ticked={isTicked ? '' : undefined}>
                <button type="button" role="checkbox" className="eda-pick" aria-checked={isTicked} aria-label={`Select ${r.candidate.name}`} onClick={() => tick(r.id)}>
                    <span className="eda-box" aria-hidden>
                        {isTicked ? <Check size={13} strokeWidth={3} /> : null}
                    </span>
                </button>
                {person(r.candidate.id, r.candidate.avatarKey ?? null)}
                <span className="eda-main">
                    <button type="button" className="eda-open" data-tour={r.id === TOUR_ID ? 'applicant-open' : undefined} aria-pressed={isActive} onClick={() => open(r.id)}>
                        <span className="eda-name">
                            <b>{r.candidate.name}</b> <span>{experienceLine(r.candidate.yearsExperience)}</span>
                        </span>
                        <span className="eda-headline">{r.candidate.headline}</span>
                        <span className="eda-applied">{appliedShortLine(r.job.title, r.appliedAt)}</span>
                    </button>
                    <span className="eda-chips">
                        {isNewApplicant(r, today) ? (
                            <span className="eda-chip" data-tone="new">
                                <Sparkles size={13} aria-hidden /> {NEW_MARK}
                            </span>
                        ) : null}
                        {scoreChip(r.aiMatchScore, r.id === TOUR_ID ? 'applicant-match' : undefined)}
                        {knockout ? (
                            <span className="eda-chip" data-tone="declined">
                                <CircleSlash size={13} aria-hidden /> {KNOCKOUT_LABEL}
                            </span>
                        ) : null}
                        <span className="eda-chip" data-tone="resume">
                            <FileText size={13} aria-hidden /> {RESUME_MARK}
                        </span>
                    </span>
                    {knockout ? <span className="eda-reason">{knockout.reason}</span> : null}
                    {notes[r.id] ? (
                        <span className="eda-note" role="status">
                            <Check size={14} strokeWidth={3} aria-hidden /> {notes[r.id]}
                        </span>
                    ) : null}
                </span>
                <span className="eda-side">
                    {isActive ? (
                        <span className="eda-badge" data-status={status}>
                            {statusWord(status)}
                        </span>
                    ) : (
                        <>
                            <select className="eda-status" data-status={status} aria-label={`${statusFieldLabel()}: ${r.candidate.name}`} value={status} onChange={(e) => choose(r.id, e.target.value)}>
                                {EMPLOYER_STATUSES.map((s) => (
                                    <option key={s} value={s}>
                                        {statusWord(s)}
                                    </option>
                                ))}
                            </select>
                            <button type="button" className="edk-key edk-key-sm eda-message" data-variant="secondary" onClick={() => onGo('messages')}>
                                <Mail size={15} aria-hidden /> {MESSAGE}
                            </button>
                        </>
                    )}
                </span>
            </li>
        );
    };

    const file = active ? (
        <div className="eda-pane" data-open={fileOpen ? '' : undefined}>
            <div className={`eda-pane-head ${tonedBy(active.candidate.id).className}`} data-tone={tonedBy(active.candidate.id)['data-tone']}>
                <button type="button" className="eda-pane-close" aria-label={`Close ${active.candidate.name}`} onClick={() => setFileOpen(false)}>
                    <X size={18} aria-hidden />
                </button>
                {person(active.candidate.id, active.candidate.avatarKey ?? null, 'pick')}
                <span className="eda-pane-name">{active.candidate.name}</span>
                <span className="eda-pane-years">{experienceLine(active.candidate.yearsExperience)}</span>
                <span className="eda-pane-line">{active.candidate.headline}</span>
            </div>
            <div className="eda-pane-body">
                <div className="eda-statuscard" data-status={active.status}>
                    <label className="eda-statuscard-field">
                        <span>{statusFieldLabel()}</span>
                        <select className="eda-status" data-tour="applicant-status" data-status={active.status} value={active.status} onChange={(e) => choose(active.id, e.target.value)}>
                            {EMPLOYER_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                    {statusWord(s)}
                                </option>
                            ))}
                        </select>
                    </label>
                    <span className="eda-statuscard-line">{nextMoveLine(active.status, firstNameOf(active))}</span>
                </div>
                <button type="button" className="edk-key" data-block="" onClick={() => onGo('messages')}>
                    <Mail size={16} aria-hidden /> {MESSAGE}
                </button>
                <button
                    type="button"
                    className="edk-key"
                    data-variant="secondary"
                    data-block=""
                    onClick={() => onAnnounce(`Opening ${active.candidate.name}'s resume uses none of the post's unlocks.`)}
                >
                    <FileText size={16} aria-hidden /> {VIEW_RESUME}
                </button>
                <button type="button" className="edk-link eda-profile" onClick={() => onAnnounce('The full profile opens on its own page in the app.')}>
                    {VIEW_FULL_PROFILE}
                </button>
                <span className="eda-found">{WHAT_WE_FOUND}</span>
                <span className="eda-found-chip">{scoreChip(active.aiMatchScore)}</span>
                <span className="eda-insight">
                    <span className="eda-insight-col" data-tone="good">
                        <b>Strengths</b>
                        {active.aiMatchReasons.map((s) => (
                            <span key={s}>{s}</span>
                        ))}
                    </span>
                    <span className="eda-insight-col" data-tone="gap">
                        <b>Gaps</b>
                        {active.aiMissingItems.map((g) => (
                            <span key={g}>{g}</span>
                        ))}
                    </span>
                </span>
            </div>
        </div>
    ) : null;

    const target = pending ? (rows.find((r) => r.id === pending.id) ?? null) : null;
    const subject = target && pending ? emailSubjectFor(pending.status, target.job.title, PRACTICE.name) : null;

    return (
        <div className="ed-s ed-desk eda">
            <div className="edk-covered" inert={pending ? true : undefined}>
                {band({ art: '/illustrations/applicants/applicants-desk.webp', eyebrow: APPLICANTS_EYEBROW, title: APPLICANTS_TITLE, children: pipeline })}
                <div className="edk-paper eda-work">
                    <div className="eda-list">
                        <div className="eda-list-head">
                            <span className="eda-list-title">
                                <b>{filter === 'all' ? ALL_APPLICANTS : statusWord(filter)}</b> <span>{shownText(shown.length)}</span>
                            </span>
                            <span className="eda-list-tools">
                                <button type="button" role="checkbox" className="eda-pick eda-all" aria-checked={allTicked} onClick={() => setTicked(allTicked ? [] : shown.map((r) => r.id))}>
                                    <span className="eda-box" aria-hidden>
                                        {allTicked ? <Check size={13} strokeWidth={3} /> : null}
                                    </span>
                                    {SELECT_ALL}
                                </button>
                                <button type="button" className="eda-how" aria-expanded={howOpen} onClick={() => setHowOpen(!howOpen)}>
                                    {HOW_WE_SCORE_SUMMARY} <ChevronDown size={15} aria-hidden />
                                </button>
                            </span>
                            {howOpen ? <span className="eda-how-text">{HOW_WE_SCORE}</span> : null}
                        </div>
                        <ul className="eda-rows" data-stagger="">
                            {shown.map(row)}
                        </ul>
                        {shown.length > PHONE_ROWS ? <p className="eda-rest">{restText(shown.length - PHONE_ROWS)}</p> : null}
                    </div>
                    {file}
                </div>
                {ticked.length > 0 ? (
                    <div className="eda-bulk">
                        <span className="eda-bulk-count">{selectedText(ticked.length)}</span>
                        <label className="eda-bulk-field">
                            <span className="edk-sr">{MOVE_SELECTED_LABEL}</span>
                            <select className="edk-select" value="" onChange={(e) => moveTicked(e.target.value)}>
                                <option value="" disabled>
                                    {CHOOSE_STATUS}
                                </option>
                                {EMPLOYER_STATUSES.map((s) => (
                                    <option key={s} value={s}>
                                        {statusWord(s)}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <button type="button" className="eda-bulk-clear" onClick={() => setTicked([])}>
                            {CLEAR_SELECTION}
                        </button>
                    </div>
                ) : null}
            </div>
            {pending && target
                ? dialogLayer({
                      labelId: DIALOG_TITLE,
                      art: '/illustrations/employer/after-review.webp',
                      title: confirmOneTitle(target.candidate.name, pending.status),
                      children: (
                          <span className="eda-email">
                              <button type="button" role="checkbox" className="eda-pick eda-email-check" aria-checked={emailOn} onClick={() => setEmailOn(!emailOn)}>
                                  <span className="eda-box" aria-hidden>
                                      {emailOn ? <Check size={13} strokeWidth={3} /> : null}
                                  </span>
                                  {emailOneLabel(firstNameOf(target))}
                              </button>
                              <span className="eda-email-hint">
                                  {emailOn && subject ? (
                                      <>
                                          {emailPreviewLead(firstNameOf(target))} <b>{subject}</b>
                                      </>
                                  ) : (
                                      NO_EMAIL_HINT
                                  )}
                              </span>
                          </span>
                      ),
                      actions: (
                          <>
                              <button type="button" className="edk-key" data-variant="secondary" onClick={() => setPending(null)}>
                                  {CANCEL}
                              </button>
                              <button type="button" className="edk-key" data-tour="applicant-move" onClick={() => apply(pending.id, pending.status, emailOn && subject !== null)}>
                                  {MOVE}
                              </button>
                          </>
                      ),
                  })
                : null}
        </div>
    );
}
