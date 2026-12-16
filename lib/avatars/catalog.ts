export interface ClayAvatar {
    readonly key: string;
    readonly label: string;
}

export const NEUTRAL_AVATARS = [
    { key: 'leaf', label: 'Leaf' },
    { key: 'sprout', label: 'Sprout' },
    { key: 'tulip', label: 'Tulip' },
    { key: 'daisy', label: 'Daisy' },
    { key: 'cactus', label: 'Cactus' },
    { key: 'tree', label: 'Tree' },
    { key: 'cloud', label: 'Cloud' },
    { key: 'moon', label: 'Moon' },
    { key: 'star', label: 'Star' },
    { key: 'rainbow', label: 'Rainbow' },
    { key: 'mountain', label: 'Mountain' },
    { key: 'wave', label: 'Wave' },
    { key: 'shell', label: 'Shell' },
    { key: 'butterfly', label: 'Butterfly' },
    { key: 'feather', label: 'Feather' },
    { key: 'book', label: 'Book' },
    { key: 'mug', label: 'Mug' },
    { key: 'lamp', label: 'Lamp' },
    { key: 'stethoscope', label: 'Stethoscope' },
    { key: 'compass', label: 'Compass' },
    { key: 'lighthouse', label: 'Lighthouse' },
    { key: 'kite', label: 'Kite' },
    { key: 'paper-boat', label: 'Paper boat' },
    { key: 'heart', label: 'Heart' },
] as const satisfies readonly ClayAvatar[];

export const PERSON_AVATARS = [
    { key: 'person-01', label: 'Clay person 1' },
    { key: 'person-02', label: 'Clay person 2' },
    { key: 'person-03', label: 'Clay person 3' },
    { key: 'person-04', label: 'Clay person 4' },
    { key: 'person-05', label: 'Clay person 5' },
    { key: 'person-06', label: 'Clay person 6' },
    { key: 'person-07', label: 'Clay person 7' },
    { key: 'person-08', label: 'Clay person 8' },
    { key: 'person-09', label: 'Clay person 9' },
    { key: 'person-10', label: 'Clay person 10' },
    { key: 'person-11', label: 'Clay person 11' },
    { key: 'person-12', label: 'Clay person 12' },
] as const satisfies readonly ClayAvatar[];

export const CHARACTER_AVATARS = [
    { key: 'character-01', label: '3D person 1' },
    { key: 'character-02', label: '3D person 2' },
    { key: 'character-03', label: '3D person 3' },
    { key: 'character-04', label: '3D person 4' },
    { key: 'character-05', label: '3D person 5' },
    { key: 'character-06', label: '3D person 6' },
    { key: 'character-07', label: '3D person 7' },
    { key: 'character-08', label: '3D person 8' },
    { key: 'character-09', label: '3D person 9' },
    { key: 'character-10', label: '3D person 10' },
    { key: 'character-11', label: '3D person 11' },
    { key: 'character-12', label: '3D person 12' },
    { key: 'character-13', label: '3D person 13' },
    { key: 'character-14', label: '3D person 14' },
    { key: 'character-15', label: '3D person 15' },
    { key: 'character-16', label: '3D person 16' },
] as const satisfies readonly ClayAvatar[];

export type NeutralAvatarKey = (typeof NEUTRAL_AVATARS)[number]['key'];
export type PersonAvatarKey = (typeof PERSON_AVATARS)[number]['key'];
export type CharacterAvatarKey = (typeof CHARACTER_AVATARS)[number]['key'];
export type AvatarKey = NeutralAvatarKey | PersonAvatarKey | CharacterAvatarKey;

export const ALL_AVATARS: readonly { readonly key: AvatarKey; readonly label: string }[] = [
    ...NEUTRAL_AVATARS,
    ...PERSON_AVATARS,
    ...CHARACTER_AVATARS,
];

const LABELS: ReadonlyMap<string, string> = new Map(ALL_AVATARS.map((avatar) => [avatar.key, avatar.label]));

export function isAvatarKey(value: unknown): value is AvatarKey {
    return typeof value === 'string' && LABELS.has(value);
}

function hash(seed: string): number {
    let h = 0x811c9dc5;
    for (let i = 0; i < seed.length; i += 1) {
        h ^= seed.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
}

export function defaultAvatarKey(seed: string): NeutralAvatarKey {
    return NEUTRAL_AVATARS[hash(seed || 'member') % NEUTRAL_AVATARS.length].key;
}

export function resolveAvatarKey(chosen: string | null | undefined, seed: string): AvatarKey {
    return isAvatarKey(chosen) ? chosen : defaultAvatarKey(seed);
}

export function avatarLabel(key: AvatarKey): string {
    return LABELS.get(key) ?? 'Avatar';
}

export function avatarSrc(key: AvatarKey): string {
    return `/avatars/${key}.webp`;
}

export function tokenTone(seed: string): 0 | 1 | 2 | 3 | 4 | 5 | 6 {
    return (hash(seed || 'person') % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6;
}
