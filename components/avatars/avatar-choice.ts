import { isAvatarKey, type AvatarKey } from '@/lib/avatars/catalog';

export const AVATAR_SAVE_URL = '/api/auth/profile';

export function avatarChoiceRequest(avatarKey: AvatarKey | null): { url: string; init: RequestInit } {
    return {
        url: AVATAR_SAVE_URL,
        init: {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ avatarKey }),
        },
    };
}

export type AvatarSaveResult = { ok: true; avatarKey: AvatarKey | null } | { ok: false; reason: 'rate_limited' | 'failed' };

export async function saveAvatarChoice(avatarKey: AvatarKey | null, fetcher: typeof fetch = fetch): Promise<AvatarSaveResult> {
    const { url, init } = avatarChoiceRequest(avatarKey);
    try {
        const res = await fetcher(url, init);
        if (res.status === 429) return { ok: false, reason: 'rate_limited' };
        if (!res.ok) return { ok: false, reason: 'failed' };
        const body = (await res.json().catch(() => null)) as { avatarKey?: unknown } | null;
        return { ok: true, avatarKey: isAvatarKey(body?.avatarKey) ? body.avatarKey : avatarKey };
    } catch {
        return { ok: false, reason: 'failed' };
    }
}
