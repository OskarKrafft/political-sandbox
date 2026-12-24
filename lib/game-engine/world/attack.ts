/**
 * A possible Russian attack in Europe (December 24, 2026; roadmap T5.3,
 * second half; G51, L6): a limited attack on the borderlands of the Baltic
 * states, which analysts call more plausible than a large one.
 *
 * **Before.** Its chance each month (`attack.risk`) has two independent
 * channels: a strong defence closes the opportunity; arming can raise
 * Moscow's fear or its excuse (`arms_spiral`, contested). Three preparations
 * do different things: the army's budget deters and defends, but slowly;
 * troops in the region (`baltic_presence`) count on the spot; civil
 * protection (`civil_protection`) changes nothing about the risk and much
 * about what people suffer, once it stands after years.
 *
 * **After.** The crisis `russia-attack` opens `World.attack`. Berlin backs a
 * course (act `response`): fight back, take people out first, or negotiate.
 * Each costs someone else: civilians, people who must leave, people left
 * under occupation. Negotiating, the attacked government and Moscow each
 * decide by their own situation. Nothing here says which course is right.
 *
 * `attackOutlook` and `attackForecast` run the step the mechanic runs. The
 * outlook gives a range, because nobody knows how such a fight would go.
 * A game begun before has none of this.
 *
 * Stepping stones (G51): every coefficient is a game estimate; one region,
 * one number for its ground; Berlin's course is the alliance's; no nuclear
 * threat, no soldiers' deaths, no attack on Germany itself; what an agreement
 * teaches Moscow for the next time is not modelled.
 */

import type { AttackAnswer, AttackCourse, AttackSetup, AttackState, Institution, World } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import type { Getter } from './model';
import { crisisChances, deterrenceAt } from './geopolitics';
import { clamp, deNumber } from './math';
import { model } from './settings';

/** The model version (`WorldStart.model`) from which Russia can attack in Europe. */
export const ATTACK_SINCE = 12;
export const ATTACK_CRISIS = 'russia-attack';
export const CIVIL_PROTECTION = 'civil_protection';
export const PRESENCE = 'baltic_presence';
export const ARMS_SPIRAL = 'arms_spiral';
const ARMY = 'defence_budget';
/** Berlin's courses in words. */
export const COURSE_LABELS: Record<AttackCourse, string> = { defend: 'zurückschlagen', evacuate: 'erst die Menschen herausholen', negotiate: 'verhandeln' };

type RuleValues = (institution: Institution) => Record<string, number>;
const inForce: RuleValues = institution => institution.effective;
const referenceOf = (world: World, id: string, parameter: string): number => world.institutions[id]?.parameterDefinitions[parameter]?.reference ?? 0;
const ruleValue = (world: World, values: RuleValues, id: string, parameter: string): number => {
  const institution = world.institutions[id];
  return institution ? values(institution)[parameter] ?? referenceOf(world, id, parameter) : 0;
};
const getterOf = (world: World): Getter => id => world.variables[id];

// ------------------------------------------------------------------
// Preparations
// ------------------------------------------------------------------

interface Preparation { deterrence: number; presence: number; protection: number }
const preparationAt = (world: World, values: RuleValues): Preparation => ({
  deterrence: deterrenceAt(world, ruleValue(world, values, ARMY, 'pctGdp')),
  presence: ruleValue(world, values, PRESENCE, 'bnPerYear'),
  protection: ruleValue(world, values, CIVIL_PROTECTION, 'bnPerYear'),
});
const preparationAtStart = (world: World): Preparation => ({
  deterrence: deterrenceAt(world, referenceOf(world, ARMY, 'pctGdp')), presence: referenceOf(world, PRESENCE, 'bnPerYear'), protection: referenceOf(world, CIVIL_PROTECTION, 'bnPerYear'),
});
/** Troops in the region beyond the start's, −1 to 1: the first billions count most. */
const presenceReach = (world: World, presence: number): number => Math.tanh((presence - referenceOf(world, PRESENCE, 'bnPerYear')) / model(world).attack.presenceScaleBn);

/** The defence on the spot, 0–1: the alliance's own weight, Germany's army, the United States, troops already there. */
const strengthOf = (world: World, prepared: Preparation, commitment: number): number => {
  const a = model(world).attack;
  return clamp(a.strengthBase + a.strengthArmy * prepared.deterrence + a.strengthUs * commitment + a.strengthPresence * presenceReach(world, prepared.presence));
};

/** The chance of an attack a month, before the world's crisis rate: opportunity, pressure and, as the player reads the evidence, provocation. */
function riskOf(world: World, get: Getter, prepared: Preparation, spiral: number): number {
  const a = model(world).attack;
  const start = preparationAtStart(world);
  const open = strengthOf(world, start, get('reference.geo.usCommitment')) - strengthOf(world, prepared, get('geo.usCommitment'));
  const armed = prepared.deterrence - start.deterrence + a.presenceArms * presenceReach(world, prepared.presence);
  const factor = 1 + a.riskOpportunity * open + a.riskPressure * (get('geo.russia') - get('reference.geo.russia')) + spiral * a.riskSpiral * armed + (world.war?.phase === 'ceasefire' ? a.riskFreedForces : 0);
  return a.riskBase * clamp(factor, 0.1, 6);
}

/** One month of civil protection being built: shelters, sirens, hospitals and plans take years. */
const stepReadiness = (world: World, readiness: number, protection: number): number => {
  const a = model(world).attack;
  const target = clamp(a.readinessStart + (1 - a.readinessStart) * Math.tanh(Math.max(0, protection - referenceOf(world, CIVIL_PROTECTION, 'bnPerYear')) / a.protectionScaleBn) - a.readinessStart * Math.max(0, 1 - protection / Math.max(0.01, referenceOf(world, CIVIL_PROTECTION, 'bnPerYear'))));
  return readiness + a.readinessAdjust * (target - readiness);
};

// ------------------------------------------------------------------
// One month of the fight
// ------------------------------------------------------------------

interface Fight { harm: number; evacuated: number; occupied: number; toll: number }
interface FightInput { course: AttackCourse; strength: number; pressure: number; readiness: number; agreed: boolean; /** Civil protection's money, € bn a year: what stands grows while the fight goes on. */ protection: number }

/** How the ground moves: positive, the defence wins it back. */
const momentum = (world: World, { course, strength, pressure }: FightInput): number => {
  const a = model(world).attack;
  return strength * a.effort[course] - a.grab * pressure;
};

function stepFight(world: World, fight: Fight, input: FightInput): Fight {
  const a = model(world).attack;
  const occupied = input.agreed ? fight.occupied : clamp(fight.occupied - a.ground * momentum(world, input), 0, 100);
  // Whoever is behind the line cannot leave any more.
  const target = Math.min(input.agreed ? fight.evacuated : a.leave[input.course], 1 - a.trapped * occupied / 100);
  const evacuated = target > fight.evacuated ? fight.evacuated + (a.leaveAdjust + a.leaveReadiness * input.readiness) * (target - fight.evacuated) : fight.evacuated;
  const here = 1 - evacuated;
  const fighting = input.agreed || occupied <= 0 ? 0 : a.harmFighting * a.intensity[input.course] * (1 - a.shelter * input.readiness) * input.pressure;
  const harm = here * (fighting + a.harmOccupation * occupied / 100);
  return { harm, evacuated, occupied, toll: fight.toll + harm };
}

// ------------------------------------------------------------------
// Negotiating over occupied land
// ------------------------------------------------------------------

/** How the attacked government and Moscow would answer an end of the fighting at today's line. */
function answersTo(world: World, fight: Fight, input: FightInput): AttackAnswer[] {
  const a = model(world).attack;
  const winning = momentum(world, input);
  const answer = (power: AttackAnswer['power'], base: number, parts: [number, string, string][]): AttackAnswer => {
    const margin = parts.reduce((sum, [value]) => sum + value, base);
    const accepts = margin > 0;
    const reasons = parts.filter(([value]) => (accepts ? value > 0 : value < 0)).sort((x, y) => Math.abs(y[0]) - Math.abs(x[0])).slice(0, 1).map(([value, pro, con]) => (value > 0 ? pro : con));
    return { power, accepts, margin, reasons };
  };
  return [
    answer('attacked', a.attackedBase, [
      [-a.attackedLand * fight.occupied / 100, '', 'es müsste besetztes Land aufgeben'],
      [a.attackedToll * fight.toll / 1000, 'zu viele Menschen sterben', ''],
      [-a.attackedHope * winning, 'es kann die Gebiete nicht zurückholen', 'es holt die Gebiete gerade zurück'],
    ]),
    answer('russia', a.russiaBase, [
      [a.russiaLand * fight.occupied / 100, 'es behält, was es besetzt hat', ''],
      [a.russiaHope * winning, 'es verliert sonst wieder Gelände', 'es kommt noch voran'],
    ]),
  ];
}
const WHO = { attacked: 'Das angegriffene Land', russia: 'Moskau' } as const;
/** One side's answer in a sentence. */
export const attackAnswerSentence = (answer: AttackAnswer): string =>
  `${WHO[answer.power]} ${answer.accepts ? 'stimmt zu' : 'lehnt ab'}${answer.reasons.length ? ` (${answer.reasons.join(', und ')})` : ''}.`;

// ------------------------------------------------------------------
// Previews
// ------------------------------------------------------------------

const fightOf = (get: Getter): Fight => ({ harm: get('attack.harm'), evacuated: get('attack.evacuated'), occupied: get('attack.occupied'), toll: get('attack.toll') });
const inputOf = (world: World, get: Getter, course: AttackCourse, agreed: boolean): FightInput => ({
  course, agreed, strength: strengthOf(world, preparationAt(world, inForce), get('geo.usCommitment')), readiness: get('attack.readiness'), protection: ruleValue(world, inForce, CIVIL_PROTECTION, 'bnPerYear'),
  pressure: get('geo.russia') / Math.max(0.05, get('reference.geo.russia')),
});

/** Runs a fight forward with everything else as it is today. */
function runFight(world: World, fight: Fight, input: FightInput): { fight: Fight; ended: number | null; how: 'repelled' | 'agreed' | null } {
  const a = model(world).attack;
  let state = fight;
  let { readiness } = input;
  let ended: number | null = null;
  let how: 'repelled' | 'agreed' | null = null;
  for (let month = 1; month <= a.outlookMonths; month++) {
    if (how === 'repelled') break;
    readiness = stepReadiness(world, readiness, input.protection);
    if (!how && input.course === 'negotiate' && month > 1 && answersTo(world, state, input).every(answer => answer.accepts)) { how = 'agreed'; ended = month; }
    state = stepFight(world, state, { ...input, readiness, agreed: how === 'agreed' });
    if (state.occupied <= 0) { how = 'repelled'; ended = month; }
  }
  return { fight: state, ended, how };
}

export interface AttackOutlook {
  /** Civilians killed or injured after `months`, share of the region evacuated and occupied (%), each from the better to the worse case. */
  toll: [number, number];
  occupied: [number, number];
  evacuated: number;
  /** Months until the occupation or the fighting ends, in the middle case; null: not within `months`. */
  ended: number | null;
  how: 'repelled' | 'agreed' | null;
  months: number;
  answers: AttackAnswer[];
}

/** What a course would bring within a year, as a range: the defence and the harm could turn out a good deal better or worse. */
export function attackOutlook(world: World, course: AttackCourse): AttackOutlook {
  const get = getterOf(world);
  const a = model(world).attack;
  const input = inputOf(world, get, course, false);
  const start = fightOf(get);
  const at = (factor: number) => {
    const run = runFight(world, { ...start, toll: 0 }, { ...input, strength: clamp(input.strength * (1 + factor)) });
    return { ...run, fight: { ...run.fight, toll: start.toll + run.fight.toll * (1 - factor * a.outlookHarm) } };
  };
  const [good, middle, bad] = [at(a.outlookSpread), at(0), at(-a.outlookSpread)];
  const range = (key: 'toll' | 'occupied'): [number, number] => {
    const values = [good.fight[key], middle.fight[key], bad.fight[key]];
    return [Math.min(...values), Math.max(...values)];
  };
  return { toll: range('toll'), occupied: range('occupied'), evacuated: middle.fight.evacuated, ended: middle.ended, how: middle.how, months: a.outlookMonths, answers: answersTo(world, start, input) };
}

/** An outlook in words, for a choice: who pays, and how sure that is. */
export function outlookText(world: World, course: AttackCourse): string {
  const o = attackOutlook(world, course);
  const people = (value: number) => deNumber(Math.round(value / 100) * 100, 0);
  const occupied = o.occupied.map(value => deNumber(Math.round(value), 0));
  const million = model(world).attack.peopleMillion;
  // Asked again, the count goes on from what has already happened.
  const span = world.variables['attack.toll'] > 0 ? 'Geschätzt für heute in einem Jahr, seit Beginn des Angriffs' : 'Geschätzt für ein Jahr';
  return `${span}: ${people(o.toll[0])} bis ${people(o.toll[1])} Zivilisten getötet oder verletzt, rund ${deNumber(Math.round(o.evacuated * million * 20) * 50, 0)}.000 Menschen aus ihrem Zuhause geholt, ${occupied[0] === occupied[1] ? occupied[0] : `${occupied[0]} bis ${occupied[1]}`} % der Region am Ende besetzt.`;
}

export interface AttackForecast { risk: number; riskBefore: number; toll: number; months: number; /** Whether the fighting has already begun. */ under: boolean }

/**
 * What a preparation changes after `forecastMonths`: the chance of an attack
 * within a year (percentage points), and civilians killed or injured in a
 * year of fighting back if it came then. While a fight goes on: the civilians
 * of the next year on today's course. Null for changes that do not bear on it.
 */
export function attackForecast(world: World, changes: { institution: string; parameter: string; to: number }[]): AttackForecast | null {
  if (world.variables['attack.risk'] === undefined || !changes.some(change => [ARMY, PRESENCE, CIVIL_PROTECTION].includes(change.institution))) return null;
  const get = getterOf(world);
  const a = model(world).attack;
  const assumption = world.assumptions[ARMS_SPIRAL];
  const spiral = assumption?.options.find(option => option.id === assumption.current)?.value ?? 0;
  const under = underAttack(world);
  const at = (values: RuleValues) => {
    const prepared = preparationAt(world, values);
    if (under) {
      const input: FightInput = { ...inputOf(world, get, world.attack!.course, false), strength: strengthOf(world, prepared, get('geo.usCommitment')), protection: prepared.protection };
      return { risk: 0, toll: runFight(world, { ...fightOf(get), toll: 0 }, input).fight.toll };
    }
    let readiness = get('attack.readiness');
    for (let month = 0; month < a.forecastMonths; month++) readiness = stepReadiness(world, readiness, prepared.protection);
    const input: FightInput = { ...inputOf(world, get, 'defend', false), strength: strengthOf(world, prepared, get('geo.usCommitment')), readiness, protection: prepared.protection };
    const monthly = Math.min(1, model(world).geo.crisisRate * riskOf(world, get, prepared, spiral));
    return { risk: 100 * (1 - (1 - monthly) ** 12), toll: runFight(world, { harm: 0, evacuated: 0, occupied: a.firstStrike, toll: 0 }, input).fight.toll };
  };
  const before = at(institution => institution.parameters);
  const after = at(institution => changes.reduce((sum, change) => change.institution === institution.id ? { ...sum, [change.parameter]: change.to } : sum, institution.parameters));
  return { risk: after.risk - before.risk, riskBefore: before.risk, toll: after.toll - before.toll, months: under ? a.outlookMonths : a.forecastMonths, under };
}

/** The chance that Russia attacks next month, as the crises draw it. */
export const attackChance = (world: World): number => {
  const get = getterOf(world);
  const template = world.crises?.find(crisis => crisis.id === ATTACK_CRISIS);
  if (template) return crisisChances(world).find(entry => entry.template.id === ATTACK_CRISIS)?.chance ?? 0;
  return get('attack.risk') === undefined ? 0 : model(world).geo.crisisRate * get('attack.risk');
};

/** Whether a fight in the Baltic borderlands goes on. */
export const underAttack = (world: World): boolean => !!world.attack && !world.attack.ended;

// ------------------------------------------------------------------
// The mechanic
// ------------------------------------------------------------------

/** Preparations, the risk and the fight of the month (phase 22.7: after the front and the talks). */
export const attackMechanic: MechanicDefinition = {
  id: 'attack', label: 'Ein möglicher Angriff in Europa', phase: 22.7,
  reads: ['attack.*', 'geo.*', 'reference.*'], writes: ['attack.*'], assumptions: [ARMS_SPIRAL],
  capabilities: ['log', 'narratives', 'attack'],
  run(ctx) {
    const world = ctx.world;
    if (world.variables['attack.risk'] === undefined) return;
    const { get } = ctx;
    const round = world.meta.round;
    const prepared = preparationAt(world, inForce);
    ctx.set('attack.risk', riskOf(world, get, prepared, ctx.assumption(ARMS_SPIRAL)));
    ctx.set('attack.readiness', stepReadiness(world, get('attack.readiness'), prepared.protection));
    ctx.set('attack.strength', strengthOf(world, prepared, get('geo.usCommitment')));

    let { attack } = world;
    // The month of the attack itself is the first strike; Berlin answers before the next.
    if (attack?.since === round) ctx.set('attack.toll', 0);
    if (!attack || attack.since === round) return;
    if (attack.ended?.how === 'repelled') return;
    const fight = fightOf(get);
    const input = inputOf(world, get, attack.course, !!attack.ended);
    const report = (ended: NonNullable<AttackState['ended']>, title: string, description: string, tone: 'positive' | 'neutral') => {
      attack = { ...attack!, ended };
      ctx.setAttack(attack);
      const id = `attack:${round}`;
      ctx.appendLog({ id, round, kind: 'decision', actor: 'russia', title, description, tone });
      ctx.setNarratives([...world.narratives, {
        id, round, title, issue: world.issues.security_defence ? 'security_defence' : null, subject: 'government', frame: 'crisis', stance: null,
        channel: 'press', intensity: 0.8, tones: {}, sourceLogId: id,
      }]);
    };
    if (!attack.ended && attack.course === 'negotiate' && round > attack.since + 1) {
      const answers = answersTo(world, fight, input);
      if (answers.every(answer => answer.accepts)) {
        report({ round, how: 'agreed' }, 'Die Kämpfe im Baltikum enden an der heutigen Linie', `${answers.map(attackAnswerSentence).join(' ')} ${deNumber(fight.occupied, 0)} % der Region bleiben besetzt.`, 'neutral');
        input.agreed = true;
      }
    }
    const next = stepFight(world, fight, input);
    const repelled = !input.agreed && next.occupied <= 0;
    ctx.set('attack.occupied', next.occupied);
    ctx.set('attack.evacuated', repelled ? 0 : next.evacuated);
    ctx.set('attack.harm', repelled ? 0 : next.harm);
    ctx.set('attack.toll', next.toll);
    if (repelled) report({ round, how: 'repelled' }, 'Die russischen Truppen sind aus dem Baltikum vertrieben', `Die Menschen kehren zurück. Seit dem Angriff wurden rund ${deNumber(Math.round(next.toll / 100) * 100, 0)} Zivilisten getötet oder verletzt.`, 'positive');
  },
};

/** Defines the risk and the preparations at the start, and the attack as a crisis whose chance the risk is. */
export function defineAttack(world: World, setup: AttackSetup, family: (id: string, label: string, unit: string, min: number, max: number, kind: 'state' | 'derived', derivedBy?: string) => void): void {
  family('attack.risk', 'Neigung Russlands zu einem Angriff im Baltikum', 'je Monat', 0, 1, 'state', 'attack');
  family('attack.readiness', 'Zivilschutz: was steht', 'Index 0–1', 0, 1, 'state', 'attack');
  family('attack.strength', 'Verteidigung im Baltikum', 'Index 0–1', 0, 1, 'derived', 'attack');
  family('attack.harm', 'Getötete und verletzte Zivilisten im Baltikum', 'im Monat', 0, 1e6, 'state', 'attack');
  family('attack.toll', 'Getötete und verletzte Zivilisten im Baltikum seit dem Angriff', 'Menschen', 0, 1e7, 'state', 'attack');
  family('attack.evacuated', 'Anteil der Menschen, die das Grenzgebiet verlassen haben', 'Anteil 0–1', 0, 1, 'state', 'attack');
  family('attack.occupied', 'Besetzter Anteil des Grenzgebiets', '%', 0, 100, 'state', 'attack');
  const set = (id: string, value: number) => { world.variables[id] = value; };
  for (const id of ['harm', 'toll', 'evacuated', 'occupied']) set(`attack.${id}`, 0);
  set('attack.readiness', model(world).attack.readinessStart);
  const get = getterOf(world);
  const prepared = preparationAt(world, inForce);
  set('attack.strength', strengthOf(world, prepared, get('geo.usCommitment')));
  set('attack.risk', riskOf(world, get, prepared, 0));
  // Last in the list, so that the same seed draws nearly the same other crises as before.
  world.crises = [...(world.crises ?? []), structuredClone(setup.crisis)];
}

// ------------------------------------------------------------------
// For the screen
// ------------------------------------------------------------------

export interface AttackView {
  /** The chance within a year, %, today and at the start; what stands, 0–1. */
  riskYear: number;
  riskYearStart: number;
  readiness: number;
  readinessStart: number;
  strength: number;
  strengthStart: number;
  attack: { since: number; course: AttackCourse; ended: AttackState['ended'] | null; toll: number; harm: number; evacuatedPeople: number; occupied: number; answers: AttackAnswer[] | null } | null;
}

/** The threat and the fight for the screen; null in a game that does not know them. */
export function attackView(world: World): AttackView | null {
  const v = world.variables;
  if (v['attack.risk'] === undefined) return null;
  const { attack } = world;
  const get = getterOf(world);
  const start = preparationAtStart(world);
  const a = model(world).attack;
  // From the risk itself, not the crisis's chance: that is 0 for the years after an attack in which none is drawn.
  const year = (monthly: number) => 100 * (1 - (1 - Math.min(1, model(world).geo.crisisRate * monthly)) ** 12);
  return {
    riskYear: year(v['attack.risk']), riskYearStart: year(a.riskBase),
    readiness: v['attack.readiness'], readinessStart: a.readinessStart,
    strength: v['attack.strength'], strengthStart: strengthOf(world, start, get('reference.geo.usCommitment')),
    attack: attack ? {
      since: attack.since, course: attack.course, ended: attack.ended ?? null, toll: v['attack.toll'], harm: v['attack.harm'],
      evacuatedPeople: v['attack.evacuated'] * model(world).attack.peopleMillion * 1e6, occupied: v['attack.occupied'],
      answers: !attack.ended && attack.course === 'negotiate' ? attackOutlook(world, 'negotiate').answers : null,
    } : null,
  };
}
