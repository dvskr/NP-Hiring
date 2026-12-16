'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckCircle, Loader2, AlertTriangle, Copy, Check } from 'lucide-react';
import Link from 'next/link';
import { trackSubmitFreePost } from '@/lib/analytics';
import { brand } from '@/config/brand';
import { config } from '@/lib/config';

interface VerifiedSession {
  paid: boolean;
  processing?: boolean;
  jobTitle?: string;
  jobSlug?: string;
  dashboardToken?: string;
  isPublished?: boolean;
}

function SuccessContent() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get('session_id');
  const freeParam = searchParams.get('free');
  const modeParam = searchParams.get('mode');

  // No-charge posts don't go through Stripe — they post directly via
  // /api/jobs/post-free and redirect here with `?mode=promo` (launch period)
  // or `?mode=pack` (a 5-post pack credit; the Employer plan's `?mode=plan`
  // went with the plan's posting path). `?free=true` is the pre-ladder
  // spelling and still means "posted free during the promo". Nothing to
  // verify in any of these cases.
  const isPackMode = modeParam === 'pack';
  const isPromoMode = modeParam === 'promo' || freeParam === 'true';
  const isFreeMode = isPackMode || isPromoMode;

  const [state, setState] = useState<{
    loading: boolean;
    error: string | null;
    session: VerifiedSession | null;
  }>({
    loading: !isFreeMode && !!sessionId,
    error: null,
    session: null,
  });
  const [copiedLink, setCopiedLink] = useState(false);

  const shareUrl = state.session?.jobSlug
    ? `${brand.baseUrl.replace(/\/$/, '')}/jobs/${state.session.jobSlug}`
    : null;

  const copyShareUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Ignore clipboard permission denials
    }
  };

  useEffect(() => {
    // B85: do NOT wipe the draft up-front. The localStorage draft is the
    // employer's only copy of the form — clearing it before payment
    // verification means a failed/unpaid session forces a full re-type.
    // We clear only once the job is confirmed in: free posts land here
    // after /api/jobs/post-free succeeded, and paid posts clear when
    // Stripe reports the session as paid.
    // B81: the paid path previously cleared jobFormData but left
    // jobScreeningQuestions behind, leaking stale questions into the next
    // post — both keys are cleared together now.
    const clearJobDraft = () => {
      localStorage.removeItem('jobFormData');
      localStorage.removeItem('jobScreeningQuestions');
    };

    if (isFreeMode) {
      clearJobDraft();
      // P7: no-charge post conversion event (no Stripe purchase event fires
      // for promo / pack posts; the pack's own purchase event fired when it
      // was bought)
      const jobId = searchParams.get('jobId') ?? 'unknown';
      trackSubmitFreePost(jobId, isPackMode ? 'pack' : 'promo');
      return;
    }

    if (!sessionId) {
      // No session id and not free mode → user wandered here directly. Bounce.
      window.location.href = '/post-job';
      return;
    }

    // Verify the Stripe session server-side. Audit #1: don't trust the URL alone.
    // The webhook may not have processed yet, in which case we'll retry briefly.
    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 6; // ~12 seconds total

    const tick = async () => {
      try {
        const res = await fetch(`/api/verify-checkout-session?session_id=${encodeURIComponent(sessionId)}`);
        const data = await res.json();

        if (cancelled) return;

        if (res.status === 402) {
          // Stripe says unpaid — final state, no point retrying.
          setState({ loading: false, error: 'Payment was not completed. Please try again.', session: null });
          return;
        }

        if (res.status === 202 || data.processing) {
          // Stripe reports the session paid (202/processing only occur for
          // paid sessions) — the money is in, so the draft is safe to clear
          // even while activation lags. Idempotent across retries.
          clearJobDraft();
          // Webhook not yet processed. Retry up to maxAttempts.
          attempts += 1;
          if (attempts >= maxAttempts) {
            setState({
              loading: false,
              error: 'Payment received, but your job is still being activated. Refresh in a moment, or check your email for the confirmation link.',
              session: data,
            });
            return;
          }
          setTimeout(tick, 2000);
          return;
        }

        if (!res.ok || !data.paid) {
          setState({ loading: false, error: data.error || 'Could not verify payment.', session: null });
          return;
        }

        clearJobDraft();
        setState({ loading: false, error: null, session: data });
      } catch {
        if (cancelled) return;
        setState({ loading: false, error: 'Could not reach the server to verify payment.', session: null });
      }
    };

    tick();
    return () => { cancelled = true; };
  }, [sessionId, isFreeMode, isPackMode]);

  // ─── Clay design tokens (match post-job/preview/dashboard pages) ───
  const pageWrap: React.CSSProperties = {
    background: 'var(--be-cream)',
    minHeight: '100vh',
    padding: '0 16px 60px',
  };

  const clayCard: React.CSSProperties = {
    background: '#FFFFFF',
    borderRadius: '24px',
    border: '1px solid rgba(255,255,255,0.6)',
    boxShadow: '8px 8px 20px rgba(0,0,0,0.06), -4px -4px 12px rgba(255,255,255,0.9), inset 2px 2px 4px rgba(255,255,255,0.6), inset -1px -1px 2px rgba(0,0,0,0.02)',
    padding: '40px 32px',
  };

  const clayBtnPrimary: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
    padding: '14px 28px', borderRadius: '14px',
    fontSize: '15px', fontWeight: 700, color: '#fff',
    background: 'linear-gradient(145deg, #BE185D, #9D174D)',
    border: '1px solid rgba(255,255,255,0.3)',
    boxShadow: '4px 4px 12px rgba(190,24,93,0.25), -2px -2px 6px rgba(255,255,255,0.3), inset 1px 1px 2px rgba(255,255,255,0.15)',
    textDecoration: 'none', cursor: 'pointer', transition: 'all 0.2s ease',
    minWidth: '170px',
  };

  const clayBtnSecondary: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
    padding: '14px 28px', borderRadius: '14px',
    fontSize: '15px', fontWeight: 700, color: '#BE185D',
    background: '#FFFFFF',
    border: '1px solid rgba(190,24,93,0.25)',
    boxShadow: '4px 4px 10px rgba(0,0,0,0.05), -2px -2px 6px rgba(255,255,255,0.8), inset 1px 1px 2px rgba(255,255,255,0.6)',
    textDecoration: 'none', cursor: 'pointer', transition: 'all 0.2s ease',
    minWidth: '170px',
  };

  const clayBtnTertiary: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
    padding: '14px 28px', borderRadius: '14px',
    fontSize: '15px', fontWeight: 700, color: '#5A6B73',
    background: '#F5F0EB',
    border: '1px solid rgba(0,0,0,0.06)',
    boxShadow: 'inset 2px 2px 4px rgba(0,0,0,0.04), inset -1px -1px 2px rgba(255,255,255,0.5)',
    textDecoration: 'none', cursor: 'pointer', transition: 'all 0.2s ease',
    minWidth: '170px',
  };

  const headingStyle: React.CSSProperties = {
    fontSize: 'clamp(26px, 4vw, 34px)', fontWeight: 800,
    fontFamily: 'var(--font-lora), Georgia, serif',
    color: '#1A2E35', margin: '0 0 12px', lineHeight: 1.2,
  };

  if (state.loading) {
    return (
      <div style={pageWrap}>
        <div style={{ maxWidth: '640px', margin: '0 auto', paddingTop: '32px' }}>
          <div style={{ ...clayCard, textAlign: 'center' }}>
            <Loader2 style={{ width: '44px', height: '44px', margin: '0 auto 16px', color: '#BE185D', animation: 'spin 0.9s linear infinite' }} />
            <p style={{ fontSize: '16px', color: '#1A2E35', fontWeight: 600, margin: 0 }}>Verifying your payment…</p>
          </div>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (state.error) {
    return (
      <div style={pageWrap}>
        <div style={{ maxWidth: '640px', margin: '0 auto', paddingTop: '32px' }}>
          <div style={{ ...clayCard, textAlign: 'center' }}>
            <div style={{
              width: '72px', height: '72px', margin: '0 auto 20px',
              borderRadius: '20px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'linear-gradient(145deg, #FEF3C7, #FDE68A)',
              boxShadow: '4px 4px 12px rgba(245,158,11,0.18), inset 1px 1px 2px rgba(255,255,255,0.5)',
            }}>
              <AlertTriangle size={32} color="#92400E" />
            </div>
            <h1 style={headingStyle}>We&apos;re still verifying your payment</h1>
            <p style={{ fontSize: '15px', color: '#5A6B73', margin: '0 0 28px', lineHeight: 1.6 }}>{state.error}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'center' }}>
              <Link href="/employer/dashboard" style={clayBtnPrimary}>Go to Dashboard</Link>
              <Link href="/contact" style={clayBtnSecondary}>Contact Support</Link>
            </div>
            {sessionId && (
              <p style={{ marginTop: '24px', fontSize: '11px', color: '#5A6B73', fontFamily: 'monospace' }}>
                Reference: {sessionId.slice(0, 20)}…
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={pageWrap}>
      <div style={{ maxWidth: '640px', margin: '0 auto', paddingTop: '32px' }}>
        <div style={{ ...clayCard, textAlign: 'center' }}>
          {/* Success icon — claymorphic green badge */}
          <div style={{
            width: '80px', height: '80px', margin: '0 auto 24px',
            borderRadius: '24px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'linear-gradient(145deg, #10B981, #059669)',
            boxShadow: '6px 6px 16px rgba(16,185,129,0.28), -2px -2px 8px rgba(255,255,255,0.4), inset 1px 1px 2px rgba(255,255,255,0.25)',
          }}>
            <CheckCircle size={40} color="#fff" strokeWidth={2.5} />
          </div>

          <h1 style={headingStyle}>
            {isFreeMode ? 'Job Posted Successfully!' : 'Payment Successful!'}
          </h1>

          <p style={{ fontSize: '16px', color: '#5A6B73', margin: '0 0 6px', lineHeight: 1.6 }}>
            {state.session?.jobTitle
              ? <>Your job <strong style={{ color: '#1A2E35' }}>{state.session.jobTitle}</strong> is now live on {brand.name}.</>
              : isPackMode
                ? `Your job is live. Posted with your ${config.packPosts}-post pack.`
                : isPromoMode
                  ? `Your job is live. Free during our launch period through ${config.promoEndsLabel}.`
                  : 'Your job post is now live.'}
          </p>
          {/* The greys here are the darker shade of the page's blue grey
              (#5A6B73, 5.5:1 on the white card); #8A9BA6 and #B0BEC5 read
              at 2.9:1 and 1.9:1. */}
          <p style={{ fontSize: '14px', color: '#5A6B73', margin: '0 0 28px', lineHeight: 1.6 }}>
            {isFreeMode
              ? "We've sent a confirmation email with a link to your dashboard."
              : "We've sent a confirmation email with your receipt and a link to your dashboard."}
          </p>

          {/* No "What happens next" list: it restated the live message
              above and the dashboard button below (owner call, 2026-10-12). */}

          {shareUrl && (
            <div style={{
              background: '#FDF0F5',
              border: '1px solid #F0C4D7',
              borderRadius: '16px',
              padding: '14px 16px',
              marginBottom: '22px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              textAlign: 'left',
            }}>
              <div style={{ minWidth: 0, flex: '1 1 220px' }}>
                <div style={{ fontSize: '11.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#9C134F' }}>
                  Share your live listing
                </div>
                <div style={{ fontSize: '13px', color: '#3A1626', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {shareUrl}
                </div>
              </div>
              <button
                type="button"
                onClick={copyShareUrl}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '6px',
                  padding: '8px 14px', borderRadius: '999px',
                  background: '#B8185F', color: '#FFFFFF', border: 'none',
                  fontSize: '13px', fontWeight: 700, cursor: 'pointer',
                }}
              >
                {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedLink ? 'Copied' : 'Copy link'}</span>
              </button>
            </div>
          )}

          {/* Action buttons — flex-wrap so they grid nicely on mobile/desktop */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center' }}>
            <Link
              href={state.session?.dashboardToken
                ? `/employer/dashboard/${state.session.dashboardToken}`
                : '/employer/dashboard'}
              style={clayBtnPrimary}
            >
              Open Employer Desk
            </Link>
            <Link href="/employer/candidates" style={clayBtnSecondary}>
              Browse Talent Pool
            </Link>
            {state.session?.jobSlug && (
              <Link href={`/jobs/${state.session.jobSlug}`} style={clayBtnSecondary}>
                View Your Job
              </Link>
            )}
            <Link href="/post-job" style={clayBtnTertiary}>
              Post Another Job
            </Link>
          </div>

          {sessionId && (
            <p style={{ marginTop: '24px', fontSize: '11px', color: '#5A6B73', fontFamily: 'monospace' }}>
              Reference: {sessionId.slice(0, 20)}…
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function LoadingFallback() {
  return (
    <div style={{ background: 'var(--be-cream)', minHeight: '100vh', padding: '32px 16px' }}>
      <div style={{
        maxWidth: '640px', margin: '0 auto',
        background: '#FFFFFF', borderRadius: '24px',
        border: '1px solid rgba(255,255,255,0.6)',
        boxShadow: '8px 8px 20px rgba(0,0,0,0.06), -4px -4px 12px rgba(255,255,255,0.9), inset 2px 2px 4px rgba(255,255,255,0.6)',
        padding: '40px 32px', textAlign: 'center',
      }}>
        <Loader2 style={{ width: '44px', height: '44px', margin: '0 auto 16px', color: '#BE185D', animation: 'spin 0.9s linear infinite' }} />
        <p style={{ fontSize: '16px', color: '#1A2E35', fontWeight: 600, margin: 0 }}>Loading…</p>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

export default function SuccessPage() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <SuccessContent />
    </Suspense>
  );
}
