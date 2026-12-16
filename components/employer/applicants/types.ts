/**
 * The applicants screen's data, as GET /api/employer/applicants sends it
 * (app/api/employer/applicants/route.ts). Personal data: it is shown to the
 * employer the candidate applied to and written nowhere else.
 */

export interface ScreeningAnswer {
    questionId?: string;
    questionText: string;
    answer: string;
}

export interface ApplicantCandidate {
    /** The Supabase id: the profile page's address. */
    id: string;
    name: string;
    firstName: string | null;
    initials: string;
    /** The clay avatar the server resolved (absent from an answer older than avatars). */
    avatarKey?: string | null;
    /** The photo: an applicant applied to this employer, so the server sends it when there is one. */
    avatarUrl: string | null;
    /** False when the candidate hid their profile: the name is not a link then. */
    profileOpen: boolean;
    /**
     * Whether to offer Show phone number on this application (lib/candidate-phone/reveal-rule.ts): the candidate turned
     * on calls from employers and the application is not withdrawn. Never the number itself.
     */
    canShowPhone?: boolean;
    headline: string | null;
    yearsExperience: number | null;
    specialties: string | null;
    skills: string[];
    education: { degreeType: string; fieldOfStudy: string | null; schoolName: string; graduationDate: string | null }[];
    workExperience: { jobTitle: string; employerName: string; startDate: string | null; endDate: string | null; isCurrent: boolean; practiceSetting: string | null }[];
    certificationRecords: { name: string; body: string | null; expirationDate: string | null }[];
    licenses: { type: string; state: string; status: string }[];
}

export interface Applicant {
    id: string;
    status: string;
    notes: string | null;
    coverLetter: string | null;
    coverLetterUrl: string | null;
    resumeUrl: string | null;
    appliedAt: string;
    statusUpdatedAt: string | null;
    aiMatchScore: number | null;
    aiMatchReasons: string[];
    aiMissingItems: string[];
    screeningAnswers: ScreeningAnswer[] | null;
    candidate: ApplicantCandidate;
    job: { id: string; title: string; isFeatured: boolean; employer: string };
}

/** One of the employer's posts, for the job filter and the empty state. */
export interface ApplicantJob {
    /** The public job id the list filters on (?jobId=). */
    id: string;
    title: string;
    /** The posting's id, for its post checklist (/employer/jobs/{id}). */
    employerJobId: string | null;
    /** True when the post takes applications here (Easy Apply). */
    easyApply: boolean;
    /** Past its end date (the dashboard's rule); absent reads as not ended. */
    ended?: boolean;
    /** An ended post a renewal can put back up; otherwise "Post this role again" is its way back. */
    renewable?: boolean;
}

export type ApplicantSort = 'newest' | 'oldest' | 'score' | 'name' | 'status';

/** What the list shows: 'all' or one status, 'all' or one job, and the order. */
export interface ApplicantsView {
    status: string;
    jobId: string;
    sort: ApplicantSort;
}

/** The fields a save changes on a row. */
export type ApplicantPatch = Partial<Pick<Applicant, 'status' | 'notes' | 'statusUpdatedAt'>>;

/** A line under a row after a change: what happened to it. */
export interface RowNote {
    tone: 'success' | 'error';
    text: string;
    /** Shown but not announced: one of many rows a change to several moved. */
    quiet?: boolean;
}

export type EmptyKind = 'no_posts' | 'applicants_none' | 'applicants_external';
