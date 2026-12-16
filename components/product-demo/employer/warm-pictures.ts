/**
 * The employer demo's pictures, fetched ahead of the places that draw them (EmployerDemo.tsx), so a place opens with
 * its band picture and its people already drawn: nothing pops in while the tour plays. Each is asked for exactly as
 * next/image asks for it at the size it is drawn (getImageProps: the same address, the same 1x and 2x sources), so
 * the browser's cache answers the place when it opens. A visitor who asked the browser to save data gets none of it
 * ahead: each place then loads its own pictures when it opens.
 */
import { getImageProps } from 'next/image';
import { AVATAR_PX, avatarDrawing, type AvatarSize } from '@/components/avatars/drawing';
import { APPLICANTS, CONVERSATIONS, PRACTICE, TALENT } from '@/components/product-demo/employer/sample';

export interface Picture {
    readonly src: string;
    /** The size it is drawn at, in CSS pixels. */
    readonly px: number;
    /** The sizes attribute it is drawn with, when it has one (clay pictures do; people do not). */
    readonly sizes?: string;
}

const person = (id: string, avatarKey: string | null | undefined, size: AvatarSize): Picture => ({
    src: avatarDrawing({ seed: id, avatarKey: avatarKey ?? null }).src,
    px: AVATAR_PX[size],
});

const band = (src: string): Picture => ({ src, px: 64, sizes: '64px' });

/** The seed the window's top bar draws the practice's avatar from. */
export const PRACTICE_SEED = 'cedar-valley-family-care';

/** Every place's band picture and the people it draws, at the sizes it draws them, in the tour's order. */
export function demoPictures(): Picture[] {
    return [
        band('/illustrations/applicants/applicants-desk.webp'),
        ...APPLICANTS.flatMap((a) => [person(a.id, a.avatarKey, 'xs'), person(a.id, a.avatarKey, 'md'), person(a.id, a.avatarKey, 'pick')]),
        band('/illustrations/talent/talent-pool.webp'),
        ...TALENT.flatMap((c) => [person(c.id, c.avatarKey, 'md'), person(c.id, c.avatarKey, 'lg'), person(c.id, c.avatarKey, 'pick')]),
        band('/illustrations/messages/inbox-band.webp'),
        ...CONVERSATIONS.map((c) => person(c.id, c.avatarKey, 'md')),
        band('/illustrations/analytics/analytics-band.webp'),
        band('/illustrations/employer/desk-hero.webp'),
        band('/illustrations/employer/icon-alert-email.webp'),
        person(PRACTICE_SEED, PRACTICE.avatarKey, 'sm'),
    ];
}

/** The part of the Network Information API read here (not in every browser, nor in TypeScript's DOM types). */
interface SaveDataHint {
    readonly connection?: { readonly saveData?: unknown };
}

/** Starts the fetch of each picture once, as its place will ask for it. Returns how many it asked for. */
export function warmPictures(pictures: readonly Picture[]): number {
    if (typeof window === 'undefined') return 0;
    if ((window.navigator as SaveDataHint).connection?.saveData === true) return 0;
    const asked = new Set<string>();
    for (const picture of pictures) {
        const { props } = getImageProps({ src: picture.src, alt: '', width: picture.px, height: picture.px, sizes: picture.sizes });
        const key = `${props.srcSet ?? ''} ${props.src}`;
        if (asked.has(key)) continue;
        asked.add(key);
        const img = new window.Image();
        if (props.sizes) img.sizes = props.sizes;
        if (props.srcSet) img.srcset = props.srcSet;
        img.src = props.src;
    }
    return asked.size;
}
