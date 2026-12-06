import type { Metadata } from 'next';
import GuideView from '@/app/resources/what-is-a-nurse-practitioner/guide-view';
import { guideMetadata } from '@/app/resources/what-is-a-nurse-practitioner/guide-model';
import { DNP_VS_NP } from './content';

export const revalidate = false;

export const metadata: Metadata = guideMetadata(DNP_VS_NP);

export default function DnpVsNpPage() {
    return <GuideView guide={DNP_VS_NP} />;
}
