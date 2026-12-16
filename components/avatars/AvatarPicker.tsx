'use client';

import { useId, useState, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { CHARACTER_AVATARS, NEUTRAL_AVATARS, PERSON_AVATARS, avatarLabel, type AvatarKey } from '@/lib/avatars/catalog';
import { PersonAvatar } from './PersonAvatar';
import { shownAvatarKey } from './drawing';
import { saveAvatarChoice } from './avatar-choice';
import { AVATAR_COPY } from './copy';
import { announceOwnProfileChange } from './profile-events';
import './avatar-picker.css';

export type AvatarSaveStatus = 'idle' | 'saving' | 'saved' | 'failed' | 'limited';

type AvatarChoice = { readonly key: AvatarKey; readonly label: string };

export interface AvatarPickerViewProps {
    role: 'job_seeker' | 'employer';
    seed: string;
    choice: AvatarKey;
    saved: AvatarKey;
    status: AvatarSaveStatus;
    onChoose: (key: AvatarKey) => void;
    onSave: () => void;
    photo?: ReactNode;
}

const STATUS_TEXT: Record<AvatarSaveStatus, string> = {
    idle: '',
    saving: AVATAR_COPY.saving,
    saved: AVATAR_COPY.saved,
    failed: AVATAR_COPY.failed,
    limited: AVATAR_COPY.tooMany,
};

function Choices({ avatars, name, seed, choice, onChoose }: { avatars: readonly AvatarChoice[]; name: string; seed: string; choice: AvatarKey; onChoose: (key: AvatarKey) => void }) {
    return (
        <div className="avp-grid">
            {avatars.map((avatar) => {
                const { key } = avatar;
                return (
                    <label key={key} className="avp-choice" title={avatar.label}>
                        <input className="avp-input" type="radio" name={name} value={key} checked={choice === key} onChange={() => onChoose(key)} />
                        <PersonAvatar seed={seed} avatarKey={key} size="pick" />
                        <span className="avp-check" aria-hidden="true"><Check size={13} strokeWidth={3} /></span>
                        <span className="sr-only">{avatar.label}</span>
                    </label>
                );
            })}
        </div>
    );
}

export function AvatarPickerView({ role, seed, choice, saved, status, onChoose, onSave, photo }: AvatarPickerViewProps) {
    const headId = useId();
    const name = useId();
    const busy = status === 'saving';
    return (
        <section className="avp" aria-labelledby={headId} data-role={role}>
            <div className="avp-head">
                <h3 id={headId} className="avp-title">{AVATAR_COPY.heading}</h3>
                <p className="avp-who">{role === 'employer' ? AVATAR_COPY.whoSeesEmployer : AVATAR_COPY.whoSeesSeeker}</p>
            </div>
            <div className="avp-now">
                <figure className="avp-figure">
                    <figcaption className="avp-kicker">{AVATAR_COPY.currentAvatar}</figcaption>
                    <PersonAvatar seed={seed} avatarKey={choice} size="hero" standalone eager />
                    <span className="avp-name" aria-hidden="true">{avatarLabel(choice)}</span>
                </figure>
                {photo ? (
                    <div className="avp-photo">
                        <p className="avp-kicker">{AVATAR_COPY.yourPhoto}</p>
                        {photo}
                    </div>
                ) : null}
            </div>
            <fieldset className="avp-choices" disabled={busy} aria-busy={busy || undefined}>
                <legend className="avp-legend">{AVATAR_COPY.choose}</legend>
                <p className="avp-group">{AVATAR_COPY.neutralGroup}</p>
                <Choices avatars={NEUTRAL_AVATARS} name={name} seed={seed} choice={choice} onChoose={onChoose} />
                <p className="avp-group">{AVATAR_COPY.peopleGroup}</p>
                <Choices avatars={PERSON_AVATARS} name={name} seed={seed} choice={choice} onChoose={onChoose} />
                <p className="avp-group">{AVATAR_COPY.characterGroup}</p>
                <Choices avatars={CHARACTER_AVATARS} name={name} seed={seed} choice={choice} onChoose={onChoose} />
            </fieldset>
            <div className="avp-foot">
                <button
                    type="button"
                    className="avp-save"
                    aria-disabled={busy || choice === saved || undefined}
                    aria-busy={busy || undefined}
                    onClick={busy || choice === saved ? undefined : onSave}
                >
                    {AVATAR_COPY.save}
                </button>
                <p className="avp-status" role="status" data-tone={status}>{STATUS_TEXT[status]}</p>
            </div>
        </section>
    );
}

export interface AvatarPickerProps {
    role: 'job_seeker' | 'employer';
    seed: string;
    avatarKey: string | null | undefined;
    photo?: ReactNode;
    onSaved?: (key: AvatarKey) => void;
}

export function AvatarPicker({ role, seed, avatarKey, photo, onSaved }: AvatarPickerProps) {
    const initial = shownAvatarKey(avatarKey, seed);
    const [saved, setSaved] = useState<AvatarKey>(initial);
    const [choice, setChoice] = useState<AvatarKey>(initial);
    const [status, setStatus] = useState<AvatarSaveStatus>('idle');

    const handleChoose = (key: AvatarKey) => {
        setChoice(key);
        if (status !== 'idle') setStatus('idle');
    };

    const handleSave = async () => {
        setStatus('saving');
        const result = await saveAvatarChoice(choice);
        if (result.ok) {
            const committed = result.avatarKey ?? choice;
            setSaved(committed);
            setChoice(committed);
            setStatus('saved');
            onSaved?.(committed);
            announceOwnProfileChange();
            return;
        }
        setStatus(result.reason === 'rate_limited' ? 'limited' : 'failed');
    };

    return (
        <AvatarPickerView
            role={role}
            seed={seed}
            choice={choice}
            saved={saved}
            status={status}
            onChoose={handleChoose}
            onSave={handleSave}
            photo={photo}
        />
    );
}
