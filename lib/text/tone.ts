/** Tone words for a computed tone (−1 to 1): what a model-written text must declare and keep to (G16, December 14, 2026). */

/** Tone words the headlines declare and are checked against. */
export type ToneWord = 'kritisch' | 'neutral' | 'positiv';

/** Where a tone turns from neutral to critical or favourable (−1 to 1; a presentation threshold, the lead's estimate). */
export const TONE_BAND = 0.2;
/** Near a band's edge both neighbouring words count as true. */
const TONE_SLACK = 0.1;

export function toneWord(value: number): ToneWord {
  return value <= -TONE_BAND ? 'kritisch' : value >= TONE_BAND ? 'positiv' : 'neutral';
}

/** The words a text may use for a computed tone: its band, and the neighbouring band near an edge. */
export function toneWords(value: number): ToneWord[] {
  const words = new Set<ToneWord>([toneWord(value), toneWord(value - TONE_SLACK), toneWord(value + TONE_SLACK)]);
  return [...words];
}


/** The tone tag a paper's first line carries ("TON: kritisch"), in the locale's words. */
export const TONE_TAGS: Record<'de' | 'en', Record<ToneWord, string>> = {
    de: { kritisch: 'kritisch', neutral: 'neutral', positiv: 'positiv' },
    en: { kritisch: 'critical', neutral: 'neutral', positiv: 'favourable' },
};
/** The tone a paper declared on its first line, and the text after it. */
export function declaredTone(content: string, locale: 'de' | 'en'): { tone: ToneWord | null; rest: string } {
    const lines = content.split('\n');
    const index = lines.findIndex(line => line.trim());
    const match = index >= 0 ? /^\W*(?:TON|TONE)\s*:\s*([\p{L}]+)/iu.exec(lines[index].trim()) : null;
    if (!match) return { tone: null, rest: content };
    const said = match[1].toLowerCase();
    const tone = (Object.entries(TONE_TAGS[locale]) as [ToneWord, string][]).find(([, word]) => word === said)?.[0]
        ?? (Object.keys(TONE_TAGS.de) as ToneWord[]).find(word => word === said) ?? null;
    return { tone, rest: lines.slice(index + 1).join('\n') };
}
