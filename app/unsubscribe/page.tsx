'use client';

import { brand } from '@/config/brand';
import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import BerryIconSvg from '@/components/berry/BerryIconSvg';
import { inbox, mail, question } from '@/components/berry/icons/general';
import Letter from '../job-alerts/Letter';

function UnsubscribeContent() {
    const searchParams = useSearchParams();
    const token = searchParams.get('token');

    const [loading, setLoading] = useState(true);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [resubscribed, setResubscribed] = useState(false);
    const [resubscribing, setResubscribing] = useState(false);
    const [resubscribeError, setResubscribeError] = useState<string | null>(null);

    useEffect(() => {
        const unsubscribe = async () => {
            // If no token, show error immediately
            if (!token) {
                setLoading(false);
                // Plain words, as /job-alerts/unsubscribe says it: a reader
                // has no idea what a token is.
                setError('This unsubscribe link is incomplete. Please use the link in your email.');
                return;
            }

            try {
                setLoading(true);
                const response = await fetch(`/api/email/unsubscribe?token=${encodeURIComponent(token)}`);
                const data = await response.json().catch(() => ({}));

                if (response.ok && data.success) {
                    setSuccess(true);
                    setError(null);
                } else {
                    setSuccess(false);
                    // The API returns `message`, but its raw wording ("Invalid token")
                    // is not user facing; keep the friendly copy for a bad link.
                    setError(response.status === 404 || response.status === 400
                        ? 'This unsubscribe link may be invalid or expired.'
                        : data.message || 'This unsubscribe link may be invalid or expired.');
                }
            } catch {
                setSuccess(false);
                setError('An unexpected error occurred. Please try again later.');
            } finally {
                setLoading(false);
            }
        };

        unsubscribe();
    }, [token]);

    const handleResubscribe = async (e: React.MouseEvent) => {
        e.preventDefault();

        if (!token) return;

        setResubscribing(true);
        setResubscribeError(null);

        try {
            // The canonical resubscribe endpoint: restores isSubscribed AND lifts
            // the unsubscribe suppression the send-gates check.
            const response = await fetch('/api/email/unsubscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token }),
            });

            const data = await response.json().catch(() => ({}));

            if (response.ok && data.success) {
                setResubscribed(true);
                setSuccess(false);
            } else {
                setResubscribeError(data.message || 'We could not resubscribe you. Please try again.');
            }
        } catch {
            setResubscribeError('An unexpected error occurred. Please try again later.');
        } finally {
            setResubscribing(false);
        }
    };

    // The letter's arch for each state: the mail on blush while the link is
    // read, the mail on the leaf tint once resubscribed, the inbox on the
    // leaf tint once unsubscribed, the question on apricot when it failed.
    const tone = loading ? 'blush' : resubscribed || success ? 'leaf' : 'apricot';
    const drawing = loading || resubscribed ? mail : success ? inbox : question;

    // The brand stays the page's H1, as the letterhead beside the arch, and
    // each state is the H2 under it.
    return (
        <Letter
            pulled
            tone={tone}
            art={<BerryIconSvg size={72}>{drawing}</BerryIconSvg>}
            heading={<h1 className="jl-letterhead">{brand.name}</h1>}
        >
            {/* Loading State */}
            {loading && (
                <h2 className="jl-h2 jl-h2--wait">
                    <Loader2 size={28} className="animate-spin jl-spin" aria-hidden="true" />
                    Processing your request...
                </h2>
            )}

            {/* Resubscribed State */}
            {!loading && resubscribed && (
                <>
                    <h2 className="jl-h2">
                        Welcome back!
                    </h2>
                    <p className="jl-body">
                        You&apos;ve been resubscribed to {brand.name} emails.
                    </p>
                    <div className="jl-actions">
                        <Link href="/" className="ja-btn ja-btn--berry">
                            Return to Homepage
                        </Link>
                    </div>
                </>
            )}

            {/* Success State */}
            {!loading && success && !resubscribed && (
                <>
                    <h2 className="jl-h2">
                        You&apos;ve been unsubscribed
                    </h2>
                    <p className="jl-body">
                        You will no longer receive emails from {brand.name}.
                    </p>
                    <div className="jl-actions">
                        <Link href="/" className="ja-btn ja-btn--berry">
                            Return to Homepage
                        </Link>

                        <button
                            type="button"
                            onClick={handleResubscribe}
                            disabled={resubscribing}
                            className="jl-text-link jl-text-link--berry"
                        >
                            {resubscribing ? (
                                <>
                                    <Loader2 size={14} className="animate-spin jl-spin" aria-hidden="true" />
                                    <span>Processing...</span>
                                </>
                            ) : (
                                'Changed your mind? Resubscribe'
                            )}
                        </button>
                    </div>

                    {resubscribeError && (
                        <p role="alert" className="jl-error">{resubscribeError}</p>
                    )}
                </>
            )}

            {/* Error State */}
            {!loading && error && (
                <>
                    <h2 className="jl-h2">
                        Something went wrong
                    </h2>
                    <p className="jl-body">
                        {error}
                    </p>
                    <div className="jl-actions">
                        <Link href="/" className="ja-btn ja-btn--berry">
                            Return to Homepage
                        </Link>

                        <a
                            href={`mailto:${brand.email.support}`}
                            className="jl-text-link jl-text-link--berry"
                        >
                            Contact support
                        </a>
                    </div>
                </>
            )}
        </Letter>
    );
}

/** The letter while the page reads its link: the brand at its head and one waiting line. */
function WaitLetter() {
    return (
        <Letter
            pulled
            tone="blush"
            art={<BerryIconSvg size={72}>{mail}</BerryIconSvg>}
            heading={<h1 className="jl-letterhead">{brand.name}</h1>}
        >
            <p className="jl-wait" role="status">
                <Loader2 size={22} className="animate-spin jl-spin" aria-hidden="true" />
                Loading...
            </p>
        </Letter>
    );
}

export default function UnsubscribePage() {
    return (
        <Suspense fallback={<WaitLetter />}>
            <UnsubscribeContent />
        </Suspense>
    );
}
