'use client';

import { useState, useEffect, useId } from 'react';
import { ArrowRight, BadgeCheck, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import BerryIconSvg from '@/components/berry/BerryIconSvg';
import { building } from '@/components/berry/icons/core';
import { hasLikelyAuthCookie } from '@/lib/auth-cookie';

/**
 * "Claim this profile" affordance for /companies/[slug].
 *
 * WHY A CLIENT COMPONENT. The profile page is ISR-cached (`revalidate = 3600`)
 * and that cache is shared by every visitor including Googlebot. Reading the
 * session on the server would either opt the whole route out of ISR — the
 * regression the `revalidate` comment at the top of page.tsx exists to prevent —
 * or bake one visitor's auth state into a page served to everyone. So the page
 * ships one identical HTML shell and this component resolves the viewer
 * client-side, exactly as components/ReportJobButton.tsx does on the equally
 * cached job-detail page.
 *
 * WHAT IT PROMISES. Nothing but "we will look at this". Submitting writes a
 * pending CompanyClaim row and changes no public pixel; only an admin approving
 * it at /admin/company-claims stamps Company.claimVerifiedAt and lights the
 * Claimed badge. The copy below says that in those words, because a claim CTA
 * that implies instant control over an employer's public page would be making a
 * promise the flow deliberately does not keep.
 *
 * THE PROMPT IS ONE SENTENCE (thin plan, CO deletions). It used to be four,
 * on every profile, above the fold of the page's least-used affordance. The
 * explanation of what a claim does and does not entitle an employer to now
 * sits in the confirmation after they submit. The form fields carry no hint
 * text (owner call, 2026-10-12). The prompt
 * text itself arrives as a prop so the wording lives in the one copy module
 * the copy lint covers (lib/pseo/listing-narrative.ts COMPANY_CLAIM_CTA)
 * rather than in a client bundle that cannot import it.
 *
 * ITS LOOK. The step renders only on the profile, so its classes (cpf-claim__*)
 * are styled by the profile's own sheet, ./profile-styles.ts: a building in a
 * small white arch beside the prompt, the berry button and a white form panel,
 * on the page's apricot band. The two fields also carry be-input, so the
 * site-wide INPUT STANDARDIZATION and INPUT COLORS in globals.css leave them
 * to that sheet (cream ground, ink text) instead of overriding it.
 */

interface ClaimProfileCtaProps {
    companyId: string;
    companyName: string;
    /** One-sentence prompt (COMPANY_CLAIM_CTA), supplied by the server page. */
    intro: string;
    /** Path to return to after signing in. */
    profilePath: string;
}

type Phase = 'idle' | 'form' | 'submitting' | 'success' | 'error';

const MAX_NOTE = 1000;
const MAX_ROLE = 120;

/** The building in its arch, beside every state of the step. */
const ARCH = (
    <span className="cpf-claim__arch" aria-hidden="true" data-phone-hide="">
        <BerryIconSvg size={72}>{building}</BerryIconSvg>
    </span>
);

export default function ClaimProfileCta({ companyId, companyName, intro, profilePath }: ClaimProfileCtaProps) {
    const [phase, setPhase] = useState<Phase>('idle');
    const [signedIn, setSignedIn] = useState<boolean | null>(null);
    const [role, setRole] = useState('');
    const [note, setNote] = useState('');
    const [errorMsg, setErrorMsg] = useState('');
    const fieldId = useId();

    // No session cookie (lib/auth-cookie.ts): signed out, said at once, and
    // the sign in library is never downloaded with the profile page. A
    // browser that may hold a session loads it and asks.
    useEffect(() => {
        if (!hasLikelyAuthCookie()) {
            setSignedIn(false);
            return;
        }
        let cancelled = false;
        void import('@/lib/supabase/client')
            .then(({ createClient }) => createClient().auth.getUser())
            .then(({ data: { user } }) => {
                if (!cancelled) setSignedIn(!!user);
            })
            .catch(() => {
                // Treat an auth-infra failure as "signed out": the sign-in path
                // still works, and a false "you're signed in" would send the
                // visitor into a form that can only 401.
                if (!cancelled) setSignedIn(false);
            });
        return () => { cancelled = true; };
    }, []);

    const submit = async () => {
        setPhase('submitting');
        setErrorMsg('');
        try {
            const res = await fetch('/api/companies/claim', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    companyId,
                    claimantRole: role.trim() || undefined,
                    note: note.trim() || undefined,
                }),
            });
            const data = await res.json().catch(() => ({} as { error?: string }));

            if (res.ok) {
                setPhase('success');
                return;
            }
            if (res.status === 401) {
                setPhase('error');
                setErrorMsg('Please sign in with your employer account to claim this profile.');
                setSignedIn(false);
                return;
            }
            if (res.status === 403) {
                setPhase('error');
                setErrorMsg('Profile claims come from employer accounts. Switch to (or create) your employer account and try again.');
                return;
            }
            setPhase('error');
            setErrorMsg(data.error || 'Could not submit your claim. Please try again.');
        } catch {
            setPhase('error');
            setErrorMsg('Network error. Please try again.');
        }
    };

    if (phase === 'success') {
        return (
            <section aria-labelledby={`${fieldId}-claim-heading`} className="cpf-claim__card">
                {ARCH}
                <div className="cpf-claim__body">
                    <h2 id={`${fieldId}-claim-heading`} className="cpf-claim__title">
                        <CheckCircle2 className="cpf-claim__check" aria-hidden="true" />
                        Claim submitted
                    </h2>
                    <p className="cpf-claim__intro">
                        Your claim is pending review. Once it is approved, a &ldquo;Claimed by
                        employer&rdquo; badge appears on this page. Listings and pay figures still
                        come from live job postings.
                    </p>
                </div>
            </section>
        );
    }

    return (
        <section aria-labelledby={`${fieldId}-claim-heading`} className="cpf-claim__card">
            {ARCH}
            <div className="cpf-claim__body">
                <h2 id={`${fieldId}-claim-heading`} className="cpf-claim__title">
                    Work at {companyName}?
                </h2>
                <p className="cpf-claim__intro">
                    {intro}
                </p>

                {signedIn === false && (
                    <a
                        href={`/login?redirectTo=${encodeURIComponent(profilePath)}`}
                        className="cpf-claim__go"
                    >
                        Sign in to claim this profile
                        <span className="cpf-go__arrow" aria-hidden="true"><ArrowRight size={18} /></span>
                    </a>
                )}

                {signedIn === true && phase === 'idle' && (
                    <button
                        type="button"
                        onClick={() => setPhase('form')}
                        className="cpf-claim__go"
                    >
                        Claim this profile
                        <span className="cpf-go__arrow" aria-hidden="true"><ArrowRight size={18} /></span>
                    </button>
                )}

                {signedIn === true && (phase === 'form' || phase === 'submitting' || phase === 'error') && (
                    <div className="cpf-claim__form">
                        <div>
                            <label htmlFor={`${fieldId}-role`}>
                                Your role at {companyName} <span>(optional)</span>
                            </label>
                            <input
                                id={`${fieldId}-role`}
                                type="text"
                                value={role}
                                maxLength={MAX_ROLE}
                                onChange={(e) => setRole(e.target.value)}
                                placeholder="Talent Acquisition Manager"
                                disabled={phase === 'submitting'}
                                className="cpf-claim__field be-input"
                            />
                        </div>
                        <div>
                            <label htmlFor={`${fieldId}-note`}>
                                Anything that helps us verify you <span>(optional)</span>
                            </label>
                            <textarea
                                id={`${fieldId}-note`}
                                value={note}
                                maxLength={MAX_NOTE}
                                rows={3}
                                onChange={(e) => setNote(e.target.value)}
                                placeholder="A careers page, your team page, or the address we should email."
                                disabled={phase === 'submitting'}
                                className="cpf-claim__field cpf-claim__field--note be-input"
                            />
                        </div>

                        {phase === 'error' && errorMsg && (
                            <p role="alert" className="cpf-claim__error">
                                <AlertCircle size={16} aria-hidden="true" />
                                <span>{errorMsg}</span>
                            </p>
                        )}

                        <div className="cpf-claim__row">
                            <button
                                type="button"
                                onClick={() => void submit()}
                                disabled={phase === 'submitting'}
                                className="cpf-claim__go cpf-claim__go--plain"
                            >
                                {phase === 'submitting'
                                    ? <><Loader2 size={18} className="animate-spin" aria-hidden="true" /> Submitting…</>
                                    : <><BadgeCheck size={18} aria-hidden="true" /> Submit claim</>}
                            </button>
                            <button
                                type="button"
                                onClick={() => { setPhase('idle'); setErrorMsg(''); }}
                                disabled={phase === 'submitting'}
                                className="cpf-claim__quiet"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
}
