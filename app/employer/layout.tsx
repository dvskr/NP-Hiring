import { Metadata } from 'next';
import { brand } from '@/config/brand';
import { EmpZone } from '@/components/employer/ui';
import '@/components/employer/desk/desk.css';

export const metadata: Metadata = {
    title: {
        template: `%s | ${brand.name}`,
        default: `Employer Portal | ${brand.name}`,
    },
    robots: { index: false, follow: false },
};

export default function EmployerLayout({ children }: { children: React.ReactNode }) {
    return <EmpZone>{children}</EmpZone>;
}
