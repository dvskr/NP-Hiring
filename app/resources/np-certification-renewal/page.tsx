import type { Metadata } from 'next';
import GuideView from '@/app/resources/what-is-a-nurse-practitioner/guide-view';
import { guideMetadata } from '@/app/resources/what-is-a-nurse-practitioner/guide-model';
import { NP_CERTIFICATION_RENEWAL } from './content';

export const revalidate = false;

export const metadata: Metadata = guideMetadata(NP_CERTIFICATION_RENEWAL);

export default function NpCertificationRenewalPage() {
    return <GuideView guide={NP_CERTIFICATION_RENEWAL} />;
}
