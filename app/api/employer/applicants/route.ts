import { NextRequest, NextResponse, after } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { mintResumeReadUrl, extractRequestContext } from '@/lib/resume-storage';
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { stringField } from '@/lib/request-body';
import { employerJobOwnershipBranches, isEmployerJobOwner } from '@/lib/employer-ownership';
import { scopeJobIdsToOwned } from './scope';
import { isActivePostingJob } from '@/lib/active-posting';
import { signAvatarUrls } from '@/lib/avatar-url';
import { isOpenApplication, mayOfferPhone } from '@/lib/candidate-phone/reveal-rule';

/**
 * GET /api/employer/applicants
 * List all applicants for the employer's jobs, with optional filters.
 */
export async function GET(req: NextRequest) {
    const rateLimitResponse = await rateLimit(req, 'employer:applicants', RATE_LIMITS.employer);
    if (rateLimitResponse) return rateLimitResponse;

    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const profile = await prisma.userProfile.findUnique({
        where: { supabaseId: user.id },
        select: { role: true },
    });

    if (!profile || !['employer', 'admin'].includes(profile.role)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const statusFilter = searchParams.get('status');
    const jobIdFilter = searchParams.get('jobId');

    // P5.A fix (2026-06-01): ownership tightened. Pre-fix: OR(userId,
    // contactEmail) meant anyone who signed up with an existing
    // employer's contactEmail could see/manage their applicants. Now:
    //   - Rows WITH userId require strict userId match (claimed posts).
    //   - Rows WITHOUT userId fall back to contactEmail match (legacy
    //     pre-account posts that never got upgraded).
    // Supabase's signup-email verification is the trust anchor for the
    // contactEmail branch: an attacker can't sign up with someone
    // else's email without controlling the inbox. The branch exists only
    // for a session with an email (lib/employer-ownership.ts).
    const employerJobs = await prisma.employerJob.findMany({
        where: {
            OR: employerJobOwnershipBranches(user),
        },
        select: { jobId: true, job: { select: { title: true, id: true } } },
    });

    const jobIds = employerJobs.map(ej => ej.jobId);

    if (jobIds.length === 0) {
        return NextResponse.json({ applicants: [], jobs: [] });
    }

    // Build filter conditions. The jobId filter must NARROW the ownership
    // scope, never replace it: a jobId the caller does not own answers 404
    // (same shape as a job that does not exist) so it cannot be used to
    // read another employer's applicants or to probe which job ids exist.
    const scopedJobIds = scopeJobIdsToOwned(jobIds, jobIdFilter);
    if (scopedJobIds === null) {
        return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }
    const where: Record<string, unknown> = {
        jobId: { in: scopedJobIds },
    };
    if (statusFilter && statusFilter !== 'all') {
        where.status = statusFilter;
    }

    const applicants = await prisma.jobApplication.findMany({
        where,
        include: {
            user: {
                select: {
                    supabaseId: true,
                    firstName: true,
                    lastName: true,
                    email: true,
                    avatarUrl: true,
                    headline: true,
                    yearsExperience: true,
                    certifications: true,
                    licenseStates: true,
                    specialties: true,
                    bio: true,
                    skills: true,
                    // What the reveal rule reads to say whether to offer Show
                    // phone number (lib/candidate-phone/reveal-rule.ts). Read
                    // for that flag only, never sent. The switch only: this
                    // list never reads the number.
                    role: true,
                    deletedAt: true,
                    profileVisible: true,
                    openToOffers: true,
                    phoneCallConsent: true,
                    education: { orderBy: { graduationDate: 'desc' }, take: 3 },
                    workExperience: { orderBy: { startDate: 'desc' }, take: 3 },
                    certificationRecords: { take: 5 },
                    licenses: { take: 5 },
                },
            },
            job: {
                select: {
                    id: true,
                    title: true,
                    isPublished: true,
                    expiresAt: true,
                },
            },
        },
        orderBy: { appliedAt: 'desc' },
    });

    // Format response with signed resume URLs. Each URL is minted via
    // the centralized helper so the access is audit-logged
    // (audience='employer'); admin role isn't checked here because this
    // endpoint is employer-scoped — the upstream auth gate filters out
    // non-employer roles before this point.
    const reqCtx = extractRequestContext(req);
    // Everyone here applied, so the photo shows (surname-disclosure.ts), as a
    // link that expires (lib/avatar-url.ts).
    const photos = await signAvatarUrls(applicants.map((app) => ({
        stored: app.user?.avatarUrl,
        ownerId: app.user?.supabaseId ?? '',
    })));
    const formatted = await Promise.all(applicants.map(async (app, i) => {
        const signedResumeUrl = app.resumeUrl
            ? await mintResumeReadUrl(app.resumeUrl, {
                  actorId: user.id,
                  ownerId: app.user?.supabaseId ?? 'unknown',
                  audience: 'employer',
                  action: 'view',
                  ip: reqCtx.ip,
                  userAgent: reqCtx.userAgent,
                  reason: `applicants list: application ${app.id}`,
              })
            : null;
        // SECURITY: the cover letter is stored the way the resume is (the
        // applicant's bare upload key, apply-direct), and was handed out as
        // stored: a key the employer's browser cannot open, or whatever link
        // an applicant had put there, another user's signed URL included. It
        // is signed through the same chokepoint, which refuses anything
        // outside the applicant's own folder. The form uploads cover letters
        // into the resumes bucket, hence the resume signer.
        // tests/regressions/resume-ownership-employer-sinks.test.ts
        const signedCoverLetterUrl = app.coverLetterUrl
            ? await mintResumeReadUrl(app.coverLetterUrl, {
                  actorId: user.id,
                  ownerId: app.user?.supabaseId ?? 'unknown',
                  audience: 'employer',
                  action: 'view',
                  ip: reqCtx.ip,
                  userAgent: reqCtx.userAgent,
                  reason: `applicants list: cover letter of application ${app.id}`,
              })
            : null;

        return {
            id: app.id,
            status: app.status,
            notes: app.notes,
            coverLetter: app.coverLetter || null,
            coverLetterUrl: signedCoverLetterUrl,
            resumeUrl: signedResumeUrl,
            appliedAt: app.appliedAt.toISOString(),
            statusUpdatedAt: app.statusUpdatedAt?.toISOString() || null,
            // AI Scoring
            aiMatchScore: app.aiMatchScore ?? null,
            aiMatchReasons: app.aiMatchReasons || [],
            aiMissingItems: app.aiMissingItems || [],
            // Screening Answers
            screeningAnswers: app.screeningAnswers || null,
            candidate: {
                id: app.user.supabaseId,
                name: [app.user.firstName, app.user.lastName].filter(Boolean).join(' ') || 'PMHNP Candidate',
                initials: `${(app.user.firstName || 'P').charAt(0)}${(app.user.lastName || 'C').charAt(0)}`.toUpperCase(),
                avatarUrl: photos[i],
                // Whether to offer Show phone number on this application: the
                // application, sent here to one of the employer's own posts, is
                // the access while it is open (consent given, not withdrawn),
                // and the applicant's switch is on. Never the number: the
                // button's own POST decides again and returns it.
                canShowPhone: mayOfferPhone(profile.role, app.user, {
                    unlocked: false,
                    openApplicationId: isOpenApplication(app) ? app.id : null,
                }),
                headline: app.user.headline,
                yearsExperience: app.user.yearsExperience,
                certifications: app.user.certifications,
                licenseStates: app.user.licenseStates,
                specialties: app.user.specialties,
                bio: app.user.bio,
                skills: app.user.skills || [],
                education: app.user.education?.map(e => ({
                    degreeType: e.degreeType,
                    fieldOfStudy: e.fieldOfStudy,
                    schoolName: e.schoolName,
                    graduationDate: e.graduationDate?.toISOString() || null,
                })) || [],
                workExperience: app.user.workExperience?.map(w => ({
                    jobTitle: w.jobTitle,
                    employerName: w.employerName,
                    startDate: w.startDate?.toISOString() || null,
                    endDate: w.endDate?.toISOString() || null,
                    isCurrent: w.isCurrent,
                    practiceSetting: w.practiceSetting,
                })) || [],
                certificationRecords: app.user.certificationRecords?.map(c => ({
                    name: c.certificationName,
                    body: c.certifyingBody,
                    expirationDate: c.expirationDate?.toISOString() || null,
                })) || [],
                licenses: app.user.licenses?.map(l => ({
                    type: l.licenseType,
                    state: l.licenseState,
                    status: l.status,
                })) || [],
            },
            job: {
                id: app.job.id,
                title: app.job.title,
                // Whether a new message can name this job: it is one of the
                // employer's active postings (lib/active-posting.ts), the rule
                // POST /api/employer/messages applies. It was isFeatured,
                // which a new post here never is.
                isActive: isActivePostingJob(app.job),
            },
        };
    }));

    const jobs = employerJobs.map(ej => ({
        id: ej.job.id,
        title: ej.job.title,
    }));

    return NextResponse.json({ applicants: formatted, jobs });
}

/**
 * PATCH /api/employer/applicants
 * Update an applicant's status and/or notes.
 */
export async function PATCH(req: NextRequest) {
    const rateLimitResponse = await rateLimit(req, 'employer:applicants', RATE_LIMITS.employer);
    if (rateLimitResponse) return rateLimitResponse;
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const profile = await prisma.userProfile.findUnique({
        where: { supabaseId: user.id },
        select: { id: true, role: true },
    });

    if (!profile || !['employer', 'admin'].includes(profile.role)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    // applicationId is the only key of the findUnique and the update below, so
    // it must be a plain string: an object there answered an unhandled 500.
    // A null body reads as no fields. lib/request-body.ts
    const { status, notes, notifyCandidate } = body ?? {};
    const shouldNotifyCandidate = notifyCandidate !== false;
    const applicationId = stringField(body?.applicationId);

    if (!applicationId) {
        return NextResponse.json({ error: 'applicationId is required' }, { status: 400 });
    }

    // Verify the application belongs to one of this employer's jobs
    const application = await prisma.jobApplication.findUnique({
        where: { id: applicationId },
        include: {
            job: {
                include: {
                    employerJobs: {
                        select: { userId: true, contactEmail: true },
                    },
                },
            },
        },
    });

    if (!application) {
        return NextResponse.json({ error: 'Application not found' }, { status: 404 });
    }

    // P5.A: tightened ownership. Same rule as the listing query above
    // (lib/employer-ownership.ts): the contactEmail fallback applies only to
    // a row with no claimed userId, and only for a confirmed email.
    const employerJob = application.job.employerJobs;
    const isAdmin = profile.role === 'admin';
    const isOwner = isAdmin || (!!employerJob && isEmployerJobOwner(employerJob, user));

    if (!isOwner) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Validate status
    const validStatuses = ['applied', 'screening', 'interview', 'offered', 'hired', 'rejected', 'withdrawn'];
    if (status && !validStatuses.includes(status)) {
        return NextResponse.json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` }, { status: 400 });
    }

    // Update
    const updateData: Record<string, unknown> = {};
    if (status !== undefined) {
        updateData.status = status;
        updateData.statusUpdatedAt = new Date();
    }
    if (notes !== undefined) {
        updateData.notes = notes;
    }

    const updated = await prisma.jobApplication.update({
        where: { id: applicationId },
        data: updateData,
    });

    // Send status change notification email to the candidate only when employer permits it
    if (shouldNotifyCandidate && status && status !== application.status) {
        try {
            const candidateProfile = await prisma.userProfile.findUnique({
                where: { supabaseId: application.userId },
                select: { email: true, firstName: true, lastName: true },
            });

            if (candidateProfile?.email) {
                const { sendStatusUpdateEmail } = await import('@/lib/email-service');
                // after() keeps the serverless invocation alive until the send
                // completes — a bare fire-and-forget promise can be frozen with
                // the function as soon as the response is returned, silently
                // dropping the candidate's status notification.
                after(
                    sendStatusUpdateEmail({
                        candidateEmail: candidateProfile.email,
                        candidateName: [candidateProfile.firstName, candidateProfile.lastName].filter(Boolean).join(' ') || 'there',
                        jobTitle: application.job.title,
                        employerName: application.job.employer,
                        newStatus: status,
                    }).catch(err => logger.error('Failed to send status update email', err))
                );
            }
        } catch (err) {
            logger.error('Failed to send status update email', err);
        }
    }

    return NextResponse.json({
        success: true,
        application: {
            id: updated.id,
            status: updated.status,
            notes: updated.notes,
            statusUpdatedAt: updated.statusUpdatedAt?.toISOString() || null,
        },
    });
}
