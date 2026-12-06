import type { Metadata } from 'next';
import GuideView from '@/app/resources/what-is-a-nurse-practitioner/guide-view';
import { guideMetadata } from '@/app/resources/what-is-a-nurse-practitioner/guide-model';
import { NP_VS_RN } from './content';

export const revalidate = false;

export const metadata: Metadata = guideMetadata(NP_VS_RN);

export default function NpVsRnPage() {
    return <GuideView guide={NP_VS_RN} />;
}
