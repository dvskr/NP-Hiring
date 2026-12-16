/**
 * What to do next: an ordered list of up to three cards, each with a number
 * tile, a title, a sentence and its action. Server component (no script).
 *
 *   <EmpNextSteps
 *     heading="Three things to do next"
 *     steps={[
 *       { title: 'Find candidates in the talent pool', text: '...', action: { label: 'Open the talent pool', href: '/employer/candidates' } },
 *       { title: 'Share the post', text: '...', trailing: <ShareButtons links={links} /> },
 *     ]}
 *     doneText="All three steps are done."
 *   />
 *
 * Pass only the steps that are still open. The first step's action is drawn
 * as the solid button and the rest outlined, so the list holds one primary
 * action; a step that needs controls of its own takes `trailing` instead of
 * `action`. A fourth step is not shown: three is the most a reader takes in.
 *
 * With no steps left it prints `doneText`, and nothing at all without one.
 */
import { CircleCheck } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { EmpButtonLink } from './Button';
import { EmpCard } from './Card';
import { cx } from './cx';
import type { EmpLinkAction } from './types';

export interface EmpNextStep {
    /** A stable key. The title is used when there is none. */
    id?: string;
    title: string;
    /** A word over the title that sets the step apart from the others: "Optional". */
    eyebrow?: string;
    /** One sentence: why this step, in the reader's terms. */
    text: ReactNode;
    /** Where the step leads. A step with nowhere to go passes none, or null. */
    action?: EmpLinkAction | null;
    /** Controls of the step's own, in place of or beside the action. */
    trailing?: ReactNode;
}

export interface EmpNextStepsProps {
    heading: string;
    steps: ReadonlyArray<EmpNextStep>;
    /** What to say when no step is left. */
    doneText?: string;
    /** What sits across from the heading: the progress these steps belong to (EmpProgressLine). */
    aside?: ReactNode;
    /** An h2 unless the list sits inside a section; step titles are one level below. */
    headingLevel?: 2 | 3;
    className?: string;
}

/** The most steps the list shows. */
const MOST_STEPS = 3;

export function EmpNextSteps({ heading, steps, doneText, aside, headingLevel = 2, className }: EmpNextStepsProps) {
    const headingId = useId();
    const shown = steps.slice(0, MOST_STEPS);
    if (shown.length === 0 && !doneText) return null;
    const Heading = headingLevel === 3 ? 'h3' : 'h2';
    const StepTitle = headingLevel === 3 ? 'h4' : 'h3';
    const headline = (
        <Heading id={headingId} className="ek-h2">
            {heading}
        </Heading>
    );
    return (
        <section className={cx('ek-next', className)} aria-labelledby={headingId}>
            {aside ? (
                <div className="ek-next-head">
                    {headline}
                    <div className="ek-next-aside">{aside}</div>
                </div>
            ) : (
                headline
            )}
            {shown.length === 0 ? (
                <p className="ek-next-done">
                    <CircleCheck size={18} aria-hidden />
                    {doneText}
                </p>
            ) : (
                <ol className="ek-next-list">
                    {shown.map((step, index) => (
                        <EmpCard as="li" key={step.id ?? step.title} className="ek-next-step">
                            <span className="ek-tile ek-num" aria-hidden="true">
                                {index + 1}
                            </span>
                            <div className="ek-next-body">
                                {step.eyebrow ? <p className="ek-eyebrow">{step.eyebrow}</p> : null}
                                <StepTitle className="ek-title">{step.title}</StepTitle>
                                <p className="ek-body ek-muted">{step.text}</p>
                            </div>
                            {step.action || step.trailing ? (
                                <div className="ek-next-action">
                                    {step.action ? (
                                        <EmpButtonLink href={step.action.href} variant={index === 0 ? 'primary' : 'secondary'}>
                                            {step.action.label}
                                        </EmpButtonLink>
                                    ) : null}
                                    {step.trailing}
                                </div>
                            ) : null}
                        </EmpCard>
                    ))}
                </ol>
            )}
        </section>
    );
}
