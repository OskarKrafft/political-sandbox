/**
 * A decider's reasons in plain words, and what helps against them (persona runs
 * Dec 4 and Dec 15: "say at once why it fails and which lever to pull"). Pure
 * text over the engine's reason strings (`legislation.ts`); no world access,
 * so the engine, the majority builder and the team can all use it.
 */
import { withoutNumbers } from '@/lib/text/model-numbers';

/** Reasons that speak for a bill: they do not explain a no. */
const FOR_REASONS = /^(inhaltlich vertretbar|gutes Koalitionsklima|frühere Zugeständnisse|hilft, die Schuldenbremse einzuhalten|stärkt die Schuldenbremse|Notlage anerkannt|im Koalitionsvertrag vereinbart|Rückenwind von .+|Gespräch mit .+|dafür: .+)$/;

/**
 * A decider's reason list (`gegen ihre Linie, Druck von …, Stimmen aus den eigenen
 * Reihen (dagegen: …) · greift in ihr Vertragsfeld ein`) as a short clause a
 * player reads at once: the reasons against, in words, at most three (persona run 5, December 4).
 */
export function reasonWords(reason: string): string {
  const parts: string[] = [];
  let depth = 0, current = '';
  const text = reason.replace('hilft, die Schuldenbremse', 'hilft\u0000 die Schuldenbremse');
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char === '(') depth++;
    if (char === ')') depth = Math.max(0, depth - 1);
    const separator = depth === 0 && (text.startsWith(', ', index) || text.startsWith('; ', index) || text.startsWith(' · ', index));
    if (separator) { parts.push(current); current = ''; index += text.startsWith(' · ', index) ? 2 : 1; continue; }
    current += char;
  }
  parts.push(current);
  const words = parts.map(part => part.replace('\u0000', ',').trim()).filter(Boolean).flatMap(part => {
    const voices = part.match(/^Stimmen aus den eigenen Reihen \((.+)\)$/);
    if (voices) {
      const against = voices[1].match(/dagegen: ([^;]+)/)?.[1]?.split(', ') ?? [];
      return against.length ? [`${against.join(' und ')} ${against.length === 1 ? 'ist' : 'sind'} dagegen`] : [];
    }
    if (FOR_REASONS.test(part)) return [];
    if (part === 'gegen ihre Linie') return ['der Inhalt passt nicht zu ihr'];
    if (part === 'greift in ihr Vertragsfeld ein') return ['laut Koalitionsvertrag ist das ihr Feld'];
    if (part.startsWith('geht über den Koalitionsvertrag hinaus')) return ['es geht über den Koalitionsvertrag hinaus'];
    if (part.startsWith('nicht gegenfinanziert')) return ['das Geld dafür fehlt im Haushalt'];
    if (part === 'lockert die Schuldenbremse') return ['es lockert die Schuldenbremse'];
    if (part === 'keine außergewöhnliche Notlage erkennbar') return ['sie sieht keine Notlage'];
    if (part === 'angespanntes Koalitionsklima') return ['das Koalitionsklima ist angespannt'];
    if (part === 'offene Rechnungen') return ['es gibt offene Rechnungen'];
    // A governing group on an opposition motion (quick check, December 23, 2026: „koalitionsdisziplin: …“).
    if (part.startsWith('Koalitionsdisziplin')) return ['die Koalition lehnt Anträge der Opposition gemeinsam ab'];
    const pressure = part.match(/^Druck von (.+)$/);
    if (pressure) return [`Druck von außen (${pressure[1]})`];
    return [part.charAt(0).toLowerCase() + part.slice(1)];
  }).slice(0, 3);
  return words.length <= 1 ? words.join('') : `${words.slice(0, -1).join(', ')} und ${words.at(-1)}`;
}


/** Where a lever is: the majority builder's sections, or the moves of a running bill. */
export type RemedyPlace = 'builder' | 'run';

/**
 * The one lever that answers the weightiest reason against, in a sentence. Only
 * levers the game has: the share of the idea, offers (bargains), talks, the
 * groups that mobilise. Null when no reason gives a clear lever.
 */
export function remedyOf(reason: string, place: RemedyPlace = 'builder'): string | null {
  const text = reason.trim();
  if (!text) return null;
  const builder = place === 'builder';
  if (/^Rote Linie/.test(text)) return builder
    ? 'Über eine rote Linie verhandelt sie kaum. Weniger deiner Idee oder ein anderer Weg.'
    : 'Über eine rote Linie verhandelt sie kaum. Abschwächen oder neu ansetzen.';
  if (/nicht gegenfinanziert/.test(text)) return builder
    ? 'Weniger deiner Idee nehmen: Dann kostet sie weniger.'
    : 'Abschwächen: Ein kleinerer Entwurf kostet weniger.';
  if (/geht über den Koalitionsvertrag hinaus|greift in ihr Vertragsfeld ein/.test(text)) return builder
    ? 'Ihr etwas aus ihrem Feld anbieten („Was bietest du an?“).'
    : 'Ein Gespräch: Sie nennt dann ihren Preis.';
  if (/gegen ihre Linie|lockert die Schuldenbremse/.test(text)) return builder
    ? 'Ihr etwas anbieten, das ihr wichtig ist, oder jemanden ins Gespräch schicken.'
    : 'Ein Gespräch: Sie nennt dann ihren Preis.';
  if (/angespanntes Koalitionsklima|offene Rechnungen/.test(text)) return builder
    ? 'Ein Angebot oder ein Gespräch bessert das Klima.'
    : 'Ein Gespräch bessert das Klima.';
  if (/^Druck von |, Druck von /.test(text)) return builder
    ? 'Eigene Verbündete mobilisieren („Wer macht mobil?“).'
    : 'Ein Gespräch kann den Druck abfedern.';
  return null;
}

/** "CDU/CSU sagt heute Nein – der Inhalt passt nicht zu ihr und es lockert die Schuldenbremse." */
export function blockSentence(name: string, reason: string, when = 'heute '): string {
  const plain = withoutNumbers(reason);
  const line = plain.match(/^Rote Linie: (.+?)(?: ·.*)?$/)?.[1];
  if (line) return `${name} sagt ${when}Nein: „${line.replace(/\s*\(.*\)$/, '')}“ ist für sie eine rote Linie.`;
  const why = reasonWords(plain);
  return `${name} sagt ${when}Nein${why ? ` – ${why}` : ''}.`;
}

/** A part of a bill as people say it („etwa die Hälfte“), for the scale of a compromise (0–1). */
export function partWords(share: number): string {
  if (share < 0.15) return 'einen kleinen Rest';
  if (share < 0.29) return 'etwa ein Viertel';
  if (share < 0.42) return 'etwa ein Drittel';
  if (share < 0.58) return 'etwa die Hälfte';
  if (share < 0.71) return 'etwa zwei Drittel';
  if (share < 0.85) return 'etwa drei Viertel';
  return 'etwa neun Zehntel';
}
