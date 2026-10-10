// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { goalUserPrompt, parseGoalTranslation, type VocabularyItem } from './goal-interpretation';

const VOCABULARY: VocabularyItem[] = [
  { ref: 'poll.SPD', measure: { kind: 'variable', variable: 'poll.SPD' }, label: 'Umfrage SPD', unit: '%', min: 0, max: 100, current: 16.4 },
  { ref: 'problem.housing', measure: { kind: 'variable', variable: 'problem.housing' }, label: 'Problemdruck: Mieten', unit: 'Index 0–1', min: 0, max: 1, current: 0.65 },
  { ref: 'term_completed', measure: { kind: 'term_completed' }, label: 'Regierung im Amt', unit: 'ja/nein', min: 0, max: 1, current: 1 },
];

describe('goal translation contract', () => {
  it('turns a valid answer into conditions on the listed measures', () => {
    const result = parseGoalTranslation({
      understood: true, summary: 'Mietdruck unter 0,5 und SPD über 20 %',
      conditions: [{ ref: 'problem.housing', op: '<=', target: 0.5 }, { ref: 'poll.SPD', op: '>=', target: 20 }], note: '',
    }, VOCABULARY);
    expect(result).toEqual({
      ok: true, summary: 'Mietdruck unter 0,5 und SPD über 20 %', note: '',
      conditions: [
        { measure: { kind: 'variable', variable: 'problem.housing' }, op: '<=', target: 0.5 },
        { measure: { kind: 'variable', variable: 'poll.SPD' }, op: '>=', target: 20 },
      ],
    });
  });

  it('rejects invented measures, impossible targets, unreadable answers and unmeasurable goals', () => {
    expect(parseGoalTranslation({ understood: true, summary: '', conditions: [{ ref: 'gdp.growth', op: '>=', target: 2 }] }, VOCABULARY).ok).toBe(false);
    expect(parseGoalTranslation({ understood: true, summary: '', conditions: [{ ref: 'problem.housing', op: '<=', target: 5 }] }, VOCABULARY).ok).toBe(false);
    expect(parseGoalTranslation({ understood: true, conditions: [{ ref: 'poll.SPD', op: '==', target: 20 }] }, VOCABULARY).ok).toBe(false);
    expect(parseGoalTranslation(null, VOCABULARY).ok).toBe(false);
    expect(parseGoalTranslation({ understood: false, note: 'Glück lässt sich hier nicht messen.' }, VOCABULARY))
      .toEqual({ ok: false, note: 'Glück lässt sich hier nicht messen.' });
  });

  it('gives the model the goal and every measure with unit, range and current value', () => {
    const prompt = goalUserPrompt('Mieten runter', VOCABULARY);
    expect(prompt).toContain('Mieten runter');
    expect(prompt).toContain('problem.housing | Problemdruck: Mieten | Index 0–1 | 0–1 | aktuell 0.65');
  });
});
