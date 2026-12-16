import { brand } from '@/config/brand';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { Metadata } from 'next';
import Link from 'next/link';
import { Users } from 'lucide-react';
import { requireEmployer } from '@/lib/auth/protect';
import BreadcrumbSchema from '@/components/BreadcrumbSchema';
import ApplicantsTab from '@/components/employer/ApplicantsTab';
import { DeskBody, DeskStage } from '@/components/employer/desk/EmployerDeskKit';

export const metadata: Metadata = {
    title: 'Applicants',
    description: `Review candidates who have applied to your ${brand.niche.short} job postings.`,
    robots: { index: false, follow: false },
};

export default async function EmployerApplicantsPage() {
    await requireEmployer('/employer/applicants');

    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error || !user || !user.email) {
        redirect('/login?next=/employer/applicants');
    }

    return (
        <>
            <BreadcrumbSchema items={[
                { name: 'Home', url: brand.baseUrl },
                { name: 'Employer Dashboard', url: `${brand.baseUrl}/employer/dashboard` },
                { name: 'Applicants', url: `${brand.baseUrl}/employer/applicants` },
            ]} />

            <DeskStage
                wide
                eyebrow="Employer Desk"
                title="Applicants"
                lede="Review clinicians who applied to your postings. Opening profiles and messaging your own applicants is always free."
                artSrc="/illustrations/applicants/applicants-desk.webp"
                backHref="/employer/dashboard"
                actions={
                    <Link href="/employer/candidates" className="dk-btn dk-btn-secondary">
                        <Users size={15} aria-hidden />
                        <span>Browse Talent Pool</span>
                    </Link>
                }
            />

            <DeskBody wide>
                <ApplicantsTab />
            </DeskBody>
        </>
    );
}
