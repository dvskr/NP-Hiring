import { test, expect } from '@playwright/test';

/**
 * Every picture cell (components/ImmersiveImage.tsx, data-immersive) draws its
 * art as large as the cell allows: the picture fills the cell's full width or
 * its full height, and its file has loaded.
 *
 * The art box is sized in container units (cqw, cqh). When the cell itself was
 * the size container, a cell whose height came from min-height alone (a
 * picture above its words in a column card, a lone grid cell) measured 0 tall
 * as a container, so the art box was 0 by 0 and only the ground colour showed.
 * Cells stretched by a taller neighbour drew fine, which hid the fault.
 *
 * Wide widths only: on a phone (760px and narrower) the cells are left out.
 */
const PAGES = ['/jobs/travel', '/jobs/remote', '/jobs/full-time', '/jobs/outpatient', '/jobs/state/california'];
const WIDTHS = [1440, 1024];
const TOLERANCE = 1.5;

/**
 * A category and city page's bento keeps its pictures near square. Its first
 * row once paired "How to use this page" (text beside a picture) with a
 * column holding the map picture and the state's practice card, whose long
 * text stretched the row to about 900 pixels: a short paragraph floated in a
 * tall white half beside a tall column of ground colour. The guide now spans
 * the row, and the practice card sits beside the map picture below it.
 */
const CATEGORY_CITY = '/jobs/outpatient/city/spokane-wa';
const MAX_TALL = 1.5;

for (const width of WIDTHS) {
  test(`the category and city bento keeps its pictures near square at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const response = await page.goto(CATEGORY_CITY);
    expect(response?.status(), CATEGORY_CITY).toBe(200);
    const boxes = await page.locator('.pseo-bento-grid [data-immersive]').evaluateAll((cells) =>
      cells.map((cell) => {
        const box = cell.getBoundingClientRect();
        return { width: Math.round(box.width), height: Math.round(box.height) };
      }),
    );
    expect(boxes.length, 'bento picture cells').toBeGreaterThan(1);
    for (const box of boxes) {
      expect(box.height, `cell ${box.width}x${box.height}`).toBeLessThanOrEqual(MAX_TALL * box.width);
    }
  });
}

for (const width of WIDTHS) {
  for (const path of PAGES) {
    test(`every picture cell on ${path} draws its art at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);

      const cells = page.locator('[data-immersive]');
      const count = await cells.count();
      expect(count, `${path} has picture cells`).toBeGreaterThan(0);

      for (let i = 0; i < count; i++) {
        const cell = cells.nth(i);
        await cell.scrollIntoViewIfNeeded();
        const img = cell.locator('img');
        await expect
          .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0), {
            message: `${path} cell ${i}: picture loads`,
          })
          .toBe(true);

        const cellBox = await cell.boundingBox();
        const artBox = await img.boundingBox();
        expect(cellBox, `${path} cell ${i}: cell box`).not.toBeNull();
        expect(artBox, `${path} cell ${i}: art box`).not.toBeNull();
        if (!cellBox || !artBox) continue;

        const label = `${path} cell ${i}: art ${Math.round(artBox.width)}x${Math.round(artBox.height)} in cell ${Math.round(cellBox.width)}x${Math.round(cellBox.height)}`;
        expect(artBox.width, label).toBeGreaterThan(0);
        expect(artBox.height, label).toBeGreaterThan(0);
        const fillsWidth = Math.abs(artBox.width - cellBox.width) <= TOLERANCE;
        const fillsHeight = Math.abs(artBox.height - cellBox.height) <= TOLERANCE;
        expect(fillsWidth || fillsHeight, label).toBe(true);
      }
    });
  }
}
