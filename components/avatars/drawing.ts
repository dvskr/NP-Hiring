import { avatarLabel, avatarSrc, defaultAvatarKey, isAvatarKey, type AvatarKey } from '@/lib/avatars/catalog';

export const AVATAR_PX = { xs: 30, nav: 32, sm: 36, md: 48, pick: 56, lg: 76, hero: 96, xl: 112 } as const;
export type AvatarSize = keyof typeof AVATAR_PX;

export interface AvatarSource {
    seed: string;
    avatarKey?: string | null;
    avatarUrl?: string | null;
    logoUrl?: string | null;
}

export interface AvatarDrawing {
    kind: 'photo' | 'logo' | 'clay';
    src: string;
    key: AvatarKey;
}

const cleanLink = (value: string | null | undefined): string | null =>
    typeof value === 'string' && value.trim() ? value.trim() : null;

export function shownAvatarKey(avatarKey: string | null | undefined, seed: string): AvatarKey {
    return isAvatarKey(avatarKey) ? avatarKey : defaultAvatarKey(seed);
}

export function avatarDrawing(source: AvatarSource, failed: readonly string[] = []): AvatarDrawing {
    const key = shownAvatarKey(source.avatarKey, source.seed);
    const usable = (value: string | null | undefined): string | null => {
        const src = cleanLink(value);
        return src && !failed.includes(src) ? src : null;
    };
    const photo = usable(source.avatarUrl);
    if (photo) return { kind: 'photo', src: photo, key };
    const logo = usable(source.logoUrl);
    if (logo) return { kind: 'logo', src: logo, key };
    return { kind: 'clay', src: avatarSrc(key), key };
}

export function avatarAlt(drawing: AvatarDrawing, opts: { name?: string | null; standalone?: boolean }): string {
    if (!opts.standalone) return '';
    const name = cleanLink(opts.name);
    if (drawing.kind === 'photo') return name ?? 'Profile photo';
    if (drawing.kind === 'logo') return name ? `${name} logo` : 'Company logo';
    return avatarLabel(drawing.key);
}
