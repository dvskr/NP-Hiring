'use client';

import { brand } from '@/config/brand';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { config } from '@/lib/config';
import { trackPostJobFormOpen, trackViewPostJobPage } from '@/lib/analytics';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import ScreeningQuestionsBuilder from '@/components/ScreeningQuestionsBuilder';
import SisterBoardPostJobHint from '@/components/sister-board/SisterBoardPostJobHint';
import { Building2, MapPin, FileText, DollarSign, Rocket, ChevronRight, ChevronLeft, Check, Loader2, Trash2, Upload } from 'lucide-react';
import { EXPERIENCE_BUCKETS } from '@/lib/experience-label';
import {
  EMPLOYER_SPECIALTY_SLUGS,
  EMPLOYER_SETTING_TAGS,
  EMPLOYER_POPULATION_TAGS,
} from '@/lib/pseo/category-tagger';
import { categoryFilterLabel } from '@/lib/filters';
import JdStarterPanel from '@/components/post-job/JdStarterPanel';
import { LogIn } from 'lucide-react';
import { EmpZone } from '@/components/employer/ui';
import { StepWorldShell } from '@/components/post-job/StepWorldShell';
import '@/components/employer/marketing/berry-editorial.css';
import ConfirmDialog, { type ConfirmConfig } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/ToastProvider';
import { useRerenderAtPromoEnd } from '@/lib/hooks/useRerenderAtPromoEnd';
import 'react-quill-new/dist/quill.snow.css';

const ReactQuill = dynamic(() => import('react-quill-new'), { ssr: false });

import { jobPostingSchema, type JobPostingFormData } from './_lib/job-posting-schema';
import {
  hasMeaningfulDraftContent,
  shouldDismissResumeBanner,
  type DraftValues,
} from './_lib/draft-hydration';
import { LOCAL_DRAFT_SAVED_AT_KEY, deviceDraftIsNewer, localDraftSavedAt } from './_lib/local-job-draft';
import { postJobPricingCopy } from './_lib/post-job-pricing-copy';

const workModes = ['Remote', 'Hybrid', 'In-Person'] as const;
const jobTypes = ['Full-Time', 'Part-Time', 'Contract', 'Per Diem'] as const;
const salaryPeriods = [
  { value: 'hourly', label: 'Hourly' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'annual', label: 'Annual' },
] as const;

const BENEFIT_OPTIONS = [
  'Health Insurance', 'Dental & Vision', 'PTO / Vacation',
  'CME Allowance', 'Malpractice Coverage', '401k / Retirement',
  'Loan Repayment', 'Flexible Schedule', 'Sign-on Bonus',
  'Relocation Assistance', 'Tuition Reimbursement', 'Life Insurance',
] as const;

// P1 #20: the specialty picker and the SETTING/POPULATION selects are
// driven by the taxonomy registry via lib/pseo/category-tagger.ts — the
// same maps the classifier consumes, so an employer's structured answers
// land the post on the right /jobs/<slug> pages without substring guessing.
const SPECIALTY_OPTIONS: ReadonlyArray<{ value: string; label: string }> =
  EMPLOYER_SPECIALTY_SLUGS.map((slug) => ({ value: slug, label: categoryFilterLabel(slug) }));

const SETTING_OPTIONS: readonly string[] = Object.keys(EMPLOYER_SETTING_TAGS);

const POPULATION_OPTIONS: readonly string[] = Object.keys(EMPLOYER_POPULATION_TAGS);

/* ═══ Clay Design Tokens ═══ */
const cardBase: React.CSSProperties = {
  background: '#FFFFFF',
  borderRadius: '20px',
  border: '1px solid rgba(0,0,0,0.06)',
  boxShadow: '6px 6px 16px rgba(0,0,0,0.06), -3px -3px 10px rgba(255,255,255,0.8), inset 1px 1px 2px rgba(255,255,255,0.6), inset -1px -1px 1px rgba(0,0,0,0.02)',
};

const clayInput: React.CSSProperties = {
  width: '100%', padding: '12px 16px', fontSize: '14px',
  borderRadius: '14px', border: '1px solid rgba(0,0,0,0.08)',
  background: '#F5F6F8', color: '#1A2E35',
  boxShadow: 'inset 2px 2px 4px rgba(0,0,0,0.05), inset -1px -1px 2px rgba(255,255,255,0.5)',
  outline: 'none', fontFamily: 'inherit',
  transition: 'all 0.2s ease',
};

const clayInputError: React.CSSProperties = {
  ...clayInput,
  border: '1.5px solid #EF4444',
  boxShadow: 'inset 2px 2px 4px rgba(239,68,68,0.06), inset -1px -1px 2px rgba(255,255,255,0.5)',
};

const clayBtn: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: '8px',
  padding: '12px 24px', borderRadius: '14px',
  fontSize: '14px', fontWeight: 600,
  border: '1px solid rgba(255,255,255,0.5)',
  boxShadow: '4px 4px 10px rgba(0,0,0,0.06), -2px -2px 6px rgba(255,255,255,0.7), inset 1px 1px 2px rgba(255,255,255,0.6)',
  cursor: 'pointer', transition: 'all 0.2s ease',
  textDecoration: 'none',
};

const clayPill: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  padding: '10px 20px', borderRadius: '14px',
  fontSize: '14px', fontWeight: 500,
  border: '1px solid rgba(0,0,0,0.06)',
  boxShadow: 'inset 2px 2px 4px rgba(0,0,0,0.04), inset -1px -1px 2px rgba(255,255,255,0.4)',
  cursor: 'pointer', transition: 'all 0.2s ease',
  background: '#F5F6F8', color: '#6B7F8A',
};

const clayPillActive: React.CSSProperties = {
  ...clayPill,
  background: 'linear-gradient(145deg, #BE185D, #9D174D)',
  color: '#fff',
  border: '1px solid rgba(255,255,255,0.3)',
  boxShadow: '3px 3px 8px rgba(190,24,93,0.2), inset 1px 1px 2px rgba(255,255,255,0.15)',
};

const STEPS = [
  { id: 1, label: 'Company', icon: Building2, fields: ['title', 'companyName', 'companyWebsite', 'contactEmail'] },
  { id: 2, label: 'Role', icon: MapPin, fields: ['location', 'mode', 'jobType', 'minYearsExperience'] },
  { id: 3, label: 'Description', icon: FileText, fields: ['description'] },
  { id: 4, label: 'Details', icon: DollarSign, fields: ['salaryMin', 'salaryMax', 'salaryPeriod', 'applyUrl'] },
  { id: 5, label: 'Plan', icon: Rocket, fields: ['pricingTier'] },
];

function LoadingFallback() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '80px 0' }}>
      <div style={{
        width: '36px', height: '36px', borderRadius: '50%',
        border: '3px solid #E5E7EB', borderTopColor: '#BE185D',
        animation: 'spin 0.8s linear infinite',
      }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

/* ═══ Saved Indicator ═══
   Quiet, always-visible autosave status pill — mirrors LinkedIn / Indeed.
   States:
     idle    → nothing yet ("All changes auto-save"; "Saved on this device"
               for a signed-out visitor, whose draft stays in this browser)
     saving  → request in flight ("Saving…" + spinner)
     saved   → most recent save succeeded ("Saved Xs ago")
     error   → most recent save failed ("Couldn't save — will retry")
*/
function SavedIndicator({
  status,
  lastSavedAt,
  deviceOnly = false,
}: {
  status: 'idle' | 'saving' | 'saved' | 'error';
  lastSavedAt: Date | null;
  /** Signed out: the draft is kept in this browser only, never on the server. */
  deviceOnly?: boolean;
}) {
  // Clock lives in state so render stays pure (no Date.now() during render).
  // Seeded one macrotask after commit (established deferred set-state-in-
  // effect pattern), then rolled forward every 30s so "Saved 5s ago" becomes
  // "Saved 35s ago" etc. without manual intervention. The interval is cheap.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (status !== 'saved' || !lastSavedAt) return;
    const seed = setTimeout(() => setNow(Date.now()), 0);
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      clearTimeout(seed);
      clearInterval(id);
    };
  }, [status, lastSavedAt]);

  const label = (() => {
    if (status === 'saving') return 'Saving…';
    if (status === 'error') return 'Could not save. Will retry.';
    if (status === 'saved' && lastSavedAt) {
      // Until the deferred seed resolves (or when a fresh save makes the
      // stored clock older than lastSavedAt), elapsed clamps into the
      // "just now" branch — matching what the live clock would have shown.
      const seconds = now === null ? 0 : Math.floor((now - lastSavedAt.getTime()) / 1000);
      if (seconds < 5) return 'Saved just now';
      if (seconds < 60) return `Saved ${seconds}s ago`;
      const minutes = Math.floor(seconds / 60);
      if (minutes < 60) return `Saved ${minutes}m ago`;
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return `Saved ${hours}h ago`;
      return 'Saved earlier today';
    }
    return deviceOnly ? 'Saved on this device' : 'All changes auto-save';
  })();

  // The resting pill ("Saved on this device" signed out, "All changes
  // auto-save" signed in) is the clay page's slate #5A6B73, as the page's
  // other greys are (contrast only, the clay look kept): 5.1:1 on its
  // #F5F6F8. The #94A3B8 it wore read at about 2.6:1 (H-N2, F-N1).
  const color =
    status === 'error' ? '#B45309' :
    status === 'saving' ? '#9D174D' :
    status === 'saved' ? '#9D174D' :
    '#5A6B73';

  const bg =
    status === 'error' ? '#FEF3C7' :
    status === 'saving' || status === 'saved' ? '#ECFDF5' :
    '#F5F6F8';

  return (
    <span
      role="status"
      aria-live="polite"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '5px 12px',
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 600,
        color,
        background: bg,
        border: '1px solid rgba(0,0,0,0.04)',
      }}
    >
      {status === 'saving' ? (
        <Loader2 size={11} className="animate-spin" />
      ) : (
        <span
          aria-hidden
          style={{
            display: 'inline-block', width: 7, height: 7, borderRadius: '50%',
            background: status === 'saved' ? '#10B981' : status === 'error' ? '#D97706' : '#CBD5E1',
          }}
        />
      )}
      {label}
    </span>
  );
}

/* ═══ Step Progress Bar ═══ */
function StepProgressBar({ currentStep, onStepClick, completedSteps }: {
  currentStep: number;
  onStepClick: (step: number) => void;
  completedSteps: Set<number>;
}) {
  return (
    <div style={{
      ...cardBase, padding: '16px 24px', marginBottom: '24px',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      gap: '4px', overflow: 'hidden',
    }}>
      {STEPS.map((step, i) => {
        const Icon = step.icon;
        const isActive = step.id === currentStep;
        const isCompleted = completedSteps.has(step.id);
        const isClickable = isCompleted || step.id <= currentStep;

        return (
          <div key={step.id} className="step-item" style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
            <button
              onClick={() => isClickable && onStepClick(step.id)}
              className="step-btn"
              style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                padding: '8px 12px', borderRadius: '12px',
                background: isActive
                  ? 'linear-gradient(145deg, #BE185D, #9D174D)'
                  : isCompleted ? '#D1FAE5' : '#F5F6F8',
                // Every step's name stays readable: a step not reached yet is
                // the way ahead. The slate reads 5.1:1 on its grey pill and the
                // emerald 4.8:1 on its mint one; the lighter grey, dimmed by
                // half, read at about 1.6:1, and the brighter green at 3.3:1.
                color: isActive ? '#fff' : isCompleted ? '#047857' : '#5A6B73',
                border: 'none', cursor: isClickable ? 'pointer' : 'default',
                fontSize: '12px', fontWeight: 600,
                boxShadow: isActive
                  ? '3px 3px 8px rgba(190,24,93,0.2), inset 1px 1px 2px rgba(255,255,255,0.15)'
                  : 'inset 1px 1px 2px rgba(0,0,0,0.03)',
                transition: 'all 0.25s ease',
                whiteSpace: 'nowrap',
              }}
            >
              {isCompleted && !isActive ? <Check size={14} /> : <Icon size={14} />}
              <span className="step-label">{step.label}</span>
            </button>
            {i < STEPS.length - 1 && (
              <div className="step-line" style={{
                flex: 1, height: '2px', margin: '0 8px',
                background: isCompleted ? '#10B981' : '#E5E7EB',
                borderRadius: '1px', transition: 'background 0.3s ease',
                minWidth: '16px',
              }} />
            )}
          </div>
        );
      })}
      <style>{`
        @media (max-width: 640px) {
          .step-label { display: none; }
          .step-btn { padding: 8px !important; }
        }
        /* A phone: shorter lines between the steps, so the last step is not
           cut by the card's edge on a screen of 360 pixels, and it ends at
           that edge instead of leaving a gap after it. */
        @media (max-width: 760px) {
          .step-line { min-width: 4px !important; margin: 0 4px !important; }
          .step-item:last-of-type { flex: 0 0 auto !important; }
        }
      `}</style>
    </div>
  );
}


function PostJobContent() {
  const router = useRouter();
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const [currentStep, setCurrentStep] = useState(1);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  const [salaryCompetitive, setSalaryCompetitive] = useState(false);
  const [draftLoaded, setDraftLoaded] = useState(false);
  // True only when hydration actually filled fields from an existing
  // draft. Used to gate the "Welcome back" banner so it never shows on
  // a fresh empty session.
  const [hydratedFromExisting, setHydratedFromExisting] = useState(false);
  // Banner dismissal is sticky: flips true the first time an auto-save
  // carries an actual edit after hydration, and stays true. Without this
  // latch, the banner blinked in/out on every save because the visibility
  // was gated on `saveStatus !== 'saving'`.
  const [bannerDismissed, setBannerDismissed] = useState(false);
  // Values as they stood right after a draft was restored. An auto-save
  // that only echoes these back (no employer edit) leaves the banner up.
  const restoredSnapshotRef = useRef<DraftValues | null>(null);
  // Auto-save state. Mirrors LinkedIn/Indeed:
  //   idle    — nothing to save yet (form empty, or auto-save disabled)
  //   saving  — request in flight
  //   saved   — most recent save succeeded; show "Saved Xs ago"
  //   error   — most recent save failed; surface for diagnostic only
  type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  // F3: paid-posting funnel gate. Combines the server-checked availability
  // signal (ENABLE_PAID_POSTING flag + stripeConfigured, via
  // /api/create-checkout/availability) with the free-quota status so an
  // employer whose next post REQUIRES payment learns BEFORE filling the
  // form that paid posting isn't open yet — instead of 503ing at Pay.
  const [paidGateLoading, setPaidGateLoading] = useState(true);
  const [showPaidComingSoon, setShowPaidComingSoon] = useState(false);
  // The pricing sentences are decided as the wizard renders
  // (postJobPricingCopy below); this gives a wizard left open over
  // config.promoEndsAt the render that switches them.
  useRerenderAtPromoEnd();

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
    setValue,
    watch,
    trigger,
    getValues,
  } = useForm<JobPostingFormData>({
    resolver: zodResolver(jobPostingSchema),
    defaultValues: {
      pricingTier: 'pro',
      salaryCompetitive: false,
      salaryPeriod: 'annual',
      benefits: [],
      applyOnPlatform: false,
      // Experience: defaults left unset so the Zod refine forces the
      // employer to pick a bucket. newGradFriendly defaults false.
      newGradFriendly: false,
      experienceQualifier: '',
    },
  });

  const salaryPeriod = watch('salaryPeriod');
  const selectedSpecialty = watch('specialty');

  // P7: pricing-funnel analytics — landed on post-job page
  useEffect(() => {
    trackViewPostJobPage();
  }, []);

  // Auth + role gate. Allowlist approach: only 'employer' and 'admin' may
  // post jobs. Any other signed-in account (job_seeker, missing role, future
  // roles) is blocked by the in-page "Wrong Account Type" screen rendered
  // below. A signed-out visitor fills the form and creates the employer
  // account on the preview, before publishing.
  // No silent router.push — the in-page block tells the user what's wrong
  // and gives them a sign-out path.
  useEffect(() => {
    async function checkUser() {
      try {
        const { createClient } = await import('@/lib/supabase/client');
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        setUser(user);
        if (user) {
          // Use the server-side /api/auth/profile endpoint (Prisma + DATABASE_URL,
          // bypasses RLS and auto-recovers profiles whose supabase_id was relinked).
          // The previous direct supabase.from('user_profiles') query was blocked
          // by RLS for browser anon-key callers, returning null → "unknown" role
          // even when the header dropdown — which uses this same endpoint —
          // correctly showed the user as Employer.
          let role: string | null = null;
          try {
            const profileRes = await fetch('/api/auth/profile');
            if (profileRes.ok) {
              const profile = await profileRes.json();
              role = profile?.role ?? null;
            }
          } catch {
            // Network failure → treated as unknown; render path below handles it.
          }
          setUserRole(role);
          // Employers and admins proceed to the form; their sign-in email is
          // suggested once the draft is restored (below). For all other
          // roles (job_seeker / null / unknown) the render path below shows
          // the wrong-account-type screen.
        }
      } catch (e) {
        console.error('Auth check failed', e);
      } finally {
        setIsAuthLoading(false);
      }
    }
    checkUser();
  }, []);

  // F3: resolve the paid-posting gate once auth/role are known. Fails OPEN on
  // any fetch error — the checkout APIs still return a stable 503 code, and
  // the preview/checkout pages re-check. Never block posting on a transient
  // status-fetch failure.
  useEffect(() => {
    if (isAuthLoading) return;
    if (!user || (userRole !== 'employer' && userRole !== 'admin')) {
      setPaidGateLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const [availabilityRes, quotaRes] = await Promise.all([
          fetch('/api/create-checkout/availability'),
          fetch('/api/employer/free-quota-status'),
        ]);
        if (cancelled || !availabilityRes.ok || !quotaRes.ok) return;
        const availability = await availabilityRes.json();
        const quota = await quotaRes.json();
        if (cancelled) return;
        // Only employers who would be routed to PAID checkout are gated:
        // eligible and quoted a paid rung (intro / pro). Employers whose next
        // post is free — launch promo or a 5-post pack credit — proceed, as
        // do edge cases the quota API rejects for other reasons; their path
        // never reaches Stripe.
        const nextPostRequiresPayment = quota?.eligible === true && quota?.willBeFree === false;
        if (availability?.available === false && nextPostRequiresPayment) {
          setShowPaidComingSoon(true);
        }
      } catch {
        // Fail open — see comment above.
      } finally {
        if (!cancelled) setPaidGateLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isAuthLoading, user, userRole]);

  // Hydration priority:
  //   1. ?resume=<token> — legacy email-link path (kept for back-compat)
  //   2. Server-side auth-anchored draft (the new primary path), unless the
  //      copy on this device changed more recently: a visitor who filled the
  //      form signed out and then logged in keeps that newer work.
  //   3. localStorage cache (offline / fast-path before /api/job-draft round-trip)
  // Whichever wins, fields get prefilled and `draftLoaded` flips true.
  // Waits for the auth check, because the server draft belongs to an account:
  // a signed-out visitor goes straight to the copy on this device.
  useEffect(() => {
    if (isAuthLoading) return;
    // Every restore path runs through here so the resume banner and its
    // dismissal snapshot can never drift apart between paths.
    const markRestored = (restored: DraftValues) => {
      if (!hasMeaningfulDraftContent(restored)) return;
      restoredSnapshotRef.current = getValues() as DraftValues;
      setHydratedFromExisting(true);
    };

    const loadFormData = async () => {
      const repostId = searchParams.get('repost');
      if (repostId && user && (userRole === 'employer' || userRole === 'admin')) {
        try {
          const response = await fetch(`/api/employer/jobs/${encodeURIComponent(repostId)}/as-draft`);
          const result = await response.json();
          if (response.ok && result.draft) {
            const formData = result.draft;
            Object.keys(formData).forEach((key: string) => {
              setValue(key as keyof JobPostingFormData, formData[key as keyof JobPostingFormData]);
            });
            if (formData.companyLogoUrl) setLogoPreview(formData.companyLogoUrl);
            markRestored(formData);
            setDraftLoaded(true);
            return;
          }
        } catch (err) {
          console.error('Error loading repost draft:', err);
        }
      }

      const resumeToken = searchParams.get('resume');

      // Path 1 — legacy token-based resume
      if (resumeToken) {
        try {
          const response = await fetch(`/api/job-draft?token=${resumeToken}`);
          const result = await response.json();
          if (response.ok && result.success) {
            const formData = result.formData;
            Object.keys(formData).forEach((key: string) => {
              setValue(key as keyof JobPostingFormData, formData[key as keyof JobPostingFormData]);
            });
            if (formData.salaryCompetitive) setSalaryCompetitive(true);
            if (formData.companyLogoUrl) setLogoPreview(formData.companyLogoUrl);
            setLastSavedAt(new Date());
            setSaveStatus('saved');
            markRestored(formData);
            setDraftLoaded(true);
            return;
          }
        } catch (err) {
          console.error('Error loading draft via token:', err);
        }
      }

      // Path 2 — server-side auth-anchored draft. Silently returns
      // null when no draft exists. Skipped for a signed-out visitor.
      if (user) {
        try {
          const res = await fetch('/api/job-draft', { cache: 'no-store' });
          if (res.ok) {
            const data = await res.json();
            const deviceCopyIsNewer = deviceDraftIsNewer(localDraftSavedAt(localStorage), data?.draft?.savedAt);
            if (data?.draft?.formData && !deviceCopyIsNewer) {
              const formData = data.draft.formData as JobPostingFormData;
              Object.keys(formData).forEach((key: string) => {
                setValue(key as keyof JobPostingFormData, formData[key as keyof JobPostingFormData]);
              });
              if (formData.salaryCompetitive) setSalaryCompetitive(true);
              if (formData.companyLogoUrl) setLogoPreview(formData.companyLogoUrl);
              setLastSavedAt(new Date(data.draft.savedAt));
              setSaveStatus('saved');
              markRestored(formData);
              setDraftLoaded(true);
              return;
            }
          }
        } catch (err) {
          console.error('Error loading server-side draft:', err);
        }
      }

      // Path 3 — localStorage fallback (anonymous-friendly + survives
      // when the API is briefly unreachable).
      const savedData = localStorage.getItem('jobFormData');
      if (savedData) {
        try {
          const parsedData: JobPostingFormData = JSON.parse(savedData);
          Object.keys(parsedData).forEach((key: string) => {
            setValue(key as keyof JobPostingFormData, parsedData[key as keyof JobPostingFormData]);
          });
          if (parsedData.salaryCompetitive) setSalaryCompetitive(true);
          if (parsedData.companyLogoUrl) setLogoPreview(parsedData.companyLogoUrl);
          // Only treated as restored when it has meaningful content, not
          // just defaults that the form would set anyway.
          markRestored(parsedData);
        } catch (err) {
          console.error('Error loading saved form data:', err);
        }
      }
      setDraftLoaded(true);
    };
    loadFormData();
  }, [setValue, getValues, searchParams, isAuthLoading, user]);

  // Suggest the sign-in email once the draft is restored, and only while the
  // field is empty, so a restored draft's contact email is never overwritten.
  useEffect(() => {
    if (!draftLoaded || !user) return;
    if (userRole !== 'employer' && userRole !== 'admin') return;
    if (user.email && !getValues('contactEmail')) {
      setValue('contactEmail', user.email);
      // A suggestion is not an employer edit: fold it into the restored
      // snapshot so it does not dismiss the resume banner.
      if (restoredSnapshotRef.current) {
        restoredSnapshotRef.current = { ...restoredSnapshotRef.current, contactEmail: user.email };
      }
    }
  }, [draftLoaded, user, userRole, getValues, setValue]);

  // Funnel step: the form is on screen, for a signed-out visitor or an
  // employer. Fired once, after the auth check and the paid-posting gate
  // settle; the wrong-account and paid-posting-coming-soon screens are not
  // the form.
  const formOpenTrackedRef = useRef(false);
  useEffect(() => {
    if (isAuthLoading || paidGateLoading || showPaidComingSoon || formOpenTrackedRef.current) return;
    if (user && userRole !== 'employer' && userRole !== 'admin') return;
    formOpenTrackedRef.current = true;
    trackPostJobFormOpen(!!user);
  }, [isAuthLoading, paidGateLoading, showPaidComingSoon, user, userRole]);

  // Auto-save loop. Watches the live form state and POSTs the entire
  // form data to /api/job-draft a few seconds after typing stops.
  // Mirrors LinkedIn/Indeed:
  //   - No "Save Draft" button needed — saves happen invisibly.
  //   - Localstorage is mirrored in parallel for instant reload + offline.
  //   - Skipped before draftLoaded so we don't overwrite a server draft
  //     with the initial empty form values during hydration.
  //   - Skipped when the serialized payload matches the previous save
  //     (form re-renders without real content changes — like opening a
  //     subsection — don't trigger redundant POSTs).
  //   - Debounce tuned to 3.5s so steady typing produces ~1 save every
  //     few seconds rather than per pause, staying well clear of the
  //     /api/job-draft rate-limit ceiling.
  const watchedFormData = watch();
  const lastSavedPayloadRef = useRef<string>('');
  useEffect(() => {
    if (!draftLoaded) return;

    // Serialize once; the same string anchors both the dedup check and
    // the eventual POST body so they can't drift.
    const serializedFormData = JSON.stringify(watchedFormData);

    // Don't fire the server save for trivial empty state — the
    // post-mount initial render before any user input.
    const hasMeaningful = hasMeaningfulDraftContent(watchedFormData as DraftValues);

    // Mirror to localStorage every change — costs nothing, gives the
    // user an instant reload-recover experience. The time is stamped only
    // when the content really changed, so it says when the work was done
    // (hydration path 2 compares it with the server draft).
    try {
      if (localStorage.getItem('jobFormData') !== serializedFormData) {
        localStorage.setItem('jobFormData', serializedFormData);
        if (hasMeaningful) localStorage.setItem(LOCAL_DRAFT_SAVED_AT_KEY, new Date().toISOString());
      }
    } catch {
      // localStorage might be full or disabled in private mode. Non-fatal.
    }

    if (!hasMeaningful) return;

    // Don't fire when not authenticated.
    if (!user || (userRole !== 'employer' && userRole !== 'admin')) return;

    // Don't fire when nothing has actually changed since the last
    // successful save. react-hook-form's watch() returns a new object
    // reference per render even when values are identical, so without
    // this dedup the debounce keeps re-arming with the same payload.
    if (serializedFormData === lastSavedPayloadRef.current) return;

    const handle = setTimeout(async () => {
      // Re-read inside the closure so a stale closure doesn't POST
      // older content than what's currently in the editor.
      const payload = JSON.stringify(watchedFormData);
      if (payload === lastSavedPayloadRef.current) return;
      setSaveStatus('saving');
      // Permanently dismiss the resume banner on the first save that
      // carries an employer edit. A save that only echoes the restored
      // draft back (the first debounce after a reload) leaves it up.
      if (shouldDismissResumeBanner(restoredSnapshotRef.current, watchedFormData as DraftValues)) {
        setBannerDismissed(true);
      }
      try {
        const res = await fetch('/api/job-draft', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            formData: watchedFormData,
            email: watchedFormData.contactEmail || undefined,
          }),
        });
        if (!res.ok) {
          setSaveStatus('error');
          return;
        }
        const body = await res.json();
        lastSavedPayloadRef.current = payload;
        setLastSavedAt(body?.savedAt ? new Date(body.savedAt) : new Date());
        setSaveStatus('saved');
      } catch {
        setSaveStatus('error');
      }
    }, 3_500);

    return () => clearTimeout(handle);
    // Re-fire whenever any tracked field changes. watch() returns a new
    // object reference per re-render, but the form library only triggers
    // re-renders when fields actually change, so this is debounce-safe.
  }, [watchedFormData, draftLoaded, user, userRole]);

  // Pre-fill company fields from the employer's most recent posting after
  // draft/localStorage hydration is done. Only fills fields that are still
  // empty — never overwrites a resumed draft or the user's in-progress edits.
  useEffect(() => {
    if (!draftLoaded) return;
    // The endpoint requires a signed-in employer; firing it while
    // unauthenticated produces a console 401 on every anonymous landing
    // (the in-page block UI handles the unauth case anyway).
    if (!user || (userRole !== 'employer' && userRole !== 'admin')) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/employer/profile-snapshot');
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled || !data?.found || !data.profile) return;

        const current = getValues();
        // A prefill is not an employer edit: fold it into the restored
        // snapshot so it does not dismiss the resume banner.
        const foldIntoSnapshot = (field: keyof JobPostingFormData, value: string) => {
          if (restoredSnapshotRef.current) {
            restoredSnapshotRef.current = { ...restoredSnapshotRef.current, [field]: value };
          }
        };
        const fill = (field: keyof JobPostingFormData, value: string | undefined) => {
          if (value && !current[field]) {
            setValue(field, value as never, { shouldDirty: false, shouldValidate: false });
            foldIntoSnapshot(field, value);
          }
        };

        fill('companyName', data.profile.companyName);
        fill('companyWebsite', data.profile.companyWebsite);

        if (data.profile.companyLogoUrl && !current.companyLogoUrl) {
          setValue('companyLogoUrl', data.profile.companyLogoUrl, { shouldDirty: false });
          foldIntoSnapshot('companyLogoUrl', data.profile.companyLogoUrl);
          setLogoPreview(data.profile.companyLogoUrl);
        }
      } catch { /* silent — pre-fill is best-effort */ }
    })();
    return () => { cancelled = true; };
  }, [draftLoaded, getValues, setValue, user, userRole]);

  const quillModules = useMemo(() => ({
    toolbar: [
      [{ 'header': [2, 3, false] }],
      ['bold', 'italic', 'underline'],
      [{ 'list': 'ordered' }, { 'list': 'bullet' }],
      ['link'],
      ['clean'],
    ],
  }), []);

  const quillFormats = useMemo(() => [
    'header', 'bold', 'italic', 'underline', 'list', 'link',
  ], []);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast('Logo must be under 2MB', 'error'); return; }
    if (!file.type.startsWith('image/')) { toast('Please upload an image file', 'error'); return; }
    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload/company-logo', { method: 'POST', body: formData });
      if (!res.ok) { const err = await res.json(); throw new Error(err.error || 'Upload failed'); }
      const { url } = await res.json();
      setValue('companyLogoUrl', url);
      setLogoPreview(url);
    } catch (err) {
      console.error('Logo upload failed:', err);
      setLogoPreview(URL.createObjectURL(file));
    } finally {
      setUploadingLogo(false);
    }
  };

  const onSubmit = async (data: JobPostingFormData) => {
    localStorage.setItem('jobFormData', JSON.stringify(data));
    router.push('/post-job/preview');
  };

  // Auto-save replaces the old "Save Draft" button — see the auto-save
  // useEffect above. No handleSaveDraft anymore.

  // Confirm dialog state — shared with the rest of the app via
  // components/ui/ConfirmDialog. Used by Clear Draft (destructive).
  const [confirm, setConfirm] = useState<ConfirmConfig | null>(null);

  const performClearDraft = async () => {
    setConfirm(null);
    localStorage.removeItem('jobFormData');
    localStorage.removeItem(LOCAL_DRAFT_SAVED_AT_KEY);
    // Screening questions live in their own key, so clearing the draft used to
    // leave the previous role's questions (and their knockout rules, which
    // reject applicants) attached to whatever was posted next.
    localStorage.removeItem('jobScreeningQuestions');
    // Also wipe the server-side draft so it doesn't re-hydrate on next
    // visit. Best-effort — local clear is the user-facing source of
    // truth and a failed DELETE still leaves the page in a sane state.
    // A signed-out visitor has no server draft.
    if (user) {
      try {
        await fetch('/api/job-draft', { method: 'DELETE' });
      } catch {
        // Non-fatal.
      }
    }
    // AI generation quota is server-side now (per-day, not per-draft),
    // so clearing the draft no longer resets it. The cap rolls over
    // at midnight Central Time regardless.
    const url = new URL(window.location.href);
    url.searchParams.delete('resume');
    window.history.replaceState({}, '', url.toString());
    window.location.reload();
  };

  const handleClearDraft = () => {
    setConfirm({
      title: 'Clear this draft?',
      description: 'All entered data will be lost. This cannot be undone.',
      confirmLabel: 'Clear draft',
      variant: 'danger',
      onConfirm: performClearDraft,
    });
  };

  const handleCompetitiveChange = (checked: boolean) => {
    setSalaryCompetitive(checked);
    setValue('salaryCompetitive', checked);
    if (checked) { setValue('salaryMin', null); setValue('salaryMax', null); }
  };

  // Per-step validation
  const validateCurrentStep = async (): Promise<boolean> => {
    const stepFields = STEPS[currentStep - 1].fields as (keyof JobPostingFormData)[];
    // For step 4, skip salary validation if competitive is checked
    if (currentStep === 4 && salaryCompetitive) {
      const fieldsToValidate = stepFields.filter(f => !['salaryMin', 'salaryMax', 'salaryPeriod'].includes(f));
      if (fieldsToValidate.length === 0) return true;
      return await trigger(fieldsToValidate);
    }
    // For step 4, also skip applyUrl if using platform apply
    if (currentStep === 4 && watch('applyOnPlatform')) {
      const fieldsToValidate = stepFields.filter(f => f !== 'applyUrl');
      if (fieldsToValidate.length === 0) return true;
      return await trigger(fieldsToValidate);
    }
    const result = await trigger(stepFields);
    return result;
  };

  const handleNext = async () => {
    const isValid = await validateCurrentStep();
    if (isValid) {
      setCompletedSteps(prev => new Set([...prev, currentStep]));
      if (currentStep < 5) {
        setCurrentStep(currentStep + 1);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleStepClick = (step: number) => {
    if (step <= currentStep || completedSteps.has(step)) {
      setCurrentStep(step);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if (isAuthLoading) return <LoadingFallback />;

  // A signed-out visitor gets the whole form (owner decision 2026-11-25,
  // replacing the sign-up wall, so a visitor sees the form and a preview
  // before creating an account). The draft stays on this device, nothing
  // account-bound is called, and the account is created on the preview,
  // before the post is published. Every API behind the form, the preview
  // and the checkout still requires an employer account. The wizard's h1
  // below is what a signed-out visitor (and a crawler that renders the
  // client bundle) sees (live-review item 7-vii).
  const signedOut = !user;

  // Allowlist gate: only employers and admins reach the form. Every other
  // signed-in account (job seekers, accounts with missing/unknown role) gets
  // the wrong-account screen — the API also enforces this, but blocking at
  // the page level prevents wasted form-fill effort and confusing 403s on
  // submit.
  if (user && userRole !== 'employer' && userRole !== 'admin') {
    const roleLabel = userRole === 'job_seeker'
      ? 'Job Seeker'
      : userRole
        ? `${userRole.charAt(0).toUpperCase()}${userRole.slice(1)}`
        : 'unknown';
    return (
      <div style={{ maxWidth: '560px', margin: '0 auto', padding: '48px 16px' }}>
        <div style={{ ...cardBase, padding: '40px 32px', textAlign: 'center' }}>
          <div style={{ fontSize: '36px', marginBottom: '12px' }}>⚠️</div>
          <h2 style={{ fontSize: '20px', fontWeight: 700, fontFamily: 'var(--font-lora), Georgia, serif', color: '#1A2E35', margin: '0 0 8px' }}>
            Wrong Account Type
          </h2>
          <p style={{ fontSize: '14px', color: '#6B7F8A', margin: '0 0 20px', lineHeight: 1.5 }}>
            You are logged in as <strong>{roleLabel}</strong>. Posting a job requires an Employer account.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <Link href="/jobs" style={{ ...clayBtn, justifyContent: 'center', background: '#FDF2F8', color: '#BE185D', border: '1px solid rgba(190,24,93,0.2)' }}>
              Browse jobs instead
            </Link>
            <button
              type="button"
              onClick={async () => {
                const { createClient } = await import('@/lib/supabase/client');
                const supabase = createClient();
                await supabase.auth.signOut();
                router.refresh();
                router.push('/signup?role=employer');
              }}
              style={{ ...clayBtn, width: '100%', justifyContent: 'center', background: '#FEF3C7', color: '#92400E', border: '1px solid #FDE68A' }}
            >
              Sign out and create an Employer account
            </button>
          </div>
        </div>
      </div>
    );
  }

  // F3: hold the form until the paid-posting gate resolves so an employer
  // who would dead-end at a closed checkout never starts the wizard.
  if (paidGateLoading) return <LoadingFallback />;

  // F3: "Paid posting coming soon" — shown INSTEAD of the form when this
  // employer's next post requires payment but paid posting isn't open yet
  // (ENABLE_PAID_POSTING off, or Stripe not configured).
  if (showPaidComingSoon) {
    return (
      <div style={{ maxWidth: '560px', margin: '0 auto', padding: '48px 16px' }}>
        <div style={{ ...cardBase, padding: '40px 32px', textAlign: 'center' }}>
          <div style={{
            width: '56px', height: '56px', borderRadius: '18px', margin: '0 auto 16px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'linear-gradient(145deg, #BE185D, #9D174D)',
            boxShadow: '4px 4px 10px rgba(190,24,93,0.2), inset 1px 1px 2px rgba(255,255,255,0.2)',
          }}>
            <Rocket size={24} color="#fff" />
          </div>
          <h2 style={{ fontSize: '22px', fontWeight: 700, fontFamily: 'var(--font-lora), Georgia, serif', color: '#1A2E35', margin: '0 0 8px' }}>
            Paid posting is coming soon
          </h2>
          <p style={{ fontSize: '14px', color: '#6B7F8A', margin: '0 0 28px', lineHeight: 1.5 }}>
            Your next post requires payment, and paid posting is not
            open on {brand.name} yet. Email us and we will notify you as soon as
            checkout is ready.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <Link href="/employer/dashboard" style={{
              ...clayBtn, justifyContent: 'center',
              background: 'linear-gradient(145deg, #BE185D, #9D174D)', color: '#fff',
              boxShadow: '4px 4px 10px rgba(190,24,93,0.2), inset 1px 1px 2px rgba(255,255,255,0.15)',
            }}>
              Go to your dashboard
            </Link>
            <a href={`mailto:${brand.email.replyTo}`} style={{
              ...clayBtn, justifyContent: 'center', background: '#F5F6F8', color: '#6B7F8A',
            }}>
              Contact support
            </a>
          </div>
        </div>
      </div>
    );
  }

  /* ═══ Label Helper ═══ */
  const Label = ({ children, required, htmlFor }: { children: React.ReactNode; required?: boolean; htmlFor?: string }) => (
    <label htmlFor={htmlFor} style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#1A2E35', marginBottom: '8px' }}>
      {children} {required && <span style={{ color: '#EF4444' }}>*</span>}
    </label>
  );

  const ErrorMsg = ({ message }: { message?: string }) =>
    message ? <p style={{ marginTop: '6px', fontSize: '12px', fontWeight: 500, color: '#EF4444' }}>{message}</p> : null;

  // The promo or the ladder, decided on this render (never at module load),
  // so the wizard stops saying "free" at config.promoEndsAt with no deploy.
  const pricingCopy = postJobPricingCopy();

  return (
    <EmpZone className="pj-zone np-ed">
      <div className="ek-page" data-width="narrow" style={{ paddingTop: '14px', paddingBottom: '120px', maxWidth: 860 }}>
        {/* Live-review item 7-vii: the page's single visible h1, above the
            wizard, and the one a signed-out visitor (or a crawler that
            renders the client bundle) sees. Step titles stay h2s. */}
        <header style={{ marginBottom: '16px' }}>
          <h1
            style={{
              margin: 0,
              fontFamily: 'var(--npe-serif)',
              fontWeight: 400,
              fontSize: 'clamp(28px, 3vw, 36px)',
              lineHeight: 1.12,
              color: '#3A1626',
            }}
          >
            Post a {brand.niche.long} job
          </h1>
          <p style={{ margin: '6px 0 0', fontSize: 15, lineHeight: 1.5, color: '#4E3440' }}>
            {pricingCopy.subtitle}
          </p>
        </header>

        {/* Signed out: say plainly that no account is needed yet, where the
            draft is kept, and when the account comes in. */}
        {signedOut && (
          <div
            role="note"
            style={{
              marginBottom: 14,
              padding: '11px 16px',
              borderRadius: 16,
              background: '#FBE3EC',
              border: '1px solid #EED0DC',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px 16px',
            }}
          >
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.45, color: '#4E3440', flex: '1 1 280px' }}>
              <strong style={{ color: '#3A1626' }}>No account needed to start.</strong> Saved on this device as you type; create your employer account before publishing.
            </p>
            <Link
              href="/login?next=/post-job"
              className="np-ed-btn np-ed-btn-outline"
              style={{ minHeight: 34, padding: '0 14px', fontSize: 12.5 }}
            >
              <LogIn size={13} aria-hidden="true" />
              <span>I have an account: log in</span>
            </Link>
          </div>
        )}

        {/* Resume banner — shown ONLY on initial hydration of an
            existing draft, and dismissed permanently after the first
            auto-save fires (bannerDismissed latch). Earlier version
            gated on `saveStatus !== 'saving'`, which made the banner
            flicker in and out on every save. */}
        {hydratedFromExisting && !bannerDismissed && (
          <div style={{
            ...cardBase, padding: '12px 16px', marginBottom: '16px',
            background: '#FDF2F8', border: '1px solid #FBCFE8',
          }}>
            <p style={{ fontSize: '13px', fontWeight: 600, color: '#BE185D', margin: 0 }}>
              ✓ Resumed your unfinished post with all fields restored. Auto-saving as you go.
            </p>
          </div>
        )}

        {/* Saved indicator — always visible above the step bar. Never
            unmounts between saves; only the inner content (Saving… /
            Saved Xs ago) changes. */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '8px' }}>
          <SavedIndicator status={saveStatus} lastSavedAt={lastSavedAt} deviceOnly={signedOut} />
        </div>

        {/* Progress Bar */}
        <StepProgressBar
          currentStep={currentStep}
          onStepClick={handleStepClick}
          completedSteps={completedSteps}
        />

        <form id="job-post-form" onSubmit={handleSubmit(onSubmit)}>

          {/* ═══ STEP 1: Company Info ═══ */}
          {currentStep === 1 && (
            <StepWorldShell step={1} title="The role and company" lede="The job title, clinic details, and contact email candidates look for first.">

              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {/* Job Title */}
                <div>
                  <Label required htmlFor="title">Job Title</Label>
                  <input type="text" id="title" placeholder={`e.g. Remote ${brand.niche.short} (Telehealth)`}
                    {...register('title')}
                    style={errors.title ? clayInputError : clayInput}
                  />
                  <ErrorMsg message={errors.title?.message} />
                </div>

                {/* Company Name */}
                <div>
                  <Label required htmlFor="companyName">Company Name</Label>
                  <input type="text" id="companyName" placeholder="e.g. Mindful Health Partners"
                    {...register('companyName')}
                    style={errors.companyName ? clayInputError : clayInput}
                  />
                  <ErrorMsg message={errors.companyName?.message} />
                </div>

                {/* Company Website */}
                <div>
                  <Label htmlFor="companyWebsite">Company Website</Label>
                  <input type="url" id="companyWebsite" placeholder="https://www.example.com"
                    {...register('companyWebsite')}
                    style={errors.companyWebsite ? clayInputError : clayInput}
                  />
                  <ErrorMsg message={errors.companyWebsite?.message} />
                </div>

                {/* Contact Email */}
                <div>
                  <Label required htmlFor="contactEmail">Contact Email</Label>
                  <p style={{ fontSize: '12px', color: '#5A6B73', margin: '-4px 0 8px' }}>
                    Use your company email (not Gmail or Yahoo) to verify your identity.
                  </p>
                  <input type="email" id="contactEmail" placeholder="hiring@yourcompany.com"
                    {...register('contactEmail')}
                    style={errors.contactEmail ? clayInputError : clayInput}
                  />
                  <ErrorMsg message={errors.contactEmail?.message} />
                </div>

                {/* Company Logo */}
                <div>
                  <Label>Company Logo</Label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    {logoPreview && (
                      <img src={logoPreview} alt="Logo" style={{
                        width: '52px', height: '52px', borderRadius: '14px', objectFit: 'cover',
                        border: '1px solid rgba(0,0,0,0.06)',
                        boxShadow: '2px 2px 6px rgba(0,0,0,0.06)',
                      }} />
                    )}
                    {/* Uploads are stored against an employer account, so a
                        signed-out visitor adds the logo after signing up. */}
                    {signedOut ? (
                      <span style={{ fontSize: '12px', color: '#4B5E68', lineHeight: 1.5 }}>
                        You can add a logo after you create your account.
                      </span>
                    ) : (
                      <>
                        <label style={{ ...clayBtn, background: '#F5F6F8', color: '#6B7F8A', padding: '10px 16px', fontSize: '13px' }}>
                          <Upload size={14} />
                          {uploadingLogo ? 'Uploading...' : logoPreview ? 'Change Logo' : 'Upload Logo'}
                          <input type="file" accept="image/*" onChange={handleLogoUpload} style={{ display: 'none' }} disabled={uploadingLogo} />
                        </label>
                        <span style={{ fontSize: '11px', color: '#5A6B73' }}>PNG or JPG, max 2MB</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </StepWorldShell>
          )}

          {/* ═══ STEP 2: Role Details ═══ */}
          {currentStep === 2 && (
            <div style={{ ...cardBase, padding: '28px 24px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 700, fontFamily: 'var(--font-lora), Georgia, serif', color: '#1A2E35', margin: '0 0 24px' }}>
                Role Details
              </h2>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                {/* Location */}
                <div>
                  <Label required htmlFor="location">Location</Label>
                  <input type="text" id="location" placeholder="e.g. Remote, New York NY"
                    {...register('location')}
                    style={errors.location ? clayInputError : clayInput}
                  />
                  <ErrorMsg message={errors.location?.message} />
                </div>

                {/* Work Mode */}
                <div>
                  <Label required>Work Mode</Label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                    {workModes.map((mode) => (
                      <label key={mode} style={{ cursor: 'pointer' }}>
                        <input type="radio" value={mode} {...register('mode')} style={{ display: 'none' }} />
                        <div style={watch('mode') === mode ? clayPillActive : clayPill}>
                          {mode}
                        </div>
                      </label>
                    ))}
                  </div>
                  <ErrorMsg message={errors.mode?.message} />
                </div>

                {/* Job Type */}
                <div>
                  <Label required>Job Type</Label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                    {jobTypes.map((type) => (
                      <label key={type} style={{ cursor: 'pointer' }}>
                        <input type="radio" value={type} {...register('jobType')} style={{ display: 'none' }} />
                        <div style={watch('jobType') === type ? clayPillActive : clayPill}>
                          {type}
                        </div>
                      </label>
                    ))}
                  </div>
                  <ErrorMsg message={errors.jobType?.message} />
                </div>

                {/* Years of Experience */}
                <div>
                  <Label required>Years of Experience Required</Label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                    {EXPERIENCE_BUCKETS.map((bucket) => {
                      const isActive = watch('minYearsExperience') === bucket.min;
                      return (
                        <label key={bucket.min} style={{ cursor: 'pointer' }}>
                          <input
                            type="radio"
                            value={bucket.min}
                            checked={isActive}
                            onChange={() => {
                              setValue('minYearsExperience', bucket.min, { shouldValidate: true });
                              setValue('maxYearsExperience', bucket.max);
                            }}
                            style={{ display: 'none' }}
                          />
                          <div style={isActive ? clayPillActive : clayPill}>{bucket.label}</div>
                        </label>
                      );
                    })}
                  </div>
                  <ErrorMsg message={errors.minYearsExperience?.message} />
                  {/* "Also open to new grads" — only shown when a non-zero
                      bucket is selected. The 0-min bucket already implies
                      new-grad-friendly. */}
                  {typeof watch('minYearsExperience') === 'number' && watch('minYearsExperience') > 0 && (
                    <label
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: '8px',
                        marginTop: '12px', cursor: 'pointer',
                        fontSize: '13px', color: '#4B5563',
                      }}
                    >
                      <input
                        type="checkbox"
                        {...register('newGradFriendly')}
                        style={{ accentColor: '#BE185D', width: '16px', height: '16px' }}
                      />
                      Also open to exceptional new grads
                    </label>
                  )}
                  {/* Optional 80-char qualifier — shown on the JD page, never
                      on the card. Lets the employer capture nuance
                      ("psych ICU background preferred"). */}
                  <div style={{ marginTop: '12px' }}>
                    <Label htmlFor="experienceQualifier">
                      Additional note <span style={{ fontWeight: 400, color: '#5A6B73' }}>(optional, 80 chars)</span>
                    </Label>
                    <input
                      type="text"
                      id="experienceQualifier"
                      maxLength={80}
                      placeholder={`e.g. Prefer inpatient ${brand.niche.short} experience`}
                      {...register('experienceQualifier')}
                      style={errors.experienceQualifier ? clayInputError : clayInput}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                      <ErrorMsg message={errors.experienceQualifier?.message} />
                      <span style={{ fontSize: '11px', color: '#5A6B73' }}>
                        {(watch('experienceQualifier') || '').length}/80
                      </span>
                    </div>
                  </div>
                </div>

                {/* NP Specialty — registry-driven (P1 #20). The value is the
                    canonical taxonomy slug, so the classifier can trust it
                    directly instead of substring-guessing from the title.

                    ⚠️ PENDING API WIRING — do not add helper copy that
                    promises placement until this is closed. Neither job-create
                    route forwards this field, and neither writes
                    Job.categoryTags for employer posts, so the value is
                    captured on the draft and then dropped:
                      - app/api/jobs/post-free/route.ts  (destructures a fixed
                        field list; `specialty` is not in it)
                      - app/api/create-checkout/route.ts (same shape)
                    Fix is one call in each, no migration needed — the tags
                    land in the existing Job.categoryTags column:
                      categoryTags: classifyJobTags({ title, description,
                        jobType, isRemote, setting, population, specialty })
                    The classifier side is already done and tested here:
                    EMPLOYER_SPECIALTY_SLUGS / EMPLOYER_SETTING_TAGS /
                    EMPLOYER_POPULATION_TAGS in lib/pseo/category-tagger.ts.

                    No backfill can cover for this.
                    scripts/backfill-category-tags.ts IS the live caller of
                    the explicit-field path, but it can only read columns that
                    exist: it passes Job.setting and Job.population (so the
                    legacy + LLM vocabulary does get resolved on a
                    `--force --apply` run) while there is
                    no Job.specialty column to read at all.
                    The value below is only ever resolvable at insert time,
                    by the two routes above. */}
                <div>
                  <Label htmlFor="specialty">NP Specialty <span style={{ fontWeight: 400, color: '#5A6B73' }}>(optional)</span></Label>
                  <select id="specialty" {...register('specialty')} style={clayInput} defaultValue="">
                    <option value="">Select a specialty...</option>
                    {SPECIALTY_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                  </select>
                  {/* Sister board hint (owner decision 2026-10-12): post on
                      both boards. Renders for the sister board's specialty only. */}
                  <SisterBoardPostJobHint specialty={selectedSpecialty} />
                </div>

                {/* Clinical Setting */}
                <div>
                  <Label htmlFor="setting">Clinical Setting <span style={{ fontWeight: 400, color: '#5A6B73' }}>(optional)</span></Label>
                  <select id="setting" {...register('setting')} style={clayInput} defaultValue="">
                    <option value="">Select a setting...</option>
                    {SETTING_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>

                {/* Patient Population */}
                <div>
                  <Label htmlFor="population">Patient Population <span style={{ fontWeight: 400, color: '#5A6B73' }}>(optional)</span></Label>
                  <select id="population" {...register('population')} style={clayInput} defaultValue="">
                    <option value="">Select a population...</option>
                    {POPULATION_OPTIONS.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* ═══ STEP 3: Job Description ═══ */}
          {currentStep === 3 && (
            <div style={{ ...cardBase, padding: '28px 24px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 700, fontFamily: 'var(--font-lora), Georgia, serif', color: '#1A2E35', margin: '0 0 24px' }}>
                Job Description
              </h2>

              <div>
                <Label required>Description</Label>

                {/* Enterprise-quality JD starter: empty-state 3-path hero
                    (Template / AI / Blank) when the editor is empty, plus
                    a post-generation toolbar (Regenerate / Shorter / Longer
                    / Change tone / Undo) once an AI draft is loaded.
                    Modals handle template selection and AI-input forms.
                    See components/post-job/JdStarterPanel.tsx. */}
                <JdStarterPanel
                  description={watch('description') || ''}
                  onChange={(next) => setValue('description', next, { shouldValidate: true })}
                  formContext={{
                    role: watch('title') || '',
                    setting: watch('setting') || '',
                    employer: watch('companyName') || '',
                    location: watch('location') || '',
                    benefits: watch('benefits') || [],
                  }}
                  signedIn={!signedOut}
                />

                <div style={{
                  borderRadius: '14px', overflow: 'hidden',
                  border: errors.description ? '1.5px solid #EF4444' : '1px solid rgba(0,0,0,0.08)',
                  boxShadow: 'inset 2px 2px 4px rgba(0,0,0,0.03)',
                }}>
                  <style>{`.ql-editor { min-height: 350px !important; font-size: 14px; } .ql-toolbar { border: none !important; border-bottom: 1px solid rgba(0,0,0,0.06) !important; background: #F5F6F8; } .ql-container { border: none !important; }`}</style>
                  <Controller
                    name="description"
                    control={control}
                    render={({ field }) => (
                      <ReactQuill
                        theme="snow"
                        value={field.value || ''}
                        onChange={(content: string) => {
                          const text = content.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
                          field.onChange(text.length > 0 ? content : '');
                        }}
                        modules={quillModules}
                        formats={quillFormats}
                        placeholder="Describe the role, responsibilities, requirements, benefits..."
                      />
                    )}
                  />
                </div>
                <ErrorMsg message={errors.description?.message} />
                <div style={{ marginTop: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <p style={{ fontSize: '11px', color: '#5A6B73', margin: 0 }}>Minimum 200 characters.</p>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: (watch('description') || '').replace(/<[^>]*>/g, '').length > 25000 ? '#EF4444' : '#94A3B8' }}>
                    {(watch('description') || '').replace(/<[^>]*>/g, '').length.toLocaleString()} / 25,000
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* ═══ STEP 4: Compensation & Apply ═══ */}
          {currentStep === 4 && (
            <div style={{ ...cardBase, padding: '28px 24px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 700, fontFamily: 'var(--font-lora), Georgia, serif', color: '#1A2E35', margin: '0 0 24px' }}>
                Compensation & Application
              </h2>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

                {/* Salary */}
                <div>
                  <Label required={!salaryCompetitive}>Salary Range</Label>

                  {/* Pay Period Pills */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                    {salaryPeriods.map((period) => (
                      <label key={period.value} style={{ cursor: salaryCompetitive ? 'not-allowed' : 'pointer', opacity: salaryCompetitive ? 0.5 : 1 }}>
                        <input type="radio" value={period.value} disabled={salaryCompetitive} {...register('salaryPeriod')} style={{ display: 'none' }} />
                        <div style={!salaryCompetitive && salaryPeriod === period.value ? clayPillActive : { ...clayPill, padding: '8px 16px', fontSize: '13px' }}>
                          {period.label}
                        </div>
                      </label>
                    ))}
                  </div>

                  {/* Min / Max */}
                  <div style={{ display: 'flex', gap: '12px', marginBottom: '8px' }}>
                    <div style={{ flex: 1 }}>
                      <input type="number" inputMode="numeric" placeholder={`Min ${salaryPeriod === 'hourly' ? '$/hr' : '$ ' + (salaryPeriod || 'annual')}`}
                        disabled={salaryCompetitive} {...register('salaryMin', { valueAsNumber: true })}
                        style={{ ...(salaryCompetitive ? { ...clayInput, opacity: 0.5, cursor: 'not-allowed' } : errors.salaryMin ? clayInputError : clayInput) }}
                      />
                      <ErrorMsg message={errors.salaryMin?.message} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <input type="number" inputMode="numeric" placeholder={`Max ${salaryPeriod === 'hourly' ? '$/hr' : '$ ' + (salaryPeriod || 'annual')}`}
                        disabled={salaryCompetitive} {...register('salaryMax', { valueAsNumber: true })}
                        style={{ ...(salaryCompetitive ? { ...clayInput, opacity: 0.5, cursor: 'not-allowed' } : errors.salaryMax ? clayInputError : clayInput) }}
                      />
                      <ErrorMsg message={errors.salaryMax?.message} />
                    </div>
                  </div>
                  <ErrorMsg message={!salaryCompetitive ? errors.salaryPeriod?.message : undefined} />

                  {/* Competitive checkbox */}
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '4px 0' }}>
                    <input type="checkbox" checked={salaryCompetitive} onChange={(e) => handleCompetitiveChange(e.target.checked)}
                      style={{ width: '18px', height: '18px', accentColor: '#BE185D', borderRadius: '4px' }}
                    />
                    <span style={{ fontSize: '13px', color: '#6B7F8A' }}>Competitive salary (do not display a range)</span>
                  </label>
                </div>

                {/* Benefits */}
                <div>
                  <Label>Benefits & Perks</Label>
                  <div className="benefit-pills" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '8px' }}>
                    {BENEFIT_OPTIONS.map((benefit) => {
                      const selected = watch('benefits')?.includes(benefit);
                      return (
                        <label key={benefit} style={{ cursor: 'pointer' }}>
                          <input type="checkbox" value={benefit} {...register('benefits')} style={{ display: 'none' }} />
                          <div style={{
                            ...clayPill, padding: '8px 12px', fontSize: '12px', justifyContent: 'flex-start', gap: '6px',
                            ...(selected ? { background: '#D1FAE5', color: '#059669', border: '1px solid #A7F3D0', boxShadow: '2px 2px 5px rgba(5,150,105,0.08), inset 1px 1px 2px rgba(255,255,255,0.5)' } : {}),
                          }}>
                            {selected ? '✓' : '+'} {benefit}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Apply Method */}
                <div>
                  <Label required>How should candidates apply?</Label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {/* External */}
                    <label style={{
                      ...cardBase, padding: '14px 16px', cursor: 'pointer',
                      border: !watch('applyOnPlatform') ? '2px solid #BE185D' : '1px solid rgba(0,0,0,0.06)',
                      background: !watch('applyOnPlatform') ? '#FDF2F8' : '#fff',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                        <input type="radio" checked={!watch('applyOnPlatform')} onChange={() => setValue('applyOnPlatform', false)}
                          style={{ marginTop: '3px', accentColor: '#BE185D', width: '16px', height: '16px' }}
                        />
                        <div>
                          <span style={{ fontSize: '14px', fontWeight: 600, color: '#1A2E35' }}>External Application URL</span>
                        </div>
                      </div>
                    </label>

                    {/* Platform */}
                    <label style={{
                      ...cardBase, padding: '14px 16px', cursor: 'pointer',
                      border: watch('applyOnPlatform') ? '2px solid #BE185D' : '1px solid rgba(0,0,0,0.06)',
                      background: watch('applyOnPlatform') ? '#FDF2F8' : '#fff',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                        <input type="radio" checked={watch('applyOnPlatform') === true}
                          onChange={() => { setValue('applyOnPlatform', true); setValue('applyUrl', ''); }}
                          style={{ marginTop: '3px', accentColor: '#BE185D', width: '16px', height: '16px' }}
                        />
                        <div>
                          <span style={{ fontSize: '14px', fontWeight: 600, color: '#1A2E35' }}>Receive on {brand.name}</span>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '8px' }}>
                            {['Resume', 'Cover letter', 'Email alerts'].map(f => (
                              <span key={f} style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '8px', background: '#FCE7F3', color: '#BE185D', fontWeight: 500 }}>✓ {f}</span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </label>
                  </div>

                  {/* External URL input */}
                  {!watch('applyOnPlatform') && (
                    <div style={{ marginTop: '12px' }}>
                      <Label required htmlFor="applyUrl">Application URL</Label>
                      <input type="url" id="applyUrl" placeholder="https://www.example.com/careers/apply"
                        {...register('applyUrl')}
                        style={errors.applyUrl ? clayInputError : clayInput}
                      />
                      <ErrorMsg message={errors.applyUrl?.message} />
                    </div>
                  )}

                  {/* Platform apply: screening questions */}
                  {watch('applyOnPlatform') && (
                    <div style={{ marginTop: '16px' }}>
                      <ScreeningQuestionsBuilder />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ═══ STEP 5: Review Features ═══ */}
          {currentStep === 5 && (
            <div style={{ ...cardBase, padding: '28px 24px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 700, fontFamily: 'var(--font-lora), Georgia, serif', color: '#1A2E35', margin: '0 0 4px' }}>
                Your Posting Includes
              </h2>
              <p style={{ fontSize: '13px', color: '#5A6B73', margin: '0 0 24px' }}>{pricingCopy.packageIntro}</p>

              <div style={{
                ...cardBase, padding: '20px',
                background: '#FDF2F8', border: '1px solid #FBCFE8',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
                  <div style={{
                    width: '40px', height: '40px', borderRadius: '12px',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: 'linear-gradient(145deg, #BE185D, #9D174D)',
                    boxShadow: '3px 3px 8px rgba(190,24,93,0.2)',
                  }}>
                    <Check size={18} color="#fff" />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#1A2E35', margin: 0 }}>Full Package for Every Post</h3>
                    <p style={{ fontSize: '12px', color: '#6B7F8A', margin: '2px 0 0' }}>
                      {pricingCopy.packagePrice}
                    </p>
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {[`${config.durationDays}-day listing`, 'Featured badge', 'Top placement', 'Email alerts', `${config.limits.candidateUnlocksPerPosting} candidate unlocks`, `${config.limits.inmailsPerPosting} InMails`, 'Analytics'].map(f => (
                    <span key={f} style={{
                      fontSize: '11px', fontWeight: 500, padding: '4px 10px',
                      borderRadius: '10px', background: '#FCE7F3', color: '#BE185D',
                    }}>✓ {f}</span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </form>

        {/* ═══ Navigation Buttons ═══ */}
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          marginTop: '20px', gap: '12px', flexWrap: 'wrap',
        }}>
          {/* Left: Back + Draft Actions */}
          <div style={{ display: 'flex', gap: '8px' }}>
            {currentStep > 1 && (
              <button type="button" onClick={handleBack} className="wizard-nav-btn" style={{
                ...clayBtn, background: '#F5F6F8', color: '#6B7F8A', padding: '10px 18px', fontSize: '13px',
              }}>
                <ChevronLeft size={14} /> Back
              </button>
            )}
            {/* "Save Draft" removed 2026-05-14 — replaced by the
                auto-save loop above + the SavedIndicator at the top.
                The footer keeps Back + Clear + Continue, matching the
                LinkedIn / Indeed pattern. */}
            <button type="button" onClick={handleClearDraft} className="wizard-nav-btn" style={{
              ...clayBtn, background: '#fff', color: '#5A6B73', padding: '10px 14px', fontSize: '12px',
            }}>
              <Trash2 size={13} /> Clear
            </button>
          </div>

          {/* Right: Continue / Submit */}
          {currentStep < 5 ? (
            <button type="button" onClick={handleNext} className="wizard-next-btn" style={{
              ...clayBtn,
              background: 'linear-gradient(145deg, #BE185D, #9D174D)', color: '#fff',
              padding: '12px 28px', fontSize: '14px',
              boxShadow: '4px 4px 12px rgba(190,24,93,0.25), inset 1px 1px 2px rgba(255,255,255,0.15)',
            }}>
              Continue <ChevronRight size={16} />
            </button>
          ) : (
            <button type="submit" form="job-post-form" disabled={isSubmitting} className="wizard-next-btn" style={{
              ...clayBtn,
              background: 'linear-gradient(145deg, #BE185D, #9D174D)', color: '#fff',
              padding: '12px 28px', fontSize: '14px',
              boxShadow: '4px 4px 12px rgba(190,24,93,0.25), inset 1px 1px 2px rgba(255,255,255,0.15)',
              opacity: isSubmitting ? 0.6 : 1,
            }}>
              {isSubmitting ? (
                <><Loader2 size={16} className="animate-spin" /> Processing...</>
              ) : (
                <>Continue to Preview <ChevronRight size={16} /></>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Hover Styles */}
      <style>{`
        .wizard-nav-btn:hover { transform: translateY(-1px); }
        .wizard-next-btn:hover { transform: translateY(-1px); box-shadow: 6px 6px 16px rgba(190,24,93,0.3), inset 1px 1px 2px rgba(255,255,255,0.15) !important; }
        @keyframes spin { to { transform: rotate(360deg); } }
        /* A phone: the next button takes the rest of its row ("Continue to
           Preview" has a row of its own and left half of it blank). */
        @media (max-width: 760px) {
          .wizard-next-btn { flex: 1 1 auto; justify-content: center; }
        }
      `}</style>

      {confirm && (
        <ConfirmDialog
          {...confirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </EmpZone>
  );
}


export default function PostJobPage() {
  return (
    <>
      <BreadcrumbSchema items={[
        { name: 'Home', url: brand.baseUrl },
        { name: 'Post a Job', url: `${brand.baseUrl}/post-job` },
      ]} />
      <Suspense fallback={<LoadingFallback />}>
        <PostJobContent />
      </Suspense>
    </>
  );
}
