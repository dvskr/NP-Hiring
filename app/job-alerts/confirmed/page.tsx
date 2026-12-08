import { Metadata } from 'next';
import Link from 'next/link';
import BerryIcon from '@/components/berry/BerryIcon';
import { brand } from '@/config/brand';
import Letter from '../Letter';

export const metadata: Metadata = {
    title: 'Job Alert Confirmed',
    description: `Your ${brand.niche.short} job alert subscription has been confirmed.`,
    robots: { index: false, follow: false },
};

export default async function JobAlertConfirmedPage({
    searchParams,
}: {
    searchParams: Promise<{ status?: string }>;
}) {
    const { status } = await searchParams;
    const ok = status === 'ok' || status === undefined;
    const headline = ok ? 'You are all set' : status === 'invalid' ? 'Confirmation link invalid' : status === 'missing' ? 'Confirmation link incomplete' : 'Something went wrong';
    const message = ok
        ? `Your job alert is now active. We will email you matching ${brand.niche.short} positions on your chosen schedule. You can change the frequency or unsubscribe at any time from any alert email.`
        : status === 'invalid'
            ? 'This confirmation link is no longer valid. It may have already been used. If your alert is not arriving, sign up again from the Job Alerts page and we will send you a new link.'
            : status === 'missing'
                ? 'This link is incomplete. Please use the original link from your confirmation email.'
                : 'We encountered an unexpected error. Please try the link in your confirmation email again, or sign up again.';

    // The letter the alert pages answer with: the bell on the leaf tint of a
    // thing done, or the question on apricot when the link cannot be used.
    // page-card is the phone layout's hook for the card's padding.
    return (
        <Letter
            tone={ok ? 'leaf' : 'apricot'}
            art={<BerryIcon name={ok ? 'bell' : 'question'} size={72} />}
            heading={<h1 className="jl-h1">{headline}</h1>}
            className="page-card"
        >
            <p className="jl-body">{message}</p>
            <div className="jl-actions">
                <Link href="/jobs" className="ja-btn ja-btn--berry">
                    Browse {brand.niche.short} jobs
                </Link>
            </div>
        </Letter>
    );
}
