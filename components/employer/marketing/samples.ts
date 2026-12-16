/**
 * The sample data the scenes of /for-employers play with: "After you post" (./after-scenes.tsx) and "Where your post
 * appears" (./where-screens.tsx). Every scene that shows it carries a "Sample" mark.
 *
 * Fiction as the repo already does it, so this page and the hero's demo tell one story: the employer demo's
 * "Cedar Valley Family Care" and its first post, its talent pool and its applicants
 * (components/product-demo/employer/sample.ts), example.com addresses. No real person or employer is named, and no
 * figure here is presented as a fact about the site: the counts on a sample screen are the screen's own (a sample
 * post's visits), and the post's two limits are read from lib/config.ts where a scene draws them.
 *
 * The words on each screen are the product's, read from where the product spells them: the talent pool's
 * (components/employer/search/copy.ts), the share row's (lib/employer/post-checklist/copy.ts), the applicants list's
 * score (components/employer/applicants), the closed job page's and the Featured section's (middleware.ts,
 * components/jobs/FeaturedEmployerJobs.tsx).
 */
import { APPLICANTS, MAIN_POST_TITLE, PRACTICE, TALENT } from '@/components/product-demo/employer/sample';
import { scoreBand } from '@/components/employer/applicants/view';
import { scoreText } from '@/components/employer/applicants/copy';

export const SAMPLE_LABEL = 'Sample';

/** The sample practice's post, as its card shows it. */
export const SAMPLE_POST = {
    title: MAIN_POST_TITLE,
    employer: PRACTICE.name,
    initials: PRACTICE.initials,
    place: 'Remote',
    jobType: 'Full-Time',
    mode: 'Telehealth',
    /** The post's own link, as the share row shows it. */
    link: 'nphiring.com/jobs/telehealth-np-adults',
} as const;

/** The other rows a sample list holds around the post: only their shapes show, never a name. */
export const PLACEHOLDER_ROWS = 2;

/** The talent pool's first candidate for the post, and the address an unlock shows. */
const morgan = TALENT[0];
export const SAMPLE_TALENT = {
    name: morgan.displayName,
    initials: morgan.initials,
    headline: morgan.headline,
    chips: [...morgan.certifications, ...morgan.licenseStates],
    email: 'morgan@example.com',
    message: `Hi ${morgan.displayName.split(' ')[0]}, our telehealth role fits your background. Open to a call?`,
} as const;

/** A sample post's visits through its shared link: the share row's own count, never a figure about the site. */
export const SAMPLE_VISITS = 7;

/** The sample bars beside the count: how the visits came in, each a share of the tallest. */
export const SAMPLE_VISIT_BARS: readonly number[] = [0.32, 0.5, 0.42, 0.74, 0.6, 1, 0.86];

export interface SampleApplicant {
    readonly name: string;
    readonly initials: string;
    readonly headline: string;
    /** The match score, 0 to 100. */
    readonly score: number;
    /** The applicants list's words for it: "91% match (Strong)". */
    readonly scoreWords: string;
}

/** The demo's first three applicants, best match first, with the score as the applicants list prints it. */
export function sampleApplicants(): readonly SampleApplicant[] {
    return APPLICANTS.slice(0, 3).map((applicant) => ({
        name: applicant.name,
        initials: applicant.initials,
        headline: applicant.headline,
        score: applicant.score,
        scoreWords: scoreText(applicant.score, scoreBand(applicant.score) ?? ''),
    }));
}
