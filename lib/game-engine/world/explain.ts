/**
 * Turns trace entries into player-facing explanations ("Warum?").
 * Labels are resolved here so that saved traces only carry ids and values.
 */

import type { Driver, MetricExplanation, World } from '@/lib/types/world';

/** Assumptions that scale a driver directly; the mechanics declare them in their contracts. */
const DRIVER_ASSUMPTIONS: Record<string, string[]> = {
  retro: ['retrospective_voting'],
  ruling: ['cost_of_ruling'],
  catch_up: ['opinion_inertia'],
  partner_catch_up: ['opinion_inertia'],
  media: ['news_half_life'],
  income: ['pocketbook_voting'],
  record: ['credit_for_results'],
  credit: ['credit_for_results'],
  unity: ['disunity_punishment'],
};

/** Drivers that run through an issue's problem stock or competence. */
const PROBLEM_DRIVERS = new Set(['prob', 'comp']);

export interface DriverAssumption {
  id: string;
  question: string;
  optionLabel: string;
}

/**
 * The contested assumptions a driver rests on (vision L8): those that scale
 * the driver's term, and for problem-related drivers those that scale the
 * effects of rules currently in force on that issue.
 */
export function driverAssumptions(world: World, driverId: string): DriverAssumption[] {
  const [prefix, issue] = driverId.split(':');
  const ids = new Set(DRIVER_ASSUMPTIONS[driverId] ?? []);
  if (issue && PROBLEM_DRIVERS.has(prefix)) {
    for (const institution of Object.values(world.institutions)) {
      for (const effect of institution.problemEffects) {
        if (effect.issue !== issue || !effect.assumption) continue;
        const active = Math.abs(institution.effective[effect.parameter] - institution.parameterDefinitions[effect.parameter].reference) > 1e-9;
        if (active) ids.add(effect.assumption);
      }
    }
    // The cost of living runs through inflation expectations, which rest on the ECB's credibility once it has moved.
    const credibility = world.variables['ecb.credibility'];
    if (issue === 'money' && credibility !== undefined && Math.abs(credibility - (world.variables['reference.ecb.credibility'] ?? credibility)) > 0.01) {
      ids.add('central_bank_credibility');
    }
  }
  return [...ids].filter(id => world.assumptions[id]).map(id => {
    const assumption = world.assumptions[id];
    return { id, question: assumption.question, optionLabel: assumption.options.find(option => option.id === assumption.current)?.label ?? assumption.current };
  });
}

const GENERAL: Record<string, string> = {
  media: 'Medienecho',
  attrition: 'Abnutzung im Amt',
  catch_up: 'Nachwirkung früherer Entwicklungen',
  start: 'Erster Monat: Die Meinung bewegt sich zum Stand, den die Lage nahelegt',
  interaction: 'Wechselwirkungen',
  retro: 'Regierungsbilanz',
  record: 'Bilanz der Gesetze',
  credit: 'Eigene Erfolge: was deine Gesetze bewirken',
  unity: 'Geschlossenheit der Koalition',
  ruling: 'Abnutzung im Amt',
  mobil: 'Mobilisierung',
  competitors: 'Bewegung anderer Parteien',
  profile: 'Eigenes Profil gegenüber dem Partner',
  partner: 'Umgang mit dem Koalitionspartner',
  inclusion: 'Einbindung der Flügel',
  poll: 'Umfragelage',
  redlines: 'Rote Linien des Partners',
  memory: 'Umgang miteinander',
  rivalry: 'Profilierung gegen den Partner',
  partner_catch_up: 'Nachwirkung beim Partner',
  members: 'Rückhalt in der eigenen Partei',
  income: 'Einkommen der Haushalte',
  // Labels the mechanics give these drivers; the trace stores ids only (walk, December 23, 2026: „courted (−0,3)“).
  courted: 'Angebote der Opposition',
  norms: 'Normbrüche (Urteil der Wähler)',
  promises: 'Gebrochene Wahlversprechen',
};

const ISSUE_SUFFIX: Record<string, Record<string, string>> = {
  'gov.approval': { pos: 'Regierungskurs', prob: 'Problemlage' },
  poll: { prox: 'wahrgenommener Kurs', comp: 'Kompetenz & Themenlage' },
  members: { pos: 'Kurs der Partei' },
  'coalition.stability': { pol: 'Kurs aus Sicht des Partners' },
};

export function driverLabel(world: World, metric: string, driverId: string): string {
  const [prefix, issue] = driverId.split(':');
  if (issue && world.issues[issue]) {
    const family = ISSUE_SUFFIX[metric] ?? ISSUE_SUFFIX[metric.split('.')[0]] ?? {};
    return `${world.issues[issue].label}: ${family[prefix] ?? prefix}`;
  }
  if (metric === 'coalition.stability' && driverId === 'poll') return 'Umfragelage des Partners';
  return GENERAL[driverId] ?? driverId;
}

export interface LabelledExplanation extends Omit<MetricExplanation, 'drivers'> {
  round: number;
  drivers: (Required<Driver> & { assumptions: DriverAssumption[] })[];
}

/** The latest explanation of a metric, with labels. */
export function latestExplanation(world: World, metric: string): LabelledExplanation | null {
  for (let index = world.trace.length - 1; index >= 0; index--) {
    const entry = world.trace[index].metrics[metric];
    if (entry) {
      return {
        ...entry, round: world.trace[index].round,
        drivers: entry.drivers.map(driver => ({
          ...driver, label: driver.label ?? driverLabel(world, metric, driver.id), assumptions: driverAssumptions(world, driver.id),
        })),
      };
    }
  }
  return null;
}
