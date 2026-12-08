import Image from 'next/image';
import type { CSSProperties } from 'react';
import { ART_GROUND } from '@/lib/pseo/category-art-ground';

interface ImmersiveImageProps {
  src: string;
  alt: string;
  /**
   * Width hint for the optimizer. Defaults to the cell height with headroom,
   * because the square art is letterboxed to the cell height, never the
   * cell width. A plain px hint keeps the small srcset candidates.
   */
  sizes?: string;
  /** Height of the cell when nothing beside it is taller. */
  minHeight?: number;
  /** Width to height ratio of the picture. The category art is square. */
  aspectRatio?: number;
  /** Fallback ground color when the picture is not in ART_GROUND. */
  ground?: string;
  className?: string;
  style?: CSSProperties;
  priority?: boolean;
}

const FOREGROUND_HEADROOM = 1.25;

/** How much of the art, at most, fades into the ground on a side with a band beside it. */
const ART_FADE = '12%';

/**
 * A fade on both ends of one axis of the art box, `band` long at most. Each
 * difference is written as a sum with a negative term ("+ -1 *"), never with
 * a spaced minus sign, so the markup carries no spaced hyphen (the house
 * style tests read the rendered markup, style attributes included).
 */
function fadeMask(direction: 'to right' | 'to bottom', band: string): string {
  const fade = `min(${ART_FADE}, ${band})`;
  return `linear-gradient(${direction}, transparent 0, #000 ${fade}, #000 calc(100% + -1 * ${fade}), transparent 100%)`;
}

/**
 * The masks that fade the art into the ground beside it, for a box inside a
 * size container (cqw and cqh are the cell's width and height). `across`
 * fades the left and right edges, `down` the top and bottom. A side fades
 * only where a band lies beside it, never where the art meets the cell's
 * edge, and never by more than the bands are wide.
 */
export function artFadeMasks(aspectRatio = 1): { across: string; down: string } {
  return {
    across: fadeMask('to right', `max(0px, 100cqw + ${-100 * aspectRatio}cqh)`),
    down: fadeMask('to bottom', `max(0px, 100cqh + ${-100 / aspectRatio}cqw)`),
  };
}

/**
 * Edge-to-edge image cell.
 *
 * The picture is letterboxed inside the cell so nothing is cropped: the art
 * box is as large as the cell allows at the picture's own ratio, centred.
 * The bands beside it are the picture's sampled ground (ART_GROUND, the mean
 * of its outermost 4 pixels), and the art's own edges fade into that ground
 * on each side where a band lies, so no seam and no streak shows at any
 * width (owner request, 2026-09-16: no padding, frame or color seam around
 * the art). The bands were once the art's outermost columns stretched 40
 * times, which drew streaks and hard seams wherever an edge carried detail.
 *
 * A layer pinned to the cell (absolute, inset 0) is a size container, so the
 * art box and its fades follow the cell's own width and height. The cell
 * itself is not the container: a cell whose height comes from min-height
 * alone (a picture above its words in a column card, a lone grid cell)
 * measures 0 tall as a size container, and its art box drew nothing. The
 * pinned layer takes the cell's size however the cell got it
 * (tests/e2e/picture-cells.spec.ts).
 *
 * data-immersive marks the cell for app/globals.css and app/phone-layout.css:
 * on a phone (760px and narrower) the cell is left out whole, so no empty
 * painted block is left where the picture was.
 */
export default function ImmersiveImage({
  src,
  alt,
  sizes,
  minHeight = 220,
  aspectRatio = 1,
  ground,
  className,
  style,
  priority,
}: ImmersiveImageProps) {
  const hint = sizes ?? `${Math.round(minHeight * FOREGROUND_HEADROOM)}px`;
  const background = ART_GROUND[src] ?? ground;
  const { across, down } = artFadeMasks(aspectRatio);
  return (
    <div className={className} data-immersive="" style={{ ...style, position: 'relative', overflow: 'hidden', minHeight, background }}>
      <div style={{ position: 'absolute', inset: 0, containerType: 'size' }}>
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%)',
            width: `min(100cqw, ${100 * aspectRatio}cqh)`,
            aspectRatio,
            maxWidth: '100%',
            maxHeight: '100%',
            WebkitMaskImage: across,
            maskImage: across,
          }}
        >
          <Image
            src={src}
            alt={alt}
            fill
            sizes={hint}
            priority={priority}
            style={{ objectFit: 'contain', WebkitMaskImage: down, maskImage: down }}
            quality={90}
          />
        </div>
      </div>
    </div>
  );
}
