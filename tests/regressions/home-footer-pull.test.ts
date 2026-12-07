/**
 * The home page's last band, the leaf-tint FAQ, lets the plum footer rise
 * 48px over it (the Berry Editorial artboard), so the footer's rounded top
 * corners sit on leaf tint instead of cream. The pull and the band's extra
 * bottom padding must stay equal: a pull larger than the padding would put
 * the footer over the last question.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

describe('home page footer pull', () => {
  const faq = read('components/HomepageFAQ.tsx');

  it('sets the pull only while the home FAQ band is on the page', () => {
    expect(faq).toContain(':root:has(.hp-faq-wrap) { --site-footer-pull: -48px; }');
    expect(faq.match(/--site-footer-pull/g)).toHaveLength(2); // the rule and its comment
  });

  it('pads the FAQ band by the same 48px the footer rises', () => {
    expect(faq).toMatch(
      // The home bands share one box (app/globals.css --be-band-*); the
      // bottom is the shared padding plus the pull.
      /\.hp-faq-wrap \{\s*background: #DCEFE3;\s*padding: var\(--be-band-pad-y\) var\(--be-band-gutter\) calc\(var\(--be-band-pad-y\) \+ 48px\);/,
    );
  });

  it('keeps the FAQ as the last band of the home page', () => {
    const page = read('app/page.tsx');
    const faqAt = page.indexOf('<HomepageFAQ />');
    expect(faqAt).toBeGreaterThan(-1);
    // Nothing that paints follows the FAQ in the page's render: only the
    // exit-intent popup, which is fixed. (The render ends at the first
    // closing brace in column 0; the free tools band is defined below it.)
    const rest = page.slice(faqAt + '<HomepageFAQ />'.length);
    const after = rest.slice(0, rest.search(/\r?\n\}\r?\n/));
    expect(after.match(/<[A-Z][A-Za-z]+/g) ?? []).toEqual(['<ExitIntentPopup']);
  });
});
