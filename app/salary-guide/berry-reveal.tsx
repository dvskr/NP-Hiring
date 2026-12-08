'use client';

/* In-view entrances for the salary guide and the data reports (Berry
   Editorial, 2026-12-08). The pages are server components; RevealGroup is the
   one client part of a band, and all it does is mark the group once it
   scrolls into view. The motion itself is CSS (salary-berry.css): each direct
   part of the group arrives in turn (Motion Library page-stagger), words
   rising a few pixels and a chart bar growing from its start (cards-bars).
   Nothing cycles. Those rules apply only on a screen, with scripts on, for
   those who allow motion, so under prefers-reduced-motion, without scripts,
   in print, or in a browser that does not know the scripting media feature
   every part is served at rest. Such a browser is also the only kind without
   IntersectionObserver, so the group never needs to mark itself there. */
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

/** The share of a group that must be on screen before its parts play. */
const IN_VIEW_SHARE = 0.12;

interface GroupProps {
    readonly as?: 'div' | 'ul' | 'ol';
    readonly className?: string;
    readonly children: ReactNode;
}

/** A band part whose children arrive in turn when it scrolls into view. */
export function RevealGroup({ as: Tag = 'div', className, children }: GroupProps) {
    const [group, setGroup] = useState<HTMLElement | null>(null);
    const [isShown, setIsShown] = useState(false);

    useEffect(() => {
        if (!group || typeof IntersectionObserver === 'undefined') return undefined;
        const observer = new IntersectionObserver(
            (entries) => {
                if (!entries.some((entry) => entry.isIntersecting)) return;
                setIsShown(true);
                observer.disconnect();
            },
            { threshold: IN_VIEW_SHARE },
        );
        observer.observe(group);
        return () => observer.disconnect();
    }, [group]);

    return (
        <Tag ref={setGroup} className={className} data-reveal-group="" data-shown={isShown ? '' : undefined}>
            {children}
        </Tag>
    );
}

interface ItemProps {
    readonly as?: 'div' | 'li' | 'p';
    readonly className?: string;
    readonly children: ReactNode;
}

/** Words that rise into place (inside a RevealGroup). */
export function Rise({ as: Tag = 'div', className, children }: ItemProps) {
    return (
        <Tag className={className} data-reveal="rise">
            {children}
        </Tag>
    );
}

/** A chart bar that grows from its start to its length (inside a RevealGroup). */
export function GrowBar({ className, style }: { readonly className?: string; readonly style?: CSSProperties }) {
    return <span aria-hidden="true" className={className} style={style} data-reveal="grow" />;
}
