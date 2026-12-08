/**
 * 2026-12-08: a BLS occupation code such as "(29-1171)" stays on one line
 * wherever the salary guide and the reports print the BLS label (a break
 * after its hyphen read as two numbers), and a web address in a citation
 * breaks between its parts instead of inside a word.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { keepCodesWhole } from '@/components/keep-codes';
import CopyCitation from '@/components/CopyCitation';
import { BLS_STATE_SOURCE_LABEL } from '@/lib/salary-guide-bls-states';
import { readCode } from '../helpers/source';

const words = (markup: string): string => markup.replace(/<[^>]+>/g, '');

describe('keepCodesWhole', () => {
    it('sets the occupation code in a span that does not break, and keeps every word', () => {
        const html = renderToStaticMarkup(createElement('p', null, keepCodesWhole(BLS_STATE_SOURCE_LABEL)));
        expect(html).toContain('<span style="white-space:nowrap">(29-1171)</span>');
        expect(words(html)).toBe(BLS_STATE_SOURCE_LABEL);
    });

    it('returns text with no code as it is', () => {
        expect(keepCodesWhole('Nurse practitioners, May 2025')).toBe('Nurse practitioners, May 2025');
    });
});

describe('the pages that print the BLS label print it whole', () => {
    it.each([
        'app/salary-guide/page.tsx',
        'app/reports/np-pay/page.tsx',
    ])('%s prints the label only through keepCodesWhole', (file) => {
        const src = readCode(file);
        expect(src).toContain('keepCodesWhole(BLS_STATE_SOURCE_LABEL)');
        // A bare JSX print of the label ({LABEL}, not a template's ${LABEL}).
        expect(src).not.toMatch(/(^|[^$])\{BLS_STATE_SOURCE_LABEL\}/m);
    });

    it('the specialty guides keep the code whole in the stat card and the sources line', () => {
        const src = readCode('app/salary-guide/specialty/[specialty]/page.tsx');
        expect(src).toContain('{keepCodesWhole(sub)}');
        expect(src).toContain('{keepCodesWhole(cited.source)}');
    });
});

describe('CopyCitation', () => {
    const citation = 'Example Board. NP Pay Report. https://example.org/reports/np-pay';
    const html = renderToStaticMarkup(createElement(CopyCitation, { citation }));
    const printed = /<p class="cc__text">([\s\S]*?)<\/p>/.exec(html)?.[1] ?? '';

    it('lets a web address break after "//" and before each single "/"', () => {
        expect(printed).toContain('https://<wbr/>example.org<wbr/>/reports<wbr/>/np-pay');
    });

    it('prints the citation word for word, so a reader who selects it copies it whole', () => {
        expect(words(printed)).toBe(citation);
    });
});
