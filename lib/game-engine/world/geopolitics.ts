/**
 * The world outside (December 14, 2026; vision pillar 6 "foreign
 * governments", Section 4.4 "the wider world", L6).
 *
 * Four governments act on their own motives, month by month:
 * - **Russia** presses harder where the West looks weak (a weaker Ukraine, a
 *   United States less committed to Europe, little deterrence) and answers
 *   weapons for Ukraine with hybrid attacks on Germany (sabotage, drones,
 *   cyber) — how hard is a contested assumption (`russia_escalation`).
 * - **Ukraine** holds or loses ground with the West's support (Germany's aid,
 *   long-range weapons, the rest of Europe and the United States) against
 *   Russia's pressure.
 * - **The United States** press Germany the further its defence spending lies
 *   below what the alliance asks, raise their tariffs while they press, and
 *   stand behind Europe less the more they press. How they answer EU
 *   counter-tariffs is a contested assumption (`countertariff_response`).
 * - **China** grows tense as Germany de-risks, and its export controls on
 *   critical raw materials hit industry less the further de-risking has gone.
 *
 * Each also remembers what Berlin's government did towards it (the
 * interactions in its memory): concessions and cooperation ease, public
 * conflict hardens. And each can act sharply: crises — an offensive,
 * sabotage, new tariffs, an aid stop, export controls, talks about a
 * ceasefire — whose chance each month follows the state of the world, drawn
 * from a seeded hash (no draw from the world's random stream). A crisis
 * changes state variables; every consequence flows through the mechanics
 * (vision 11.2, shortcut 3). The felt threat, the war and the refugees press
 * on problems in the `problems` mechanic; export controls and lost Chinese
 * demand reach output in `trade`.
 *
 * Stepping stones (gap register G51): the powers' behaviour is a handful of
 * authored response functions on 0–1 scales, not estimated; other actors
 * (the EU, NATO allies, Iran, the Gulf) are folded into constants; the war is
 * one number, not territory, casualties or a front; no foreign power bargains
 * or chooses its moment; a crisis does not end with a decision of its own.
 */

import type { Driver, MemoryEntry, Narrative, PeaceTerms, World } from '@/lib/types/world';
import type { CrisisTemplate, GeoSetup } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import type { Getter } from './model';
import { actorsOfKind } from './model';
import { CHINA_TARIFFS, stepSuppliers, tensionDrivers } from './china-trade';
import { model } from './settings';
import { seededHash } from './people-model';
import { clamp } from './math';

/** The foreign powers of the world, in the order the screens show them. */
export const POWERS = ['usa', 'russia', 'china', 'ukraine'] as const;
export type PowerId = typeof POWERS[number];

/** The state variables of the world outside, with their labels. */
export const GEO_STATE: Record<string, string> = {
  'geo.ukraine': 'Lage der Ukraine',
  'geo.russia': 'Russlands militärischer Druck',
  'geo.hybrid': 'Hybride Angriffe auf Deutschland',
  'geo.usCommitment': 'Engagement der USA für Europas Sicherheit',
  'geo.usPressure': 'Druck der USA auf Deutschland',
  'geo.chinaTension': 'Spannung mit China',
  'geo.chinaControls': 'Chinas Exportkontrollen auf kritische Rohstoffe',
};

/** What Washington puts on the table: the front as the line, no troops, an end of sanctions (its proposals of 2025, simplified). */
export const OPENING_TERMS: PeaceTerms = { line: 'front', guarantee: false, relief: true };

const SALT_DRAW = 0x9e05;
const SALT_SIZE = 0x51ce;

/** A rule's parameter as it is implemented now (its reference where the world lacks it). */
const effective = (world: Pick<World, 'institutions'>, id: string, parameter: string, fallback: number): number =>
  world.institutions[id]?.effective[parameter] ?? world.institutions[id]?.parameterDefinitions[parameter]?.reference ?? fallback;
const reference = (world: Pick<World, 'institutions'>, id: string, parameter: string, fallback: number): number =>
  world.institutions[id]?.parameterDefinitions[parameter]?.reference ?? fallback;

/** How much a kind of gesture from Berlin counts in a foreign government's view (per size). */
const GESTURE: Record<MemoryEntry['kind'], number> = {
  concession: 0.8, cooperation: 0.5, consultation: 0.3, discipline: -0.3, unilateral: -0.5, public_conflict: -0.8,
};

/** How a foreign government saw Berlin at the start, −1 to 1 (its trait `relation`; Moscow hostile, Kyiv close). */
export const baseRelationOf = (world: World, power: string): number => world.actors[power]?.traits.relation ?? 0;

/**
 * What the gestures of the governing parties towards a foreign government
 * have changed in how it sees Berlin, fading with time (0 without any).
 */
export function relationShiftOf(world: World, power: string): number {
  const actor = world.actors[power];
  if (!actor) return 0;
  const governing = new Set<string>(world.meta.governingParties);
  const halfLife = Math.max(1, model(world).geo.relationHalfLife);
  const score = actor.memory
    .filter(entry => governing.has(entry.from))
    .reduce((sum, entry) => sum + GESTURE[entry.kind] * entry.size * 0.5 ** ((world.meta.round - entry.round) / halfLife), 0);
  return Math.tanh(score / 2);
}

/** How a foreign government sees Berlin today, −1 to 1: where it started, moved by the gestures since. */
export function relationOf(world: World, power: string): number {
  return Math.max(-1, Math.min(1, baseRelationOf(world, power) + relationShiftOf(world, power)));
}

/** Europe's deterrence from Germany's defence spending, 0–1: the way from 1 % of GDP to what the alliance asks. */
export function deterrenceAt(world: World, pctGdp: number): number {
  const demand = model(world).geo.natoDemandPct;
  return clamp((pctGdp - 1) / Math.max(0.1, demand - 1));
}

/** The threat Germans feel, 0–1: hybrid attacks, Russia's pressure and a United States that may not stand behind Europe. */
export function threatOf(get: Getter, prefix = ''): number {
  return clamp(0.45 * get(`${prefix}geo.hybrid`) + 0.35 * get(`${prefix}geo.russia`) + 0.2 * (1 - get(`${prefix}geo.usCommitment`)));
}

/**
 * What stands behind Ukraine against the start: Germany's aid (long-range weapons make a euro go further), the rest of Europe, the
 * United States at this commitment.
 */
export function supportFrom(world: World, get: Getter, aid: number, longRange: number, commitment: number): number {
  const g = model(world).geo;
  const german = aid * (1 + g.longRangeWeight * longRange);
  const german0 = reference(world, 'ukraine_aid', 'bnPerYear', 0) * (1 + g.longRangeWeight * reference(world, 'ukraine_aid', 'longRange', 0));
  const total0 = german0 + g.otherEuropeAidBn + 2 * g.usAidBn * get('reference.geo.usCommitment');
  return (german + g.otherEuropeAidBn + 2 * g.usAidBn * commitment) / Math.max(1, total0);
}

/** What moves the front besides weapons, in a game that knows it (T5.3): how well the state behind it works, what the war economy can still carry, a truce. */
export interface FrontConditions { ukraineState: number; russiaEconomy: number; ceasefire: boolean }

/** One month of the front: Ukraine's position and Russia's pressure, for the mechanic and for every preview. */
export function stepFront(world: World, get: Getter, state: { u: number; r: number }, input: { support: number; commitment: number; deterrence: number; deterrence0: number; conditions?: FrontConditions }): { u: number; r: number; support: number; russia: number; state: number } {
  const g = model(world).geo;
  const a = model(world).abroad;
  const ref = (id: string) => get(`reference.${id}`);
  const { u, r } = state;
  const { conditions } = input;
  const support = g.ukraineSupport * (input.support - 1);
  // Nobody attacks in a truce: Russia's pressure no longer pushes the front.
  const russia = conditions?.ceasefire ? 0 : -g.ukraineRussia * (r - ref('geo.russia'));
  const behind = conditions ? a.stateFront * (conditions.ukraineState / 100 - 1) : 0;
  const rTarget = ref('geo.russia') + g.russiaWeakness * (ref('geo.ukraine') - u) + g.russiaUs * (ref('geo.usCommitment') - input.commitment)
    - g.russiaDeterrence * (input.deterrence - input.deterrence0) + (conditions ? a.economyPressure * Math.min(0, conditions.russiaEconomy / 100 - 1) - (conditions.ceasefire ? a.trucePressure : 0) : 0);
  return {
    u: clamp(u + g.ukraineAdjust * (ref('geo.ukraine') + support + russia + behind - u)),
    r: clamp(r + g.russiaAdjust * (rTarget - r)),
    support, russia, state: behind,
  };
}

/** The crisis in which Russia attacks in Europe (T5.3, `attack.ts`). */
const ATTACK = 'russia-attack';

/** The crises of a war that is being fought: no second attack while one goes on, no offensive and no new talks while a truce holds or terms lie on the table (T5.3). */
const barredBy = (world: World, id: string): boolean =>
  (id === ATTACK && !!world.attack && !world.attack.ended) || !!world.war && ((world.war.phase === 'ceasefire' && (id === 'russia-offensive' || id === 'ceasefire')) || (!!world.war.table && id === 'ceasefire'));

/** A crisis's chance this month (before the world's crisis rate). */
export function hazardOf(template: CrisisTemplate, get: Getter): number {
  return Math.max(0, template.hazard.base + template.hazard.drivers.reduce((sum, driver) => {
    const value = get(driver.variable);
    const beyond = driver.above !== undefined ? value - driver.above : driver.below !== undefined ? driver.below - value : 0;
    return sum + driver.slope * Math.max(0, beyond);
  }, 0));
}

/** Whether a crisis happened within its cooldown (the log's newest entries first). */
function recentCrisis(world: World, id: string, cooldown: number): boolean {
  const round = world.meta.round;
  for (let index = world.log.length - 1; index >= 0; index--) {
    const entry = world.log[index];
    if (round - entry.round >= cooldown) return false;
    if (entry.kind === 'shock' && entry.crisis === id) return true;
  }
  return false;
}

/** Each crisis's chance this month, as the world stands (zero within its cooldown). */
export function crisisChances(world: World, get: Getter = id => world.variables[id] ?? 0): { template: CrisisTemplate; chance: number }[] {
  const rate = model(world).geo.crisisRate;
  return (world.crises ?? [])
    .filter(template => world.actors[template.power] && template.effects.every(effect => world.variables[effect.variable] !== undefined))
    .map(template => ({ template, chance: barredBy(world, template.id) || recentCrisis(world, template.id, template.cooldown) ? 0 : rate * hazardOf(template, get) }));
}

/**
 * Defines the world outside at the start (called by `createWorld` after the
 * calibration): the state, its references, the crisis library and the
 * scenario's conflict line, which enters neutrally (`addIssue`).
 */
export function geoVariables(world: World, setup: GeoSetup, family: (id: string, label: string, unit: string, min: number, max: number, kind: 'state' | 'derived' | 'calibration', derivedBy?: string) => void): void {
  for (const [id, label] of Object.entries(GEO_STATE)) family(id, label, 'Index 0–1', 0, 1, 'state', 'geopolitics');
  family('geo.support', 'Westliche Unterstützung der Ukraine gegenüber dem Start', 'Faktor', 0, 5, 'derived', 'geopolitics');
  family('geo.deterrence', 'Abschreckung durch deutsche Verteidigungsausgaben', 'Index 0–1', 0, 1, 'derived', 'geopolitics');
  family('geo.threat', 'Bedrohung, wie sie Menschen in Deutschland empfinden', 'Index 0–1', 0, 1, 'derived', 'geopolitics');
  family('geo.supplyHit', 'Was Chinas Exportkontrollen der Industrie nehmen', 'Index 0–1', 0, 1, 'derived', 'geopolitics');
  family('geo.supplyHitLast', 'Was Chinas Exportkontrollen der Industrie im Vormonat nahmen', 'Index 0–1', 0, 1, 'state', 'geopolitics');
  family('geo.counterTariffLast', 'EU-Gegenzölle im Vormonat', '%', 0, 100, 'state', 'geopolitics');
  family('geo.relation.*', 'Beziehung der Regierung zu Berlin', 'Index −1 bis 1', -1, 1, 'derived', 'geopolitics');
  const set = (id: string, value: number) => { world.variables[id] = value; };
  for (const id of Object.keys(GEO_STATE)) {
    set(id, setup.start[id] ?? 0);
    set(`reference.${id}`, setup.start[id] ?? 0);
  }
  set('geo.support', 1);
  const deterrence = deterrenceAt(world, effective(world, 'defence_budget', 'pctGdp', 2.1));
  set('geo.deterrence', deterrence);
  set('reference.geo.deterrence', deterrence);
  const threat = threatOf(id => world.variables[id]);
  set('geo.threat', threat);
  set('reference.geo.threat', threat);
  set('geo.supplyHit', 0);
  set('geo.supplyHitLast', 0);
  set('geo.counterTariffLast', effective(world, 'eu_countertariffs', 'pct', 0));
  for (const power of POWERS) if (world.actors[power]) set(`geo.relation.${power}`, relationOf(world, power));
  world.crises = structuredClone(setup.crises);
}

export const geopoliticsMechanic: MechanicDefinition = {
  id: 'geopolitics', label: 'Weltlage: USA, Russland, China, Ukraine', phase: 22,
  reads: ['geo.*', 'reference.*', 'trade.usTariff', 'energy.price', 'shock.*', 'abroad.*', 'attack.*'],
  writes: ['geo.*', 'attack.occupied', 'trade.usTariff', 'energy.price', 'shock.*'],
  assumptions: ['countertariff_response', 'russia_escalation'],
  capabilities: ['narratives', 'log', 'trace', 'suppliers', 'war', 'attack'],
  run(ctx) {
    const world = ctx.world;
    if (world.variables['geo.ukraine'] === undefined) return;
    const g = model(world).geo;
    const get = ctx.get;
    const ref = (id: string) => get(`reference.${id}`);
    const assumption = (id: string, fallback: number) => (world.assumptions[id] ? ctx.assumption(id) : fallback);

    // The drivers read what Berlin's gestures changed, so a world without gestures stays where it started.
    const relation = Object.fromEntries(POWERS.map(power => [power, relationShiftOf(world, power)])) as Record<PowerId, number>;
    for (const power of POWERS) if (world.actors[power]) ctx.set(`geo.relation.${power}`, relationOf(world, power));

    // Germany's rules as the world outside reads them.
    const aid = effective(world, 'ukraine_aid', 'bnPerYear', 0);
    const aid0 = reference(world, 'ukraine_aid', 'bnPerYear', 0);
    const longRange = effective(world, 'ukraine_aid', 'longRange', 0);
    const longRange0 = reference(world, 'ukraine_aid', 'longRange', 0);
    const deterrence = deterrenceAt(world, effective(world, 'defence_budget', 'pctGdp', 2.1));
    const deterrence0 = deterrenceAt(world, reference(world, 'defence_budget', 'pctGdp', 2.1));
    const counter = effective(world, 'eu_countertariffs', 'pct', 0);
    const derisk = effective(world, 'china_derisking', 'level', 0);

    const u = get('geo.ukraine');
    const r = get('geo.russia');
    const h = get('geo.hybrid');
    const c = get('geo.usCommitment');
    const p = get('geo.usPressure');
    const t = get('geo.chinaTension');

    // Ukraine holds with support against Russia's pressure; Russia presses where the West looks weak. Where the game knows it (T5.3),
    // the state behind the front, Russia's war economy and a truce count too.
    const support = supportFrom(world, get, aid, longRange, c);
    const conditions = world.war ? { ukraineState: get('abroad.state.ukraine'), russiaEconomy: get('abroad.economy.russia'), ceasefire: world.war.phase === 'ceasefire' } : undefined;
    const front = stepFront(world, get, { u, r }, { support, commitment: c, deterrence, deterrence0, conditions });
    const uDrivers = { support: front.support, russia: front.russia, state: front.state };
    const [uNext, rNext] = [front.u, front.r];
    // Hybrid attacks answer the weapons Germany sends (as hard as the assumption says) and shy from deterrence and talks.
    const escalation = assumption('russia_escalation', 1);
    const hDrivers = {
      aid: escalation * (g.hybridAid * (aid0 > 0 ? aid / aid0 - 1 : 0) + g.hybridLongRange * (longRange - longRange0)),
      deterrence: -g.hybridDeterrence * (deterrence - deterrence0),
      relation: -g.hybridRelation * relation.russia,
    };
    const hNext = clamp(h + g.hybridAdjust * (ref('geo.hybrid') + hDrivers.aid + hDrivers.deterrence + hDrivers.relation - h));
    // Washington presses for burden sharing, eases with gestures, and answers counter-tariffs as the assumption says.
    const pDrivers = {
      defence: -g.usDefence * (deterrence - deterrence0),
      relation: -g.usRelation * relation.usa,
      counter: g.usCounter * counter / 25 * assumption('countertariff_response', 0),
    };
    const pNext = clamp(p + g.usAdjust * (ref('geo.usPressure') + pDrivers.defence + pDrivers.relation + pDrivers.counter - p));
    const cNext = clamp(c + g.commitmentAdjust * (ref('geo.usCommitment') - g.commitmentPressure * (p - ref('geo.usPressure')) + g.commitmentRelation * relation.usa - c));
    // China grows tense as Germany de-risks; its export controls fade, and hit less where de-risking has gone far.
    const tDrivers = tensionDrivers(world, derisk, effective(world, CHINA_TARIFFS, 'pct', 0), relation.china);
    const tNext = clamp(t + g.chinaAdjust * (ref('geo.chinaTension') + tDrivers.derisk + tDrivers.tariff + tDrivers.relation - t));
    const controls = clamp(get('geo.chinaControls') * (1 - g.controlsDecay));

    ctx.set('geo.ukraine', uNext);
    ctx.set('geo.russia', rNext);
    ctx.set('geo.hybrid', hNext);
    ctx.set('geo.usPressure', pNext);
    ctx.set('geo.usCommitment', cNext);
    ctx.set('geo.chinaTension', tNext);
    ctx.set('geo.chinaControls', controls);
    // The wave of cheap goods ebbs as firms and markets adjust; a new one is China's act (the crises below).
    if (world.industry) ctx.set('geo.chinaSurge', get('geo.chinaSurge') * (1 - model(world).chinaTrade.surgeDecay));
    ctx.set('geo.support', support);
    ctx.set('geo.deterrence', deterrence);

    // The US tariff: raised while Washington presses harder than at the start; lowered towards the start (never below) once it presses less.
    const tariff = get('trade.usTariff');
    const step = g.usTariffStep * (pNext - ref('geo.usPressure'));
    const floor = Math.min(tariff, get('reference.trade.usTariff'));
    ctx.set('trade.usTariff', Math.max(0, step >= 0 ? tariff + step : Math.max(floor, tariff + step)));

    // Crises: at most one a month, its chance from the world as it now stands.
    let drawn: { template: CrisisTemplate; magnitude: number } | null = null;
    const chances = crisisChances(world, get);
    const total = chances.reduce((sum, entry) => sum + entry.chance, 0);
    const round = world.meta.round;
    const draw = seededHash(world.meta.seed, round, SALT_DRAW) / 4294967296;
    if (draw < total) {
      let cursor = draw;
      const hit = chances.find(entry => (cursor -= entry.chance) < 0) ?? chances[chances.length - 1];
      drawn = { template: hit.template, magnitude: 0.6 + 0.4 * seededHash(world.meta.seed, round, SALT_SIZE) / 4294967296 };
    }
    if (drawn) {
      const { template, magnitude } = drawn;
      for (const effect of template.effects) {
        const next = get(effect.variable) + effect.by * magnitude;
        ctx.set(effect.variable, effect.variable.startsWith('geo.') ? clamp(next) : Math.max(0, next));
      }
      // On the scale of an exogenous shock: the problem's jump (a strong crisis counts as one in the situation, `recentCrisis`).
      // Its lasting weight lies in the state it changed, so the jump itself is smaller than a shock at home.
      // Talks open with Washington's terms on the table; Kyiv and Moscow answer them in `abroad`, and Berlin can back others until then.
      if (template.id === 'ceasefire' && world.war) ctx.setWar({ ...world.war, table: { round, by: 'usa', terms: OPENING_TERMS } });
      // The alliance fights back until Berlin backs another course.
      if (template.id === ATTACK) ctx.setAttack({ since: round, course: 'defend' });
      // Talks are news, not a worse war: where Kyiv and Moscow answer them (T5.3), the opening weighs a quarter.
      const size = (template.id === 'ceasefire' && world.war ? 0.25 : 1) * 0.75 * magnitude * model(world).shockMax;
      if (world.issues[template.issue]) ctx.set(`shock.${template.issue}`, get(`shock.${template.issue}`) + size);
      const id = `crisis:${template.id}:${round}`;
      ctx.appendLog({ id, round, kind: 'shock', issue: template.issue, title: template.title, description: template.description, magnitude: size, crisis: template.id, power: template.power });
      const outlets = actorsOfKind(world, 'media_outlet');
      const narrative: Narrative = {
        id, round, title: template.title, issue: world.issues[template.issue] ? template.issue : null, subject: 'government', frame: 'crisis', stance: null,
        // A crisis from abroad is less the government's fault than one at home: the press asks what it does, not why it happened.
        channel: 'press', intensity: 0.4 + 0.4 * magnitude, tones: Object.fromEntries(outlets.map(outlet => [outlet.id, -0.3])), sourceLogId: id,
      };
      ctx.setNarratives([...world.narratives, narrative]);
    }

    // What export controls take from industry this month (the trade mechanic turns it into output).
    ctx.set('geo.supplyHitLast', get('geo.supplyHit'));
    // Other suppliers protect once they deliver, not once they are paid for (T5.2); in games begun before, with the rule itself.
    let protection = derisk;
    if (world.suppliers) {
      const suppliers = stepSuppliers(world, world.suppliers, get('geo.suppliers'), derisk);
      ctx.setSuppliers(suppliers.projects);
      ctx.set('geo.suppliers', suppliers.available);
      protection = suppliers.available;
    }
    ctx.set('geo.supplyHit', clamp(get('geo.chinaControls') * (1 - g.resilience * protection)));
    ctx.set('geo.threat', threatOf(get));

    // Why the world outside moved (vision pillar 8): the drivers of this month's change.
    const explain = (metric: string, before: number, drivers: Driver[], adjust: number) => {
      const after = get(metric);
      ctx.explain({
        metric, label: GEO_STATE[metric], before, after, target: after,
        drivers: [
          ...drivers.map(driver => ({ ...driver, value: adjust * driver.value })),
          ...(drawn && drawn.template.effects.some(effect => effect.variable === metric) ? [{ id: `crisis:${drawn.template.id}`, label: drawn.template.title, value: drawn.template.effects.find(effect => effect.variable === metric)!.by * drawn.magnitude }] : []),
        ],
      });
    };
    explain('geo.ukraine', u, [
      { id: 'support', label: 'Westliche Unterstützung gegenüber dem Start', value: uDrivers.support },
      { id: 'russia', label: 'Russlands Druck', value: uDrivers.russia },
    ], g.ukraineAdjust);
    explain('geo.hybrid', h, [
      { id: 'aid', label: 'Antwort auf deutsche Waffen', value: hDrivers.aid },
      { id: 'deterrence', label: 'Abschreckung', value: hDrivers.deterrence },
      { id: 'relation', label: 'Gesprächskanal nach Moskau', value: hDrivers.relation },
    ], g.hybridAdjust);
    explain('geo.usPressure', p, [
      { id: 'defence', label: 'Verteidigungsausgaben gegenüber der NATO-Forderung', value: pDrivers.defence },
      { id: 'relation', label: 'Zugeständnisse und Streit mit Washington', value: pDrivers.relation },
      { id: 'counter', label: 'EU-Gegenzölle', value: pDrivers.counter },
    ], g.usAdjust);
    explain('geo.chinaTension', t, [
      { id: 'derisk', label: 'De-Risking', value: tDrivers.derisk },
      { id: 'relation', label: 'Gespräche und Streit mit Peking', value: tDrivers.relation },
    ], g.chinaAdjust);
  },
};

// ------------------------------------------------------------------
// The world outside for the screens
// ------------------------------------------------------------------

export interface PowerView {
  id: PowerId;
  name: string;
  /** −1 to 1, and in words. */
  relation: number;
  mood: string;
  /** What this government is doing now, in one sentence. */
  doing: string;
}

export interface GaugeView {
  id: string;
  label: string;
  /** 0–1, where 1 is bad for Germany unless `good` says otherwise. */
  value: number;
  start: number;
  words: string;
  /** 'up': a higher value is good for Germany. */
  good: 'up' | 'down';
}

export interface WorldAffairs {
  powers: PowerView[];
  gauges: GaugeView[];
  /** Crises of the last twelve months, newest first. */
  crises: { id: string; round: number; title: string; description: string; power: string }[];
  /** The rules the world outside reads, as they stand. */
  levers: { institution: string; label: string; value: string; start: string }[];
  /** Defence spending against what the alliance asks. */
  defence: { pctGdp: number; demand: number };
  /** The crisis most likely next month, if any is likelier than one in twenty. */
  looming: { title: string; chance: number } | null;
}

const moodWords = (value: number): string =>
  value >= 0.4 ? 'eng verbunden' : value >= 0.15 ? 'freundlich' : value > -0.15 ? 'abwartend' : value > -0.4 ? 'verstimmt' : 'feindselig';

const level = (value: number, words: [string, string, string, string]): string =>
  value < 0.3 ? words[0] : value < 0.5 ? words[1] : value < 0.7 ? words[2] : words[3];

/** The world outside as the player's advisers read it; null in worlds without it. */
export function worldAffairs(world: World): WorldAffairs | null {
  const v = world.variables;
  if (v['geo.ukraine'] === undefined) return null;
  const ref = (id: string) => v[`reference.${id}`] ?? v[id];
  const tariff = v['trade.usTariff'] ?? 0;
  const truce = world.war?.phase === 'ceasefire';
  const doing: Record<PowerId, string> = {
    usa: v['geo.usPressure'] >= 0.6 ? `drängt auf mehr Verteidigungsausgaben und hält die Zölle hoch (${tariff.toLocaleString('de-DE', { maximumFractionDigits: 1 })} %)`
      : v['geo.usPressure'] <= 0.35 ? 'ist mit Berlin zufrieden und baut Zölle ab' : 'verlangt mehr Lastenteilung in der NATO',
    russia: truce ? 'hält die Waffenruhe und rüstet weiter' : v['geo.hybrid'] >= 0.55 ? 'greift mit Sabotage, Drohnen und Cyberangriffen an' : v['geo.russia'] >= 0.65 ? 'drückt an der Front' : v['geo.russia'] <= 0.45 ? 'ist erschöpft und tastet nach Verhandlungen' : 'führt den Krieg weiter',
    china: (v['geo.chinaControls'] ?? 0) >= 0.2 ? 'hält Exportkontrollen für Seltene Erden aufrecht' : (v['geo.chinaSurge'] ?? 0) >= 0.3 ? 'verkauft überschüssige Autos und Maschinen billig nach Europa' : v['geo.chinaTension'] >= 0.55 ? 'droht mit Gegenmaßnahmen' : 'will Handel ohne Bedingungen',
    ukraine: truce ? 'baut wieder auf und bleibt in Alarmbereitschaft' : v['geo.ukraine'] <= 0.35 ? 'gerät unter Druck und bittet dringend um Hilfe' : v['geo.ukraine'] >= 0.55 ? 'gewinnt Boden zurück' : 'hält die Front unter hohen Verlusten',
  };
  const powers = POWERS.filter(power => world.actors[power]).map(power => {
    const relation = v[`geo.relation.${power}`] ?? 0;
    return { id: power, name: world.actors[power].displayName, relation, mood: moodWords(relation), doing: doing[power] };
  });
  const gauges: GaugeView[] = [
    { id: 'geo.ukraine', label: 'Lage der Ukraine', value: v['geo.ukraine'], start: ref('geo.ukraine'), words: level(v['geo.ukraine'], ['bricht ein', 'unter Druck', 'hält', 'im Vorteil']), good: 'up' },
    { id: 'geo.threat', label: 'Bedrohung für Deutschland', value: v['geo.threat'], start: ref('geo.threat'), words: level(v['geo.threat'], ['gering', 'spürbar', 'hoch', 'akut']), good: 'down' },
    { id: 'geo.usPressure', label: 'Druck aus Washington', value: v['geo.usPressure'], start: ref('geo.usPressure'), words: level(v['geo.usPressure'], ['entspannt', 'fordernd', 'hart', 'drohend']), good: 'down' },
    { id: 'geo.chinaTension', label: 'Spannung mit China', value: v['geo.chinaTension'], start: ref('geo.chinaTension'), words: level(v['geo.chinaTension'], ['entspannt', 'kühl', 'gespannt', 'offener Streit']), good: 'down' },
  ];
  const crises = world.log
    .filter((entry): entry is Extract<typeof entry, { kind: 'shock' }> => entry.kind === 'shock' && !!entry.crisis && world.meta.round - entry.round < 12)
    .reverse()
    .map(entry => ({ id: entry.id, round: entry.round, title: entry.title, description: entry.description, power: world.actors[entry.power ?? '']?.displayName ?? '' }));
  const de = (value: number, digits = 1) => value.toLocaleString('de-DE', { maximumFractionDigits: digits });
  const levers = ([
    ['defence_budget', 'pctGdp', (value: number) => `${de(value)} % des BIP`],
    ['ukraine_aid', 'bnPerYear', (value: number) => `${de(value, 0)} Mrd. € im Jahr`],
    ['ukraine_aid', 'longRange', (value: number) => (value >= 0.99 ? 'ja' : value <= 0.01 ? 'nein' : `zum Teil (${Math.round(value * 100)} %)`)],
    ['ukraine_civil_aid', 'bnPerYear', (value: number) => `${de(value, 0)} Mrd. € im Jahr`],
    ['baltic_presence', 'bnPerYear', (value: number) => `${de(value)} Mrd. € im Jahr`],
    ['civil_protection', 'bnPerYear', (value: number) => `${de(value)} Mrd. € im Jahr`],
    ['eu_countertariffs', 'pct', (value: number) => (value > 0 ? `${de(value, 0)} %` : 'keine')],
    ['eu_china_tariffs', 'pct', (value: number) => (value > 0 ? `${de(value, 0)} %` : 'keine zusätzlichen')],
    ['china_derisking', 'level', (value: number) => level(value, ['gering', 'begonnen', 'weit', 'umfassend'])],
  ] as const).filter(([id, parameter]) => world.institutions[id]?.parameterDefinitions[parameter]).map(([id, parameter, format]) => {
    const institution = world.institutions[id];
    const label = id === 'ukraine_aid' && parameter === 'longRange' ? 'Taurus für die Ukraine' : institution.label;
    return { institution: id, label, value: format(institution.parameters[parameter]), start: format(institution.parameterDefinitions[parameter].reference) };
  });
  const chances = crisisChances(world).sort((a, b) => b.chance - a.chance);
  const top = chances[0];
  return {
    powers, gauges, crises, levers,
    defence: { pctGdp: world.institutions.defence_budget?.parameters.pctGdp ?? 0, demand: model(world).geo.natoDemandPct },
    looming: top && top.chance >= 0.05 ? { title: top.template.title, chance: top.chance } : null,
  };
}
