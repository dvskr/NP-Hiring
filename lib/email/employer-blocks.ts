import { V2, SANS } from '@/lib/email-templates-v2';

export type CardTone = 'well' | 'note' | 'warn';

const CARD_TABLE = 'role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"';

function cardStyle(tone: CardTone): { fill: string; style: string } {
    const look = tone === 'note'
        ? { fill: V2.bgNote, edge: V2.borderNote }
        : tone === 'warn'
            ? { fill: V2.bgAmberWarn, edge: V2.borderAmber }
            : { fill: V2.bgCardAlt, edge: V2.borderMed };
    return {
        fill: look.fill,
        style: `background-color:${look.fill};border:1px solid ${look.edge};border-radius:14px;border-collapse:separate;border-spacing:0;`,
    };
}

export function cardRow(inner: string, tone: CardTone = 'well'): string {
    const { fill, style } = cardStyle(tone);
    return `<tr><td class="content-pad" style="padding:0 40px;"><table ${CARD_TABLE} bgcolor="${fill}" style="${style}"><tr><td style="padding:20px 22px;">${inner}</td></tr></table></td></tr>`;
}

export function cardLabel(text: string): string {
    return `<p style="margin:0 0 10px;font-family:${SANS};font-size:12px;font-weight:700;color:${V2.tealDeep};text-transform:uppercase;letter-spacing:0.1em;line-height:1.4;">${text}</p>`;
}

export function cardTitle(text: string, bottom = 4): string {
    return `<p style="margin:0 0 ${bottom}px;font-family:${SANS};font-size:16px;font-weight:700;color:${V2.textHeading};line-height:1.4;">${text}</p>`;
}

export function cardText(html: string, bottom = 0): string {
    return `<p style="margin:0 0 ${bottom}px;font-family:${SANS};font-size:15px;color:${V2.textBody};line-height:1.6;">${html}</p>`;
}

export function cardNote(html: string, top = 10): string {
    return `<p style="margin:${top}px 0 0;font-family:${SANS};font-size:14px;color:${V2.textMuted};line-height:1.55;">${html}</p>`;
}

export function cardRule(top = 14, bottom = 14): string {
    return `<div style="margin:${top}px 0 ${bottom}px;border-top:1px solid ${V2.borderMed};font-size:1px;line-height:1px;">&nbsp;</div>`;
}

export function actionLink(label: string, url: string): string {
    return `<a href="${url}" style="display:inline-block;min-width:44px;padding:10px 0;font-family:${SANS};font-size:15px;line-height:20px;font-weight:600;color:${V2.tealDark};text-decoration:underline;">${label}</a>`;
}

export function actionLinks(links: ReadonlyArray<{ label: string; url: string }>): string {
    const gap = `<span aria-hidden="true" style="display:inline-block;padding:0 10px;font-family:${SANS};font-size:15px;color:${V2.textMuted};">&middot;</span>`;
    return links.map((l) => actionLink(l.label, l.url)).join(gap);
}
