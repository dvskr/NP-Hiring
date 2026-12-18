/**
 * The company's other job boards on /about (components/about/CompanyShelf.tsx).
 *
 * The shelf reads the network list the footer reads
 * (lib/job-board-network.ts), so it links every live board but this one and
 * spells no board's name or address itself. Every link is rel="nofollow"
 * (owner rule: a network list is never followed): sites with one owner
 * linking each other vouch for nothing. The links open a new tab, so they
 * carry noopener and noreferrer as well.
 */
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { brand } from '@/config/brand';
import CompanyShelf, { NETWORK_LINK_REL } from '@/components/about/CompanyShelf';
import { JOB_BOARD_NETWORK, sisterBoards } from '@/lib/job-board-network';

const html = renderToStaticMarkup(createElement(CompanyShelf));
const anchors = [...html.matchAll(/<a ([^>]*)>/g)].map((m) => m[1]);
const attrOf = (attrs: string, name: string): string | null =>
    new RegExp(`\\b${name}="([^"]*)"`).exec(attrs)?.[1] ?? null;

describe('the company shelf on /about', () => {
    it('links each live sister board once, in the network order, and never this site', () => {
        expect(anchors.map((attrs) => attrOf(attrs, 'href'))).toEqual(sisterBoards().map((board) => board.url));
        expect(html).not.toContain(`href="${brand.baseUrl}"`);
    });

    it('marks every link nofollow, with noopener and noreferrer for its new tab', () => {
        expect(anchors.length).toBeGreaterThan(0);
        for (const attrs of anchors) {
            const rel = attrOf(attrs, 'rel') ?? '';
            expect(rel.split(/\s+/), attrs).toEqual(expect.arrayContaining(['nofollow', 'noopener', 'noreferrer']));
            expect(rel, attrs).toBe(NETWORK_LINK_REL);
            expect(attrOf(attrs, 'target'), attrs).toBe('_blank');
        }
    });

    it('names each board by the network list, and links no board that is not open yet', () => {
        for (const board of sisterBoards()) expect(html, board.name).toContain(board.name);
        for (const board of JOB_BOARD_NETWORK.filter((b) => !b.live)) {
            expect(html, board.name).not.toContain(new URL(board.url).host);
        }
    });

    it('counts in its heading the boards it shows', () => {
        const heading = /<h2 [^>]*>([\s\S]*?)<\/h2>/.exec(html)?.[1] ?? '';
        const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
        const count = sisterBoards().length;
        expect(heading).toContain(`${words[count] ?? count} sister clinical job board`);
    });
});
