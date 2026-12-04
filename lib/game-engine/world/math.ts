/** Small numeric helpers shared by the mechanics. All pure. */

export const clamp = (value: number, min = 0, max = 1): number => Math.min(max, Math.max(min, value));

export const sigmoid = (z: number): number => 1 / (1 + Math.exp(-z));

/** Derivative of the logistic function at z. */
export const sigmoidSlope = (z: number): number => {
  const s = sigmoid(z);
  return s * (1 - s);
};

export const logit = (p: number): number => {
  const q = clamp(p, 1e-6, 1 - 1e-6);
  return Math.log(q / (1 - q));
};

export function softmax(values: number[]): number[] {
  const max = Math.max(...values);
  const exps = values.map(value => Math.exp(value - max));
  const total = exps.reduce((sum, value) => sum + value, 0);
  return exps.map(value => value / total);
}

export function normalise(weights: Record<string, number>, keys: string[]): Record<string, number> {
  const total = keys.reduce((sum, key) => sum + Math.max(0, weights[key] ?? 0), 0);
  return Object.fromEntries(keys.map(key => [key, total > 0 ? Math.max(0, weights[key] ?? 0) / total : 1 / keys.length]));
}

/** Exponential decay with a half-life in months. */
export const decayFactor = (halfLifeMonths: number): number => Math.pow(0.5, 1 / Math.max(0.25, halfLifeMonths));

export const round1 = (value: number): number => Math.round(value * 10) / 10;

/*
 * German number text with at most `digits` decimals: the same as
 * `value.toLocaleString('de-DE', { maximumFractionDigits: digits })`, which
 * builds a new formatter on every call (slow in the hot paths that write
 * reasons for every decider in every forecast branch).
 */
const deFormats = new Map<number, Intl.NumberFormat>();
export function deNumber(value: number, digits = 1): string {
  let format = deFormats.get(digits);
  if (!format) { format = new Intl.NumberFormat('de-DE', { maximumFractionDigits: digits }); deFormats.set(digits, format); }
  return format.format(value);
}
