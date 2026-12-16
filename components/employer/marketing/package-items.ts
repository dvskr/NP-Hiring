/**
 * What every post includes, as the price ticket on /pricing lists it. Apart from ./copy.ts because it reads the
 * screening limit from the question builder's rules, which a browser bundle that only needs a label should not
 * carry. Every figure is read: the run length and the two limits from lib/config.ts, the question limit from
 * components/screening-presets.ts.
 *
 * Each inclusion has its clay picture (2026-12-14: the ticket's tokens replaced a list of line ticks), one of the
 * employer pages' own (public/illustrations/employer, 512px square). The picture is decoration: the words say it.
 */
import { MAX_SCREENING_QUESTIONS } from '@/components/screening-presets';
import { config } from '@/lib/config';
import { ALERT_EMAILS_TITLE, messagesLabel, unlocksLabel } from './copy';

export interface PackageItem {
    readonly text: string;
    /** The inclusion's clay picture, served from public/. */
    readonly art: string;
}

const art = (name: string): string => `/illustrations/employer/${name}.webp`;

/** The inclusions with their pictures, in the order the ticket shows them. */
export function packageItemsWithArt(): readonly PackageItem[] {
    return [
        { text: `${config.durationDays} days live`, art: art('icon-days-live') },
        { text: 'Featured badge', art: art('icon-featured') },
        { text: 'First in the default order of the job list', art: art('icon-first-in-order') },
        { text: ALERT_EMAILS_TITLE, art: art('icon-alert-email') },
        { text: unlocksLabel(), art: art('icon-profile-unlock') },
        { text: messagesLabel(), art: art('icon-messages') },
        { text: `Up to ${MAX_SCREENING_QUESTIONS} screening questions`, art: art('screening-questions') },
        { text: 'Views, apply clicks and applications in your dashboard', art: art('icon-analytics') },
    ];
}

/** The inclusions' words alone. */
export function packageItems(): readonly string[] {
    return packageItemsWithArt().map((item) => item.text);
}
