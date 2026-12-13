/**
 * The pool of the daily challenge ("Mehrheit des Tages", December 13, 2026):
 * one idea a day, the same world for everyone, in this order (a mix of
 * topics and difficulty: a harder one about once a week). Each is an ordinary idea on a
 * rule the 2025 world already has — no authored effects, no scripted
 * outcome; the parties decide as they would on any bill. The title is the
 * task in the player's words, the text the idea as the player would say it.
 *
 * Every entry was checked solvable with the builder at the seeds it is played
 * on (`daily.test.ts`); a challenge the world cannot carry today would be a
 * puzzle without a solution.
 */
import type { WorldChange } from '@/lib/types/world';

const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });

export interface DailyIdea {
  id: string;
  /** The task, short: "Bring die Vermögensteuer zurück". */
  title: string;
  /** The idea as the player would say it. */
  text: string;
  changes: WorldChange[];
  /** An emoji for the share card and the start page. */
  icon: string;
}

export const DAILY_IDEAS: DailyIdea[] = [
  { id: 'minimum-wage', icon: '🧾', title: 'Mindestlohn auf 15 Euro', text: 'Ich möchte den Mindestlohn auf 15 Euro erhöhen.', changes: [set('minimum_wage', 'hourlyEur', 15)] },
  { id: 'climate-dividend', icon: '🌱', title: 'Klimageld: 150 Euro für jede Person', text: 'Ich möchte ein Klimageld von 150 Euro pro Person und Jahr auszahlen.', changes: [set('climate_social_fund', 'perCapitaEur', 150)] },
  { id: 'threshold', icon: '🗳️', title: 'Die Fünf-Prozent-Hürde auf drei senken', text: 'Ich möchte die Sperrklausel bei Bundestagswahlen auf 3 Prozent senken.', changes: [set('electoral_law', 'threshold', 3)] },
  { id: 'housing', icon: '🧱', title: '10 Milliarden für bezahlbares Wohnen', text: 'Ich möchte jedes Jahr 10 Milliarden Euro zusätzlich in gemeinnützigen Wohnungsbau stecken.', changes: [set('public_housing', 'bnPerYear', 10)] },
  { id: 'co2-price', icon: '🏭', title: 'CO₂-Preis auf 100 Euro', text: 'Ich möchte den CO₂-Preis für Wärme und Verkehr auf 100 Euro pro Tonne anheben.', changes: [set('co2_price', 'priceEur', 100)] },
  { id: 'top-rate', icon: '📈', title: 'Spitzensteuersatz auf 49 Prozent', text: 'Ich möchte den Spitzensteuersatz auf 49 Prozent anheben.', changes: [set('top_income_tax', 'topRatePct', 49)] },
  { id: 'wealth-tax', icon: '💶', title: 'Bring die Vermögensteuer zurück', text: 'Ich möchte die Vermögensteuer wieder einführen: 1 % auf große Vermögen.', changes: [set('wealth_tax', 'ratePct', 1)] },
  { id: 'rent', icon: '🏠', title: 'Die Mietpreisbremse verschärfen', text: 'Ich möchte die Mietpreisbremse deutlich verschärfen.', changes: [set('rent_regulation', 'strictness', 0.8)] },
  { id: 'referendum', icon: '📣', title: 'Volksentscheide über das Grundgesetz', text: 'Ich möchte, dass das Volk über Grundgesetzänderungen abstimmt.', changes: [set('federal_referendum', 'required', 1)] },
  { id: 'care', icon: '🩺', title: 'Mehr Personal in der Pflege', text: 'Ich möchte strenge Personalschlüssel in der Pflege.', changes: [set('care_staffing', 'strictness', 0.8)] },
  { id: 'pension-level', icon: '👵', title: 'Rentenniveau auf 53 Prozent', text: 'Ich möchte das Rentenniveau auf 53 Prozent anheben.', changes: [set('pension_level', 'levelPct', 53)] },
  { id: 'coal-2030', icon: '⛏️', title: 'Kohleausstieg 2030', text: 'Ich möchte den Kohleausstieg auf 2030 vorziehen.', changes: [set('coal_exit', 'endYear', 2030)] },
  { id: 'citizens-income', icon: '🧺', title: 'Ein großzügigeres Bürgergeld', text: 'Ich möchte das Bürgergeld deutlich großzügiger machen.', changes: [set('basic_income_support', 'generosity', 0.8)] },
  { id: 'debt-brake-invest', icon: '🏗️', title: 'Investitionen raus aus der Schuldenbremse', text: 'Ich möchte Investitionen von der Schuldenbremse ausnehmen.', changes: [set('debt_brake', 'investmentShare', 1)] },
  { id: 'democracy', icon: '🤝', title: 'Ein Demokratiefördergesetz', text: 'Ich möchte die Demokratieförderung gesetzlich absichern.', changes: [set('democracy_promotion', 'statutory', 1)] },
  { id: 'rail', icon: '🛤️', title: '10 Milliarden mehr für die Schiene', text: 'Ich möchte jedes Jahr 10 Milliarden Euro mehr in die Schiene investieren.', changes: [set('rail_investment', 'bnPerYear', 10)] },
  { id: 'soli', icon: '✂️', title: 'Den Soli ganz abschaffen', text: 'Ich möchte den Solidaritätszuschlag ganz abschaffen.', changes: [set('solidarity_surcharge', 'ratePct', 0)] },
  { id: 'education', icon: '🎒', title: '10 Milliarden für Schulen', text: 'Ich möchte das Startchancen-Programm auf 10 Milliarden Euro im Jahr ausbauen.', changes: [set('education_programme', 'bnPerYear', 10)] },
];
