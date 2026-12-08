import { test, expect } from '@playwright/test';

/**
 * The footer fits a narrow phone: nothing in it reaches past the screen's
 * right edge and no block's text runs out of its own box. html and body clip
 * sideways overflow, so anything too wide is cut off for the visitor, not
 * scrolled to.
 *
 * At 320px the giant wordmark (60px, 297px wide in a 280px content box) lost
 * its last letter, and the legal line ("LLC", the dot and the whole address
 * as one unbreakable run, 317px wide) lost the end of its ZIP code.
 */
const WIDTHS = [320, 360, 390];

for (const width of WIDTHS) {
  test(`the footer fits a ${width}px phone`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    const footer = page.locator('footer.site-footer');
    await footer.scrollIntoViewIfNeeded();

    const problems = await footer.evaluate((root) => {
      const vw = window.innerWidth;
      const name = (el: Element) => {
        const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/)[0] : '';
        return `${el.tagName.toLowerCase()}${cls ? '.' + cls : ''} "${(el.textContent || '').trim().slice(0, 40)}"`;
      };
      const found: string[] = [];
      for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
        const box = el.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) continue;
        if (box.right > vw + 0.5) found.push(`${name(el)} reaches ${Math.round(box.right)}px`);
        const style = getComputedStyle(el);
        if (style.display !== 'inline' && style.overflowX === 'visible' && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) {
          found.push(`${name(el)} text runs ${el.scrollWidth - el.clientWidth}px past its box`);
        }
      }
      return found;
    });
    expect(problems).toEqual([]);
  });
}
