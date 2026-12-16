/**
 * The band that closes an entry page (EMPLOYER-JOURNEY, unit P1). /for-employers ended on its FAQ, after the
 * guides and 51 state links, with no way to the post form; both pages now end on one.
 *
 * One solid key, to the post form, under the offer in one line (copy.ts, from lib/config.ts). At most one quiet
 * second link.
 */
import { ArrowRight } from 'lucide-react';
import PostJobLink from '@/components/employer/PostJobLink';
import { EmpButtonLink } from '@/components/employer/ui';
import { MarketingBand, type BandTone } from './Band';
import { CLOSING_HEADING, POST_A_JOB, firstPostLine } from './copy';

const HEADING_ID = 'closing-post-heading';

export interface ClosingPostProps {
    /** Which page the band stands on, for the post key's click event. */
    placement: string;
    /** A quiet second link: pricing from the employer page, contact from pricing. */
    secondary?: { href: string; label: string };
    tone?: BandTone;
    /**
     * `room` (the default): the closing is a rounded mint room on the band's tone. `band`: the mint runs edge to edge
     * (the tone is ignored) and the page ends on it, straight into the footer, as it opened.
     */
    shape?: 'room' | 'band';
    heading?: string;
    headingTag?: 'h2' | 'h3';
    line?: string;
    ctaLabel?: string;
}

export function ClosingPost({
    placement,
    secondary,
    tone = 'white',
    shape = 'room',
    heading = CLOSING_HEADING,
    headingTag: Heading = 'h2',
    line,
    ctaLabel = POST_A_JOB,
}: ClosingPostProps) {
    const band = shape === 'band';
    return (
        <MarketingBand id="post" headingId={HEADING_ID} tone={band ? 'wash' : tone} shape={shape}>
            <div className="emk-closing">
                <Heading id={HEADING_ID} className="emk-title">
                    {heading}
                </Heading>
                <p className="emk-closing-line">{line ?? firstPostLine()}</p>
                <div className="emk-actions">
                    <PostJobLink placement={placement} className="ek-btn">
                        {ctaLabel}
                        <span className="ek-btn-icon" aria-hidden="true">
                            <ArrowRight size={18} />
                        </span>
                    </PostJobLink>
                    {secondary ? (
                        <EmpButtonLink href={secondary.href} variant="ghost">
                            {secondary.label}
                        </EmpButtonLink>
                    ) : null}
                </div>
            </div>
        </MarketingBand>
    );
}
