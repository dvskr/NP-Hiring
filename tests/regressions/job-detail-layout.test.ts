import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

/**
 * The job page's Berry Editorial single-column layout (shared with the /jobs
 * split-pane detail view via components/job-page/JobDetailView.tsx and
 * components/job-page/job-detail.css).
 */

const read = (rel: string): string => readFileSync(path.resolve(__dirname, '../..', rel), 'utf8').replace(/\r\n/g, '\n');
const PAGE = read('app/jobs/[slug]/page.tsx');
const VIEW = read('components/job-page/JobDetailView.tsx');
const CSS = read('components/job-page/job-detail.css').replace(/\/\*[\s\S]*?\*\//g, '');

describe('job page layout: clean Berry Editorial single-column detail view', () => {
  it('the page renders JobDetailView on matching cream ground and loads its stylesheet', () => {
    expect(PAGE).toContain("import JobDetailView from '@/components/job-page/JobDetailView';");
    expect(PAGE).toContain('<JobDetailView');
    expect(PAGE).toContain('className="jd-page');
    expect(VIEW).toMatch(/^import '\.\/job-detail\.css';$/m);
    expect(CSS).toContain('background-color: var(--be-cream, #fff8f2);');
  });

  it('the view renders Apply, Save, and signature clay ShareButtons in the centered header card', () => {
    expect(VIEW.match(/<ApplyButton\b/g)).toHaveLength(1);
    expect(VIEW.match(/<SaveJobButton\b/g)).toHaveLength(1);
    expect(VIEW.match(/<ShareButtons\b/g)).toHaveLength(1);
    expect(VIEW).toContain('className="jd-clay-badges"');
    expect(VIEW).toContain('className="jd-actions-bar"');
  });

  it('removes clutter rail cards (ApplicationTipsCard, RelatedBlogPosts, InternalLinks, GuidePromo)', () => {
    expect(PAGE).not.toContain('<ApplicationTipsCard');
    expect(PAGE).not.toContain('<RelatedBlogPosts');
    expect(PAGE).not.toContain('<InternalLinks');
    expect(PAGE).not.toContain('<GuidePromo');
  });

  it('the posted date is drawn once in the identity header', () => {
    expect(VIEW.match(/\{job\.freshness\}/g)).toHaveLength(1);
  });
});
