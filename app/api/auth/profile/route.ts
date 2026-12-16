import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { sanitizeText, sanitizeUrl } from '@/lib/sanitize'
import { verifyCsrf } from '@/lib/csrf'
import { syncToBeehiiv } from '@/lib/beehiiv'
import { sendSignupWelcomeEmail } from '@/lib/email-service'
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { inngest } from '@/lib/inngest/client'
import { ensureProfileFromAuth } from '@/lib/auth/ensure-profile'
import { toOwnResumePath } from '@/lib/resume-storage'
import { getAvatarUrl, toOwnAvatarPath } from '@/lib/supabase-storage'
import { isAvatarKey } from '@/lib/avatars/catalog'
import { withSignedAvatar } from '@/lib/avatar-url'
import { planPhoneSave, type PhoneSaveFields } from '@/lib/candidate-phone/consent'

// Shared include for _count used by completeness scoring
const profileInclude = {
  _count: {
    select: {
      licenses: true,
      certificationRecords: true,
      education: true,
      workExperience: true,
      screeningAnswers: true,
      openEndedResponses: true,
      candidateReferences: true,
    },
  },
} as const

// GET - Get current user's profile
export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user }, error } = await supabase.auth.getUser()

    if (error || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Same auto-create logic as lib/auth/protect.ts:requireAuth.
    // Centralised in lib/auth/ensure-profile.ts so the two paths can't
    // drift again — see that file's header for the full bug history.
    const profile = await ensureProfileFromAuth(prisma, user, {
      include: profileInclude,
      logSource: 'GET /api/auth/profile',
    })

    if (!profile) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
    }

    // The photo goes out as a link that expires (lib/avatar-url.ts), here and
    // in the POST and PATCH answers below. The settings page no longer sends
    // it back on save, so a link that failed to sign clears nothing.
    const signedProfile = await withSignedAvatar(profile)
    const avatarKey = isAvatarKey(user.user_metadata?.avatarKey) ? user.user_metadata.avatarKey : null
    return NextResponse.json({ ...signedProfile, avatarKey })
  } catch (error) {
    logger.error('Profile GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST - Create profile (called during signup)
//
// SECURITY: This endpoint historically accepted `supabaseId` and `role`
// from the request body without auth. That allowed an unauthenticated
// caller to POST `{ supabaseId: "<victim>", role: "admin" }` and elevate
// to admin. The fix:
//   1. Require an authenticated Supabase session — `supabase.auth.getUser()`
//   2. Use `user.id` and `user.email` from the session, not the body
//   3. Allow-list `role` to `job_seeker` or `employer` — `admin` can only
//      be granted by direct DB action
const ALLOWED_SIGNUP_ROLES = new Set(['job_seeker', 'employer'])

export async function POST(request: NextRequest) {
    // Rate limiting
    const rateLimitResult = await rateLimit(request, 'auth-profile', RATE_LIMITS.auth);
    if (rateLimitResult) return rateLimitResult;

  try {
    // Require an authenticated Supabase session before allowing profile
    // creation. The caller's identity comes from the session cookie, not
    // from the request body.
    const supabase = await createClient()
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()
    if (authError || !authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (!authUser.email) {
      return NextResponse.json({ error: 'Authenticated user has no email' }, { status: 400 })
    }

    const supabaseId = authUser.id
    const email = authUser.email

    const body = await request.json().catch(() => ({}))
    const {
      firstName: rawFirstName,
      lastName: rawLastName,
      role: rawRole,
      company: rawCompany,
      phone: rawPhone,
      wantJobHighlights,
      highlightsFrequency,
      newsletterOptIn
    } = body

    const firstName = rawFirstName ? sanitizeText(rawFirstName, 50) : null
    const lastName = rawLastName ? sanitizeText(rawLastName, 50) : null
    const company = rawCompany ? sanitizeText(rawCompany, 100) : null
    // The sign-up form sends no phone, so a re-call with a session wrote null
    // over the stored number. A phone counts only as non-empty text; removing
    // a number is done in Settings.
    const typedPhone = typeof rawPhone === 'string' ? sanitizeText(rawPhone, 20) : ''
    const phone = typedPhone === '' ? undefined : typedPhone

    // Allow-list role. Anything else (including the literal 'admin')
    // collapses to the safe default.
    const role: 'job_seeker' | 'employer' =
      typeof rawRole === 'string' && ALLOWED_SIGNUP_ROLES.has(rawRole)
        ? (rawRole as 'job_seeker' | 'employer')
        : 'job_seeker'

    // Block free email providers for employers
    if (role === 'employer') {
      const FREE_EMAIL_DOMAINS = [
        'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com',
        'aol.com', 'icloud.com', 'mail.com', 'protonmail.com',
        'ymail.com', 'live.com', 'msn.com', 'googlemail.com'
      ]

      const emailDomain = email.toLowerCase().split('@')[1]
      if (emailDomain && FREE_EMAIL_DOMAINS.includes(emailDomain)) {
        return NextResponse.json(
          { error: 'Please use your company email to sign up as an employer. Free email providers are not accepted.' },
          { status: 400 }
        )
      }
    }

    // Check if profile already exists
    const existingProfile = await prisma.userProfile.findUnique({
      where: { supabaseId }
    })

    // The number as Settings stores it (E.164 when it is a US number), written
    // only when the request carries one. Sign-up never turns "Let employers
    // call me about jobs" on, and a re-call that changes the number beside a
    // switch that is on turns it off (lib/candidate-phone/consent.ts).
    const phoneWrite = planPhoneSave(
      {
        role: existingProfile?.role ?? role,
        phone: existingProfile?.phone ?? null,
        phoneCallConsent: existingProfile?.phoneCallConsent === true,
        phoneCallConsentAt: existingProfile?.phoneCallConsentAt ?? null,
      },
      { phone },
      new Date(),
    )
    const phoneFields: PhoneSaveFields = phoneWrite.ok ? phoneWrite.data : {}

    // On UPDATE we deliberately omit `role` so an existing profile (who may
    // have been promoted to admin manually) can never be demoted via a
    // re-call of the signup endpoint.
    const profile = await prisma.userProfile.upsert({
      where: { supabaseId },
      update: {
        firstName,
        lastName,
        company,
        ...phoneFields,
      },
      create: {
        supabaseId,
        email,
        firstName,
        lastName,
        role,
        company,
        phone: phoneFields.phone ?? null,
      }
    })

    // Create leads for new signups — job seekers go to email_leads, employers go to employer_leads
    // IMPORTANT: EmailLead must be created BEFORE JobAlert (foreign key: JobAlert.email → EmailLead.email)
    if (!existingProfile) {
      try {
        if (role === 'employer') {
          // Employers go into employer_leads table
          const existingEmployerLead = await prisma.employerLead.findFirst({
            where: { contactEmail: email },
          })
          if (!existingEmployerLead) {
            await prisma.employerLead.create({
              data: {
                companyName: company || `${firstName || ''} ${lastName || ''}`.trim() || 'Unknown',
                contactEmail: email,
                contactName: [firstName, lastName].filter(Boolean).join(' ') || null,
                source: 'employer_signup',
                status: 'prospect',
              },
            })
          }
          logger.info('EmployerLead created for employer signup', { email })
        } else {
          // Job seekers go into email_leads table. The newsletter flag takes
          // the same explicit true as the Beehiiv sync below.
          const hasNewsletterOptIn = newsletterOptIn === true
          await prisma.emailLead.upsert({
            where: { email },
            update: {
              isSubscribed: true,
              newsletterOptIn: hasNewsletterOptIn ? true : undefined,
            },
            create: {
              email,
              source: 'signup',
              isSubscribed: true,
              newsletterOptIn: hasNewsletterOptIn,
            },
          })
          logger.info('EmailLead created for job seeker signup', { email })

          // The Beehiiv newsletter only with the form's newsletter opt-in
          // (fire-and-forget); it ran for every new seeker.
          // tests/regressions/newsletter-consent-signup-paths.test.ts
          if (hasNewsletterOptIn) {
            syncToBeehiiv(email, { utmSource: 'signup' })
          }
        }
      } catch (leadError) {
        logger.error('Failed to create lead', leadError)
      }
    }

    // Create JobAlert if user opted in (only for new signups)
    // Must run AFTER EmailLead creation above (FK constraint)
    if (!existingProfile && wantJobHighlights && role === 'job_seeker') {
      try {
        // Check if alert already exists for this email
        const existingAlert = await prisma.jobAlert.findFirst({
          where: { email }
        })

        if (!existingAlert) {
          await prisma.jobAlert.create({
            data: {
              email,
              name: 'Job Highlights',
              keyword: null,
              location: null,
              mode: null,
              jobType: null,
              minSalary: null,
              maxSalary: null,
              frequency: highlightsFrequency || 'daily',
              isActive: true,
              // Single opt-in: the user explicitly checked "job highlights"
              // during signup. The digest cron only sends to alerts with
              // confirmedAt set, so leaving it null makes this alert
              // permanently invisible to the sender.
              confirmedAt: new Date(),
              token: crypto.randomUUID(),
            }
          })
          logger.info('JobAlert created for new user', { email, frequency: highlightsFrequency })
        }
      } catch (alertError) {
        // Don't fail signup if alert creation fails
        logger.error('Failed to create JobAlert', alertError)
      }
    }

    // Welcome email is sent after email confirmation, not during signup

    return NextResponse.json(await withSignedAvatar(profile))
  } catch (error) {
    logger.error('Profile POST error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PATCH - Update profile fields
export async function PATCH(request: NextRequest) {
  // CSRF protection
  const csrfError = verifyCsrf(request);
  if (csrfError) return csrfError;

  try {
    const supabase = await createClient()
    const { data: { user }, error } = await supabase.auth.getUser()

    if (error || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()

    // Sanitize basic fields.
    //
    // Each field distinguishes three states:
    //   - key absent from body          → `undefined`  (don't touch the column)
    //   - key present but empty/null    → `null`       (clear the column)
    //   - key present with a value      → sanitized string
    //
    // Earlier this function used a `body.X ? ... : undefined` pattern, which
    // collapsed "cleared by the user" (empty string, falsy) into the same
    // `undefined` as "field omitted" — so clearing a field in the settings
    // form never persisted, and the response refilled the user's edit with
    // the stale DB value.
    const firstName = body.firstName !== undefined ? (body.firstName ? sanitizeText(body.firstName, 50) : null) : undefined
    const lastName = body.lastName !== undefined ? (body.lastName ? sanitizeText(body.lastName, 50) : null) : undefined
    // A phone that is not text (a number, an object) threw inside
    // sanitizeText and answered 500.
    if (body.phone !== undefined && body.phone !== null && typeof body.phone !== 'string') {
      return NextResponse.json({ error: 'Enter the phone number as text.' }, { status: 400 })
    }
    const phone = body.phone !== undefined ? (body.phone ? sanitizeText(body.phone, 20) : null) : undefined
    // "Let employers call me about jobs": sent by the Settings save beside the
    // phone it is for. Left out, it is left alone; anything but on or off is refused.
    if (body.phoneCallConsent !== undefined && typeof body.phoneCallConsent !== 'boolean') {
      return NextResponse.json({ error: 'Letting employers call you must be turned on or off.' }, { status: 400 })
    }
    const phoneCallConsent: boolean | undefined = body.phoneCallConsent
    const company = body.company !== undefined ? (body.company ? sanitizeText(body.company, 100) : null) : undefined

    // SECURITY (AUTH-PROFILE-1): avatarUrl and resumeUrl used to be stored as
    // sent, so a caller could point their own profile at another user's
    // object and every "own file" reader (signed link, export, parse, delete,
    // the purge cron) acted on it. A value now counts only when it names a key
    // in the caller's own upload folder; anything else is ignored (the key is
    // left out of the update, never a 400), and null still clears. /api/upload
    // already stores both columns after a real upload, so this write is only
    // the settings page repeating it; for the photo it now sends only the
    // null that removes it. A signed link from a response
    // (lib/avatar-url.ts) names the same key and is stored as the public URL.
    // A sign-in provider picture written by /auth/callback is kept by being
    // ignored. The avatar URL is rebuilt from the verified key so host and
    // bucket are ours. Tests: tests/regressions/resume-ownership-writers.test.ts.
    const ownAvatarPath = body.avatarUrl ? toOwnAvatarPath(body.avatarUrl, user.id) : null
    const avatarUrl = body.avatarUrl !== undefined
      ? (body.avatarUrl ? (ownAvatarPath ? getAvatarUrl(ownAvatarPath) : undefined) : null)
      : undefined
    const ownResumePath = body.resumeUrl ? toOwnResumePath(body.resumeUrl, user.id) : null
    const resumeUrl = body.resumeUrl !== undefined
      ? (body.resumeUrl ? (ownResumePath ?? undefined) : null)
      : undefined
    if (body.resumeUrl && !ownResumePath) {
      logger.warn('Profile PATCH: ignored a resumeUrl outside the caller\'s upload folder', { userId: user.id })
    }

    // Sanitize new PMHNP fields
    const headline = body.headline !== undefined ? (body.headline ? sanitizeText(body.headline, 120) : null) : undefined
    const bio = body.bio !== undefined ? (body.bio ? sanitizeText(body.bio, 500) : null) : undefined
    const certifications = body.certifications !== undefined ? (body.certifications ? sanitizeText(body.certifications, 500) : null) : undefined
    const licenseStates = body.licenseStates !== undefined ? (body.licenseStates ? sanitizeText(body.licenseStates, 500) : null) : undefined
    const specialties = body.specialties !== undefined ? (body.specialties ? sanitizeText(body.specialties, 500) : null) : undefined
    const preferredWorkMode = body.preferredWorkMode !== undefined ? (body.preferredWorkMode ? sanitizeText(body.preferredWorkMode, 30) : null) : undefined
    const preferredJobType = body.preferredJobType !== undefined ? (body.preferredJobType ? sanitizeText(body.preferredJobType, 30) : null) : undefined
    const linkedinUrl = body.linkedinUrl !== undefined ? (body.linkedinUrl ? sanitizeUrl(body.linkedinUrl) : null) : undefined

    // Integer fields
    const yearsExperience = body.yearsExperience !== undefined
      ? (body.yearsExperience !== null ? parseInt(String(body.yearsExperience), 10) || null : null)
      : undefined
    const desiredSalaryMin = body.desiredSalaryMin !== undefined
      ? (body.desiredSalaryMin !== null ? parseInt(String(body.desiredSalaryMin), 10) || null : null)
      : undefined
    const desiredSalaryMax = body.desiredSalaryMax !== undefined
      ? (body.desiredSalaryMax !== null ? parseInt(String(body.desiredSalaryMax), 10) || null : null)
      : undefined
    const desiredSalaryType = body.desiredSalaryType !== undefined
      ? (body.desiredSalaryType ? sanitizeText(body.desiredSalaryType, 20) : null)
      : undefined

    // Boolean fields
    const requestedOpenToOffers = typeof body.openToOffers === 'boolean' ? body.openToOffers : undefined
    const requestedProfileVisible = typeof body.profileVisible === 'boolean' ? body.profileVisible : undefined
    // SECURITY: a soft-deleted account keeps its session through the grace
    // period, and the settings page sends both switches on every save, so
    // switching either on put the account back in every talent pool site
    // with deletedAt still set. Switching on waits for a restore; switching
    // off still saves. tests/api/profile-patch-deleted-visibility.test.ts
    const switchesVisibilityOn = requestedOpenToOffers === true || requestedProfileVisible === true
    // One read of the stored row serves this check and the phone below, and
    // only when the save needs it.
    const phoneTouched = phone !== undefined || phoneCallConsent !== undefined
    const stored = switchesVisibilityOn || phoneTouched
      ? await prisma.userProfile.findUnique({
          where: { supabaseId: user.id },
          select: { deletedAt: true, role: true, phone: true, phoneCallConsent: true, phoneCallConsentAt: true },
        })
      : null
    const isDeleted = Boolean(stored?.deletedAt)
    const openToOffers = isDeleted && requestedOpenToOffers === true ? undefined : requestedOpenToOffers
    const profileVisible = isDeleted && requestedProfileVisible === true ? undefined : requestedProfileVisible

    // The phone and its call switch, decided before anything is written
    // (lib/candidate-phone/consent.ts): a US number is stored as E.164, the
    // switch goes on only for a job seeker with a valid US number, removing
    // the number always works and turns it off, and a number changed without
    // the switch in the same save turns it off.
    if (phoneTouched && !stored) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
    }
    // Like visibility, calls go on only once a deleted account is restored;
    // turning them off, and the number itself, still save.
    const consent = isDeleted && phoneCallConsent === true ? undefined : phoneCallConsent
    const phoneWrite = stored && phoneTouched
      ? planPhoneSave(stored, { phone, consent }, new Date())
      : { ok: true as const, data: {} }
    if (!phoneWrite.ok) {
      return NextResponse.json(phoneWrite.body, { status: phoneWrite.status })
    }

    // DateTime field
    const availableDate = body.availableDate !== undefined
      ? (body.availableDate ? new Date(body.availableDate) : null)
      : undefined

    const updatedProfile = await prisma.userProfile.update({
      where: { supabaseId: user.id },
      data: {
        ...(firstName !== undefined && { firstName }),
        ...(lastName !== undefined && { lastName }),
        ...phoneWrite.data,
        ...(company !== undefined && { company }),
        ...(avatarUrl !== undefined && { avatarUrl }),
        ...(resumeUrl !== undefined && { resumeUrl }),
        ...(headline !== undefined && { headline }),
        ...(bio !== undefined && { bio }),
        ...(certifications !== undefined && { certifications }),
        ...(licenseStates !== undefined && { licenseStates }),
        ...(specialties !== undefined && { specialties }),
        ...(preferredWorkMode !== undefined && { preferredWorkMode }),
        ...(preferredJobType !== undefined && { preferredJobType }),
        ...(linkedinUrl !== undefined && { linkedinUrl }),
        ...(yearsExperience !== undefined && { yearsExperience }),
        ...(desiredSalaryMin !== undefined && { desiredSalaryMin }),
        ...(desiredSalaryMax !== undefined && { desiredSalaryMax }),
        ...(desiredSalaryType !== undefined && { desiredSalaryType }),
        ...(openToOffers !== undefined && { openToOffers }),
        ...(profileVisible !== undefined && { profileVisible }),
        ...(availableDate !== undefined && { availableDate }),
        updatedAt: new Date(),
      },
      include: profileInclude,
    })

    // Auto-refresh the candidate embedding when any embedder-driving field
    // changed in this PATCH. Mirrors lib/ai/vector-search.ts:buildCandidate
    // EmbeddingText (headline / yearsExperience / certifications /
    // licenseStates / specialties — `skills` isn't editable here, and the
    // bio left the text on 2026-11-25).
    // The Inngest function throttles per supabaseId for 30s, so a user
    // typing across several fields produces a single embedding refresh.
    // .catch() on the dispatch so a queue outage never breaks the user-
    // facing PATCH; the existing manual backfill stays as the safety net.
    const embedderFieldChanged =
      headline !== undefined ||
      certifications !== undefined ||
      licenseStates !== undefined ||
      specialties !== undefined ||
      yearsExperience !== undefined
    if (embedderFieldChanged) {
      inngest.send({
        name: 'embedding.refresh.candidate',
        data: { supabaseId: user.id },
      }).catch((err) => {
        logger.warn('inngest.send embedding.refresh.candidate failed', undefined, err)
      })
    }

    let savedAvatarKey: string | null = isAvatarKey(user.user_metadata?.avatarKey) ? user.user_metadata.avatarKey : null
    if (body.avatarKey !== undefined) {
      if (body.avatarKey !== null && !isAvatarKey(body.avatarKey)) {
        return NextResponse.json({ error: 'Invalid avatar selection' }, { status: 400 })
      }
      const nextAvatarKey = body.avatarKey === null ? null : body.avatarKey
      if (typeof supabase.auth.updateUser === 'function') {
        const { error: metaErr } = await supabase.auth.updateUser({ data: { avatarKey: nextAvatarKey } })
        if (metaErr) {
          logger.warn('Failed to persist avatarKey in auth metadata', undefined, metaErr)
        } else {
          savedAvatarKey = nextAvatarKey
        }
      } else {
        savedAvatarKey = nextAvatarKey
      }
    }

    const signedUpdated = await withSignedAvatar(updatedProfile)
    return NextResponse.json({ ...signedUpdated, avatarKey: savedAvatarKey })
  } catch (error) {
    logger.error('Profile PATCH error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

