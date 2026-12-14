/**
 * Review fix 1: the notice offers the $199 renewal of a free-period post only
 * when a renewal can really be bought at send time, and then as part of the
 * dated January clause.
 *
 * The renewal checkout answers 503 while paid posting is off or Stripe is not
 * fully set up. The expiry emails decide between offering a renewal and a
 * free repost with one check (readRenewalPurchasable in
 * app/api/cron/expiry-warnings/route.ts: paid posting available and the
 * webhook secret set, failing closed). isRenewalCheckoutOpen is that check;
 * this suite pins that the two stay the same expression.
 *
 * Second review, finding 3: it also holds the notice's check to the renewal
 * checkout's own gate (app/api/create-renewal-checkout/route.ts), not only to
 * the expiry emails' copy of it. The flags and environment variables behind
 * every 503 the checkout answers before it looks at a post must be the ones
 * isRenewalCheckoutOpen reads, read through the helpers both call
 * (getStripe, getPaidPostingStatus), whatever the code looks like.
 */
import ts from 'typescript';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const env = vi.hoisted(() => ({
    status: { enabled: true, stripeConfigured: true, available: true },
    webhookSecret: 'whsec_fictional' as string | undefined,
    throws: false,
}));
vi.mock('@/lib/env', () => ({
    getPaidPostingStatus: vi.fn(() => {
        if (env.throws) throw new Error('env unreadable');
        return env.status;
    }),
    getEnv: vi.fn(() => ({ STRIPE_WEBHOOK_SECRET: env.webhookSecret })),
}));
const approval = vi.hoisted(() => ({ approved: true }));
vi.mock('@/lib/promo-end-notice/settings', () => ({
    get PROMO_END_NOTICE_APPROVED() {
        return approval.approved;
    },
    PROMO_END_NOTICE_APPROVED_ON: '2026-12-15',
}));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

import { config } from '@/lib/config';
import { ladderLine } from '@/lib/pricing-copy';
import { promoEndContent } from '@/lib/promo-end-notice/copy';
import { isRenewalCheckoutOpen } from '@/lib/promo-end-notice/renewal-open';
import { runPromoEndNotice } from '@/lib/promo-end-notice/run';
import { readCode } from '../helpers/source';
import { DEC_29, MAILABLE, NOTICE_DAY, harness } from '../helpers/promo-end-notice-fakes';

const RENEWAL = `a post from the free period can be renewed for ${config.durationDays} more days for $${config.renewalPrice}`;
const sentencesOf = (text: string): string[] => text.split(/(?<=\.)\s+/);

function notice(renewalOpen: boolean) {
    const content = promoEndContent('notice', NOTICE_DAY, { renewalOpen });
    if (!content) throw new Error('the notice renders while the promo runs');
    return content;
}

beforeEach(() => {
    approval.approved = true;
    env.status = { enabled: true, stripeConfigured: true, available: true };
    env.webhookSecret = 'whsec_fictional';
    env.throws = false;
});

describe('the renewal sentence in the notice', () => {
    it('is printed while a renewal can be bought, inside the dated January clause', () => {
        const prices = notice(true).paragraphs[1];
        expect(prices).toBe(
            `${ladderLine(NOTICE_DAY).replace(/\.$/, '')}; ${RENEWAL}. The posts in a pack can be used for ${config.packValidityMonths} months from the day it is bought.`,
        );
        const renewalSentence = sentencesOf(prices).find((sentence) => sentence.includes('renewed'));
        expect(renewalSentence?.startsWith(`From ${config.ladderStartsLabel}`)).toBe(true);
    });

    it('is left out entirely while it cannot, and the renewal price with it', () => {
        const content = notice(false);
        expect(content.paragraphs[1]).toBe(
            `${ladderLine(NOTICE_DAY)} The posts in a pack can be used for ${config.packValidityMonths} months from the day it is bought.`,
        );
        const text = [content.subject, content.preheader, content.heading, ...content.paragraphs, content.footnote ?? ''].join('\n');
        expect(text).not.toMatch(/renew/i);
        expect(text).not.toContain(`$${config.renewalPrice}`);
    });

    it('is never in the reminder', () => {
        for (const renewalOpen of [true, false]) {
            const reminder = promoEndContent('reminder', DEC_29, { renewalOpen });
            expect(reminder?.paragraphs.join(' ')).not.toMatch(/renew/i);
        }
    });
});

describe('isRenewalCheckoutOpen: the expiry emails\' check', () => {
    it('is open only with paid posting available and the webhook secret set', () => {
        expect(isRenewalCheckoutOpen()).toBe(true);

        env.webhookSecret = undefined;
        expect(isRenewalCheckoutOpen()).toBe(false);

        env.webhookSecret = 'whsec_fictional';
        env.status = { enabled: false, stripeConfigured: true, available: false };
        expect(isRenewalCheckoutOpen()).toBe(false);

        env.status = { enabled: true, stripeConfigured: false, available: false };
        expect(isRenewalCheckoutOpen()).toBe(false);
    });

    it('fails closed when the settings cannot be read', () => {
        env.throws = true;
        expect(isRenewalCheckoutOpen()).toBe(false);
    });

    it('is the same expression the expiry emails read, so the two cannot drift apart', () => {
        const returned = (code: string, fn: string): string => {
            const body = code.slice(code.indexOf(`function ${fn}(`));
            const match = /\btry\s*\{\s*return\s+([^;\n]+)/.exec(body);
            if (!match) throw new Error(`no return in ${fn}`);
            return match[1].replace(/\s+/g, ' ').trim();
        };
        const expiry = returned(readCode('app/api/cron/expiry-warnings/route.ts'), 'readRenewalPurchasable');
        const mine = returned(readCode('lib/promo-end-notice/renewal-open.ts'), 'isRenewalCheckoutOpen');
        expect(mine).toBe(expiry);
        expect(expiry).toContain('getPaidPostingStatus().available');
        expect(expiry).toContain('STRIPE_WEBHOOK_SECRET');
    });
});

/** What a piece of code reads to decide: feature flags and environment variables, by name. */
interface Conditions {
    readonly flags: readonly string[];
    readonly env: readonly string[];
}

/** Helpers whose own body says what they read, by the file that holds them. */
const HELPER_HOMES: Readonly<Record<string, string>> = {
    getStripe: 'lib/stripe.ts',
    getPaidPostingStatus: 'lib/env.ts',
};
const ENV_NAME = /^[A-Z][A-Z0-9_]+$/;
const ENV_OWNERS = new Set(['process.env', 'getEnv()', 'env']);

const parse = (fileName: string, text: string): ts.SourceFile => ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);

function functionNamed(file: ts.SourceFile, name: string): ts.FunctionDeclaration & { body: ts.Block } {
    const found = file.statements.find((s): s is ts.FunctionDeclaration => ts.isFunctionDeclaration(s) && s.name?.text === name);
    if (!found?.body) throw new Error(`no function ${name} in ${file.fileName}`);
    return found as ts.FunctionDeclaration & { body: ts.Block };
}

/** Visits `root` and everything under it, but not the inside of a function written within it. */
function walkOwn(root: ts.Node, visit: (node: ts.Node) => void): void {
    const step = (node: ts.Node): void => {
        if (node !== root && ts.isFunctionLike(node)) return;
        visit(node);
        ts.forEachChild(node, step);
    };
    step(root);
}

/** The variables a function declares in its own body, by name, with what they are set to. */
function localsOf(fn: ts.FunctionDeclaration & { body: ts.Block }): Map<string, ts.Expression> {
    const locals = new Map<string, ts.Expression>();
    walkOwn(fn.body, (node) => {
        if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) locals.set(node.name.text, node.initializer);
    });
    return locals;
}

/** Adds what `node` reads to `found`, through the local variables it names and the helpers it calls. */
function collect(node: ts.Node, locals: Map<string, ts.Expression>, found: { flags: Set<string>; env: Set<string> }, seen: Set<unknown>): void {
    if (seen.has(node)) return;
    seen.add(node);
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
        const callee = node.expression.text;
        const [first] = node.arguments;
        if (callee === 'isFeatureEnabled' && first && ts.isStringLiteralLike(first)) found.flags.add(first.text);
        const home = HELPER_HOMES[callee];
        if (home && !seen.has(callee)) {
            seen.add(callee);
            const helper = functionNamed(parse(home, readCode(home)), callee);
            collect(helper.body, localsOf(helper), found, seen);
        }
    }
    if (ts.isPropertyAccessExpression(node) && ENV_NAME.test(node.name.text) && ENV_OWNERS.has(node.expression.getText())) {
        found.env.add(node.name.text);
    }
    if (ts.isIdentifier(node)) {
        const value = locals.get(node.text);
        if (value) collect(value, locals, found, seen);
    }
    ts.forEachChild(node, (child) => collect(child, locals, found, seen));
}

function conditionsOf(fn: ts.FunctionDeclaration & { body: ts.Block }, expressions: readonly ts.Node[]): Conditions {
    const found = { flags: new Set<string>(), env: new Set<string>() };
    const locals = localsOf(fn);
    const seen = new Set<unknown>();
    for (const expression of expressions) collect(expression, locals, found, seen);
    return { flags: [...found.flags].sort(), env: [...found.env].sort() };
}

/** True when `statement` returns, itself or first thing in its block, a response written with status 503. */
function returns503(statement: ts.Statement): boolean {
    const statements = ts.isBlock(statement) ? statement.statements : [statement];
    return statements.some((s) => {
        if (!ts.isReturnStatement(s) || !s.expression) return false;
        let is503 = false;
        walkOwn(s.expression, (node) => {
            if (ts.isPropertyAssignment(node) && node.name.getText() === 'status' && ts.isNumericLiteral(node.initializer) && node.initializer.text === '503') is503 = true;
        });
        return is503;
    });
}

/** What the `fn` of `file` reads to decide each 503 it answers itself (each `if` whose branch returns one). */
function gateOf(file: ts.SourceFile, fn: string): Conditions {
    const handler = functionNamed(file, fn);
    const guards: ts.Expression[] = [];
    walkOwn(handler.body, (node) => {
        if (ts.isIfStatement(node) && returns503(node.thenStatement)) guards.push(node.expression);
    });
    return conditionsOf(handler, guards);
}

/** What isRenewalCheckoutOpen reads to decide (every value it returns). */
function noticeCheck(): Conditions {
    const rel = 'lib/promo-end-notice/renewal-open.ts';
    const fn = functionNamed(parse(rel, readCode(rel)), 'isRenewalCheckoutOpen');
    const returned: ts.Expression[] = [];
    walkOwn(fn.body, (node) => {
        if (ts.isReturnStatement(node) && node.expression) returned.push(node.expression);
    });
    return conditionsOf(fn, returned);
}

const CHECKOUT = 'app/api/create-renewal-checkout/route.ts';

describe('isRenewalCheckoutOpen: the renewal checkout\'s own gate', () => {
    it('reads the same flag and environment variables the checkout answers 503 on', () => {
        const checkout = gateOf(parse(CHECKOUT, readCode(CHECKOUT)), 'POST');
        // Not empty by accident: the gate as it stands, through getStripe and getPaidPostingStatus.
        expect(checkout).toEqual({ flags: ['paidPosting'], env: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'] });
        expect(noticeCheck()).toEqual(checkout);
    });

    it('would notice a 503 condition the notice does not check', () => {
        const drifted = parse('fictional-route.ts', `
            export async function POST(request) {
                if (!isFeatureEnabled('paidPosting')) { return NextResponse.json({ error: 'x' }, { status: 503 }); }
                const stripe = getStripe();
                if (!stripe) return NextResponse.json({ error: 'x' }, { status: 503 });
                if (!getEnv().STRIPE_WEBHOOK_SECRET || !process.env.FICTIONAL_TAX_KEY) {
                    return NextResponse.json({ error: 'x' }, { status: 503 });
                }
                if (!request) { return NextResponse.json({ error: 'x' }, { status: 400 }); }
            }`);
        const gate = gateOf(drifted, 'POST');
        expect(gate.env).toEqual(['FICTIONAL_TAX_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET']);
        expect(noticeCheck()).not.toEqual(gate);
    });
});

describe('the run decides at send time', () => {
    it('prints the renewal for the employers mailed while it is open, and leaves it out once it closes', async () => {
        const h = harness();
        let open = true;
        h.mailer.onSend = (count) => {
            if (count === 2) open = false;
        };
        await runPromoEndNotice(h.deps(NOTICE_DAY, { renewalCheckoutOpen: () => open }));

        const sends = h.mailer.employerSends();
        expect(sends).toHaveLength(MAILABLE.length);
        expect(sends.slice(0, 2).every((s) => s.html.includes(RENEWAL))).toBe(true);
        expect(sends.slice(2).some((s) => s.html.includes(RENEWAL))).toBe(false);
    });
});
