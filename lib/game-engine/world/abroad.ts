/**
 * Ukraine, Russia and China with separate accounts (December 24, 2026;
 * roadmap T5.3, G51, L6). For each country three indexes start at 100 and
 * are never added up: what the **state** can do, how the **economy** holds
 * its own, how safely and how well **people** live. They can part ways: a
 * war tightens Moscow's grip while its people live worse; a wave of exports
 * strengthens China's industry and holds down wages.
 *
 * For Ukraine the war is more than a front. Civilians killed or injured,
 * people displaced, services that work and land under occupation follow the
 * fighting, the air defence that arms bring, and civil aid (hospitals, power,
 * pensions). A state that works carries the front, so civil aid holds ground
 * too, later than arms (`stepFront` in `geopolitics`).
 *
 * Talks: a crisis opens them with terms on the table (`World.war.table`);
 * Berlin can back others (act `terms`). After `talkMonths`, Kyiv and Moscow
 * each weigh the terms from their own situation (`talksOutlook`) and sign
 * only if both accept. A truce spares lives and leaves the occupation as the
 * terms leave it; whether it holds depends on what stands behind it
 * (`breakdownChance`, drawn from a seeded hash). Nothing here says which
 * course is right.
 *
 * The preview (`civiliansForecast`) runs the same steps the mechanics run.
 * A game begun before has no `World.war` and plays as it did.
 *
 * Stepping stones (G51): the indexes and every coefficient are game
 * estimates; 100 means "as in early 2025", not good, and a war that goes on
 * unchanged keeps them there; soldiers' deaths are not counted; territory is
 * one share, not a map; Kyiv and Moscow weigh terms by a handful of authored
 * motives, and nobody but Washington and Berlin puts terms on the table.
 */

import type { AbroadSetup, Driver, Institution, PeaceTerms, TalksAnswer, WarState, World } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import type { Getter } from './model';
import { CHINA_TARIFFS } from './china-trade';
import { deterrenceAt, stepFront, supportFrom } from './geopolitics';
import { clamp } from './math';
import { seededHash } from './people-model';
import { model } from './settings';

/** The model version (`WorldStart.model`) from which the war has people, states and talks. */
export const ABROAD_SINCE = 11;
export const CIVIL_AID = 'ukraine_civil_aid';
const MILITARY_AID = 'ukraine_aid';
const COUNTRIES = ['ukraine', 'russia', 'china'] as const;
type Country = typeof COUNTRIES[number];
type Accounts = { state: number; economy: number; people: number };

const SALT_BREAK = 0x7a11;
const EPS = 1e-9;

type RuleValues = (institution: Institution) => Record<string, number>;
const inForce: RuleValues = institution => institution.effective;
const ruleValue = (world: World, values: RuleValues, id: string, parameter: string): number => {
  const institution = world.institutions[id];
  return institution ? values(institution)[parameter] ?? institution.parameterDefinitions[parameter]?.reference ?? 0 : 0;
};
const referenceOf = (world: World, id: string, parameter: string): number => world.institutions[id]?.parameterDefinitions[parameter]?.reference ?? 0;

// ------------------------------------------------------------------
// One month of the three countries
// ------------------------------------------------------------------

interface AbroadState {
  accounts: Record<Country, Accounts>;
  harm: number;
  displaced: number;
  occupied: number;
  services: number;
}
interface AbroadInput {
  /** Ukraine's position and Russia's pressure this month. */
  u: number; r: number;
  /** Western military support against the start (1 = as then), and German civil aid, bn € a year. */
  support: number; civil: number;
  /** The terms of a truce in force; null while the war goes on. */
  truce: PeaceTerms | null;
  surge: number; chinaTariff: number; chinaTension: number;
}

const startOf = (get: Getter): AbroadSetup => ({
  harm: get('reference.abroad.harm'), displaced: get('reference.abroad.displaced'),
  occupied: get('reference.abroad.occupied'), occupiedBefore: get('reference.abroad.occupiedBefore'),
});

/** Civil aid beyond the start's, −1 to 1: the first billions do the most. */
const civilReach = (world: World, civil: number): number =>
  Math.tanh((civil - referenceOf(world, CIVIL_AID, 'bnPerYear')) / Math.max(0.1, model(world).abroad.civilScaleBn));

/** How hard the fighting is against the start: Russia's pressure, or what a truce leaves of it. */
const intensityOf = (world: World, get: Getter, input: AbroadInput): number =>
  input.truce ? model(world).abroad.truceIntensity : input.r / Math.max(0.05, get('reference.geo.russia'));

/** What moves the civilian toll, as factors against the start. */
function harmFactors(world: World, get: Getter, input: AbroadInput) {
  const a = model(world).abroad;
  const near = Math.max(0.2, 1 + a.frontHarm * (get('reference.geo.ukraine') - input.u));
  const far = clamp(1 - a.airDefence * (input.support - 1), 0.2, 2);
  return { fighting: intensityOf(world, get, input), reach: (1 - a.farShare) * near + a.farShare * far, protection: 1 - a.protection * civilReach(world, input.civil) };
}

/** One month, for the mechanic and for every preview. */
function stepAbroad(world: World, get: Getter, state: AbroadState, input: AbroadInput): AbroadState {
  const a = model(world).abroad;
  const start = startOf(get);
  const { truce } = input;
  const civil = civilReach(world, input.civil);
  const fighting = intensityOf(world, get, input);
  const towards = (from: number, to: number, speed: number) => from + speed * (to - from);
  const index = (from: number, to: number, speed: number) => clamp(towards(from, to, speed), 0, 200);

  const factors = harmFactors(world, get, input);
  const harm = Math.max(0, towards(state.harm, start.harm * factors.fighting * factors.reach * factors.protection, a.harmAdjust));
  const occupied = clamp(truce
    ? truce.line === 'withdrawal' ? towards(state.occupied, Math.min(state.occupied, start.occupiedBefore), a.withdrawalAdjust) : state.occupied
    : state.occupied + a.groundPct * (1 + a.groundSlope * (get('reference.geo.ukraine') - input.u)), 0, 100);
  const services = index(state.services, 100 - a.strikeServices * (fighting - 1) + a.civilServices * civil + a.airServices * (input.support - 1), a.servicesAdjust);
  // People leave quickly and come back slowly, and fewer come back to a truce nobody guarantees.
  const safer = harm / Math.max(1, start.harm) - 1;
  const trust = safer < 0 && truce && !truce.guarantee ? a.unguaranteed : 1;
  const displacedTarget = start.displaced * Math.max(0.1, 1 + a.displacedHarm * safer * trust + a.displacedServices * (100 - services) / 100 + a.displacedOccupied * (occupied - start.occupied) / 100);
  const displaced = towards(state.displaced, displacedTarget, displacedTarget > state.displaced ? a.fleeAdjust : a.returnAdjust);
  const away = 100 * (displaced / start.displaced - 1);
  const lost = occupied - start.occupied;

  const { ukraine: ua, russia: ru, china: cn } = state.accounts;
  const peace = truce ? (truce.guarantee ? 1 : a.unguaranteed) : 0;
  const uaEconomy = index(ua.economy, 100 + a.economyServices * (services - 100) - a.economyDisplaced * away + a.trucePayoff * peace, a.economyAdjust);
  const ukraine: Accounts = {
    economy: uaEconomy,
    state: index(ua.state, 100 + a.civilState * civil + a.armsState * (input.support - 1) + a.stateEconomy * (uaEconomy - 100) - a.stateOccupied * lost, a.stateAdjust),
    people: index(ua.people, 100 - a.peopleHarm * safer + a.peopleServices * (services - 100) - a.peopleOccupied * lost - a.peopleDisplaced * away, a.peopleAdjust),
  };
  // Russia: the war drains the civilian economy and tightens control; a truce loosens both.
  const effort = truce ? a.truceEffort : fighting;
  const ruEconomy = index(ru.economy, 100 - a.warDrain * (effort - 1) - a.supportDrain * (input.support - 1) + (truce?.relief ? a.reliefPayoff : 0), a.economyAdjust);
  const russia: Accounts = {
    economy: ruEconomy,
    state: index(ru.state, 100 + a.warControl * (effort - 1) + a.stateEconomy * (ruEconomy - 100), a.stateAdjust),
    people: index(ru.people, 100 - a.warBurden * (effort - 1) + a.peopleEconomy * (ruEconomy - 100), a.peopleAdjust),
  };
  // China: selling the surplus abroad keeps factories ahead, costs public money and holds down wages at home.
  const strained = input.chinaTension - get('reference.geo.chinaTension');
  const china: Accounts = {
    economy: index(cn.economy, 100 + a.surgeIndustry * input.surge * (1 - Math.min(1, input.chinaTariff / 100 * a.tariffBite)) - a.tensionIndustry * strained, a.peopleAdjust),
    state: index(cn.state, 100 - a.surgeSubsidies * input.surge, a.stateAdjust),
    people: index(cn.people, 100 - a.surgeWages * input.surge, a.peopleAdjust),
  };
  return { accounts: { ukraine, russia, china }, harm, displaced, occupied, services };
}

const stateOf = (get: Getter): AbroadState => ({
  accounts: Object.fromEntries(COUNTRIES.map(id => [id, { state: get(`abroad.state.${id}`), economy: get(`abroad.economy.${id}`), people: get(`abroad.people.${id}`) }])) as Record<Country, Accounts>,
  harm: get('abroad.harm'), displaced: get('abroad.displaced'), occupied: get('abroad.occupied'), services: get('abroad.services'),
});

const getterOf = (world: World): Getter => id => world.variables[id];

/**
 * Civilians killed or injured per month in Ukraine, more or fewer after
 * `forecastMonths` with these changes than without them; the rest of the
 * world stays as it is today. 0 for changes without aid: defence spending alone reaches them only through deterrence, too faintly to
 * promise.
 */
export function civiliansForecast(world: World, changes: { institution: string; parameter: string; to: number }[]): number {
  if (!world.war || !changes.some(change => change.institution === MILITARY_AID || change.institution === CIVIL_AID)) return 0;
  const get = getterOf(world);
  const at: RuleValues = institution => changes.reduce((sum, change) => change.institution === institution.id ? { ...sum, [change.parameter]: change.to } : sum, institution.parameters);
  const truce = world.war.phase === 'ceasefire' ? world.war.terms ?? null : null;
  const commitment = get('geo.usCommitment');
  const deterrence0 = deterrenceAt(world, referenceOf(world, 'defence_budget', 'pctGdp'));
  const run = (values: RuleValues): number => {
    const support = supportFrom(world, get, ruleValue(world, values, MILITARY_AID, 'bnPerYear'), ruleValue(world, values, MILITARY_AID, 'longRange'), commitment);
    const deterrence = deterrenceAt(world, ruleValue(world, values, 'defence_budget', 'pctGdp'));
    const civil = ruleValue(world, values, CIVIL_AID, 'bnPerYear');
    let state = stateOf(get);
    let front = { u: get('geo.ukraine'), r: get('geo.russia') };
    for (let month = 0; month < model(world).abroad.forecastMonths; month++) {
      front = stepFront(world, get, front, { support, commitment, deterrence, deterrence0, conditions: { ukraineState: state.accounts.ukraine.state, russiaEconomy: state.accounts.russia.economy, ceasefire: !!truce } });
      state = stepAbroad(world, get, state, { ...front, support, civil, truce, surge: 0, chinaTariff: 0, chinaTension: get('reference.geo.chinaTension') });
    }
    return state.harm;
  };
  return run(at) - run(institution => institution.parameters);
}

// ------------------------------------------------------------------
// Talks
// ------------------------------------------------------------------

/** What a guarantee from Europe is worth, 0–1: Germany's deterrence and the weapons Kyiv keeps getting. */
const credibility = (world: World, get: Getter): number => {
  const a = model(world).abroad;
  return clamp(a.guaranteeBase + a.guaranteeDeterrence * get('geo.deterrence') + a.guaranteeSupport * (get('geo.support') - 1));
};

/**
 * How Kyiv and Moscow would answer these terms today, each from its own
 * situation. The talks decide by the same weighing, so what a choice shows
 * is what happens unless the situation changes by then.
 */
export function talksOutlook(world: World, terms: PeaceTerms, get: Getter = getterOf(world)): TalksAnswer[] {
  const a = model(world).abroad;
  const ref = (id: string) => get(`reference.${id}`);
  const behind = ref('geo.ukraine') - get('geo.ukraine');
  const pressed = get('geo.russia') - ref('geo.russia');
  const front = terms.line === 'front';
  const trust = credibility(world, get);
  // A part's words: why it speaks for signing, why against.
  const answer = (power: TalksAnswer['power'], base: number, parts: [number, string, string][]): TalksAnswer => {
    const margin = parts.reduce((sum, [value]) => sum + value, base);
    const accepts = margin > 0;
    const reasons = parts.filter(([value]) => (accepts ? value > 0.03 : value < -0.03)).sort((x, y) => Math.abs(y[0]) - Math.abs(x[0])).slice(0, 2).map(([value, pro, con]) => (value > 0 ? pro : con));
    return { power, accepts, margin, reasons };
  };
  return [
    answer('ukraine', a.kyivBase, [
      [(behind > 0 ? a.kyivExhaustion : a.kyivConfidence) * behind, 'die Front hält nicht mehr lange', 'die eigene Armee steht besser da als zuvor'],
      [a.kyivSuffering * (100 - get('abroad.people.ukraine')) / 100, 'die Menschen ertragen den Krieg kaum noch', 'das Leben im Land hat sich gefestigt'],
      [front ? -a.kyivLand : a.kyivReturn, 'die besetzten Gebiete kommen zurück', 'die besetzten Gebiete blieben russisch'],
      [terms.guarantee ? a.kyivGuarantee * trust : -a.kyivAlone, 'Europas Garantie schützt vor dem nächsten Angriff', 'ohne Garantie droht der nächste Angriff'],
      [terms.relief ? -a.kyivRelief : 0, '', 'Russland käme ohne Strafe davon'],
    ]),
    answer('russia', a.moscowBase, [
      [front ? a.moscowLand : -a.moscowLoss, 'es behält, was es erobert hat', 'es müsste erobertes Gebiet räumen'],
      [-a.moscowWinning * (pressed + behind), 'der Angriff kommt nicht mehr voran', 'es glaubt, auf dem Schlachtfeld mehr zu gewinnen'],
      [a.moscowExhaustion * (100 - get('abroad.economy.russia')) / 100, 'die Kriegswirtschaft ist erschöpft', 'seine Wirtschaft trägt den Krieg'],
      [terms.guarantee ? -a.moscowGuarantee : 0, '', 'es will keine westlichen Truppen in der Ukraine'],
      [terms.relief ? a.moscowRelief : 0, 'die Sanktionen fallen', ''],
    ]),
  ];
}

const CAPITAL = { ukraine: 'Kyjiw', russia: 'Moskau' } as const;
/** One side's answer in a sentence. */
export const answerSentence = (answer: TalksAnswer): string =>
  `${CAPITAL[answer.power]} ${answer.accepts ? 'stimmt zu' : 'lehnt ab'}${answer.reasons.length ? `: ${answer.reasons.join(', und ')}` : ''}.`;
/** Terms in words. */
export const termsText = (terms: PeaceTerms): string =>
  [terms.line === 'front' ? 'Waffenruhe an der heutigen Front' : 'Abzug der russischen Truppen', terms.guarantee ? 'mit europäischer Garantie' : 'ohne Garantie', terms.relief ? 'Sanktionen fallen' : 'Sanktionen bleiben'].join(', ');

/** The chance per month that a truce breaks: what stands behind it, and how strong the attacker feels. 0 without a truce. */
export function breakdownChance(world: World, get: Getter = getterOf(world)): number {
  const { war } = world;
  if (war?.phase !== 'ceasefire') return 0;
  const a = model(world).abroad;
  const temptation = Math.max(0, a.breakBase + a.breakPressure * get('geo.russia') + a.breakWeakness * (get('reference.geo.ukraine') - get('geo.ukraine')));
  return clamp(temptation * (war.terms?.guarantee ? 1 - a.breakGuarantee * credibility(world, get) : 1));
}

// ------------------------------------------------------------------
// The mechanic
// ------------------------------------------------------------------

/** Accounts, talks and the truce of the month (phase 22.5: right after the front moved). */
export const abroadMechanic: MechanicDefinition = {
  id: 'abroad', label: 'Menschen, Staat und Wirtschaft in der Ukraine, Russland und China', phase: 22.5,
  reads: ['abroad.*', 'geo.*', 'reference.*', 'shock.*'], writes: ['abroad.*', 'geo.ukraine', 'geo.russia', 'shock.*'], assumptions: [],
  capabilities: ['trace', 'log', 'narratives', 'war'],
  run(ctx) {
    const world = ctx.world;
    let war = world.war;
    if (!war) return;
    const { get } = ctx;
    const a = model(world).abroad;
    const round = world.meta.round;

    if (war.table && round >= war.table.round + a.talkMonths) {
      const { terms } = war.table;
      const answers = talksOutlook(world, terms, get);
      const agreed = answers.every(answer => answer.accepts);
      war = { ...(agreed ? { phase: 'ceasefire' as const, since: round, terms } : { phase: war.phase, since: war.since, ...(war.terms ? { terms: war.terms } : {}) }), last: { round, terms, answers, agreed } };
      ctx.setWar(war);
      const id = `talks:${round}`;
      const title = agreed ? 'Waffenruhe in der Ukraine' : 'Die Verhandlungen über eine Waffenruhe scheitern';
      const refusing = answers.filter(answer => !answer.accepts);
      ctx.appendLog({
        id, round, kind: 'decision', actor: agreed ? 'ukraine' : refusing[0].power, title, tone: agreed ? 'positive' : 'negative',
        description: `Auf dem Tisch lag: ${termsText(terms)}. ${(agreed ? answers : refusing).map(answerSentence).join(' ')}${agreed && terms.line === 'front' ? ' Die besetzten Gebiete bleiben besetzt.' : ''}`,
      });
      ctx.setNarratives([...world.narratives, {
        id, round, title, issue: world.issues.ukraine_russia ? 'ukraine_russia' : null, subject: 'government', frame: 'crisis', stance: null,
        channel: 'press', intensity: 0.6, tones: {}, sourceLogId: id,
      }]);
    } else if (war.phase === 'ceasefire' && seededHash(world.meta.seed, round, SALT_BREAK) / 4294967296 < breakdownChance(world, get)) {
      war = { phase: 'war', since: round, ...(war.last ? { last: war.last } : {}) };
      ctx.setWar(war);
      ctx.set('geo.ukraine', clamp(get('geo.ukraine') - a.breakFront));
      ctx.set('geo.russia', clamp(Math.max(get('geo.russia'), get('reference.geo.russia'))));
      const issue = 'ukraine_russia';
      const size = 0.6 * model(world).shockMax;
      if (world.issues[issue]) ctx.set(`shock.${issue}`, get(`shock.${issue}`) + size);
      ctx.appendLog({
        id: `crisis:russia-offensive:${round}`, round, kind: 'shock', issue, title: 'Die Waffenruhe bricht: Russland greift wieder an', magnitude: size, crisis: 'russia-offensive', power: 'russia',
        description: 'Russische Truppen greifen an mehreren Frontabschnitten an. Die ukrainische Regierung bittet Berlin um Waffen – und um Taurus.',
      });
    }

    const before = stateOf(get);
    const input: AbroadInput = {
      u: get('geo.ukraine'), r: get('geo.russia'), support: get('geo.support'), civil: ruleValue(world, inForce, CIVIL_AID, 'bnPerYear'),
      truce: war.phase === 'ceasefire' ? war.terms ?? null : null,
      surge: world.industry ? get('geo.chinaSurge') : 0, chinaTariff: ruleValue(world, inForce, CHINA_TARIFFS, 'pct'), chinaTension: get('geo.chinaTension'),
    };
    const next = stepAbroad(world, get, before, input);
    for (const country of COUNTRIES) for (const account of ['state', 'economy', 'people'] as const) ctx.set(`abroad.${account}.${country}`, next.accounts[country][account]);
    ctx.set('abroad.harm', next.harm);
    ctx.set('abroad.displaced', next.displaced);
    ctx.set('abroad.occupied', next.occupied);
    ctx.set('abroad.services', next.services);

    const factors = harmFactors(world, get, input);
    const toll = startOf(get).harm;
    const drivers: Driver[] = [
      { id: 'fighting', label: input.truce ? 'Die Waffenruhe' : 'Wie heftig Russland angreift', value: toll * (factors.fighting - 1) },
      { id: 'reach', label: 'Lage an der Front und Luftabwehr', value: toll * factors.fighting * (factors.reach - 1) },
      { id: 'protection', label: 'Schutzräume, Evakuierung und Kliniken', value: toll * factors.fighting * factors.reach * (factors.protection - 1) },
    ].filter(driver => Math.abs(driver.value) > EPS);
    if (drivers.length) ctx.explain({ metric: 'abroad.harm', label: 'Getötete und verletzte Zivilisten in der Ukraine im Monat', before: before.harm, after: next.harm, target: toll + drivers.reduce((sum, driver) => sum + driver.value, 0), drivers });
  },
};

/** Defines the three countries' accounts and the war at the start, all neutral. */
export function defineAbroad(world: World, setup: AbroadSetup, family: (id: string, label: string, unit: string, min: number, max: number, kind: 'state' | 'derived', derivedBy?: string) => void): void {
  const war: WarState = { phase: 'war', since: world.meta.round };
  world.war = war;
  family('abroad.state.*', 'Was der Staat leisten kann', 'Index, Februar 2025 = 100', 0, 200, 'state', 'abroad');
  family('abroad.economy.*', 'Wirtschaft im Wettbewerb', 'Index, Februar 2025 = 100', 0, 200, 'state', 'abroad');
  family('abroad.people.*', 'Sicherheit und Leben der Menschen', 'Index, Februar 2025 = 100', 0, 200, 'state', 'abroad');
  family('abroad.harm', 'Getötete und verletzte Zivilisten in der Ukraine', 'im Monat', 0, 1e5, 'state', 'abroad');
  family('abroad.displaced', 'Menschen aus der Ukraine, die ihr Zuhause verlassen mussten', 'Mio.', 0, 40, 'state', 'abroad');
  family('abroad.occupied', 'Anteil der Ukraine unter russischer Besatzung', '%', 0, 100, 'state', 'abroad');
  family('abroad.services', 'Strom, Kliniken, Schulen und Renten in der Ukraine', 'Index, Februar 2025 = 100', 0, 200, 'state', 'abroad');
  const set = (id: string, value: number) => { world.variables[id] = value; };
  for (const country of COUNTRIES) for (const account of ['state', 'economy', 'people']) set(`abroad.${account}.${country}`, 100);
  set('abroad.services', 100);
  for (const id of ['harm', 'displaced', 'occupied'] as const) { set(`abroad.${id}`, setup[id]); set(`reference.abroad.${id}`, setup[id]); }
  set('reference.abroad.occupiedBefore', setup.occupiedBefore);
  // Talks are on every government's lips since early 2025, so they open more often than before; what comes of them the two sides decide,
  // not the crisis. Last in the list, so that the same seed draws nearly the same other crises as before.
  const { talksBase, talksUs } = model(world).abroad;
  const talks = world.crises?.find(crisis => crisis.id === 'ceasefire');
  if (talks) world.crises = [...world.crises!.filter(crisis => crisis !== talks), {
    ...talks, effects: [], hazard: { base: talksBase, drivers: [...talks.hazard.drivers, { variable: 'geo.usCommitment', below: 0.5, slope: talksUs }] },
    description: 'Washington drängt auf eine Waffenruhe an der heutigen Front: ohne Garantien, dafür mit einem Ende der Sanktionen. Moskau und Kyjiw entscheiden selbst. Berlin kann andere Bedingungen auf den Tisch bringen.',
  }];
}

// ------------------------------------------------------------------
// For the screen
// ------------------------------------------------------------------

export interface AbroadView {
  /** Each country's three accounts against the start (100), never added up. */
  countries: { id: Country; name: string; state: number; economy: number; people: number }[];
  ukraine: { harm: number; harmStart: number; displaced: number; displacedStart: number; occupied: number; occupiedStart: number; services: number };
  war: { phase: WarState['phase']; since: number; terms: string | null; breakdown: number; table: { terms: string; answers: TalksAnswer[]; decides: number } | null; last: { round: number; terms: string; agreed: boolean; answers: TalksAnswer[] } | null };
}

/** The three countries and the war for the screen; null in a game that does not know them. */
export function abroad(world: World): AbroadView | null {
  const { war } = world;
  if (!war) return null;
  const v = world.variables;
  return {
    countries: COUNTRIES.map(id => ({ id, name: world.actors[id]?.displayName ?? id, state: v[`abroad.state.${id}`], economy: v[`abroad.economy.${id}`], people: v[`abroad.people.${id}`] })),
    ukraine: {
      harm: v['abroad.harm'], harmStart: v['reference.abroad.harm'], displaced: v['abroad.displaced'], displacedStart: v['reference.abroad.displaced'],
      occupied: v['abroad.occupied'], occupiedStart: v['reference.abroad.occupied'], services: v['abroad.services'],
    },
    war: {
      phase: war.phase, since: war.since, terms: war.terms ? termsText(war.terms) : null, breakdown: breakdownChance(world),
      table: war.table ? { terms: termsText(war.table.terms), answers: talksOutlook(world, war.table.terms), decides: war.table.round + model(world).abroad.talkMonths } : null,
      last: war.last ? { round: war.last.round, terms: termsText(war.last.terms), agreed: war.last.agreed, answers: war.last.answers } : null,
    },
  };
}
