import type { Metadata } from 'next';
import GuideView from '@/app/resources/what-is-a-nurse-practitioner/guide-view';
import { guideMetadata } from '@/app/resources/what-is-a-nurse-practitioner/guide-model';
import { NP_LICENSE_BY_STATE } from './content';

export const revalidate = false;

export const metadata: Metadata = guideMetadata(NP_LICENSE_BY_STATE);

export default function NpLicenseByStatePage() {
    return <GuideView guide={NP_LICENSE_BY_STATE} />;
}
