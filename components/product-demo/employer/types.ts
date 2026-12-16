/**
 * What every screen of the employer demo gets: the frame's panel props, the
 * sample post's pay from the live national middle half (null when it could
 * not be read), the sample's clock, a way to move the top bar's meters, and a
 * way to show the address of the page a place has moved on to (checkout, a
 * tab). Each screen sets the meters and its address to where its own story
 * starts when it opens, then moves them as the visitor or the tour acts, so
 * every place plays the same from its start.
 */
import type { DemoPanelProps } from '@/components/product-demo/DemoFrame';
import type { BrioLook } from '@/components/product-demo/brio';
import type { EmployerPlace } from '@/components/product-demo/employer/tour';
import type { PayRange } from '@/components/product-demo/employer/posting-flow';

/** Unlocks and messages spent on the sample post. */
export interface Usage {
    readonly unlocks: number;
    readonly inmails: number;
}

export type ScreenProps = DemoPanelProps<EmployerPlace, BrioLook> & {
    readonly onUsage: (usage: Usage) => void;
    readonly samplePay: PayRange | null;
    /** The sample's clock: the moment the page was drawn, so the server and the browser print the same dates. */
    readonly today: Date;
    /** The address the window shows for this place; null puts back the place's own. */
    readonly onPath: (path: string | null) => void;
};
