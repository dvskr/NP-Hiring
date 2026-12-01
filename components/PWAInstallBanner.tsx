'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { X, Download } from 'lucide-react';
import { useOverlaySlot } from '@/components/OverlayCoordinator';
import { BOTTOM_NAV_FALLBACK_HEIGHT, BOTTOM_NAV_HEIGHT_VAR } from '@/components/BottomNav';
import { brand } from '@/config/brand';

const STORAGE_KEY = 'pmhnp_pwa_install_dismissed';
const SUPPRESS_DAYS = 30;

/** A job detail page: /jobs/<slug ending in the job's uuid> (the same test middleware uses). */
const JOB_DETAIL_PATH = /^\/jobs\/[^/]*[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Pages that already hold the strip above the bottom bar: a job page (its
 * apply bar), the post preview and the edit form (their action bars), and the
 * messages screen (the field a message is typed in).
 */
const BOTTOM_STRIP_PATHS = [JOB_DETAIL_PATH, /^\/jobs\/edit\//, /^\/post-job\/preview\/?$/, /^\/messages(?:\/|$)/];

export function holdsBottomStrip(pathname: string | null): boolean {
    return BOTTOM_STRIP_PATHS.some((path) => path.test(pathname ?? ''));
}

/**
 * PWA install banner — shows on mobile after 3+ visits.
 * Uses the beforeinstallprompt event when available, otherwise shows a manual hint.
 */
export default function PWAInstallBanner() {
    const [show, setShow] = useState(false);
    const [deferredPrompt, setDeferredPrompt] = useState<Event | null>(null);

    useEffect(() => {
        // Only mobile
        if (typeof window === 'undefined' || window.innerWidth > 768) return;

        // Check suppression
        try {
            const dismissed = localStorage.getItem(STORAGE_KEY);
            if (dismissed) {
                const elapsed = Date.now() - parseInt(dismissed, 10);
                if (elapsed < SUPPRESS_DAYS * 24 * 60 * 60 * 1000) return;
            }
        } catch { return; }

        // Check visit count.
        // SEO Fix L6: previously triggered after 3 visits. Bumped to 5
        // visits to keep this from feeling like an interstitial — Google's
        // intrusive-interstitial doc cares about timing + frequency, and
        // 5 visits implies a returning user who's invested enough that an
        // install prompt is welcome rather than friction.
        try {
            const visits = parseInt(localStorage.getItem('pmhnp_visit_count') || '0', 10) + 1;
            localStorage.setItem('pmhnp_visit_count', visits.toString());
            if (visits < 5) return;
        } catch { return; }

        // Don't show if already installed (standalone mode)
        if (window.matchMedia('(display-mode: standalone)').matches) return;

        // Listen for the install prompt
        const handler = (e: Event) => {
            e.preventDefault();
            setDeferredPrompt(e);
            setShow(true);
        };

        window.addEventListener('beforeinstallprompt', handler);

        // Fallback for iOS/Safari (no beforeinstallprompt). SEO Fix L6:
        // bumped delay from 2s → 8s so the prompt appears after the user
        // has demonstrably read content, not as an arrival modal.
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
        let timer: NodeJS.Timeout | null = null;
        if (isIOS) {
            timer = setTimeout(() => setShow(true), 8000);
        }

        return () => {
            window.removeEventListener('beforeinstallprompt', handler);
            if (timer) clearTimeout(timer);
        };
    }, []);

    const dismiss = () => {
        setShow(false);
        try { localStorage.setItem(STORAGE_KEY, Date.now().toString()); } catch { /* noop */ }
    };

    const install = async () => {
        if (deferredPrompt && 'prompt' in deferredPrompt) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            await (deferredPrompt as any).prompt();
        }
        dismiss();
    };

    // SEO Fix H9: gate via OverlayCoordinator (priority 3). Not on a page
    // whose own bar holds the same strip above the BottomNav.
    const pathname = usePathname();
    const slotGranted = useOverlaySlot('pwa', show && !holdsBottomStrip(pathname));
    if (!slotGranted) return null;

    // Sits at the bottom above the BottomNav (its measured height), like the
    // cookie banner: a bar at the top covered the header's logo and menu
    // button. Opaque, so nothing shows through. The Install button's white on
    // #BE185D is 6:1.
    return (
        <div
            role="region"
            aria-label={`Install ${brand.name}`}
            className="pwa-install-banner fixed left-3 right-3 z-[9985]"
            style={{
                bottom: `calc(var(${BOTTOM_NAV_HEIGHT_VAR}, ${BOTTOM_NAV_FALLBACK_HEIGHT}) + 8px)`,
                backgroundColor: '#FFFFFF',
                border: '1px solid rgba(190,24,93,0.25)',
                borderRadius: 14,
                boxShadow: '0 10px 40px rgba(0,0,0,0.3)',
            }}
        >
            <div className="px-4 py-3 flex items-start gap-3">
                <Download size={18} className="mt-0.5 flex-shrink-0" style={{ color: '#BE185D' }} />
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium m-0" style={{ color: '#1A2E35' }}>
                        Add {brand.name} to your home screen for quick access.
                    </p>
                    {deferredPrompt ? (
                        <button
                            onClick={install}
                            className="mt-2 px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer"
                            style={{ background: '#BE185D' }}
                        >
                            Install
                        </button>
                    ) : (
                        <p className="text-xs mt-1 mb-0" style={{ color: '#5A4A42' }}>
                            Tap Share, then Add to Home Screen
                        </p>
                    )}
                </div>
                <button
                    onClick={dismiss}
                    className="flex items-center justify-center w-11 h-11 -mt-2 -mr-3 flex-shrink-0 cursor-pointer"
                    style={{ color: '#5A4A42' }}
                    aria-label="Dismiss"
                >
                    <X size={16} />
                </button>
            </div>

            <style jsx global>{`
                @keyframes pwaSlideUp {
                    from { opacity: 0; transform: translateY(100%); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .pwa-install-banner {
                    animation: pwaSlideUp 0.3s ease-out;
                }
                @media (prefers-reduced-motion: reduce) {
                    .pwa-install-banner { animation: none; }
                }
            `}</style>
        </div>
    );
}
