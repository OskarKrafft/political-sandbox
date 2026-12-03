import { describe, expect, it } from 'vitest';
import { firmnessWords, numbers, splitNumbers, withoutNumbers } from './model-numbers';

describe('model numbers in words first (owner ballot, Dec 3 2026)', () => {
  it('marks numbers so plain renderers still read well and GlossaryText can fold them', () => {
    const text = `Rote Linie: Vermögensteuer · ${firmnessWords(0.85)} ${numbers('Festigkeit 0,85: Lücke ×0,85')}.`;
    expect(text.replace(/⁠/g, '')).toBe('Rote Linie: Vermögensteuer · wackelt (Festigkeit 0,85: Lücke ×0,85).');
    expect(splitNumbers(text).map(part => part.kind)).toEqual(['text', 'numbers', 'text']);
    expect(withoutNumbers(text)).toBe('Rote Linie: Vermögensteuer · wackelt.');
    expect(splitNumbers('ohne Zahlen (normal)')).toEqual([{ kind: 'text', text: 'ohne Zahlen (normal)' }]);
  });

  it('words follow the firmness from stubborn to soft', () => {
    expect([2, 1, 0.7, 0.4, 0.2].map(firmnessWords)).toEqual(['unverrückbar', 'hält fest daran', 'wackelt', 'lässt mit sich reden', 'hält kaum noch daran fest']);
  });
});
