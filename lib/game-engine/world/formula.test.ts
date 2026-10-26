// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { evaluateFormula, FormulaError, formulaNames, MAX_NODES, parseFormula } from './formula';

const run = (source: string, values: Record<string, number> = {}) => evaluateFormula(parseFormula(source), name => values[name]);

describe('formulas: the language of generated mechanics (architecture B.7)', () => {
  it('evaluates arithmetic with the usual precedence, right-associative powers and truth values', () => {
    expect(run('1 + 2 * 3')).toBe(7);
    expect(run('(1 + 2) * 3')).toBe(9);
    expect(run('2 ^ 3 ^ 2')).toBe(512);
    expect(run('-2 ^ 2')).toBe(-4);
    expect(run('10 / 4 - 0.5')).toBe(2);
    expect(run('1.5e-2 * 100')).toBeCloseTo(1.5, 12);
    expect(run('3 > 2 && 1 >= 1')).toBe(1);
    expect(run('3 < 2 or not 0')).toBe(1);
    expect(run('1 == 1 and 2 != 2')).toBe(0);
  });

  it('knows the functions it offers and names the values it needs', () => {
    expect(run('clamp(self.x + 0.3 * (p.rate - self.x), 0, 1)', { 'self.x': 0.2, 'p.rate': 1 })).toBeCloseTo(0.44, 12);
    expect(run('if(policy.housing > 0.5, max(1, 2, 3), min(4, 5))', { 'policy.housing': 0.6 })).toBe(3);
    expect(run('sigmoid(0) + abs(-1) + sqrt(4) + exp(0) + log(1)')).toBe(4.5);
    expect([...formulaNames(parseFormula('self.adoption * (1 - self.adoption) + p.rate * a.uptake'))].sort()).toEqual(['a.uptake', 'p.rate', 'self.adoption']);
    // An if evaluates only the branch it takes.
    expect(run('if(1, 2, missing)')).toBe(2);
  });

  it('refuses what it cannot run safely: unknown functions and characters, missing values, non-finite results, oversized formulas', () => {
    expect(() => parseFormula('eval(1)')).toThrow(/Die Funktion „eval“ gibt es nicht/);
    expect(() => parseFormula('x = 1')).toThrow(FormulaError);
    expect(() => parseFormula('1 +')).toThrow(/unvollständig/);
    expect(() => parseFormula('(1 + 2')).toThrow(/„\)“ erwartet/);
    expect(() => parseFormula('clamp(1, 2)')).toThrow(/„clamp“ braucht 3 Argumente/);
    expect(() => parseFormula('1 2')).toThrow(/Nach dem Ende/);
    expect(() => run('self.unknown + 1')).toThrow(/„self\.unknown“ hat keinen Wert/);
    expect(() => run('1 / 0')).toThrow(/keinen endlichen Wert/);
    expect(() => run('log(-1)')).toThrow(/keinen endlichen Wert/);
    expect(() => parseFormula(Array.from({ length: MAX_NODES }, () => '1').join('+'))).toThrow(/mehr als 120 Bestandteile/);
    // exp is capped: a runaway exponent cannot overflow.
    expect(Number.isFinite(run('exp(1000)'))).toBe(true);
  });
});
