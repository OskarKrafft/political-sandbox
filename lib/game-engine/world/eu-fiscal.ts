/**
 * The EU's fiscal rules (L3, October 28): the vision's debt brake scenario
 * "interacts with EU fiscal rules" — a German reform does not escape them.
 *
 * The world adds up the general government's balance as Maastricht counts it
 * — the Bund, the Länder, the municipalities and the pension insurance — and
 * its debt (the Bund's plus that of the Länder and municipalities), and
 * measures them against the reference values of Art. 126 AEUV and Protocol
 * No 12 (3 % and 60 % of GDP), both rules in the world (`eu_fiscal_rules`).
 * Defence spending above the start counts out up to the national escape
 * clause (`eu_defence_escape`; the Council activated 1.5 % of GDP for Germany
 * on 10 October 2025, after the scenario's start). Each June, when the
 * Commission's spring package is out, it assesses the year before as the
 * member state notified it in April: above the limit it opens an excessive
 * deficit procedure, at or below it closes one.
 * The procedure works through actors and markets, never as a fixed effect:
 * the Commission's story in the press, a premium in the yield of federal
 * bonds and the parties' insistence on consolidation (fiscal discipline × the
 * situation). Fines are possible under the treaty but have never been
 * imposed; the world imposes none.
 */

import type { Narrative, World } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import type { Getter } from './model';
import { actorsOfKind, outletTone } from './model';
import { calendarMonth, calendarYear } from './fiscal';
import { model } from './settings';

export const EU_RULES = 'eu_fiscal_rules';
export const DEFENCE_ESCAPE = 'eu_defence_escape';

/** A parameter of an EU rule in force (its reference without the rule, e.g. in older worlds). */
const rule = (world: Pick<World, 'institutions'>, id: string, parameter: string, fallback: number): number =>
  world.institutions[id]?.parameters[parameter] ?? world.institutions[id]?.parameterDefinitions[parameter]?.reference ?? fallback;

/** Whether the world counts the general government (the EU rules apply). */
export const hasEuRules = (world: Pick<World, 'variables'>): boolean => world.variables['gg.balance'] !== undefined;

export interface EuDeficit {
  /** The general government's deficit, percent of GDP (positive = deficit). */
  deficit: number;
  /** Defence spending above the start that the escape clause counts out, percent of GDP. */
  exempt: number;
  /** The deficit as the rules count it. */
  counted: number;
  /** The reference value in force. */
  limit: number;
}

/** Defence spending above the start, percent of GDP: what the escape clause can count out. */
const extraDefence = (world: World, get: Getter): number => world.variables['line.defence'] !== undefined && world.variables['reference.eu.defence'] !== undefined
  ? Math.max(0, get('line.defence') - get('reference.eu.defence')) / Math.max(1, get('macro.gdp')) * 100 : 0;

/** A deficit as the EU counts it: less the defence spending above the start, up to the escape clause in force. */
const counted = (world: World, deficit: number, defence: number): EuDeficit => {
  const exempt = Math.min(Math.max(0, rule(world, DEFENCE_ESCAPE, 'exemptPct', 0)), defence);
  return { deficit, exempt, counted: deficit - exempt, limit: rule(world, EU_RULES, 'deficitLimitPct', 3) };
};

/** The deficit as the EU counts it now: the general government's, less the defence spending the escape clause counts out. */
export function euDeficit(world: World, get: Getter): EuDeficit {
  return counted(world, get('gg.deficitPct'), extraDefence(world, get));
}

/** The year before as the Commission assesses it in June: notified in April, with the escape clause in force (it covers whole years). */
export function euAssessment(world: World, get: Getter): EuDeficit {
  return counted(world, get('eu.lastYearDeficit'), get('eu.lastYearDefence'));
}

/** The Commission's verdict in the press: a procedure opened or closed against the government. */
function verdictStory(world: World, id: string, round: number, opened: boolean, counted: number, limit: number): Narrative {
  const subject = world.meta.chancellorParty;
  const base = { issue: 'budget_taxes', stance: null, frame: opened ? 'crisis' as const : 'achievement' as const };
  const pct = (value: number) => value.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  return {
    id, round, issue: 'budget_taxes', subject, stance: null, channel: 'press', intensity: opened ? 0.35 : 0.2, sourceLogId: id,
    frame: base.frame,
    title: opened
      ? `Brüssel eröffnet ein Defizitverfahren gegen Deutschland (${pct(counted)} % statt höchstens ${pct(limit)} %)`
      : `Brüssel stellt das Defizitverfahren gegen Deutschland ein (${pct(counted)} %)`,
    // A procedure is bad news for the government in every outlet, if less so where the outlet wants more spending.
    tones: Object.fromEntries(actorsOfKind(world, 'media_outlet').map(outlet => [outlet.id, opened ? Math.min(0, outletTone(outlet, base)) - 0.25 : Math.max(0, outletTone(outlet, base)) + 0.1])),
  };
}

/**
 * The general government and the EU's verdict (phase 29, after the Bund's,
 * the Länder's and the pension insurance's accounts). Monthly: the balance,
 * the deficit and the debt; each June the Commission's assessment.
 */
export const euFiscalMechanic: MechanicDefinition = {
  id: 'eu_fiscal', label: 'EU-Fiskalregeln', phase: 29,
  reads: ['budget.balance', 'laender.balance', 'kommunen.balance', 'pension.balance', 'health.balance', 'care.balance', 'macro.gdp', 'debt.federal', 'line.defence', 'reference.*', 'gg.*', 'eu.*'],
  writes: ['gg.*', 'eu.*'], assumptions: [], capabilities: ['log', 'narratives'],
  run(ctx) {
    const world = ctx.world;
    if (!hasEuRules(world)) return;
    const get: Getter = id => ctx.get(id);
    const level = (id: string) => (world.variables[id] === undefined ? 0 : get(id));
    const gdp = Math.max(1, get('macro.gdp'));
    const balance = get('budget.balance') + level('laender.balance') + level('kommunen.balance') + level('pension.balance') + level('health.balance') + level('care.balance') + level('reference.eu.reconciliation');
    ctx.set('gg.balance', balance);
    ctx.set('gg.deficitPct', -balance / gdp * 100);
    // The Länder and municipalities borrow what they lack; the pension insurance draws on its reserve instead.
    const other = Math.max(0, get('gg.otherDebt') - (level('laender.balance') + level('kommunen.balance')) / 12);
    ctx.set('gg.otherDebt', other);
    ctx.set('gg.debt', get('debt.federal') + other);
    ctx.set('gg.debtRatio', (get('debt.federal') + other) / gdp * 100);
    const verdict = euDeficit(world, get);
    ctx.set('eu.countedDeficit', verdict.counted);
    // The year's account: January closes the year before, as notified to the Commission in April.
    const month = calendarMonth(world.meta.round);
    if (month === 1) {
      ctx.set('eu.lastYearDeficit', get('eu.yearToDate'));
      ctx.set('eu.lastYearDefence', get('eu.defenceToDate'));
      ctx.set('eu.yearToDate', 0);
      ctx.set('eu.defenceToDate', 0);
    }
    ctx.set('eu.yearToDate', get('eu.yearToDate') + verdict.deficit / 12);
    ctx.set('eu.defenceToDate', get('eu.defenceToDate') + extraDefence(world, get) / 12);
    // The spring package: the Commission assesses the year before in June and the Council follows.
    if (month !== model(world).euFiscal.assessmentMonth) return;
    const open = get('eu.excessiveDeficit') >= 0.5;
    const assessed = euAssessment(world, get);
    const last = assessed.counted;
    const breach = last > assessed.limit + 1e-9;
    if (breach === open) return;
    ctx.set('eu.excessiveDeficit', breach ? 1 : 0);
    const round = world.meta.round;
    const id = `eu_fiscal:${round}:${breach ? 'open' : 'close'}`;
    const pct = (value: number) => value.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
    const year = calendarYear(world) - 1;
    ctx.appendLog({
      id, round, kind: 'decision', actor: actorsOfKind(world, 'eu_commission')[0]?.id ?? world.meta.chancellorParty,
      title: breach ? `EU-Defizitverfahren gegen Deutschland eröffnet (${calendarYear(world)})` : `EU-Defizitverfahren gegen Deutschland eingestellt (${calendarYear(world)})`,
      description: breach
        ? `Das Defizit des Staates – Bund, Länder, Kommunen und Sozialversicherungen – lag ${year} bei ${pct(assessed.deficit)} % des BIP${assessed.exempt > 0 ? `, nach der Ausweichklausel für Verteidigung bei ${pct(last)} %` : ''}, über dem Referenzwert von ${pct(assessed.limit)} % (Art. 126 AEUV). Die Kommission verlangt einen Abbaupfad; Anleger verlangen einen Aufschlag, und wer auf Konsolidierung pocht, pocht lauter.`
        : `Das Defizit, wie die EU es zählt, lag ${year} bei ${pct(last)} % des BIP, im Rahmen von ${pct(assessed.limit)} %.`,
      tone: breach ? 'negative' : 'positive',
    });
    ctx.setNarratives([...ctx.world.narratives, verdictStory(world, id, round, breach, last, assessed.limit)]);
  },
};
