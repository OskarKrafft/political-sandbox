/**
 * Translating a player's goal into checkable conditions (AI contract).
 *
 * The model receives the goal and the world's measurable quantities and
 * returns conditions over them. It never invents quantities or effects: this
 * module validates its answer against the vocabulary, and the engine
 * validates the stored goal again against the world (lib/game-engine/goals.ts).
 */

import { z } from 'zod';
import type { GoalCondition, GoalMeasure } from '@/lib/types/world';

const measureSchema = z.union([
  z.object({ kind: z.literal('variable'), variable: z.string().min(1).max(120) }),
  z.object({ kind: z.literal('parameter'), institution: z.string().min(1).max(120), parameter: z.string().min(1).max(120) }),
  z.object({ kind: z.literal('term_completed') }),
]);

/** One measurable quantity as the client sends it (a projection of the world). */
export const vocabularyItemSchema = z.object({
  ref: z.string().min(1).max(160),
  measure: measureSchema,
  label: z.string().min(1).max(300),
  unit: z.string().max(60),
  min: z.number(),
  max: z.number(),
  current: z.number(),
});
export type VocabularyItem = z.infer<typeof vocabularyItemSchema>;

export const goalRequestSchema = z.object({
  text: z.string().trim().min(3).max(1_000),
  vocabulary: z.array(vocabularyItemSchema).min(1).max(400),
  /** The player's role in one sentence (which party, governing or in opposition; Level 5). */
  role: z.string().trim().max(400).optional(),
  model: z.string().optional(),
});

const modelAnswerSchema = z.object({
  understood: z.boolean(),
  summary: z.string().max(400).default(''),
  conditions: z.array(z.object({
    ref: z.string(),
    op: z.enum(['>=', '<=']),
    target: z.number(),
  })).max(6).default([]),
  note: z.string().max(600).default(''),
});

export type GoalTranslation =
  | { ok: true; summary: string; conditions: GoalCondition[]; note: string }
  | { ok: false; note: string };

/** Validates the model's JSON against the vocabulary; anything unknown or out of range is rejected. */
export function parseGoalTranslation(raw: unknown, vocabulary: VocabularyItem[]): GoalTranslation {
  const parsed = modelAnswerSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, note: 'Die Antwort der KI war nicht lesbar. Bitte formuliere das Ziel neu.' };
  const answer = parsed.data;
  if (!answer.understood || answer.conditions.length === 0) {
    return { ok: false, note: answer.note || 'Die KI konnte das Ziel nicht in messbare Bedingungen übersetzen.' };
  }
  const byRef = new Map(vocabulary.map(item => [item.ref, item]));
  const conditions: GoalCondition[] = [];
  for (const condition of answer.conditions) {
    const item = byRef.get(condition.ref);
    if (!item) return { ok: false, note: `Die KI hat eine unbekannte Messgröße verwendet (${condition.ref}). Bitte formuliere das Ziel genauer.` };
    if (!Number.isFinite(condition.target) || condition.target < item.min || condition.target > item.max) {
      return { ok: false, note: `Der Zielwert für „${item.label}“ liegt außerhalb des möglichen Bereichs (${item.min}–${item.max}).` };
    }
    conditions.push({ measure: item.measure as GoalMeasure, op: condition.op, target: condition.target });
  }
  return { ok: true, summary: answer.summary || 'Ziel ohne Zusammenfassung', conditions, note: answer.note };
}

/** System prompt for the translation; the vocabulary follows in the user message. */
export function goalSystemPrompt(role = 'Der Spieler führt die SPD als Juniorpartner einer Koalition mit der CDU/CSU.'): string {
  return [
    'Du übersetzt die politischen Ziele eines Spielers in einem Politiksimulationsspiel in prüfbare Bedingungen.',
    `${role} Die Legislatur endet mit der nächsten Bundestagswahl. Alle Bedingungen werden zu diesem Zeitpunkt geprüft und müssen gemeinsam erfüllt sein. „Die eigene Partei“ ist die Partei des Spielers.`,
    'Regeln:',
    '- Verwende ausschließlich die Messgrößen aus der Liste (Feld "ref"). Erfinde keine.',
    '- Zielwerte in der angegebenen Einheit und innerhalb des angegebenen Bereichs. Vergleich nur ">=" oder "<=".',
    '- Ist das Ziel vage („deutlich“, „spürbar“), wähle eine ehrgeizige, aber erreichbare Schwelle relativ zum aktuellen Wert.',
    '- Die Zusammenfassung liest ein Mensch: Werte ohne eigene Einheit (Problemdruck 0–1, Kurs zwischen zwei Polen, Index) nennst du in Worten und im Vergleich zu heute, nicht als Zahl („Mietdruck deutlich geringer als heute“, „Regierungskurs näher an mehr Klimaschutz“). Prozent, Euro und Jahre nennst du mit Zahl („SPD mindestens 20 %“).',
    '- Höchstens drei Bedingungen; nimm die, die das Ziel am direktesten messen.',
    '- Lässt sich das Ziel mit den Messgrößen nicht messen, setze "understood" auf false, erkläre in "note" knapp, was fehlt, und schlage eine messbare Fassung vor.',
    '- Bewerte das Ziel nicht politisch. Jedes politische Ziel ist zulässig.',
    'Antworte nur mit JSON: {"understood": boolean, "summary": "eine Zeile auf Deutsch, in Worten, woran das Ziel gemessen wird", "conditions": [{"ref": string, "op": ">=" | "<=", "target": number}], "note": string}',
  ].join('\n');
}

export function goalUserPrompt(text: string, vocabulary: VocabularyItem[]): string {
  const lines = vocabulary.map(item => `${item.ref} | ${item.label} | ${item.unit} | ${item.min}–${item.max} | aktuell ${Math.round(item.current * 100) / 100}`);
  return `Ziel des Spielers:\n${text}\n\nMessgrößen (ref | Bedeutung | Einheit | Bereich | aktueller Wert):\n${lines.join('\n')}`;
}
