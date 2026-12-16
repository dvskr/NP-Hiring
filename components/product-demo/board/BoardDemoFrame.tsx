'use client';

import Image from 'next/image';
import { DemoFrame, type DemoFrameProps, type DemoMascot } from '@/components/product-demo/DemoFrame';
import { BRIO_LOOK_ART, type BrioLook } from '@/components/product-demo/brio';
import './board-stage.css';

function ClayStageSculpture({ look }: { look: BrioLook }) {
  const src = BRIO_LOOK_ART[look] ?? '/illustrations/employer/desk-hero.webp';
  return (
    <div className="pdx-clay-pedestal" data-rest={look === 'sleep' ? 'true' : undefined} aria-hidden="true">
      <Image
        src={src}
        alt=""
        width={152}
        height={152}
        sizes="(max-width: 899px) 104px, 152px"
        priority
        unoptimized
        className="pdx-clay-figure"
      />
    </div>
  );
}

export const BOARD_MASCOT: DemoMascot<BrioLook> = {
  hello: 'hello',
  sleep: 'sleep',
  render: (look) => <ClayStageSculpture look={look} />,
};

export function BoardBrand({ audience }: { audience: string }) {
  return (
    <>
      <Image src="/logo.png" alt="" width={38} height={38} className="pdx-brand-mark" />
      <span className="pdx-brand-word">
        NP <em>Hiring</em>
        <small>{audience}</small>
      </span>
    </>
  );
}

export function BoardStageBackdrop() {
  return (
    <div className="pdx-stage-art">
      <div className="pdx-stage-hills" />
    </div>
  );
}

export type BoardDemoFrameProps<Id extends string> = Omit<DemoFrameProps<Id, BrioLook>, 'brand' | 'mascot' | 'backdrop'> & {
  readonly audience: string;
  readonly backdropSizes?: string;
};

export function BoardDemoFrame<Id extends string>({ audience, backdropSizes: _sizes, ...frame }: BoardDemoFrameProps<Id>) {
  return (
    <DemoFrame<Id, BrioLook>
      {...frame}
      brand={<BoardBrand audience={audience} />}
      mascot={BOARD_MASCOT}
      backdrop={<BoardStageBackdrop />}
    />
  );
}
