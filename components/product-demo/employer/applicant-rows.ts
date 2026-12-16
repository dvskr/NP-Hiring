/**
 * The sample applicants as the applicants screen's own records
 * (components/employer/applicants/types.ts Applicant), so the demo arranges,
 * counts and marks them with the screen's own rules: arrangeApplicants (the
 * sort), trackStops (the pipeline), isNewApplicant (the New mark), knockoutOf
 * (a decline by a screening question). Dates on the sample's clock. Pure.
 */
import type { Applicant } from '@/components/employer/applicants/types';
import { APPLICANTS, CHILD_POST_TITLE, MAIN_POST_TITLE, PRACTICE, type ApplicantStatus } from '@/components/product-demo/employer/sample';

const HOUR_MS = 60 * 60 * 1000;

/** The ids the two posts carry in the list's Job filter. */
export const POST_IDS = { main: 'telehealth', child: 'child' } as const;

export const POST_TITLES: Readonly<Record<string, string>> = { [POST_IDS.main]: MAIN_POST_TITLE, [POST_IDS.child]: CHILD_POST_TITLE };

/** Every sample applicant as an Applicant record, with the status the screen holds for them now. */
export function applicantRows(now: Date, statuses: Readonly<Record<string, ApplicantStatus>>, moved: readonly string[] = []): Applicant[] {
    return APPLICANTS.map((a) => {
        const appliedAt = new Date(now.getTime() - a.appliedHoursAgo * HOUR_MS).toISOString();
        const status = statuses[a.id] ?? a.status;
        return {
            id: a.id,
            status,
            notes: a.notes,
            coverLetter: null,
            coverLetterUrl: null,
            resumeUrl: `/sample/${a.id}.pdf`,
            appliedAt,
            statusUpdatedAt: moved.includes(a.id) ? now.toISOString() : null,
            aiMatchScore: a.score,
            aiMatchReasons: [...a.strengths],
            aiMissingItems: [...a.gaps],
            screeningAnswers: a.answers.map((answer) => ({ questionText: answer.question, answer: answer.answer })),
            candidate: {
                id: a.id,
                name: a.name,
                firstName: a.name.split(' ')[0],
                initials: a.initials,
                avatarKey: a.avatarKey,
                avatarUrl: null,
                profileOpen: true,
                headline: a.headline,
                yearsExperience: a.years,
                specialties: null,
                skills: [],
                education: [],
                workExperience: [],
                certificationRecords: [],
                licenses: [],
            },
            job: { id: POST_IDS[a.post], title: a.post === 'main' ? MAIN_POST_TITLE : CHILD_POST_TITLE, isFeatured: true, employer: PRACTICE.name },
        };
    });
}

/** The statuses the sample opens with, by applicant. */
export const START_STATUSES: Readonly<Record<string, ApplicantStatus>> = Object.fromEntries(APPLICANTS.map((a) => [a.id, a.status]));
