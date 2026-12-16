'use client';

import { useEffect, useState } from 'react';
import { AvatarPicker } from './AvatarPicker';

type Own = { kind: 'loading' } | { kind: 'ready'; seed: string; avatarKey: string | null } | { kind: 'failed' };

export function readOwnAvatar(body: unknown): { seed: string; avatarKey: string | null } | null {
    const p = (body ?? {}) as { id?: unknown; email?: unknown; avatarKey?: unknown };
    const seed = typeof p.id === 'string' && p.id ? p.id : (typeof p.email === 'string' && p.email ? p.email : null);
    if (!seed) return null;
    return { seed, avatarKey: typeof p.avatarKey === 'string' ? p.avatarKey : null };
}

export function OwnAvatarPicker({ role }: { role: 'job_seeker' | 'employer' }) {
    const [own, setOwn] = useState<Own>({ kind: 'loading' });

    useEffect(() => {
        let live = true;
        fetch('/api/auth/profile')
            .then((res) => (res.ok ? res.json() : null))
            .then((body) => {
                if (!live) return;
                const read = readOwnAvatar(body);
                setOwn(read ? { kind: 'ready', ...read } : { kind: 'failed' });
            })
            .catch(() => {
                if (live) setOwn({ kind: 'failed' });
            });
        return () => {
            live = false;
        };
    }, []);

    if (own.kind === 'loading') return <div className="avp-waiting" aria-hidden="true" />;
    if (own.kind === 'failed') return <p className="avp-unread" role="status">Your avatar could not be loaded. Reload the page to choose one.</p>;
    return <AvatarPicker role={role} seed={own.seed} avatarKey={own.avatarKey} />;
}
