/**
 * 2026-12-08: the two "at a glance" tables that stand on a Berry page's
 * ground (the state hub's "Key facts" and the part-time, remote and
 * telehealth pages' "At a Glance") head themselves as those pages' other
 * bands do: a berry eyebrow and a plum ink title. The clay orange read about
 * 3.1:1 on the cream. ClayHead itself keeps its orange for the clay pages
 * that share it.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import AtAGlance from '@/components/seo/pseo/AtAGlance';
import ClayHead from '@/components/seo/pseo/ClayHead';
import { CLAY_EYEBROW } from '@/components/seo/pseo/clay';
import StateHubGlance from '@/app/jobs/state/[state]/StateHubGlance';

/** The eyebrow paragraph with this text, in berry. */
const berryEyebrow = (text: string) => new RegExp(`<p style="[^"]*color:var\\(--be-berry\\)[^"]*">${text}</p>`);

describe('the at-a-glance heads on Berry grounds', () => {
    it('the category pages\' At a Glance band has a berry eyebrow and a plum ink title', () => {
        const html = renderToStaticMarkup(createElement(AtAGlance, {
            id: 'glance-remote',
            title: 'Remote NP jobs at a glance',
            rows: [{ label: 'Open roles', value: '12', sources: [{ label: 'Board listings', href: null }] }],
            background: '#FFF8F2',
        }));
        expect(html).toMatch(berryEyebrow('At a Glance'));
        // 2026-12-08 night (C1-N5): the title is a block whose lines balance,
        // so "glance" never sits alone on the last line on a phone.
        expect(html).toContain('<span style="color:var(--be-ink);display:block;text-wrap:balance">Remote NP jobs at a glance</span>');
        expect(html).not.toContain(`color:${CLAY_EYEBROW}`);
    });

    it('the At a Glance title keeps a hyphenated word whole (C1-N4)', () => {
        const html = renderToStaticMarkup(createElement(AtAGlance, {
            id: 'glance-part-time',
            title: 'Part-Time NP jobs at a glance',
            rows: [{ label: 'Open roles', value: '12', sources: [{ label: 'Board listings', href: null }] }],
            background: '#FFF8F2',
        }));
        expect(html).toContain('<span style="white-space:nowrap">Part-Time</span> NP jobs at a glance</span>');
    });

    it('the state hub\'s Key facts table has a berry eyebrow and a plum ink title', () => {
        const html = renderToStaticMarkup(createElement(StateHubGlance, {
            heading: 'California NP jobs at a glance',
            stateName: 'California',
            rows: [{ key: 'openings', label: 'Open roles', value: '12', valueHref: null, source: 'Board listings', sourceHref: null }],
            sources: [],
            datesLine: 'Listings as of today.',
        }));
        expect(html).toMatch(berryEyebrow('Key facts'));
        expect(html).toContain('<span style="color:var(--be-ink)">California NP jobs at a glance</span>');
        expect(html).not.toContain(`color:${CLAY_EYEBROW}`);
    });

    it('ClayHead keeps the clay orange for the clay pages that share it', () => {
        const html = renderToStaticMarkup(createElement(ClayHead, { eyebrow: 'Locations', title: 'Where the listings are' }));
        expect(html).toContain(`color:${CLAY_EYEBROW}`);
    });
});
