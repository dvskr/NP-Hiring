'use client';
import { employerPricing } from '@/lib/employer/pricing-bridge';

/**
 * Post a job, as the post form runs it today (app/post-job, components/
 * post-job): the saved status and the step bar on the paper, then the step's
 * white sheet under its own tinted head (its clay picture, title, line and the
 * "needed unless optional" note) with the step's sections, and the tray with
 * Back and Continue (here at the top, beside the step bar, so the tour's presses
 * stay above a laptop's fold). The role (apricot), Pay and applying (mint),
 * Description (lilac); then checkout on the mint band ("Confirm and pay": the
 * post's facts on its own sheet, the ticket with the first post's price, Pay);
 * then, once paid, the post's checklist ("Your post is live.", the post as
 * candidates see it, the three things to do next).
 *
 * The form's choices and words are its own (posting-flow.ts, which repeats the
 * words a demo may not import). The pay step's screening questions decline no
 * one until the employer turns a decline on; the tour turns it on for the DEA
 * question, and the form says what then happens to an applicant. The
 * description starts from the app's own template, filled with the practice and
 * the pay: the real key opens the template picker, and the demo fills the
 * app's telehealth adult template, the one that matches this role. Every
 * price is config.ts's; nothing is charged.
 *
 * Edited down for the window: each step's sections stand in two columns where
 * the window is wide, so the controls the tour presses stay above the fold.
 * Brio takes notes while the form fills, cheers when the template lands,
 * holds up the card at checkout and cheers again when the post is live.
 */
import { useEffect, useState, type ReactNode } from 'react';
import {
    BriefcaseBusiness,
    Calendar,
    CalendarCheck,
    CalendarDays,
    CalendarRange,
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Clock,
    Clock3,
    Copy,
    ExternalLink,
    FileSignature,
    FileText,
    Lock,
    Mail,
    PenLine,
    Plus,
    Sparkles,
    Star,
    Trash2,
    Upload,
    X,
    Zap,
} from 'lucide-react';
import { config } from '@/lib/config';
import { BENEFIT_OPTIONS, NO_BENEFITS_LABEL, SCHEDULE_CHIPS, appendSchedulePiece } from '@/lib/posting-options';
import { EXPERIENCE_BUCKETS } from '@/lib/experience-label';
import { descriptionCount } from '@/lib/post-job/description-count';
import { licenseStatesText } from '@/lib/post-job/state-list';
import { answerTypeLabel, knockoutConsequence, MAX_SCREENING_QUESTIONS } from '@/components/screening-presets';
import {
    checklistEyebrow,
    daysLeftText,
    easyApplyName,
    livePageHeading,
    livePageLede,
    nextStepsHeading,
    pageActionLabels,
    payText,
    progressText,
    shareButtonLabels,
} from '@/lib/employer/post-checklist/copy';
import { formatDay } from '@/lib/employer/post-checklist/copy-format';
import { buildChecklist } from '@/lib/employer/post-checklist/build';
import type { ChecklistFlags } from '@/lib/employer/post-checklist/types';
import { liveCopy } from '@/components/employer/checklist/live-page-copy';
import { GAIN_WORD, ROW_ART, STAGE_ART, gainOf } from '@/components/employer/checklist/station-art';
import { PRACTICE, USAGE } from '@/components/product-demo/employer/sample';
import {
    APPLY_CHOICES,
    CLOSE_CHOICES,
    DEMO_TEMPLATE_IDS,
    EMPLOYMENT_CHOICES,
    FIELD_HINTS,
    FORM_WORDS,
    PAY_PERIOD_CHOICES,
    POSTING_JOB_TYPES,
    POSTING_STEPS,
    SAMPLE_POST,
    START_CHOICES,
    WORK_MODE_CHOICES,
    filledTemplate,
    sampleLiveFacts,
    templateBlocks,
    type EmploymentChoice,
    type JobTypeChoice,
    type PayPeriodChoice,
    type WorkModeChoice,
} from '@/components/product-demo/employer/posting-flow';
import { band, clay, ring, stamp, statePill } from '@/components/product-demo/employer/desk';
import { useTourRestart } from '@/components/product-demo/employer/use-tour-restart';
import type { ScreenProps } from '@/components/product-demo/employer/types';

const STEP_LABELS = POSTING_STEPS.map((s) => s.label);
const CHECKOUT = 3;
const LIVE = 4;
const DAY_MS = 24 * 60 * 60 * 1000;
/** The editor shows the template's opening; the rest is there in the app. */
const EDITOR_BLOCKS = 8;
/** The answer a Yes or No question declines on once the employer turns a decline on. */
const DECLINE_ANSWER = 'No';
const NO_DECLINES: Readonly<Record<string, boolean>> = Object.fromEntries(SAMPLE_POST.screening.map((q) => [q.id, false]));
const TONES = ['apricot', 'mint', 'lilac'] as const;
const ARTS = [FORM_WORDS.stepArt.role, FORM_WORDS.stepArt.pay, FORM_WORDS.stepArt.description];
const TITLES = [STEP_LABELS[0], STEP_LABELS[1], FORM_WORDS.experienceHead];
const JOB_GLYPHS = [<BriefcaseBusiness key="ft" size={18} />, <Clock3 key="pt" size={18} />, <FileSignature key="c" size={18} />, <CalendarDays key="pd" size={18} />];
const PERIOD_GLYPHS = [<Clock key="h" size={18} />, <CalendarRange key="w" size={18} />, <Calendar key="m" size={18} />, <CalendarCheck key="a" size={18} />];
const STARTER_GLYPHS = { template: <FileText size={19} aria-hidden />, ai: <Sparkles size={19} aria-hidden />, own: <PenLine size={19} aria-hidden /> } as const;

/** Every visitor's flags: candidate invitations and the AI talent search are off (lib/ai/feature-flags). */
const CHECKLIST_FLAGS: ChecklistFlags = { talentInvites: false, aiTalentSearch: false };
/** PostChecklistView.tsx ROUTE_LEDE, the line under the next steps' heading (held inside that component). */
const ROUTE_LEDE = 'Each step is checked off here once it is done.';

const dollars = (amount: number): string => `$${Math.round(amount).toLocaleString('en-US')}`;

/** A choice key the form presses: a teal check before the chosen one's label. */
function choiceKey(label: string, chosen: boolean, onPick: () => void, glyph?: ReactNode) {
    return (
        <button key={label} type="button" className="edp-choice" data-glyph={glyph ? '' : undefined} aria-pressed={chosen} onClick={onPick}>
            {glyph ? <span className="edp-choice-coin" aria-hidden>{glyph}</span> : chosen ? <Check size={15} strokeWidth={3} aria-hidden /> : null}
            {label}
        </button>
    );
}

export function ScreenPost({ autoplay, onPose, onAnnounce, onUsage, onGo, onPath, samplePay, today }: ScreenProps) {
    const [step, setStep] = useState(0);
    const [workMode, setWorkMode] = useState<WorkModeChoice>(SAMPLE_POST.workMode);
    const [jobType, setJobType] = useState<JobTypeChoice>(SAMPLE_POST.jobType);
    const [employment, setEmployment] = useState<EmploymentChoice>(SAMPLE_POST.employment);
    const [schedule, setSchedule] = useState<string>(SAMPLE_POST.schedule);
    const [period, setPeriod] = useState<PayPeriodChoice>(SAMPLE_POST.payPeriod);
    const [benefits, setBenefits] = useState<readonly string[]>(SAMPLE_POST.benefits);
    const [easyApply, setEasyApply] = useState(true);
    const [declines, setDeclines] = useState<Readonly<Record<string, boolean>>>(NO_DECLINES);
    const [experience, setExperience] = useState<string>(SAMPLE_POST.experience);
    const [templated, setTemplated] = useState(false);
    const [includesOpen, setIncludesOpen] = useState(false);

    useEffect(() => {
        onPose('notes');
        onUsage(USAGE.start);
        onPath(null);
    }, [onPose, onUsage, onPath]);

    useTourRestart(autoplay, () => {
        setStep(0);
        setWorkMode(SAMPLE_POST.workMode);
        setJobType(SAMPLE_POST.jobType);
        setEmployment(SAMPLE_POST.employment);
        setSchedule(SAMPLE_POST.schedule);
        setPeriod(SAMPLE_POST.payPeriod);
        setBenefits(SAMPLE_POST.benefits);
        setEasyApply(true);
        setDeclines(NO_DECLINES);
        setExperience(SAMPLE_POST.experience);
        setTemplated(false);
        setIncludesOpen(false);
        onPose('notes');
        onUsage(USAGE.start);
        onPath(null);
    });

    function go(next: number) {
        setStep(next);
        if (next === CHECKOUT) {
            onPose('card');
            onPath('/post-job/checkout');
        } else onPath(null);
        onAnnounce(next < CHECKOUT ? `Step ${next + 1} of ${POSTING_STEPS.length}: ${STEP_LABELS[next]}.` : FORM_WORDS.checkoutTitle);
    }

    function publish() {
        setStep(LIVE);
        onPose('cheer');
        onPath('/success');
        onAnnounce(`${livePageHeading()} This is a sample practice, so nothing was charged.`);
    }

    function toggleDecline(id: string) {
        const on = !declines[id];
        setDeclines({ ...declines, [id]: on });
        onAnnounce(on ? knockoutConsequence(DECLINE_ANSWER) : 'This question no longer declines anyone.');
    }

    function fillTemplate() {
        setTemplated(true);
        onPose('cheer');
        onAnnounce('The telehealth template is filled in with your practice and pay.');
    }

    const remote = workMode === WORK_MODE_CHOICES[0];
    const html = templated ? filledTemplate(DEMO_TEMPLATE_IDS[0], samplePay) : '';
    const blocks = templateBlocks(html);
    const endsOn = new Date(today.getTime() + config.durationDays * DAY_MS);

    const stepBar = (current: number) => (
        <ol className="edp-steps" aria-label="Posting steps">
            {STEP_LABELS.map((label, i) => (
                <li key={label} className="edp-step" data-state={i < current ? 'done' : i === current ? 'now' : 'next'} aria-current={i === current ? 'step' : undefined}>
                    <span className="edp-coin" aria-hidden>
                        {i < current ? <Check size={14} strokeWidth={3} /> : i + 1}
                    </span>
                    <span className="edp-step-name">{label}</span>
                </li>
            ))}
        </ol>
    );

    const section = (title: string | null, children: ReactNode, className?: string) => (
        <div className={className ? `edp-section ${className}` : 'edp-section'}>
            {title ? <p className="edp-section-title">{title}</p> : null}
            {children}
        </div>
    );

    const field = (label: string, children: ReactNode, hint?: string) => (
        <div className="edp-field">
            <span className="edp-label">{label}</span>
            {hint ? <span className="edp-hint">{hint}</span> : null}
            {children}
        </div>
    );

    const roleStep = (
        <>
            <div className="edp-cols">
                {section(
                    null,
                    <>
                        {field(
                            'Work mode',
                            <span className="edp-tiles" role="group" aria-label="Work mode">
                                {WORK_MODE_CHOICES.map((mode, i) => (
                                    <button key={mode} type="button" className="edp-tile" aria-pressed={workMode === mode} onClick={() => setWorkMode(mode)}>
                                        {clay(FORM_WORDS.modeArt[i], 52, 'edp-tile-art')}
                                        {mode}
                                    </button>
                                ))}
                            </span>,
                        )}
                        {remote
                            ? field(
                                  'License states',
                                  <>
                                      <span className="edp-chips">
                                          {SAMPLE_POST.licenseStates.map((state) => (
                                              <span key={state} className="edp-state">
                                                  {state} <X size={13} aria-hidden />
                                              </span>
                                          ))}
                                      </span>
                                      <span className="edp-check">
                                          <span className="edp-box" aria-hidden />
                                          {FIELD_HINTS.mustReside}
                                      </span>
                                  </>,
                                  FIELD_HINTS.licenseStates,
                              )
                            : field('City and state', <span className="edp-input">{`${PRACTICE.city}, ${PRACTICE.state}`}</span>)}
                        {field('Job title', <span className="edp-input">{SAMPLE_POST.title}</span>, FIELD_HINTS.title)}
                    </>,
                )}
                {section(
                    null,
                    <>
                        {field(
                            'Job type',
                            <span className="edp-keys edp-keys-4" role="group" aria-label="Job type">
                                {POSTING_JOB_TYPES.map((type, i) => choiceKey(type, jobType === type, () => setJobType(type), JOB_GLYPHS[i]))}
                            </span>,
                        )}
                        {field(
                            FIELD_HINTS.employment,
                            <span className="edp-keys" role="group" aria-label={FIELD_HINTS.employment}>
                                {EMPLOYMENT_CHOICES.map((choice) => choiceKey(choice, employment === choice, () => setEmployment(choice)))}
                            </span>,
                        )}
                        {field(
                            'Schedule',
                            <>
                                <span className="edp-input">{schedule}</span>
                                <span className="edp-chips edp-wide" role="group" aria-label="Add to the schedule">
                                    {SCHEDULE_CHIPS.map((chip) => (
                                        <button key={chip} type="button" className="edp-add" onClick={() => setSchedule(appendSchedulePiece(schedule, chip))}>
                                            <Plus size={13} aria-hidden /> {chip}
                                        </button>
                                    ))}
                                </span>
                            </>,
                            FIELD_HINTS.schedule,
                        )}
                    </>,
                )}
            </div>
            {section(
                FORM_WORDS.companyHead,
                <>
                    <p className="edp-section-line">{FORM_WORDS.companyLine}</p>
                    <div className="edp-cols edp-cols-even">
                        {field('Company name', <span className="edp-input">{PRACTICE.name}</span>)}
                        {field('Contact email', <span className="edp-input">{PRACTICE.email}</span>, FIELD_HINTS.contactEmail)}
                    </div>
                    {field(
                        `${FORM_WORDS.logoLabel} (optional)`,
                        <span className="edp-logo">
                            {clay('/illustrations/employer/company-profile.webp', 40, 'edp-logo-tile')}
                            <button type="button" className="edk-key edk-key-sm" data-variant="secondary" onClick={() => onAnnounce('In the demo, nothing is uploaded.')}>
                                <Upload size={15} aria-hidden /> {FORM_WORDS.uploadLogo}
                            </button>
                            <span className="edp-hint">{FORM_WORDS.logoHint}</span>
                        </span>,
                    )}
                </>,
                'edp-wide',
            )}
        </>
    );

    const payStep = (
        <div className="edp-cols">
            <div className="edp-col">
                {section(
                    'Pay',
                    <>
                        <span className="edp-hint">{FIELD_HINTS.pay}</span>
                        <span className="edp-keys edp-keys-4" role="group" aria-label="Pay period">
                            {PAY_PERIOD_CHOICES.map((p, i) => choiceKey(p, period === p, () => setPeriod(p), PERIOD_GLYPHS[i]))}
                        </span>
                        <span className="edp-check">
                            <span className="edp-box" aria-hidden />
                            {FIELD_HINTS.payOneFigure}
                        </span>
                        <span className="edp-cols edp-cols-even">
                            {field('Lowest', <span className="edp-input edp-money">{samplePay ? dollars(samplePay.min).slice(1) : ''}</span>)}
                            {field('Highest', <span className="edp-input edp-money">{samplePay ? dollars(samplePay.max).slice(1) : ''}</span>)}
                        </span>
                    </>,
                )}
                {section(
                    'How should candidates apply?',
                    <span className="edp-options">
                        {APPLY_CHOICES.map((choice) => {
                            const chosen = choice.id === 'platform' ? easyApply : !easyApply;
                            return (
                                <button key={choice.id} type="button" className="edp-option" aria-pressed={chosen} onClick={() => setEasyApply(choice.id === 'platform')}>
                                    <span className="edp-radio" aria-hidden />
                                    <span>
                                        <b>
                                            {choice.id === 'platform' ? <Zap size={14} aria-hidden /> : <ExternalLink size={14} aria-hidden />} {choice.title}
                                        </b>
                                        <span className="edp-option-detail">{choice.detail}</span>
                                    </span>
                                </button>
                            );
                        })}
                    </span>,
                    'edp-wide',
                )}
            </div>
            <div className="edp-col">
                {easyApply
                    ? section(
                          null,
                          <>
                              <span className="edp-screen-head">
                                  <span className="edp-section-title">
                                      {FORM_WORDS.screeningHead} <span className="edp-optional">(optional)</span>
                                  </span>
                                  <span className="edp-count">{`${SAMPLE_POST.screening.length} of ${MAX_SCREENING_QUESTIONS}`}</span>
                              </span>
                              <span className="edp-hint edp-centre">{FORM_WORDS.screeningHint}</span>
                              <ol className="edp-questions">
                                  {SAMPLE_POST.screening.map((q, i) => {
                                      const on = declines[q.id];
                                      return (
                                          <li key={q.id} className="edp-question">
                                              <span className="edp-question-text">
                                                  {i + 1}. {q.text}
                                              </span>
                                              <span className="edp-question-type">Answer: {answerTypeLabel('boolean')}</span>
                                              <span className="edp-switches">
                                                  <span className="edp-switch" data-on="">
                                                      <span className="edp-switch-track" aria-hidden>
                                                          <span />
                                                      </span>
                                                      {FORM_WORDS.required}
                                                  </span>
                                                  <button type="button" role="switch" className="edp-switch" data-tour="post-decline" aria-checked={on} data-on={on ? '' : undefined} onClick={() => toggleDecline(q.id)}>
                                                      <span className="edp-switch-track" aria-hidden>
                                                          <span />
                                                      </span>
                                                      {FORM_WORDS.declineSwitch}
                                                  </button>
                                              </span>
                                              {on ? (
                                                  <span className="edp-decline">
                                                      <span className="edp-decline-answer">
                                                          {FORM_WORDS.declineAnswer}: <b>{DECLINE_ANSWER}</b>
                                                      </span>
                                                      <span className="edp-consequence">{knockoutConsequence(DECLINE_ANSWER)}</span>
                                                  </span>
                                              ) : null}
                                          </li>
                                      );
                                  })}
                              </ol>
                              <button type="button" className="edk-key edk-key-sm edp-suggest" data-variant="ghost" onClick={() => onAnnounce('The suggested questions open here in the app.')}>
                                  <Plus size={15} aria-hidden /> {FORM_WORDS.suggested}
                              </button>
                          </>,
                      )
                    : null}
                {section(
                    'Benefits',
                    <>
                        <span className="edp-hint">{FIELD_HINTS.benefits}</span>
                        <span className="edp-keys edp-keys-3" role="group" aria-label="Benefits">
                            {BENEFIT_OPTIONS.map((benefit) =>
                                choiceKey(benefit, benefits.includes(benefit), () => setBenefits(benefits.includes(benefit) ? benefits.filter((b) => b !== benefit) : [...benefits, benefit])),
                            )}
                        </span>
                        <button type="button" className="edp-choice edp-none" aria-pressed={benefits.length === 0} onClick={() => setBenefits([])}>
                            {NO_BENEFITS_LABEL}
                        </button>
                    </>,
                    'edp-wide',
                )}
                {section(
                    null,
                    <span className="edp-cols edp-cols-even">
                        {field(`${FORM_WORDS.closesLabel} (optional)`, <span className="edp-keys">{CLOSE_CHOICES.map((c, i) => choiceKey(c, i === 0, () => undefined))}</span>)}
                        {field(`${FORM_WORDS.startLabel} (optional)`, <span className="edp-keys">{START_CHOICES.map((c) => choiceKey(c, false, () => undefined))}</span>)}
                    </span>,
                    'edp-wide',
                )}
            </div>
        </div>
    );

    const descriptionStep = (
        <div className="edp-cols">
            <div className="edp-col">
                {section(
                    null,
                    <>
                        {field(
                            'Experience required',
                            <span className="edp-keys edp-keys-3" role="group" aria-label="Experience required">
                                {EXPERIENCE_BUCKETS.map((b) => choiceKey(b.label, experience === b.label, () => setExperience(b.label)))}
                            </span>,
                        )}
                        <div className="edp-wide edp-group">
                        {field(
                            'Clinical setting',
                            <span className="edp-input edp-select">
                                {SAMPLE_POST.setting} <ChevronDown size={16} aria-hidden />
                            </span>,
                            'Choose the main one.',
                        )}
                        {field(
                            'Patient population',
                            <span className="edp-input edp-select">
                                {SAMPLE_POST.population} <ChevronDown size={16} aria-hidden />
                            </span>,
                            'Choose the main one.',
                        )}
                        </div>
                    </>,
                )}
            </div>
            <div className="edp-col edp-desc">
                <div className="edp-subhead">
                    <p className="edp-subhead-title">{FORM_WORDS.descriptionHead}</p>
                    <p className="edp-subhead-line">{FORM_WORDS.descriptionLine}</p>
                </div>
                {templated ? (
                    <>
                        <span className="edp-tools" role="group" aria-label="Description tools">
                            <button type="button" className="edk-key edk-key-sm" data-variant="secondary" onClick={fillTemplate}>
                                {FORM_WORDS.useTemplate}
                            </button>
                            <button type="button" className="edk-key edk-key-sm" data-variant="secondary" onClick={() => onAnnounce('The AI writer opens here in the app.')}>
                                {FORM_WORDS.writeWithAi}
                            </button>
                            <button type="button" className="edk-key edk-key-sm" data-variant="ghost" onClick={() => setTemplated(false)}>
                                {FORM_WORDS.undoTemplate}
                            </button>
                        </span>
                        <span className="edp-label">{FORM_WORDS.editorLabel}</span>
                        <span className="edp-hint">{FORM_WORDS.editorHint}</span>
                        <div className="edp-editor">
                            <span className="edp-editor-bar" aria-hidden>
                                Normal <ChevronDown size={13} /> <b>B</b> <i>I</i> <u>U</u>
                            </span>
                            <div className="edp-editor-body">
                                {blocks.slice(0, EDITOR_BLOCKS).map((block, i) => (
                                    <p key={i} className="edp-doc" data-kind={block.kind}>
                                        {block.text}
                                    </p>
                                ))}
                            </div>
                        </div>
                        <span className="edp-hint">{descriptionCount(html).text}</span>
                    </>
                ) : (
                    <span className="edp-starters">
                        {FORM_WORDS.starters.map((s) => (
                            <span key={s.id} className="edp-starter">
                                <span className="edp-starter-coin">{STARTER_GLYPHS[s.id as keyof typeof STARTER_GLYPHS]}</span>
                                <span className="edp-starter-words">
                                    <b>{s.title}</b>
                                    {s.text}
                                </span>
                                <button
                                    type="button"
                                    className="edk-key edk-key-sm"
                                    data-variant={s.id === 'template' ? undefined : 'secondary'}
                                    data-tour={s.id === 'template' ? 'post-template' : undefined}
                                    onClick={s.id === 'template' ? fillTemplate : () => onAnnounce(s.id === 'ai' ? 'The AI writer opens here in the app.' : 'The editor opens here in the app.')}
                                >
                                    {s.key}
                                </button>
                            </span>
                        ))}
                    </span>
                )}
            </div>
        </div>
    );

    if (step === CHECKOUT) {
        const facts = [
            { label: FORM_WORDS.facts.licenseStates, value: licenseStatesText(SAMPLE_POST.licenseCodes) },
            { label: FORM_WORDS.facts.workMode, value: remote ? 'Remote' : workMode },
            { label: FORM_WORDS.facts.jobType, value: `${jobType}, ${employment}` },
            { label: FORM_WORDS.facts.pay, value: samplePay ? payText(samplePay.min, samplePay.max, 'annual') : payText(null, null, 'annual') },
            { label: FORM_WORDS.facts.schedule, value: schedule },
            { label: FORM_WORDS.facts.contactEmail, value: PRACTICE.email },
        ];
        return (
            <div className="ed-s ed-desk ed-post edp" data-stage="checkout">
                <div className="ed-post-body">
                    {band({ art: '/illustrations/employer/billing-card.webp', title: FORM_WORDS.checkoutTitle, lede: POSTING_STEPS[3].intro, children: stepBar(CHECKOUT), className: 'edp-band' })}
                    <div className="edp-order">
                        <div className="edp-yourpost">
                            <p className="edp-eyebrow">{FORM_WORDS.yourPost}</p>
                            <p className="edp-order-title">{SAMPLE_POST.title}</p>
                            <p className="edp-order-company">{PRACTICE.name}</p>
                            <dl className="edp-facts">
                                {facts.map((f) => (
                                    <div key={f.label}>
                                        <dt>{f.label}</dt>
                                        <dd>{f.value}</dd>
                                    </div>
                                ))}
                            </dl>
                            <span className="edp-apply-row">
                                <span className="edp-eyebrow">{FORM_WORDS.howTheyApply}</span>
                                <span>{easyApply ? easyApplyName() : APPLY_CHOICES[1].title}</span>
                                <button type="button" className="edk-link" onClick={() => go(1)}>
                                    {FORM_WORDS.change}
                                </button>
                            </span>
                            <button type="button" className="edp-includes" aria-expanded={includesOpen} onClick={() => setIncludesOpen(!includesOpen)}>
                                What your post includes <ChevronDown size={16} aria-hidden />
                            </button>
                        </div>
                        <div className="edp-pay">
                            <div className="edp-ticket">
                                <span className="edp-ticket-body">
                                    <span className="edp-ticket-eyebrow">{FORM_WORDS.ticketEyebrow}</span>
                                    <span className="edp-ticket-price">
                                        <small>$</small>
                                        {employerPricing.firstPostPrice}
                                    </span>
                                    <span className="edp-ticket-was">
                                        <s>${config.postingPrice}</s> {FORM_WORDS.oneTime}
                                    </span>
                                </span>
                                <span className="edp-ticket-stub">
                                    {clay('/illustrations/employer/icon-days-live.webp', 44, 'edp-stub-art')}
                                    <span className="edp-stub-word">{FORM_WORDS.liveFor}</span>
                                    <span className="edp-stub-days">{config.durationDays}</span>
                                    <span className="edp-stub-unit">{FORM_WORDS.days}</span>
                                </span>
                            </div>
                            <p className="edp-price-line">{FORM_WORDS.priceSentence}</p>
                            <button type="button" className="edk-key edp-paykey" data-block="" data-tour="post-pay" onClick={publish}>
                                <Lock size={15} aria-hidden /> {FORM_WORDS.payKey}
                            </button>
                            <p className="edp-terms">
                                {FORM_WORDS.termsLead}
                                <span className="edp-terms-link">{FORM_WORDS.termsLink}</span>
                                {FORM_WORDS.termsTail} {FORM_WORDS.stripeLine}
                            </p>
                            <button type="button" className="edk-key edk-key-sm" data-variant="ghost" onClick={() => go(2)}>
                                <ChevronLeft size={16} aria-hidden /> {FORM_WORDS.editPost}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (step === LIVE) {
        const knockouts = SAMPLE_POST.screening.filter((q) => declines[q.id]).length;
        const checklist = buildChecklist(sampleLiveFacts({ today, endsOn, pay: samplePay, easyApply, knockouts }), CHECKLIST_FLAGS, today);
        const { done, total } = checklist.progress;
        return (
            <div className="ed-s ed-desk ed-post edp" data-stage="live">
                <div className="ed-post-body">
                    {band({
                        art: STAGE_ART,
                        eyebrow: checklistEyebrow(),
                        title: livePageHeading(),
                        display: true,
                        lede: livePageLede(SAMPLE_POST.title, endsOn),
                        className: 'edp-band',
                        children: (
                            <div className="edp-live-card">
                                <p className="edp-preview-label">{liveCopy.previewLabel()}</p>
                                <div className="edp-jobcard">
                                    <span className="edp-jobcard-top">
                                        <span className="edp-initial" aria-hidden>
                                            {PRACTICE.initials}
                                        </span>
                                        <span className="edp-jobcard-words">
                                            <b>{SAMPLE_POST.title}</b>
                                            <span>{`${PRACTICE.name}, Remote`}</span>
                                        </span>
                                    </span>
                                    <span className="edp-jobcard-chips">
                                        <span className="edp-featured">
                                            <Star size={13} aria-hidden /> {liveCopy.featuredMark()}
                                        </span>
                                        {samplePay ? <span>{payText(samplePay.min, samplePay.max, 'annual')}</span> : null}
                                        <span>{SAMPLE_POST.jobType}</span>
                                        <span>Remote</span>
                                    </span>
                                    <span className="edp-jobcard-foot">
                                        {statePill('live')}
                                        <span>{liveCopy.liveUntil(formatDay(endsOn))}</span>
                                        <span>{daysLeftText(config.durationDays)}</span>
                                        <button type="button" className="edk-key edk-key-sm" data-variant="secondary" onClick={() => onAnnounce('In the demo, the post does not open.')}>
                                            {pageActionLabels().viewPost}
                                        </button>
                                    </span>
                                </div>
                            </div>
                        ),
                    })}
                    <div className="edk-paper">
                        <div className="edk-sheet edp-route">
                            {total > 0 ? (
                                <span
                                    className="edp-ring"
                                    role="progressbar"
                                    aria-label={checklistEyebrow()}
                                    aria-valuemin={0}
                                    aria-valuemax={total}
                                    aria-valuenow={done}
                                    aria-valuetext={progressText(done, total)}
                                >
                                    {ring({
                                        tone: 'mint',
                                        surface: 'paper',
                                        size: 'steps',
                                        segments: { count: total, on: done },
                                        figure: (
                                            <>
                                                <span className="edk-ring-steps-done">{done}</span>
                                                <span className="edk-ring-steps-of">{`of ${total} done`}</span>
                                            </>
                                        ),
                                    })}
                                </span>
                            ) : null}
                            <p className="edk-sheet-title">{nextStepsHeading(checklist.nextSteps.length)}</p>
                            <p className="edk-sheet-lede">{ROUTE_LEDE}</p>
                            <ol className="edp-stops">
                                {checklist.nextSteps.map((row, i) => {
                                    const gain = gainOf(row, checklist.allowance);
                                    return (
                                    <li key={row.id} className="edp-stop" data-lead={i === 0 ? '' : undefined}>
                                        <span className="edp-stop-num" aria-hidden>
                                            {i + 1}
                                        </span>
                                        {clay(ROW_ART[row.id], 60, 'edp-stop-coin')}
                                        <span className="edp-stop-words">
                                            {!row.counted && row.group !== 'respond' ? stamp('optional', liveCopy.optionalTag()) : null}
                                            <b>{row.title}</b>
                                            <span>{row.detail}</span>
                                            {gain ? (
                                                <span className="edp-gain">
                                                    {stamp('gain', GAIN_WORD)} {gain}
                                                </span>
                                            ) : null}
                                        </span>
                                        <span className="edp-stop-keys">
                                            {row.id === 'share' ? (
                                                <>
                                                    <button type="button" className="edk-key edk-key-sm" data-variant="secondary" onClick={() => onAnnounce('In the demo, nothing is copied.')}>
                                                        <Copy size={15} aria-hidden /> {shareButtonLabels().copy}
                                                    </button>
                                                    <button type="button" className="edk-key edk-key-sm" data-variant="secondary" onClick={() => onAnnounce('In the demo, nothing is shared.')}>
                                                        {shareButtonLabels().linkedin}
                                                    </button>
                                                    <button type="button" className="edk-key edk-key-sm" data-variant="secondary" onClick={() => onAnnounce('In the demo, nothing is shared.')}>
                                                        <Mail size={15} aria-hidden /> {shareButtonLabels().email}
                                                    </button>
                                                </>
                                            ) : row.action ? (
                                                <button
                                                    type="button"
                                                    className="edk-key edk-key-sm"
                                                    data-variant={i === 0 ? undefined : 'secondary'}
                                                    onClick={() => (row.id === 'talent_pool' ? onGo('talent') : onAnnounce('This opens in the app, not in the demo.'))}
                                                >
                                                    {row.action.label} <ChevronRight size={15} aria-hidden />
                                                </button>
                                            ) : null}
                                        </span>
                                    </li>
                                    );
                                })}
                            </ol>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="ed-s ed-desk ed-post edp" data-stage="form">
            {/*
              The form's tray (Back, Clear draft, Continue) stands at the top here, either side of the step bar: in the
              app it closes the form, but a demo window is shorter than the form, and the tour's Continue presses must
              sit above a 900px laptop's fold.
            */}
            <div className="edp-top">
                <span className="edp-saved">{FORM_WORDS.savedStatus}</span>
                {stepBar(step)}
                <div className="ed-foot edp-foot">
                    <span className="edp-foot-left">
                        {step > 0 ? (
                            <button type="button" className="edk-key" data-variant="secondary" onClick={() => go(step - 1)}>
                                <ChevronLeft size={16} aria-hidden /> {FORM_WORDS.back}
                            </button>
                        ) : null}
                        <button type="button" className="edk-key" data-variant="ghost" onClick={() => onAnnounce('In the demo, the draft stays.')}>
                            <Trash2 size={15} aria-hidden /> {FORM_WORDS.clearDraft}
                        </button>
                    </span>
                    <button type="button" className="edk-key edp-continue" data-tour="post-continue" disabled={step === 2 && !templated} onClick={() => go(step + 1)}>
                        {step === 2 ? FORM_WORDS.continueToReview : FORM_WORDS.continue} <ChevronRight size={16} aria-hidden />
                    </button>
                </div>
            </div>
            <div key={step} className="ed-post-body" data-stagger="">
                <div className="edp-sheet" data-tone={TONES[step]}>
                    <div className="edp-head">
                        {clay(ARTS[step], 64, 'edp-head-art')}
                        <p className="edp-title">{TITLES[step]}</p>
                        <p className="edp-lede">{POSTING_STEPS[step].intro}</p>
                        <p className="edp-note">{FORM_WORDS.requiredNote}</p>
                    </div>
                    <div className="edp-body">{step === 0 ? roleStep : step === 1 ? payStep : descriptionStep}</div>
                </div>
            </div>
        </div>
    );
}
