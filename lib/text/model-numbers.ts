/**
 * Model numbers inside explanation text, shown in words first and as numbers
 * on tap (owner's ballot, December 3, 2026: "In Worten, Zahlen erst auf
 * Antippen").
 *
 * The engine writes explanations as plain strings. A model number that backs a
 * word ("hält fest daran") is wrapped with `numbers(…)`: parentheses bracketed
 * by invisible word joiners. Any renderer that knows nothing about it still
 * shows ordinary parentheses; `GlossaryText` folds them into a tap target.
 */
const OPEN = '⁠(';
const CLOSE = ')⁠';

/** "(Festigkeit 0,85 …)" marked as model detail. */
export const numbers = (detail: string): string => `${OPEN}${detail}${CLOSE}`;

export type TextPart = { kind: 'text'; text: string } | { kind: 'numbers'; text: string };

/** Splits text into plain parts and model-number parts. */
export function splitNumbers(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let rest = text;
  while (rest) {
    const start = rest.indexOf(OPEN);
    const end = start < 0 ? -1 : rest.indexOf(CLOSE, start + OPEN.length);
    if (start < 0 || end < 0) { parts.push({ kind: 'text', text: rest }); break; }
    if (start > 0) parts.push({ kind: 'text', text: rest.slice(0, start) });
    parts.push({ kind: 'numbers', text: rest.slice(start + OPEN.length, end) });
    rest = rest.slice(end + CLOSE.length);
  }
  return parts;
}

/** The text with its model numbers as plain parentheses (for detail that goes behind one tap as a whole). */
export const plainNumbers = (text: string): string => text.split(OPEN).join('(').split(CLOSE).join(')');

/** The text without its model numbers, trimmed of the space before them. */
export const withoutNumbers = (text: string): string =>
  splitNumbers(text).map(part => (part.kind === 'text' ? part.text : '')).join('').replace(/\s+([.,;:])/g, '$1').replace(/\s{2,}/g, ' ').trim();

/**
 * How firmly a party holds a red line, in words (1 = as firm as promised).
 * Bands: the Game Master's factor spans ×0.25 to ×2, the situation moves a line
 * by tens of percent; the words follow what a reader would call the stance.
 */
export function firmnessWords(value: number): string {
  if (value >= 1.4) return 'unverrückbar';
  if (value >= 0.9) return 'hält fest daran';
  if (value >= 0.6) return 'wackelt';
  if (value >= 0.35) return 'lässt mit sich reden';
  return 'hält kaum noch daran fest';
}
