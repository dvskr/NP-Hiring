'use client';

import { useEffect, useRef, useState } from 'react';
import { AVATAR_PX, avatarAlt, avatarDrawing, type AvatarSize, type AvatarSource } from './drawing';
import './person-avatar.css';

export interface PersonAvatarProps extends AvatarSource {
    size?: AvatarSize;
    name?: string | null;
    standalone?: boolean;
    eager?: boolean;
    className?: string;
}

export function PersonAvatar({
    seed,
    avatarKey,
    avatarUrl,
    logoUrl,
    size = 'md',
    name,
    standalone = false,
    eager = false,
    className,
}: PersonAvatarProps) {
    const [failed, setFailed] = useState<readonly string[]>([]);
    const imgRef = useRef<HTMLImageElement>(null);
    const drawing = avatarDrawing({ seed, avatarKey, avatarUrl, logoUrl }, failed);
    const px = AVATAR_PX[size];
    const borrowed = drawing.kind !== 'clay';

    useEffect(() => {
        const img = imgRef.current;
        if (borrowed && img && img.complete && img.naturalWidth === 0) {
            img.dispatchEvent(new Event('error'));
        }
    }, [borrowed, drawing.src]);

    return (
        <span
            className={className ? `pa-av ${className}` : 'pa-av'}
            data-size={size}
            data-kind={drawing.kind}
            aria-hidden={standalone ? undefined : 'true'}
        >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
                key={drawing.src}
                ref={imgRef}
                className="pa-av-img"
                src={drawing.src}
                alt={avatarAlt(drawing, { name, standalone })}
                width={px}
                height={px}
                loading={eager ? undefined : 'lazy'}
                decoding="async"
                referrerPolicy={borrowed ? 'no-referrer' : undefined}
                onError={borrowed ? () => setFailed((now) => (now.includes(drawing.src) ? now : [...now, drawing.src])) : undefined}
            />
        </span>
    );
}
