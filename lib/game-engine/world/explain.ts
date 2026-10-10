/**
 * Turns trace entries into player-facing explanations ("Warum?").
 * Labels are resolved here so that saved traces only carry ids and values.
 */

import type { Driver, MetricExplanation, World } from '@/lib/types/world';

const GENERAL: Record<string, string> = {
  media: 'Medienecho',
  attrition: 'Abnutzung im Amt',
  catch_up: 'Nachwirkung früherer Entwicklungen',
  interaction: 'Wechselwirkungen',
  retro: 'Regierungsbilanz',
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
  drivers: Required<Driver>[];
}

/** The latest explanation of a metric, with labels. */
export function latestExplanation(world: World, metric: string): LabelledExplanation | null {
  for (let index = world.trace.length - 1; index >= 0; index--) {
    const entry = world.trace[index].metrics[metric];
    if (entry) {
      return {
        ...entry, round: world.trace[index].round,
        drivers: entry.drivers.map(driver => ({ ...driver, label: driver.label ?? driverLabel(world, metric, driver.id) })),
      };
    }
  }
  return null;
}
