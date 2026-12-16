'use client';
import { employerPricing } from '@/lib/employer/pricing-bridge';

/**
 * Settings, as the employer's Settings draws them today (components/employer/
 * settings): the mint band with "Employer account", "Settings" and the open
 * section's own clay picture, the way back to the dashboard at its top left,
 * the five sections as the tab rail on the band's lower edge, then the open
 * section on the paper: its centred heading and its white sheet.
 *
 * The place opens on Candidate alerts, where the employer chooses whether we
 * email them about new candidates who match, and what counts as a match
 * (specialties, licensed states, minimum experience, work mode), with its own
 * Save. Billing lists every paid post with its invoice and receipt. Every
 * word is Settings' own (settings/copy.ts, alert-options.ts, sections.ts);
 * nothing is saved, emailed or downloaded. The demo practice has bought no
 * credit pack, so Billing shows the payment history alone, as the real
 * section does then.
 *
 * Brio takes notes on the alert and holds up the card when it is saved.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Check, ChevronDown, FileText } from 'lucide-react';
import { SETTINGS_COPY } from '@/components/employer/settings/copy';
import { EXPERIENCE_OPTIONS, SPECIALTY_PRESETS, STATE_CODES, WORK_MODES, statesSummary, toggledIn } from '@/components/employer/settings/alert-options';
import { SETTINGS_SECTIONS, settingsSectionHref, type SettingsSectionId } from '@/components/employer/settings/sections';
import { displayJobTitle } from '@/lib/display-job-title';
import { ALERT, PRACTICE, USAGE } from '@/components/product-demo/employer/sample';
import { JOBS, postedOn } from '@/components/product-demo/employer/sample-jobs';
import { backKey, band, railTabs, sectionHead } from '@/components/product-demo/employer/desk';
import type { ScreenProps } from '@/components/product-demo/employer/types';
import { useTourRestart } from '@/components/product-demo/employer/use-tour-restart';

/** Each section's clay picture on the band (components/employer/settings/SettingsView.tsx SECTION_ART). */
const SECTION_ART: Readonly<Record<SettingsSectionId, string>> = {
    company: '/illustrations/employer/company-profile.webp',
    account: '/illustrations/employer/account-key.webp',
    billing: '/illustrations/employer/billing-card.webp',
    alerts: '/illustrations/talent/talent-ai-match.webp',
    notifications: '/illustrations/employer/icon-alert-email.webp',
};

const DAY: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/Chicago' };

interface AlertForm {
    readonly isActive: boolean;
    readonly specialties: readonly string[];
    readonly states: readonly string[];
    readonly minExperience: string;
    readonly workMode: string;
}

/** The alert as the practice left it: off, the two license states of its post, three years, telehealth. */
const SAVED_ALERT: AlertForm = { isActive: false, specialties: [], states: ALERT.states, minExperience: ALERT.minExperience, workMode: ALERT.workMode };

/** The specialty the tour chooses: the post's own patients. */
const TOUR_SPECIALTY = ALERT.specialties[0];

export function ScreenSettings({ autoplay, onPose, onAnnounce, onUsage, onGo, onPath, today }: ScreenProps) {
    const [section, setSection] = useState<SettingsSectionId>('alerts');
    const [form, setForm] = useState<AlertForm>(SAVED_ALERT);
    const [saved, setSaved] = useState<'idle' | 'saved'>('idle');
    const [statesOpen, setStatesOpen] = useState(false);

    useEffect(() => {
        onPose('notes');
        onUsage(USAGE.afterInMail);
        onPath(null);
    }, [onPose, onUsage, onPath]);

    useTourRestart(autoplay, () => {
        setSection('alerts');
        setForm(SAVED_ALERT);
        setSaved('idle');
        setStatesOpen(false);
        onPose('notes');
        onUsage(USAGE.afterInMail);
        onPath(null);
    });

    function pick(next: SettingsSectionId) {
        setSection(next);
        onPath(next === 'alerts' ? null : settingsSectionHref(next));
        if (next === 'billing') onPose('briefcase');
    }

    function change(next: Partial<AlertForm>) {
        setForm({ ...form, ...next });
        setSaved('idle');
    }

    function save() {
        setSaved('saved');
        onPose('card');
        onAnnounce(SETTINGS_COPY.saved);
    }

    const dirty = saved === 'idle' && JSON.stringify(form) !== JSON.stringify(SAVED_ALERT);

    const alerts = (
        <>
            {sectionHead(SETTINGS_COPY.alertsTitle, SETTINGS_COPY.alertsDetail)}
            <div className="edk-sheet eds-sheet">
                <div className="eds-form">
                    <button type="button" role="checkbox" className="eds-check" data-tour="alert-on" aria-checked={form.isActive} onClick={() => change({ isActive: !form.isActive })}>
                        <span className="eds-box" aria-hidden>
                            {form.isActive ? <Check size={14} strokeWidth={3} /> : null}
                        </span>
                        {SETTINGS_COPY.alertsOn}
                    </button>
                    <div className="eds-group" role="group" aria-label={SETTINGS_COPY.specialtiesLabel}>
                        <span className="eds-legend">{SETTINGS_COPY.specialtiesLabel}</span>
                        <span className="eds-hint">{SETTINGS_COPY.specialtiesHint}</span>
                        <span className="eds-chips">
                            {SPECIALTY_PRESETS.map((name) => {
                                const on = form.specialties.includes(name);
                                return (
                                    <button
                                        key={name}
                                        type="button"
                                        className="eds-chip"
                                        aria-pressed={on}
                                        data-tour={name === TOUR_SPECIALTY ? 'alert-specialty' : undefined}
                                        onClick={() => change({ specialties: toggledIn(form.specialties, name) })}
                                    >
                                        {on ? <Check size={13} strokeWidth={3} aria-hidden /> : null}
                                        {name}
                                    </button>
                                );
                            })}
                        </span>
                    </div>
                    <div className="eds-group" role="group" aria-label={SETTINGS_COPY.statesLabel}>
                        <span className="eds-legend">{SETTINGS_COPY.statesLabel}</span>
                        <span className="eds-states-line">
                            <span className="eds-value">{statesSummary(form.states, SETTINGS_COPY.anyState)}</span>
                            <button type="button" className="eds-details" aria-expanded={statesOpen} onClick={() => setStatesOpen(!statesOpen)}>
                                {SETTINGS_COPY.chooseStates} <ChevronDown size={15} aria-hidden />
                            </button>
                        </span>
                        {statesOpen ? (
                            <span className="eds-chips eds-states">
                                {STATE_CODES.map((code) => (
                                    <button key={code} type="button" className="eds-chip" aria-pressed={form.states.includes(code)} onClick={() => change({ states: toggledIn(form.states, code) })}>
                                        {code}
                                    </button>
                                ))}
                            </span>
                        ) : null}
                    </div>
                    <div className="eds-cols">
                        <label className="edk-field">
                            <span>{SETTINGS_COPY.experienceLabel}</span>
                            <select className="edk-select" value={form.minExperience} onChange={(e) => change({ minExperience: e.target.value })}>
                                <option value="">{SETTINGS_COPY.any}</option>
                                {EXPERIENCE_OPTIONS.map((option) => (
                                    <option key={option.value} value={option.value}>
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="edk-field">
                            <span>{SETTINGS_COPY.workModeLabel}</span>
                            <select className="edk-select" value={form.workMode} onChange={(e) => change({ workMode: e.target.value })}>
                                <option value="">{SETTINGS_COPY.any}</option>
                                {WORK_MODES.map((mode) => (
                                    <option key={mode} value={mode}>
                                        {mode}
                                    </option>
                                ))}
                            </select>
                        </label>
                    </div>
                </div>
                <div className="eds-save">
                    <button type="button" className="edk-key" data-tour="alert-save" onClick={save}>
                        {SETTINGS_COPY.saveButton}
                    </button>
                    {saved === 'saved' ? (
                        <span className="eds-saved" role="status">
                            <Check size={15} strokeWidth={3} aria-hidden /> {SETTINGS_COPY.saved}
                        </span>
                    ) : null}
                    {dirty ? <span className="eds-unsaved">{SETTINGS_COPY.unsaved}</span> : null}
                </div>
            </div>
        </>
    );

    const billing = (
        <>
            {sectionHead(SETTINGS_COPY.paymentsTitle, SETTINGS_COPY.paymentsDetail)}
            <div className="edk-sheet eds-sheet">
                <ul className="eds-list">
                    {JOBS.map((job) => (
                        <li key={job.id} className="eds-row">
                            <span className="eds-row-main">
                                <b>{displayJobTitle(job.title)}</b>
                                <span>{SETTINGS_COPY.paymentLine('', postedOn(job, today).toLocaleDateString('en-US', DAY))}</span>
                            </span>
                            <span className="eds-row-side">
                                <button type="button" className="edk-key edk-key-sm" data-variant="secondary" onClick={() => onAnnounce('In the demo, nothing downloads.')}>
                                    <FileText size={15} aria-hidden /> {SETTINGS_COPY.invoice}
                                </button>
                                <button type="button" className="edk-key edk-key-sm" data-variant="secondary" onClick={() => onAnnounce('In the demo, nothing downloads.')}>
                                    <FileText size={15} aria-hidden /> {SETTINGS_COPY.receipt}
                                </button>
                            </span>
                        </li>
                    ))}
                </ul>
            </div>
        </>
    );

    const company = (
        <>
            {sectionHead(SETTINGS_COPY.companyTitle, SETTINGS_COPY.companyDetail)}
            <div className="edk-sheet eds-sheet">
                <div className="eds-form">
                    <span className="eds-group">
                        <span className="eds-legend">{SETTINGS_COPY.companyNameLabel}</span>
                        <span className="eds-value">{PRACTICE.name}</span>
                        <span className="eds-hint">
                            {SETTINGS_COPY.companyNameHintLead}
                            {SETTINGS_COPY.companyNameHintLink}.
                        </span>
                    </span>
                    <span className="eds-group">
                        <span className="eds-legend">
                            {SETTINGS_COPY.websiteLabel} <span className="eds-optional">(optional)</span>
                        </span>
                        <span className="eds-input">https://{PRACTICE.website}</span>
                        <span className="eds-hint">{SETTINGS_COPY.websiteHint}</span>
                    </span>
                </div>
            </div>
        </>
    );

    const account = (
        <>
            {sectionHead(SETTINGS_COPY.accountTitle, SETTINGS_COPY.accountDetail)}
            <div className="edk-sheet eds-sheet">
                <div className="eds-form">
                    <span className="eds-group">
                        <span className="eds-legend">{SETTINGS_COPY.emailLabel}</span>
                        <span className="eds-input">{PRACTICE.email}</span>
                        <span className="eds-hint">{SETTINGS_COPY.emailHint}</span>
                    </span>
                </div>
            </div>
        </>
    );

    const notifications = (
        <>
            {sectionHead(SETTINGS_COPY.applicationsTitle, SETTINGS_COPY.applicationsDetail)}
            <div className="edk-sheet eds-sheet">
                <ul className="eds-list">
                    {JOBS.map((job) => (
                        <li key={job.id} className="eds-row">
                            <span className="eds-row-main">
                                <b>{displayJobTitle(job.title)}</b>
                            </span>
                            <span className="eds-row-side eds-on">{SETTINGS_COPY.on}</span>
                        </li>
                    ))}
                </ul>
            </div>
        </>
    );

    const panels: Readonly<Record<SettingsSectionId, ReactNode>> = { company, account, billing, alerts, notifications };

    return (
        <div className="ed-s ed-desk eds">
            {band({
                art: SECTION_ART[section],
                back: backKey('Dashboard', () => onGo('dashboard')),
                eyebrow: 'Employer account',
                title: SETTINGS_COPY.pageTitle,
                rail: true,
            })}
            {railTabs<SettingsSectionId>(
                SETTINGS_COPY.tabsLabel,
                SETTINGS_SECTIONS.map((item) => ({ id: item.id, label: item.label, tour: item.id === 'billing' ? 'settings-billing' : undefined })),
                section,
                pick,
            )}
            <div className="edk-paper eds-column" data-stagger="" key={section}>
                {panels[section]}
            </div>
        </div>
    );
}
