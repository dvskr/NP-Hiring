export const OWN_PROFILE_CHANGED_EVENT = 'board:own-profile-changed';

export function announceOwnProfileChange(): void {
    if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
    window.dispatchEvent(new CustomEvent(OWN_PROFILE_CHANGED_EVENT));
}

export function onOwnProfileChange(listener: () => void): () => void {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return () => undefined;
    window.addEventListener(OWN_PROFILE_CHANGED_EVENT, listener);
    return () => window.removeEventListener(OWN_PROFILE_CHANGED_EVENT, listener);
}
