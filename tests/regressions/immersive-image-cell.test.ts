import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ImmersiveImage from '@/components/ImmersiveImage';

/**
 * The picture cell's size container takes its size from the cell, however the
 * cell got its height: an absolute layer pinned to the cell (inset 0) is the
 * container, and the art box inside it is sized in that layer's units.
 *
 * When the cell itself was the size container, a cell whose height came from
 * min-height alone (a picture above its words in a column card, a lone grid
 * cell) measured 0 tall as a container: the art box was 0 by 0 and only the
 * ground colour showed. tests/e2e/picture-cells.spec.ts checks the drawn art
 * in a browser.
 */
function render(props: Partial<React.ComponentProps<typeof ImmersiveImage>> = {}): string {
  return renderToStaticMarkup(
    React.createElement(ImmersiveImage, {
      // 2026-12-17: travel-housing.webp left public/ with the job type pages' bento grids, so the
      // fixture is a picture the travel page still draws (its pay band).
      src: '/images/categories/bento/travel-compensation.webp',
      alt: 'Travel pay illustration',
      minHeight: 200,
      ...props,
    }),
  );
}

describe('ImmersiveImage cell', () => {
  it('the cell holds min-height and the ground, and is not itself a size container', () => {
    const cell = render().match(/<div data-immersive="" style="([^"]*)"/);
    expect(cell).not.toBeNull();
    expect(cell![1]).toContain('min-height:200px');
    expect(cell![1]).toMatch(/background:#[0-9a-f]{6}/i);
    expect(cell![1]).not.toContain('container-type');
  });

  it('the size container is an absolute layer pinned to the cell, holding the art box sized in its units', () => {
    expect(render()).toMatch(
      /<div data-immersive="" style="[^"]*"><div style="position:absolute;inset:0;container-type:size"><div style="[^"]*;width:min\(100cqw, 100cqh\);/,
    );
  });

  it('a wide picture sizes its art box by its own ratio in the same units', () => {
    expect(render({ aspectRatio: 1.5 })).toContain('width:min(100cqw, 150cqh)');
  });

  it('exactly one element in the cell is a size container', () => {
    expect(render().match(/container-type:size/g)).toHaveLength(1);
  });
});
