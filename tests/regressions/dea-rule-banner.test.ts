/**
 * The DEA rule strip under the site header (components/DeaRuleBanner.tsx,
 * lib/dea-rule-banner.ts): what it says, where it links, the pages it shows
 * on and the day it comes down.
 */
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const nav = vi.hoisted(() => ({ pathname: '/' as string | null }));

vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }));
vi.mock('next/link', () => ({
    default: ({ href, children, ...rest }: { href: string; children?: unknown }) =>
        createElement('a', { href, ...rest }, children as never),
}));

import DeaRuleBanner from '@/components/DeaRuleBanner';
import {
    DEA_RULE_BANNER,
    DEA_RULE_BANNER_ENDS_AT,
    deaRuleBannerLive,
    deaRuleBannerShowsOn,
} from '@/lib/dea-rule-banner';
import { TOOLS } from '@/app/tools/tools-registry';
import { getProduct } from '@/lib/guides/catalog';
import { TELEHEALTH_PLAYBOOK_PREVIEW } from '@/lib/guides/previews/telehealth-playbook';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function renderOn(pathname: string | null): string {
    nav.pathname = pathname;
    return renderToStaticMarkup(createElement(DeaRuleBanner));
}

/** The strip's text as a reader gets it: tags out, entities back. */
function textOf(html: string): string {
    return html
        .replace(/<[^>]+>/g, '')
        .replace(/&#x27;/g, "'")
        .replace(/&amp;/g, '&');
}

describe('the DEA rule strip: when it comes down', () => {
    it('ends at midnight Eastern time on January 16, 2027', () => {
        expect(DEA_RULE_BANNER_ENDS_AT).toBe(Date.UTC(2027, 0, 16, 5, 0, 0));
    });

    it('is live up to that moment and gone from it on', () => {
        expect(deaRuleBannerLive(Date.UTC(2026, 11, 17))).toBe(true);
        expect(deaRuleBannerLive(Date.UTC(2027, 0, 1))).toBe(true);
        expect(deaRuleBannerLive(DEA_RULE_BANNER_ENDS_AT - 1)).toBe(true);
        expect(deaRuleBannerLive(DEA_RULE_BANNER_ENDS_AT)).toBe(false);
        expect(deaRuleBannerLive(Date.UTC(2027, 5, 1))).toBe(false);
    });

    it('the root layout mounts it inside the site shell only while it is live, and stays static', () => {
        const layout = read('app/layout.tsx');
        expect(layout).toMatch(
            /<LayoutShell>\s*<Header \/>[\s\S]*?\{deaRuleBannerLive\(\) && <DeaRuleBanner \/>\}\s*<\/LayoutShell>\s*<MainContent>/,
        );
        expect(layout).not.toMatch(/from\s+['"]next\/headers['"]/);
    });
});

describe('the DEA rule strip: where it shows', () => {
    const SEEKER_PAGES = [
        '/',
        '/jobs',
        '/jobs/remote',
        '/jobs/state/texas',
        '/jobs/family-nurse-practitioner-austin-tx-12345',
        '/companies',
        '/companies/some-clinic',
        '/salary-guide',
        '/salary-guide/texas',
        '/scope-of-practice',
        '/blog',
        '/blog/can-nurse-practitioners-prescribe-controlled-substances',
        '/resources',
        '/resources/fpa-guide',
        '/tools',
        '/tools/offer-analyzer',
        '/guides',
        '/guides/compensation-report',
        '/job-alerts',
        '/for-job-seekers',
    ];

    const OTHER_PAGES = [
        // Employers.
        '/for-employers',
        '/for-employers/resources/job-description-guide',
        '/pricing',
        '/post-job',
        '/employer/dashboard',
        '/employer/login',
        '/employer/signup',
        '/jobs/edit/some-token',
        '/for-programs',
        // Admin and sign-in.
        '/admin',
        '/admin/analytics',
        '/login',
        '/signup',
        '/forgot-password',
        '/reset-password',
        '/auth/callback',
        '/oauth/authorize',
        '/onboarding',
        // A signed-in job seeker's own pages.
        '/dashboard',
        '/settings',
        '/messages',
        '/saved',
        '/my-applications',
        // Checkout returns and a buyer's library.
        '/success',
        '/guides/success',
        '/guides/library',
        '/guides/library/some-token',
        // The strip's own two targets.
        DEA_RULE_BANNER.article.href,
        DEA_RULE_BANNER.guide.href,
        // Everything else.
        '/about',
        '/contact',
        '/terms',
        '/privacy',
        '/unsubscribe',
        '/email-preferences',
        '/bonus',
    ];

    it.each(SEEKER_PAGES)('shows on %s', (pathname) => {
        expect(deaRuleBannerShowsOn(pathname)).toBe(true);
        expect(renderOn(pathname)).toContain('<aside');
    });

    it.each(OTHER_PAGES)('stays off %s', (pathname) => {
        expect(deaRuleBannerShowsOn(pathname)).toBe(false);
        expect(renderOn(pathname)).toBe('');
    });

    it('stays off when the path is not known, and a look-alike prefix does not count', () => {
        expect(deaRuleBannerShowsOn(null)).toBe(false);
        expect(deaRuleBannerShowsOn(undefined)).toBe(false);
        expect(deaRuleBannerShowsOn('')).toBe(false);
        expect(renderOn(null)).toBe('');
        expect(deaRuleBannerShowsOn('/jobseekers-admin')).toBe(false);
        expect(deaRuleBannerShowsOn('/toolsmith')).toBe(false);
    });

    it('shows on every job seeker tool and on no employer tool, by the tools registry', () => {
        const seekerTools = TOOLS.filter((tool) => tool.audience === 'seeker').map((tool) => tool.path);
        const employerTools = TOOLS.filter((tool) => tool.audience === 'employer').map((tool) => tool.path);
        expect(seekerTools.length).toBeGreaterThan(0);
        expect(employerTools.length).toBeGreaterThan(0);
        expect(seekerTools.filter((p) => !deaRuleBannerShowsOn(p))).toEqual([]);
        expect(employerTools.filter((p) => deaRuleBannerShowsOn(p))).toEqual([]);
    });
});

describe('the DEA rule strip: what it says', () => {
    const html = renderOn('/jobs');

    it('reads as one sentence with its two links', () => {
        expect(textOf(html)).toBe(
            "DEA's telemedicine rule is effective January 1, 2027. See what changes for NPs, or read The Telehealth NP Playbook, January 2027 edition.",
        );
    });

    it("links to this board's own article and to the guide, and nowhere else", () => {
        const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
        expect(hrefs).toEqual([
            '/blog/what-changes-for-nurse-practitioners-in-2027',
            '/guides/telehealth-playbook',
        ]);
    });

    it('is a named region a screen reader can find or skip, with nothing to close and nothing stored', () => {
        expect(html).toMatch(/^<aside aria-label="DEA telemedicine rule"/);
        expect(html).not.toMatch(/<button|role="dialog"|aria-modal/);
        const source = read('components/DeaRuleBanner.tsx');
        expect(source).not.toMatch(/localStorage|sessionStorage|document\.cookie/);
        // In the page's flow: it scrolls away and never covers the page.
        expect(source).not.toMatch(/position:\s*'(fixed|sticky)'/);
    });

    it('carries no dash, no price and no underline', () => {
        expect(textOf(html)).not.toMatch(/[\u2013\u2014]|\$\d/);
        expect(html).not.toMatch(/underline/);
    });

    it('both targets exist, and the guide link names the guide and its edition as the store does', () => {
        const article = read('content/blog/what-changes-for-nurse-practitioners-in-2027.mdx');
        expect(article).toMatch(/^slug: what-changes-for-nurse-practitioners-in-2027$/m);
        // The article is where the date on the strip comes from.
        expect(article).toContain('is effective January 1, 2027');

        const guide = getProduct('telehealth-playbook');
        expect(guide).not.toBeNull();
        expect(DEA_RULE_BANNER.guide.label).toBe(
            `${guide!.title}, ${TELEHEALTH_PLAYBOOK_PREVIEW.edition.name} edition`,
        );
    });
});
