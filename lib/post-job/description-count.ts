/**
 * The description's length as a reader sees it (employer journey W3): the
 * step's live count, and what it says is missing.
 *
 * The editor stores HTML, and Quill 2 writes every space in it as &nbsp;, so a
 * count of the raw HTML reads six characters for each space. This one drops
 * the tags and reads each entity as the one character it shows. Pure.
 */

/** The fewest and the most characters a description may have. The form's check (lib/employer/post-job-schema.ts) uses the same two. */
export const DESCRIPTION_MIN_CHARS = 200;
export const DESCRIPTION_MAX_CHARS = 25_000;

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  nbsp: ' ',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  amp: '&',
};

/** A numeric entity's character; one that names no character still shows one. */
function fromCode(code: number): string {
  return Number.isInteger(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '\uFFFD';
}

function decodeEntity(entity: string, body: string): string {
  if (/^#x/i.test(body)) return fromCode(parseInt(body.slice(2), 16));
  if (body.startsWith('#')) return fromCode(parseInt(body.slice(1), 10));
  return NAMED_ENTITIES[body.toLowerCase()] ?? entity;
}

/**
 * The words in editor HTML: the tags out, each entity as the one character it
 * shows. White space stays as it is, so the count agrees with the form's own
 * check, which counts every space (lib/employer/post-job-schema.ts).
 */
function readableText(html: string): string {
  return html.replace(/<[^<>]*>/g, '').replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, decodeEntity);
}

/** Whether editor HTML holds anything to read: an empty paragraph or spaces alone do not count. */
export function hasVisibleText(html: string): boolean {
  return readableText(html).trim() !== '';
}

/**
 * The editor's HTML as the form keeps it: Quill 2 writes every space as
 * &nbsp; (getSemanticHTML), which counts as six characters in a raw count and
 * stops the text wrapping between words on the job page. Stored, each is a
 * plain space again. Nothing else changes: the markup and every other entity
 * stay as the editor wrote them, after its own format list had its say.
 */
export function storedDescriptionHtml(html: string): string {
  return html.replace(/&nbsp;/g, ' ');
}

/** How many characters a reader sees in editor HTML. */
export function visibleCharacterCount(html: string): number {
  return readableText(html).length;
}

export type DescriptionCountState = 'short' | 'ok' | 'long';

export interface DescriptionCount {
  count: number;
  state: DescriptionCountState;
  /** "{n} characters. {m} more needed." under the minimum, "{n} characters." from it. */
  text: string;
}

const figure = (n: number) => n.toLocaleString('en-US');
const characters = (n: number) => `${figure(n)} ${n === 1 ? 'character' : 'characters'}.`;

export function descriptionCount(html: string): DescriptionCount {
  const count = visibleCharacterCount(html);
  if (count < DESCRIPTION_MIN_CHARS) {
    return { count, state: 'short', text: `${characters(count)} ${figure(DESCRIPTION_MIN_CHARS - count)} more needed.` };
  }
  if (count > DESCRIPTION_MAX_CHARS) {
    return { count, state: 'long', text: `${characters(count)} Shorten it by ${figure(count - DESCRIPTION_MAX_CHARS)}.` };
  }
  return { count, state: 'ok', text: characters(count) };
}
