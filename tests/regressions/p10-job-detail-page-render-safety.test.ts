import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { formatSalary } from '@/lib/utils';
import { normalizeDisplaySalary } from '@/lib/salary-display';
import {
  STICKY_APPLY_BAR_CLASS,
  STICKY_APPLY_BAR_CLEARANCE_CSS,
  STICKY_APPLY_BAR_HEIGHT_VAR,
  stickyApplyBarClearance,
} from '@/app/jobs/[slug]/sticky-apply-bar';
import { BOTTOM_NAV_FALLBACK_HEIGHT, BOTTOM_NAV_HEIGHT_VAR } from '@/components/BottomNav';

// A Windows checkout writes CRLF (core.autocrlf), so the multi-line pins below
// compare the text with LF line ends.
const read = (rel: string): string => readFileSync(path.resolve(__dirname, '../..', rel), 'utf8').replace(/\r\n/g, '\n');
const PAGE = 'app/jobs/[slug]/page.tsx';
const DASHED_RANGE_RE = /\d[kK]?\s*[-–—]\s*\$?\d/;

describe('P10 job detail #1: ApplyButton search-param read cannot bail the page out of SSR', () => {
  it('every ApplyButton render is inside a Suspense boundary', () => {
    const src = read(PAGE);
    expect(src).toMatch(/import \{[^}]*\bSuspense\b[^}]*\} from 'react'/);
    const uses = src.match(/<ApplyButton\b/g) ?? [];
    expect(uses.length).toBeGreaterThan(0);
    // The placeholder takes the job's apply props (indexing audit GFJ-03: it
    // is the server-rendered employer link for external jobs).
    const wrapped = src.match(/<Suspense fallback=\{<ApplyButtonPlaceholder\b[^>]*\/>\}>\s*<ApplyButton\b/g) ?? [];
    expect(wrapped.length).toBe(uses.length);
  });

  it('ApplyButton still reads useSearchParams (so the boundary remains required)', () => {
    expect(read('components/ApplyButton.tsx')).toContain('useSearchParams()');
  });

  it('the H1 and JobStructuredData stay outside any Suspense boundary', () => {
    const src = read(PAGE);
    const firstSuspense = src.indexOf('<Suspense');
    expect(src.indexOf('<JobStructuredData')).toBeGreaterThan(-1);
    expect(src.indexOf('<JobStructuredData')).toBeLessThan(firstSuspense);
    expect(src.indexOf('>{displayTitle}</h1>')).toBeLessThan(firstSuspense);
  });
});

describe('P10 job detail #2: sticky apply bar reserves bottom clearance for the footer', () => {
  it('clearance CSS targets body below lg and prefers the measured height', () => {
    expect(STICKY_APPLY_BAR_CLEARANCE_CSS).toContain('(max-width: 1023.98px)');
    expect(STICKY_APPLY_BAR_CLEARANCE_CSS).toContain(`body:has(.${STICKY_APPLY_BAR_CLASS})`);
    expect(STICKY_APPLY_BAR_CLEARANCE_CSS).toContain(`var(${STICKY_APPLY_BAR_HEIGHT_VAR},`);
    expect(STICKY_APPLY_BAR_CLEARANCE_CSS).toContain('env(safe-area-inset-bottom)');
    // No characters React would need to escape inside <style>.
    expect(STICKY_APPLY_BAR_CLEARANCE_CSS).not.toMatch(/[<>&"']/);
  });

  it('measured heights round up; hidden or unmeasured bars fall back', () => {
    expect(stickyApplyBarClearance(131.2)).toBe('132px');
    expect(stickyApplyBarClearance(0)).toBeNull();
    expect(stickyApplyBarClearance(-4)).toBeNull();
    expect(stickyApplyBarClearance(Number.NaN)).toBeNull();
  });

  it('the page renders the fixed bar through StickyApplyBar', () => {
    const src = read(PAGE);
    expect(src).toContain('<StickyApplyBar>');
    expect(src).not.toMatch(/className="lg:hidden fixed bottom-0/);
    expect(read('app/jobs/[slug]/StickyApplyBar.tsx')).toContain('STICKY_APPLY_BAR_CLASS');
  });
});

describe('Job detail: under 768px the apply bar sits on top of the tab bar, never over it', () => {
  const css = read('app/jobs/[slug]/sticky-apply-bar.css').replace(/\r\n/g, '\n');
  const phone = css.slice(css.indexOf('@media (max-width: 767.98px) {'));
  const navHeight = `var(${BOTTOM_NAV_HEIGHT_VAR}, ${BOTTOM_NAV_FALLBACK_HEIGHT})`;
  const barHeight = `var(${STICKY_APPLY_BAR_HEIGHT_VAR}, 140px)`;

  it('the page loads the bar stylesheet and the bar keeps its e2e locator classes', () => {
    expect(read(PAGE)).toMatch(/^import '\.\/sticky-apply-bar\.css';$/m);
    expect(read('app/jobs/[slug]/StickyApplyBar.tsx')).toContain('lg:hidden fixed bottom-0 inset-x-0 z-[60] shadow-lg`}');
  });

  it('the bar is lifted by the tab bar height, measured or estimated', () => {
    expect(css.indexOf('@media (max-width: 767.98px) {')).toBeGreaterThan(-1);
    expect(phone).toContain(`.${STICKY_APPLY_BAR_CLASS} {\n    bottom: ${navHeight};`);
  });

  it('the body clearance and the cookie banner count both bars', () => {
    // The footer pads itself by the tab bar height once it is measured, so the
    // body adds the tab bar estimate only until then.
    expect(phone).toContain(
      `html body:has(.${STICKY_APPLY_BAR_CLASS}) {\n    padding-bottom: calc(\n      ${barHeight}\n      + ${navHeight}\n      - var(${BOTTOM_NAV_HEIGHT_VAR}, 0px)\n    );`,
    );
    expect(phone).toContain(
      `html body:has(.${STICKY_APPLY_BAR_CLASS}) .cookie-consent-banner {\n    bottom: calc(\n      ${navHeight}\n      + ${barHeight}\n    );`,
    );
  });

  it('the safe-area inset is added once below lg and not at all above the tab bar', () => {
    expect(read('app/jobs/[slug]/StickyApplyBar.tsx')).not.toContain('safe-bottom');
    expect(read(PAGE)).toContain('<div className="px-4 py-2 pb-safe">\n          <div className="job-apply-bar-row">');
    expect(phone).toContain(`.${STICKY_APPLY_BAR_CLASS} > .pb-safe {\n    padding-bottom: 0.5rem;`);
  });

  it('the bar is one row, and its Apply and Save controls stay full 44px tap targets', () => {
    expect(css).toContain('.job-apply-bar-row {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr) auto;');
    expect(css).toMatch(/\.job-detail-apply-bar \.apply-btn\.text-lg \{\s*min-height: 44px !important;/);
    expect(css).toMatch(/\.job-detail-apply-bar button\[data-icon-btn\],[^{]*\{\s*min-height: 44px;/);
    // The selectors above lean on these class names in the button itself.
    const apply = read('components/ApplyButton.tsx');
    expect(apply).toMatch(/const CTA_CLASS = 'apply-btn [^']*\btext-lg\b/);
    expect(apply).toContain('<div ref={rootRef} className="flex flex-col w-full">');
    expect(read('components/SaveJobButton.tsx')).toContain('data-icon-btn');
  });
});

describe('P10 job detail #3: hero salary ranges read "to", never a dash', () => {
  it('formatSalary joins ranges with " to " for every period', () => {
    expect(formatSalary(100, 110, 'hourly')).toBe('$100 to $110/hr');
    expect(formatSalary(120_000, 150_000, 'annual')).toBe('$120k to $150k/yr');
    expect(formatSalary(2_000, 3_000, 'weekly')).toBe('$2,000 to $3,000/week');
    for (const out of [formatSalary(100, 110, 'hour'), formatSalary(90, 140, 'year')]) {
      expect(out).not.toMatch(DASHED_RANGE_RE);
    }
  });

  it('single values and unknown cadence are unchanged', () => {
    expect(formatSalary(150_000, null, 'year')).toBe('$150k/yr');
    expect(formatSalary(null, 60, 'hourly')).toBe('Up to $60/hr');
    expect(formatSalary(100, 100, 'hourly')).toBe('$100/hr');
    expect(formatSalary(35_000, 45_000, 'unknown')).toBe('');
  });

  it('the hero badge value passes through normalizeDisplaySalary', () => {
    const src = read(PAGE);
    expect(src).toContain('normalizeDisplaySalary(formatSalary(job.minSalary, job.maxSalary, job.salaryPeriod))');
    expect(normalizeDisplaySalary('$100-$110/hr')).toBe('$100 to $110/hr');
  });
});

describe('P10 job detail #4: verified employer badge is a labelled image, not a labelled div', () => {
  it('the aria-label carries role="img"', () => {
    const src = read('components/job-page/JobDetailView.tsx');
    expect(src).toMatch(/role="img"\s+aria-label="Verified employer"/);
    expect(src).not.toMatch(/<div\s+aria-label="Verified employer"/);
  });
});
