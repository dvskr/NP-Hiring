'use client';

import { brand } from '@/config/brand';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { CheckCircle2, LogIn } from 'lucide-react';
import BerryIconSvg from '@/components/berry/BerryIconSvg';
import { inbox } from '@/components/berry/icons/general';
import { LegalHero } from '@/components/legal/LegalKit';

const REQUEST_TYPES: { value: string; label: string; description: string }[] = [
    {
        value: 'access',
        label: 'Access my data',
        description: 'Receive a copy of the personal information we hold about you.',
    },
    {
        value: 'deletion',
        label: 'Delete my account and data',
        description: 'Permanently remove your profile, applications, and uploaded files.',
    },
    {
        value: 'correction',
        label: 'Correct my data',
        description: 'Correct inaccurate information in your profile that you cannot edit yourself.',
    },
    {
        value: 'portability',
        label: 'Export my data (portability)',
        description: 'Download a structured copy you can move to another service.',
    },
    {
        value: 'object',
        label: 'Object to processing',
        description: 'Ask us to stop a specific use of your data (for example, AI candidate matching).',
    },
    {
        value: 'restrict',
        label: 'Restrict processing',
        description: 'Pause use of your data while a dispute is resolved.',
    },
    {
        value: 'opt_out_sale',
        label: 'Opt out of sale or sharing (CCPA)',
        description: 'Stop sharing your information for cross-context behavioral advertising.',
    },
];

const JURISDICTIONS = [
    { value: '', label: 'Select if known' },
    { value: 'gdpr', label: 'EEA / UK / Switzerland (GDPR / UK GDPR / FADP)' },
    { value: 'ccpa', label: 'California (CCPA / CPRA)' },
    { value: 'lgpd', label: 'Brazil (LGPD)' },
    { value: 'pipeda', label: 'Canada (PIPEDA)' },
    { value: 'other', label: 'Other / not sure' },
];

export default function DataRequestPage() {
    const [submitting, setSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState<{ id: string; respondBy: string } | null>(null);
    const [error, setError] = useState<string | null>(null);
    // The API verifies identity via the session (only the data subject can file
    // a request), so an anonymous visitor would fill the whole form and hit a
    // 401. Detect auth up-front: prefill the email for signed-in users, and show
    // a sign-in prompt + no-account email fallback for everyone else.
    const [authEmail, setAuthEmail] = useState<string | null>(null);
    const [authChecked, setAuthChecked] = useState(false);

    useEffect(() => {
        let active = true;
        fetch('/api/auth/me')
            .then((r) => r.json())
            .then((d) => { if (active) setAuthEmail(d?.id ? (d.email ?? null) : null); })
            .catch(() => { /* treat as anonymous */ })
            .finally(() => { if (active) setAuthChecked(true); });
        return () => { active = false; };
    }, []);

    const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setError(null);
        setSubmitting(true);
        const fd = new FormData(e.currentTarget);
        try {
            const res = await fetch('/api/data-request', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: fd.get('email'),
                    fullName: (fd.get('fullName') as string)?.trim() || undefined,
                    type: fd.get('type'),
                    description: (fd.get('description') as string)?.trim() || undefined,
                    jurisdiction: (fd.get('jurisdiction') as string) || undefined,
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data?.error || 'We could not submit your request.');
            }
            setSubmitted({ id: data.id, respondBy: data.respondBy });
        } catch (err) {
            setError(err instanceof Error ? err.message : 'An unknown error occurred.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <>
            <LegalHero icon={<BerryIconSvg size={120}>{inbox}</BerryIconSvg>} mat="cream" shape="bubble" ground="blush">
                <h1 className="lg-h1">
                    Data <em>Request</em>
                </h1>
                <p className="lg-summary">
                    Use this form to exercise your privacy rights under GDPR, UK GDPR, CCPA / CPRA, LGPD, or
                    PIPEDA. We acknowledge requests immediately and respond within 30 days (or 45 for CCPA), in
                    line with the regulation that applies to you.
                </p>
                <p className="lg-summary">
                    For account self-service, you can also{' '}
                    <Link href="/settings">edit your profile</Link>
                    , <Link href="/settings">export your data</Link>, or
                    {' '}<Link href="/settings">delete your account</Link>{' '}
                    directly. Use this form for all other requests.
                </p>
            </LegalHero>

            {/* The request itself, on its own white ground: the sign-in step, the form, or its receipt.
                The page's last band, so it runs under the footer's rounded corners (lg-read--end). */}
            <div className="lg-read lg-read--end">
                <div className="lg-read-inner lg-read-inner--single">
                    <article className="lg-prose">
                        {authChecked && !authEmail ? (
                            <div className="lg-action">
                                <p className="lg-lead">
                                    Please sign in to submit a request
                                </p>
                                <p>
                                    To protect your data, we verify your identity through your account before
                                    acting on a privacy request. Sign in and we will link the request to the
                                    correct account automatically.
                                </p>
                                <Link
                                    href="/login?redirectTo=/data-request"
                                    className="lg-btn"
                                >
                                    <LogIn size={16} /> Sign in to continue
                                </Link>
                                <p className="lg-help">
                                    Don&apos;t have an account? You can still file a request by emailing{' '}
                                    <a href={`mailto:${brand.email.support}?subject=Privacy%20Data%20Request`}>{brand.email.support}</a>.
                                    We will verify your identity another way.
                                </p>
                            </div>
                        ) : submitted ? (
                            <div className="lg-done">
                                <CheckCircle2 size={22} />
                                <div>
                                    <p className="lg-lead">
                                        Request received.
                                    </p>
                                    <p>
                                        Reference ID: <code>{submitted.id}</code>
                                    </p>
                                    <p>
                                        We will respond by{' '}
                                        <strong>{new Date(submitted.respondBy).toLocaleDateString(undefined, { dateStyle: 'long' })}</strong>.
                                        If we need to verify your identity, we will email you within 5 business days.
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <form onSubmit={onSubmit} className="lg-form">
                                {/* Every field carries be-input, which the site-wide INPUT STANDARDIZATION
                                    (app/globals.css) skips: it painted the fields grey over .lg-input. */}
                                <div>
                                    <label htmlFor="email" className="lg-label">Email address *</label>
                                    <input
                                        id="email"
                                        name="email"
                                        type="email"
                                        required
                                        maxLength={254}
                                        defaultValue={authEmail ?? ''}
                                        readOnly={!!authEmail}
                                        className="lg-input be-input"
                                    />
                                    <p className="lg-help">
                                        {authEmail
                                            ? 'This is your account email. We verify requests against it and reply here.'
                                            : 'Use the email associated with your account. We will reply here.'}
                                    </p>
                                </div>

                                <div>
                                    <label htmlFor="fullName" className="lg-label">Full name (optional)</label>
                                    <input id="fullName" name="fullName" type="text" maxLength={120} className="lg-input be-input" />
                                </div>

                                <div>
                                    <label htmlFor="type" className="lg-label">What would you like us to do? *</label>
                                    <select id="type" name="type" required className="lg-input be-input" defaultValue="">
                                        <option value="" disabled>Choose a request type</option>
                                        {REQUEST_TYPES.map((t) => (
                                            <option key={t.value} value={t.value}>{t.label}</option>
                                        ))}
                                    </select>
                                    <p className="lg-help">
                                        {/* Inline glossary so users don't have to hunt through the policy. */}
                                        Not sure which one applies? <Link href="/privacy#your-privacy-rights">See descriptions in the Privacy Policy</Link>.
                                    </p>
                                </div>

                                <div>
                                    <label htmlFor="jurisdiction" className="lg-label">Where are you a resident? (optional)</label>
                                    <select id="jurisdiction" name="jurisdiction" className="lg-input be-input" defaultValue="">
                                        {JURISDICTIONS.map((j) => (
                                            <option key={j.value} value={j.value}>{j.label}</option>
                                        ))}
                                    </select>
                                    <p className="lg-help">
                                        This helps us apply the correct response deadline. If you leave this blank, we apply the strictest deadline.
                                    </p>
                                </div>

                                <div>
                                    <label htmlFor="description" className="lg-label">Anything else we should know? (optional)</label>
                                    <textarea id="description" name="description" rows={5} maxLength={2000} className="lg-input be-input" />
                                    <p className="lg-help">
                                        For example, specific records to delete, an alternate email address you used, or the AI decision you would like reviewed.
                                    </p>
                                </div>

                                {error && (
                                    <p className="lg-error">{error}</p>
                                )}

                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="lg-btn"
                                    style={{
                                        cursor: submitting ? 'not-allowed' : 'pointer',
                                        opacity: submitting ? 0.7 : 1,
                                        alignSelf: 'flex-start',
                                    }}
                                >
                                    {submitting ? 'Submitting…' : 'Submit Request'}
                                </button>

                                <p className="lg-help">
                                    By submitting this form, you confirm that the information is accurate and consent to our
                                    processing it in order to respond to your request. Read our{' '}
                                    <Link href="/privacy">Privacy Policy</Link>.
                                </p>
                            </form>
                        )}
                    </article>
                </div>
            </div>
        </>
    );
}
