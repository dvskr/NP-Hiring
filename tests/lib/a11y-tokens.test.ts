/**
 * A11y MEDIUM regression locks. Vitest env is 'node' (no DOM), so we assert on
 * the exported token values and on the presence of required ARIA / label-binding
 * attributes in the component source. These fail if the attributes/contrast fix
 * are ever removed.
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';

function read(rel: string): string {
  return fs.readFileSync(path.resolve(__dirname, '../../', rel), 'utf8');
}

const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => channel(v / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

describe('authTokens contrast', () => {
  it('helperStyle.color clears WCAG AA on the white form panel (not the failing #6B7F8A)', async () => {
    const { helperStyle } = await import('@/components/auth/authTokens');
    const color = String((helperStyle as React.CSSProperties).color);
    expect(color).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(color.toUpperCase()).not.toBe('#6B7F8A');
    expect(contrast(color, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  });
});

describe('auth error banners announce to screen readers', () => {
  it('LoginContent error banner carries role="alert"', () => {
    expect(read('components/auth/LoginContent.tsx')).toMatch(/role\s*=\s*["']alert["']/);
  });
  it('SignUpForm error banner carries role="alert"', () => {
    expect(read('components/auth/SignUpForm.tsx')).toMatch(/role\s*=\s*["']alert["']/);
  });
});

describe('SalaryCalculator selects are label-associated', () => {
  const src = read('components/SalaryCalculator.tsx');
  for (const key of ['sal-state', 'sal-experience', 'sal-setting', 'sal-specialty']) {
    it(`${key} has both id and htmlFor`, () => {
      expect(src).toContain(`id="${key}"`);
      expect(src).toContain(`htmlFor="${key}"`);
    });
  }
});

describe('LicensureChecker state select is label-associated', () => {
  it('has id="lic-state" and htmlFor="lic-state"', () => {
    const src = read('components/LicensureChecker.tsx');
    expect(src).toContain('id="lic-state"');
    expect(src).toContain('htmlFor="lic-state"');
  });
});

describe('MobileFilterDrawer keeps closed controls out of tab order', () => {
  it('returns null when not open (controls fully unmounted)', () => {
    expect(read('components/MobileFilterDrawer.tsx')).toMatch(/if\s*\(\s*!isOpen\s*\)\s*return\s*null/);
  });
});
