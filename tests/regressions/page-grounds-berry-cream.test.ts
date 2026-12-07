/**
 * Every page ground is the Berry Editorial cream, so no seam shows under the
 * header (owner, 2026-12-07: yes to giving the employer areas, post a job,
 * job edit, onboarding and /success the new cream).
 *
 * The header strip and the body paint var(--be-cream) (#FFF8F2). A page whose
 * own wrapper paints the old cream #F5F0EB, or onboarding's pale green
 * #F0F5F1, sits a shade darker than the band above it, and the line between
 * them reads as a seam. The employer dashboard and the candidate profile also
 * opened with a band that faded down from #EDE7E0, darker still.
 *
 * Read as syntax trees, so a new page is held to it too. A ground is an
 * object literal that paints a background and either fills the screen
 * (minHeight 100vh) or has no box of its own (no padding, border, radius,
 * shadow, size or spread inline, and none from its Tailwind classes): an
 * outer wrapper. Chips, buttons, inset panels and pager pills have boxes, so
 * they keep their own tints; the clay pages' pager pills are among them.
 */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { sourceFilesUnder } from '../helpers/source';

const ROOT = process.cwd();
const OLD_GROUND = /#F5F0EB|#F0F5F1/i;
const OLD_BAND = /linear-gradient\(\s*180deg\s*,\s*#EDE7E0/i;
const CREAM = 'var(--be-cream)';

type Ground = { where: string; paint: string };

const propName = (p: ts.ObjectLiteralElementLike): string | null =>
    ts.isPropertyAssignment(p) && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) ? p.name.text : null;

const hasBox = (name: string): boolean =>
    /^(padding|border|margin(Top|Bottom)?$)/.test(name) ||
    ['borderRadius', 'boxShadow', 'width', 'height', 'minWidth', 'outline', 'inset'].includes(name);

/** Tailwind classes that give an element its own box: padding, rounding, a border or a size. */
const BOX_CLASS = /(^|\s)(p[xytblr]?-\S+|rounded(-\S+)?|border(-\S+)?|[wh]-\S+)(?=\s|$)/;

/** True when the object is a JSX style whose element takes a box from its className. */
function boxedByClass(node: ts.ObjectLiteralExpression): boolean {
    const attr = node.parent && ts.isJsxExpression(node.parent) ? node.parent.parent : undefined;
    if (!attr || !ts.isJsxAttribute(attr) || !ts.isJsxAttributes(attr.parent)) return false;
    return attr.parent.properties.some(
        (a) =>
            ts.isJsxAttribute(a) &&
            a.name.getText() === 'className' &&
            !!a.initializer &&
            ts.isStringLiteral(a.initializer) &&
            BOX_CLASS.test(a.initializer.text),
    );
}

function scan(files: string[]): { grounds: Ground[]; bands: string[] } {
    const grounds: Ground[] = [];
    const bands: string[] = [];
    for (const rel of files) {
        const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
        const sf = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
        const where = (n: ts.Node) => `${rel}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1}`;
        const visit = (node: ts.Node): void => {
            if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && OLD_BAND.test(node.text)) {
                bands.push(where(node));
            }
            if (ts.isObjectLiteralExpression(node)) {
                const props = new Map<string, ts.Expression>();
                for (const p of node.properties) {
                    const name = propName(p);
                    if (name && ts.isPropertyAssignment(p)) props.set(name, p.initializer);
                }
                const paint = props.get('background') ?? props.get('backgroundColor');
                if (paint) {
                    const minHeight = props.get('minHeight');
                    const fills = !!minHeight && /^['"`]100vh['"`]$/.test(minHeight.getText(sf));
                    const boxed =
                        node.properties.some((p) => ts.isSpreadAssignment(p)) ||
                        [...props.keys()].some(hasBox) ||
                        boxedByClass(node);
                    if (fills || !boxed) grounds.push({ where: where(node), paint: paint.getText(sf) });
                }
            }
            ts.forEachChild(node, visit);
        };
        visit(sf);
    }
    return { grounds, bands };
}

describe('page grounds sit on the Berry cream, with no seam under the header', () => {
    const files = sourceFilesUnder(['app', 'components', 'lib']).filter((f) => f.endsWith('.tsx'));
    const { grounds, bands } = scan(files);

    it('reads the whole tree and finds the page grounds (guards the guard)', () => {
        expect(files.length).toBeGreaterThan(400);
        expect(grounds.length).toBeGreaterThan(20);
        expect(grounds.filter((g) => g.paint.includes(CREAM)).length).toBeGreaterThan(15);
    });

    it('no page ground paints the old cream or the onboarding green', () => {
        const old = grounds.filter((g) => OLD_GROUND.test(g.paint)).map((g) => `${g.where} ${g.paint}`);
        expect(old).toEqual([]);
    });

    it('no band under the header fades down from the old darker cream', () => {
        expect(bands).toEqual([]);
    });
});
