/**
 * Example ideas for the idea mode and the start page: tapping one fills the
 * field; their own rule stands in when only the keyword search answers.
 */
import type { WorldChange } from '@/lib/types/world';

const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });

export const IDEA_EXAMPLES: { label: string; text: string; changes: WorldChange[]; needsModel?: boolean }[] = [
  { label: 'Eine Vermögensteuer einführen', text: 'Ich möchte die Vermögensteuer wieder einführen.', changes: [set('wealth_tax', 'ratePct', 1)] },
  { label: 'Mindestlohn auf 15 Euro', text: 'Ich möchte den Mindestlohn auf 15 Euro erhöhen.', changes: [set('minimum_wage', 'hourlyEur', 15)] },
  { label: 'Investitionen raus aus der Schuldenbremse', text: 'Ich möchte Investitionen von der Schuldenbremse ausnehmen.', changes: [set('debt_brake', 'investmentShare', 1)] },
  { label: 'Spitzensteuersatz auf 49 Prozent', text: 'Ich möchte den Spitzensteuersatz auf 49 Prozent anheben.', changes: [set('top_income_tax', 'topRatePct', 49)] },
  { label: 'Mietpreisbremse verschärfen', text: 'Ich möchte die Mietpreisbremse deutlich verschärfen.', changes: [set('rent_regulation', 'strictness', 0.8)] },
  // Ideas the world has no rule for: the rule smith drafts one (with a model).
  { label: 'Die Vier-Tage-Woche', text: 'Ich möchte die Vier-Tage-Woche bei vollem Lohn einführen.', changes: [], needsModel: true },
  { label: 'Tempolimit 130', text: 'Ich möchte ein Tempolimit von 130 km/h auf Autobahnen.', changes: [], needsModel: true },
];
