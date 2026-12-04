import type { Metadata } from 'next';
import GuideView from '@/app/resources/what-is-a-nurse-practitioner/guide-view';
import { guideMetadata } from '@/app/resources/what-is-a-nurse-practitioner/guide-model';
import { NP_VS_DOCTOR } from './content';

// Static, like the other definition guides: every word and figure is in code,
// so the page changes only with a deploy.
export const revalidate = false;

export const metadata: Metadata = guideMetadata(NP_VS_DOCTOR);

export default function NpVsDoctorPage() {
    return <GuideView guide={NP_VS_DOCTOR} />;
}
