/**
 * Homes as a stock (vision 7.1; L10, T2; G8, G54): rented homes by who owns
 * them, those bound to an affordable rent, and the projects a programme's
 * money has started.
 *
 * Each month a rule with a `delivery` funds a twelfth of its yearly amount.
 * The project is paid in equal parts over the rule's implementation lag and
 * complete at its end; people move in the month after. The lag therefore
 * counts once: the budget rises over it exactly as before, and the homes
 * stand after it. When the money stops, projects begun are finished and
 * homes built stay. A bound home leaves its binding when its years are over.
 *
 * What the homes do: a finished home eases the housing problem once, and
 * part of that is lost when its binding ends (`deliveredUnits`, read by
 * phase 30); a household in a bound home pays less (`boundRents`, read by the
 * distribution). Building capacity is limited; how many homes the money
 * loses beyond it is contested (`construction_capacity`).
 *
 * A rule with a `transfer` moves homes between private and public owners, one
 * for one: nothing is built, and tenants of public homes pay a little less.
 * Who owns the homes also decides whom a tenants' right reaches
 * (`organisations.ts`).
 *
 * The starting stock stays as it was: homes built and lost without a
 * programme are in the problem's own trend, not here. A game begun before
 * has no `World.housing`, and its programme works as it did.
 */

import type { HomeOwner, HousingProject, HousingState, Institution, World } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import { model } from './settings';

/** The model version (`WorldStart.model`) from which homes are a stock; games begun earlier are rebuilt without it. */
export const HOUSING_SINCE = 3;
/** The model version from which homes change owner and tenants can be given a say. */
export const OWNERSHIP_SINCE = 4;

export const HOME_OWNERS: readonly HomeOwner[] = ['private', 'public', 'cooperative'];
export const OWNER_LABELS: Record<HomeOwner, string> = {
  private: 'Private und Unternehmen', public: 'Kommunen, Länder und Bund', cooperative: 'Genossenschaften und Gemeinnützige',
};

const EPS = 1e-9;
const deliveries = (world: World): Institution[] => world.housing ? Object.values(world.institutions).filter(institution => institution.delivery) : [];
const transfers = (world: World): Institution[] => world.housing ? Object.values(world.institutions).filter(institution => institution.transfer) : [];
/** Whether this parameter's effect is built rather than phased in. */
export const isDelivery = (world: World, institution: Institution, parameter: string): boolean =>
  !!world.housing && !!institution.delivery && (institution.delivery.parameter === parameter || institution.delivery.binding === parameter);

const readAssumption = (world: World): number => {
  const assumption = world.assumptions.construction_capacity;
  return assumption?.options.find(option => option.id === assumption.current)?.value ?? 0;
};

/** Homes (thousands) a yearly amount builds, less what building beyond the spare capacity costs. */
export function homesFor(world: World, institution: Institution, values: Record<string, number>, lost: number): number {
  const delivery = institution.delivery!;
  const m = model(world).housing;
  const amount = values[delivery.parameter] ?? institution.parameters[delivery.parameter];
  const years = values[delivery.binding] ?? institution.parameters[delivery.binding];
  const wanted = amount * delivery.homesPerBn * (institution.parameterDefinitions[delivery.binding].reference / Math.max(1, years)) ** m.bindingCost;
  const spare = m.spareCapacity;
  return wanted <= spare ? wanted : spare + (wanted - spare) * (1 - lost);
}

/** Homes (thousands) a year the programme builds at these values (absent: at the rules enacted). */
export function homesPerYear(world: World, institution: string, values: Record<string, number> = {}): number {
  const rule = world.institutions[institution];
  return rule?.delivery && world.housing ? homesFor(world, rule, values, readAssumption(world)) : 0;
}

/** Homes of a rule's projects (thousands) that this condition holds for. */
const count = (world: World, institution: string, holds: (project: HousingProject) => boolean): number =>
  (world.housing?.projects ?? []).reduce((sum, project) => project.institution === institution && holds(project) ? sum + project.homes : sum, 0);

/**
 * What a rule's parameter does to problems now and once in full, in units of
 * the parameter from its reference. For most rules that is the value in force
 * and the value enacted. For money that builds homes, it is the homes
 * finished this month (less part of those that left their binding) and the
 * homes the enacted amount builds.
 */
export function problemUnits(world: World, institution: Institution, parameter: string): { active: number; full: number } {
  const reference = institution.parameterDefinitions[parameter]?.reference ?? 0;
  if (!isDelivery(world, institution, parameter)) return { active: institution.effective[parameter] - reference, full: institution.parameters[parameter] - reference };
  return { active: deliveredUnits(world, institution), full: unitsAt(world, institution, institution.parameters[parameter]) };
}

/** A yearly amount in units of the homes it really builds. */
export function unitsAt(world: World, institution: Institution, amount: number): number {
  const delivery = institution.delivery!;
  return homesPerYear(world, institution.id, { [delivery.parameter]: amount }) / delivery.homesPerBn;
}

/** The homes finished this month, less part of those that left their binding, in units of the yearly amount. */
export function deliveredUnits(world: World, institution: Institution): number {
  const round = world.meta.round;
  const finished = count(world, institution.id, project => project.done === round);
  const expired = count(world, institution.id, project => project.boundUntil === round);
  return 12 * (finished - model(world).housing.affordableShare * expired) / institution.delivery!.homesPerBn;
}

/** Homes (thousands) bought by public owners since the start, less those they sold. */
const netBought = (world: World): number => (world.variables['housing.bought'] ?? 0) - (world.variables['housing.sold'] ?? 0);

/** € bn a year that tenants pay less in rent: those in the bound homes built since the start, and those whose home became public (less those whose home was sold). */
export function rentsSaved(world: World): number {
  const transferred = transfers(world).reduce((sum, institution) => sum + netBought(world) * 1000 * institution.transfer!.rentReliefEur * 12 / 1e9, 0);
  return transferred + deliveries(world).reduce((sum, institution) =>
    sum + count(world, institution.id, project => project.done < world.meta.round && project.boundUntil > world.meta.round) * 1000 * institution.delivery!.rentReliefEur * 12 / 1e9, 0);
}

export interface HousingProgress {
  /** Homes a year at the rules enacted (thousands). */
  perYear: number;
  /** Homes money was granted for since the start; of them under construction, finished, lived in and still bound to an affordable rent. */
  funded: number;
  building: number;
  completed: number;
  occupied: number;
  affordable: number;
  /** The month the first homes are finished; null before any project began. */
  firstDone: number | null;
}

/** How far a programme is; null for a rule that has built and funded nothing. */
export function housingProgress(world: World, institution: string): HousingProgress | null {
  const rule = world.institutions[institution];
  if (!world.housing || !rule?.delivery) return null;
  const round = world.meta.round;
  const perYear = homesPerYear(world, institution);
  const funded = count(world, institution, () => true);
  if (funded < EPS && perYear < EPS) return null;
  const completed = count(world, institution, project => project.done <= round);
  return {
    perYear, funded, completed, building: funded - completed,
    occupied: count(world, institution, project => project.done < round),
    affordable: count(world, institution, project => project.done <= round && project.boundUntil > round),
    firstDone: world.housing.projects.reduce<number | null>((first, project) => project.institution === institution && (first === null || project.done < first) ? project.done : first, null),
  };
}

/** The first month a programme's homes arrive at the pace enacted. */
export function deliveryFullRound(world: World, institution: Institution): number {
  const funding = world.housing?.funding[institution.id];
  const since = funding && Math.abs(funding.rate - institution.parameters[institution.delivery!.parameter]) < EPS ? funding.since : world.meta.round + 1;
  return since + institution.implementationLag - 1;
}

/** Whether a rule has homes under construction (a ministry can hurry only those). */
export const hasOpenProjects = (world: World, institution: string): boolean => count(world, institution, project => project.done > world.meta.round) > 0;

/** Finishes a rule's open projects up to `months` earlier, never before next month; the rest of the cost falls due sooner. Writes to a copy the caller owns. */
export function hastenProjects(world: World, institution: string, months: number): boolean {
  let moved = false;
  for (const project of world.housing?.projects ?? []) {
    if (project.institution !== institution || project.done <= world.meta.round + 1) continue;
    const done = Math.max(world.meta.round + 1, project.done - months);
    project.boundUntil += done - project.done;
    project.done = done;
    moved = true;
  }
  return moved;
}

/**
 * The amount new projects are funded at this month. A law counts from the
 * month after it is enacted; under a provisional budget new spending does not
 * begin (Art. 111 GG), so a programme goes on at the amount it had.
 */
function fundingRate(world: World, institution: Institution, provisional: boolean): number {
  const parameter = institution.delivery!.parameter;
  const enacted = institution.parameters[parameter];
  const last = world.housing!.funding[institution.id]?.rate ?? institution.parameterDefinitions[parameter].reference;
  const ramp = institution.ramps[parameter];
  if (ramp && world.meta.round <= ramp.startRound) return last;
  return provisional ? Math.min(enacted, last) : enacted;
}

/** One month of building (phase 11, after the rules in force and before the budget reads what they cost). */
export const housingMechanic: MechanicDefinition = {
  id: 'housing', label: 'Wohnungsbau', phase: 11,
  reads: ['housing.*', 'budget.provisional'], writes: ['housing.*'], assumptions: ['construction_capacity'],
  capabilities: ['institutions', 'housing', 'trace'],
  run(ctx) {
    const world = ctx.world;
    if (!world.housing) return;
    const round = world.meta.round;
    const provisional = world.fiscal ? ctx.get('budget.provisional') >= 0.5 : false;
    const projects: HousingProject[] = world.housing.projects.map(project => ({ ...project }));
    const funding: HousingState['funding'] = { ...world.housing.funding };
    const drivers: Record<string, { id: string; label: string; value: number }[]> = {};
    const add = (metric: string, id: string, label: string, value: number) => { if (Math.abs(value) > EPS) (drivers[metric] ??= []).push({ id, label, value }); };

    for (const institution of deliveries(world)) {
      const delivery = institution.delivery!;
      const lag = Math.max(1, institution.implementationLag);
      const rate = fundingRate(world, institution, provisional);
      const last = funding[institution.id];
      if (!last ? rate > EPS : Math.abs(last.rate - rate) > EPS) funding[institution.id] = { rate, since: round };
      if (rate > EPS) {
        const done = round + lag - 1;
        projects.push({
          institution: institution.id, round, cost: rate / 12, paid: 0, done,
          homes: homesFor(world, institution, { [delivery.parameter]: rate }, ctx.assumption('construction_capacity')) / 12,
          boundUntil: done + Math.round(institution.parameters[delivery.binding] * 12),
        });
      }
      let paid = 0;
      let finished = 0;
      let expired = 0;
      for (const project of projects) {
        if (project.institution !== institution.id) continue;
        if (project.done >= round) {
          const part = (project.cost - project.paid) / (project.done - round + 1);
          project.paid = project.done === round ? project.cost : project.paid + part;
          paid += part;
        }
        if (project.done === round) finished += project.homes;
        if (project.boundUntil === round) expired += project.homes;
      }
      ctx.setEffective(institution.id, delivery.parameter, paid * 12);
      ctx.setEffective(institution.id, delivery.binding, institution.parameters[delivery.binding]);
      for (const [owner, share] of Object.entries(delivery.owners)) add(`homes.${owner}`, `built:${institution.id}`, `Fertiggestellt: ${institution.label}`, finished * share);
      add('bound', `built:${institution.id}`, `Fertiggestellt: ${institution.label}`, finished);
      add('bound', `expired:${institution.id}`, `Bindung ausgelaufen: ${institution.label}`, -expired);
    }

    for (const institution of transfers(world)) {
      const { purchase, sale, homesPerBn } = institution.transfer!;
      // Nobody buys or sells more homes than there are; money and proceeds follow the homes that really change hands.
      const bought = Math.min(ctx.get('housing.homes.private'), institution.effective[purchase] * homesPerBn / 12);
      const sold = Math.min(ctx.get('housing.homes.public'), institution.effective[sale] / 12);
      ctx.setEffective(institution.id, purchase, bought * 12 / homesPerBn);
      ctx.setEffective(institution.id, sale, sold * 12);
      add('homes.public', 'bought', 'Angekauft', bought);
      add('homes.public', 'sold', 'Verkauft', -sold);
      add('homes.private', 'sold', 'Von der öffentlichen Hand gekauft', sold);
      add('homes.private', 'bought', 'An die öffentliche Hand verkauft', -bought);
      ctx.set('housing.bought', ctx.get('housing.bought') + bought);
      ctx.set('housing.sold', ctx.get('housing.sold') + sold);
    }

    ctx.setHousing({ projects, funding });
    for (const [metric, list] of Object.entries(drivers)) {
      const id = `housing.${metric}`;
      const before = ctx.get(id);
      const after = before + list.reduce((sum, driver) => sum + driver.value, 0);
      ctx.set(id, after);
      ctx.explain({ metric: id, label: metric === 'bound' ? 'Mietwohnungen mit bezahlbarer Bindung' : `Mietwohnungen: ${OWNER_LABELS[metric.slice('homes.'.length) as HomeOwner]}`, before, after, target: after, drivers: list });
    }
    const total = (holds: (project: HousingProject) => boolean) => projects.reduce((sum, project) => holds(project) ? sum + project.homes : sum, 0);
    ctx.set('housing.building', total(project => project.done > round));
    ctx.set('housing.completed', total(project => project.done <= round));
    ctx.set('housing.occupied', total(project => project.done < round));
  },
};
