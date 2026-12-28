/**
 * Core mechanics of the Level 1 causal core. Each one declares what it reads
 * and writes; the runtime enforces it. Derived metrics (approval, polls,
 * member approval, coalition stability) are written only here.
 */

import { numbers } from '../../text/model-numbers';
import { partyPronoun, subjectName, verbFor, withArticle } from './party-names';
import type { Driver, Narrative, ProcedureStage, Proposal, World } from '@/lib/types/world';
import type { Party } from '@/lib/types/enums';
import type { MechanicDefinition } from './context';
import { model } from './settings';
import { clamp, decayFactor, deNumber, sigmoid, sigmoidSlope, softmax } from './math';
import {
  actorsOfKind, approvalGroups, issueIds, issueResponsibility, memoryWeight, partyIds, partyUtilityGroups,
  lawAuthors, partyView, perceivedStance, redLineValue, beyondRedLine, segmentExposure, segmentSalience, sumValues, wingsOf, type Exposure,
} from './model';
import { coverageTone } from './media-norm';
import { defeatStory, lawStory } from './law-stories';
import { changeImpact, decideStage, isCourtCase, mediationCompromise, newCourtCases, powerStake } from './legislation';
import { campaignRecord, campaignStances, householdIncomes, householdSegments, RULES_OF_COMPETITION, type CampaignStance } from './distribution';
import {
  calendarYear, evaluateBudget, monetaryConditions, monthsToNextBudgetYear, nextEffectiveRate, programmeBudget, programmeDeficit, projectBudget, stepMacro,
} from './fiscal';
import { announced, credibilityLevel, formatRate, independenceThreat, mandateInForce, nextCredibility, nextExpectations, policyRateDecision } from './monetary';
import { consentedCrossing, crossingLaw, judgementFor, redLineFirmness } from './situation';
import { personsMechanic } from './persons';
import { partiesMechanic, voteConsequences } from './parties';
import { personnel } from './people-model';
import { EARLY_ELECTION_MONTHS, electionMechanic } from './elections';
import { euFiscalMechanic } from './eu-fiscal';
import { emissionsMechanic } from './emissions';
import { healthMechanic } from './health';
import { courtMechanic, normsMechanic, ruleChangeStory, touchesPower } from './power';
import { broadcastingMechanic } from './broadcasting';
import { pensionsMechanic, withPensionSubsidy } from './pensions';
import { promisesMechanic } from './promises';
import { laenderMechanic } from './laender';
import { agendaMechanic } from './grown-issues';
import { geopoliticsMechanic } from './geopolitics';
import { industryMechanic } from './china-trade';
import { abroadMechanic } from './abroad';
import { memberElections } from './member-elections';
import { freightMechanic } from './freight';
import { rampValue } from './changes';
import { internationalMechanic } from './international';
import { attackMechanic } from './attack';
import { generatedMechanics, portSum } from './generated';
import { monthLabel } from './fiscal';
import { coalitionPair } from './formation';
import { alliancesMechanic } from './alliances';
import { weighAt } from './attempts';
import { experienceMechanic } from './experience';
import { votersMechanic } from './voters';
import { organisationsMechanic } from './organisations';
import { housingMechanic, isDelivery, problemUnits } from './housing';
import { coalitionMemory, courtingPull, exitLine, seatsAtStake } from './coalition-mood';

/**
 * The assumptions rules the world grew bring with them (M4, second slice):
 * the mechanics that evaluate the rules' declarative effects read them, as
 * they read the scenario's assumptions named on its rules' effects.
 */
const GROWN_ASSUMPTIONS = 'gen_*';

const DRIVER_FLOOR = 0.005;
const MAX_DRIVERS = 8;

/**
 * Keeps the largest contributions, adds the non-linear remainder, and drops
 * labels (they are resolved from ids when displayed, see explain.ts).
 */
function finishDrivers(drivers: Driver[], total: number): Driver[] {
  const residual = total - drivers.reduce((sum, driver) => sum + driver.value, 0);
  const listed = drivers.filter(driver => Math.abs(driver.value) >= DRIVER_FLOOR);
  if (Math.abs(residual) >= 0.05) listed.push({ id: 'interaction', value: residual });
  return listed
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
    .slice(0, MAX_DRIVERS)
    .map(driver => ({ id: driver.id, value: Math.round(driver.value * 1000) / 1000 }));
}

/**
 * The first month after a start (or a new government) has no previous terms
 * to compare with: the whole change is the opinion moving towards the level
 * the situation implies. Said as one driver instead of an empty "Warum?"
 * (persona run 8, December 2026).
 */
function startDrivers(total: number): Driver[] {
  return finishDrivers([{ id: 'start', label: 'Erster Monat: Die Meinung bewegt sich zum Stand, den die Lage nahelegt', value: total }], total);
}

const clock: MechanicDefinition = {
  id: 'clock', label: 'Zeit im Amt', phase: 5, reads: [], writes: ['months.inOffice'], assumptions: [],
  run(ctx) { ctx.set('months.inOffice', ctx.world.meta.round - (ctx.world.meta.governmentSince ?? ctx.world.meta.startRound)); },
};

const implementation: MechanicDefinition = {
  id: 'implementation', label: 'Umsetzung beschlossener Regeln', phase: 10, reads: ['budget.provisional'], writes: [], assumptions: [],
  capabilities: ['institutions'],
  run(ctx) {
    const world = ctx.world;
    const round = world.meta.round;
    // Under a provisional budget (Art. 111 GG) new discretionary spending does not start.
    const provisional = world.fiscal ? ctx.get('budget.provisional') >= 0.5 : false;
    const discretionary = new Set(world.fiscal?.lines.filter(line => line.discretionary).map(line => line.id) ?? []);
    for (const institution of Object.values(world.institutions)) {
      for (const [parameter, ramp] of Object.entries(institution.ramps)) {
        // Money that builds homes is spent as the projects are paid (housing.ts).
        if (isDelivery(world, institution, parameter)) continue;
        if (provisional && ramp.to !== ramp.from) {
          const extra = institution.costs
            .filter(cost => cost.parameter === parameter && discretionary.has(cost.line ?? 'other'))
            .reduce((sum, cost) => sum + cost.bnPerUnit * (ramp.to - ramp.from), 0);
          if (extra > 0 && institution.effective[parameter] !== ramp.to) { ctx.delayRamp(institution.id, parameter); continue; }
        }
        // A rule without implementation lag applies in the month it is enacted.
        ctx.setEffective(institution.id, parameter, rampValue(ramp, institution.implementationLag, round));
      }
    }
  },
};

/**
 * The economy: a demand gap that closes over time, moved by fiscal impulses
 * (scaled by the multiplier assumption) and shocks; growth, inflation,
 * unemployment and bond yields follow (vision Section 7).
 */
const economy: MechanicDefinition = {
  id: 'economy', label: 'Konjunktur', phase: 25,
  reads: ['macro.*', 'budget.discretionary', 'shock.*', 'debt.ratio', 'ecb.*', 'reference.*', 'calibration.*', 'trade.outputImpulse', 'trade.inflationImpulse', 'pension.extraSubsidy', 'eu.excessiveDeficit'],
  writes: ['macro.gdp', 'macro.potential', 'macro.outputGap', 'macro.growth', 'macro.inflation', 'macro.unemployment', 'macro.bondYield'],
  assumptions: ['fiscal_multiplier', 'debt_yield_sensitivity', 'wealth_tax_yield', GROWN_ASSUMPTIONS],
  run(ctx) {
    const world = ctx.world;
    if (!world.fiscal) return;
    const gdp = ctx.get('macro.gdp');
    const programmes = withPensionSubsidy(programmeBudget(world, institution => institution.effective, gdp, id => ctx.assumption(id)), id => ctx.get(id), world);
    const impulse = (programmeDeficit(programmes) - ctx.get('budget.discretionary')) / gdp * 100;
    const next = stepMacro({
      potential: ctx.get('macro.potential'), outputGap: ctx.get('macro.outputGap'), growth: ctx.get('macro.growth'),
      inflation: ctx.get('macro.inflation'), unemployment: ctx.get('macro.unemployment'), bondYield: ctx.get('macro.bondYield'),
    }, {
      impulse,
      shockEconomy: world.issues.economy_industry ? ctx.get('shock.economy_industry') : 0,
      // Energy prices work through the trade mechanic's impulses where it runs (L6); older worlds keep the one-month shock.
      shockEnergy: world.variables['trade.outputImpulse'] === undefined && world.issues.climate_energy ? ctx.get('shock.climate_energy') : 0,
      ...(world.variables['trade.outputImpulse'] !== undefined ? { trade: { output: ctx.get('trade.outputImpulse'), inflation: ctx.get('trade.inflationImpulse') } } : {}),
      multiplier: ctx.assumption('fiscal_multiplier'),
      yieldSensitivity: ctx.assumption('debt_yield_sensitivity'),
      debtRatio: ctx.get('debt.ratio'),
      monetary: monetaryConditions(world, id => ctx.get(id)),
      // An excessive deficit procedure (L3): investors ask a small premium while it runs.
      ...(world.variables['eu.excessiveDeficit'] !== undefined ? { edpPremium: model(world).euFiscal.edpPremium * ctx.get('eu.excessiveDeficit') } : {}),
    }, id => ctx.get(id));
    ctx.set('macro.potential', next.potential);
    ctx.set('macro.outputGap', next.outputGap);
    ctx.set('macro.growth', next.growth);
    ctx.set('macro.inflation', next.inflation);
    ctx.set('macro.unemployment', next.unemployment);
    ctx.set('macro.bondYield', next.bondYield);
    ctx.set('macro.gdp', next.gdp);
  },
};

const pct1 = (value: number) => `${value < 0 ? '−' : ''}${Math.abs(value).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;

/**
 * The ECB (vision Section 7; L1): the rest of the euro area moves next to
 * Germany; the bank sets one rate for both by the reaction function its
 * mandate defines; its credibility and long-term inflation expectations follow
 * its independence, doubts about it and its track record. Bills that threaten
 * its independence move markets while they are pending and leave a memory.
 */
const monetaryPolicy: MechanicDefinition = {
  id: 'monetary_policy', label: 'Geldpolitik', phase: 26,
  reads: ['macro.*', 'euro.*', 'ecb.*', 'shock.*', 'policy.*', 'reference.*', 'calibration.*'],
  writes: ['ecb.*', 'euro.*', 'macro.inflationExpectations'],
  assumptions: ['central_bank_credibility'],
  capabilities: ['log', 'narratives'],
  run(ctx) {
    const world = ctx.world;
    if (!world.fiscal || world.variables['ecb.policyRate'] === undefined) return;
    const fiscal = model(ctx.world).fiscal;
    const round = world.meta.round;
    const mandate = mandateInForce(world);
    const rate = ctx.get('ecb.policyRate');
    const expectations = ctx.get('macro.inflationExpectations');
    const neutral = ctx.get('calibration.neutralRate');
    const share = ctx.get('calibration.germanyShare');
    const shockEconomy = world.issues.economy_industry ? ctx.get('shock.economy_industry') : 0;
    const shockEnergy = world.issues.climate_energy ? ctx.get('shock.climate_energy') : 0;

    // The rest of the euro area: the same equations as Germany, without German fiscal policy.
    const restGap = fiscal.gapPersistence * ctx.get('euro.restOutputGap') - model(ctx.world).monetary.rateChannel * (rate - expectations - neutral)
      - fiscal.shockOutput * model(ctx.world).monetary.restShockShare * shockEconomy - fiscal.energyShockOutput * shockEnergy;
    const restPrevious = ctx.get('euro.restInflation');
    const restInflation = restPrevious + fiscal.inflationAdjustment * (expectations + fiscal.phillips * restGap - restPrevious) + fiscal.energyShockInflation * shockEnergy;
    const euroInflation = share * ctx.get('macro.inflation') + (1 - share) * restInflation;
    const euroGap = share * ctx.get('macro.outputGap') + (1 - share) * restGap;
    ctx.set('euro.restOutputGap', restGap);
    ctx.set('euro.restInflation', restInflation);
    ctx.set('euro.inflation', euroInflation);
    ctx.set('euro.outputGap', euroGap);

    // Doubts: pending attacks on independence move markets now and stay in their memory.
    const threat = independenceThreat(world);
    const doubt = Math.max(threat, ctx.get('ecb.doubt') * model(ctx.world).monetary.doubtDecay);
    ctx.set('ecb.doubt', doubt);
    const credibility = nextCredibility(ctx.get('ecb.credibility'),
      credibilityLevel(ctx.get('reference.ecb.credibility'), mandate, doubt, euroInflation, ctx.assumption('central_bank_credibility'), model(ctx.world)), model(ctx.world));
    ctx.set('ecb.credibility', credibility);
    const nextExpected = nextExpectations(expectations, credibility, euroInflation, mandate, model(ctx.world));
    ctx.set('macro.inflationExpectations', nextExpected);

    const decision = policyRateDecision(rate, mandate, { neutral, expectations: nextExpected, euroInflation, euroGap }, model(ctx.world));
    ctx.set('ecb.policyRate', decision.rate);
    if (decision.rate !== rate) {
      ctx.appendLog({
        id: `ecb:${round}`, round, kind: 'decision', actor: 'ecb',
        title: `EZB ${decision.rate > rate ? 'erhöht' : 'senkt'} den Einlagesatz auf ${formatRate(decision.rate)}`,
        description: `Inflation im Euroraum ${pct1(euroInflation)} (Ziel 2 %), Produktionslücke ${pct1(euroGap)}, langfristige Inflationserwartungen ${pct1(nextExpected)}.${mandate.independence < 1 ? ' Die Regierungen bestimmen mit.' : ''}`,
        tone: 'neutral',
      });
    }

    // The bank speaks up once against every bill that threatens its independence or mandate.
    const outlets = actorsOfKind(world, 'media_outlet');
    const warnings: Narrative[] = [];
    for (const proposal of world.proposals ?? []) {
      if (!announced(world, proposal) || independenceThreat(world, [proposal]) <= 0) continue;
      const id = `ecb-warning:${proposal.id}`;
      if (world.log.some(entry => entry.id === id)) continue;
      ctx.appendLog({
        id, round, kind: 'decision', actor: 'ecb', title: 'EZB warnt vor Eingriff in ihre Unabhängigkeit',
        description: `„Preisstabilität braucht eine unabhängige Zentralbank.“ Schon die Ankündigung von „${proposal.title}“ lässt Anleger höhere Inflationsaufschläge verlangen; die Zweifel halten an, auch wenn der Entwurf scheitert.`,
        tone: 'negative',
      });
      const course = changeImpact(world, proposal.changes).course.money ?? 0;
      const from = world.issues.money ? ctx.get('policy.money') : null;
      const base = { issue: world.issues.money ? 'money' : null, stance: from !== null ? clamp(from + course) : null, from, frame: 'conflict' as const };
      warnings.push({
        id, round, title: `EZB warnt vor „${proposal.title}“`, subject: 'government', channel: 'press', intensity: 0.35, sourceLogId: id, ...base,
        tones: Object.fromEntries(outlets.map(outlet => [outlet.id, coverageTone(world, outlet, { ...base, subject: 'government' })])),
      });
    }
    if (warnings.length) ctx.setNarratives([...world.narratives, ...warnings]);
  },
};

/**
 * The federal budget: lines from their baselines and the rules in force,
 * interest from the debt and its refinancing, the debt brake from its
 * institution, and the provisional budget when no budget law is in force.
 */
const publicFinances: MechanicDefinition = {
  id: 'public_finances', label: 'Bundeshaushalt', phase: 27,
  reads: ['macro.*', 'debt.*', 'budget.*', 'line.*', 'debtBrake.*', 'ecb.*', 'reference.*', 'calibration.*', 'pension.extraSubsidy', 'eu.excessiveDeficit'],
  writes: ['line.*', 'budget.*', 'debt.*', 'debtBrake.*'],
  assumptions: ['wealth_tax_yield', 'debt_yield_sensitivity', GROWN_ASSUMPTIONS],
  capabilities: ['log', 'narratives'],
  run(ctx) {
    const world = ctx.world;
    if (!world.fiscal) return;
    const round = world.meta.round;
    const gdp = ctx.get('macro.gdp');
    const debt = ctx.get('debt.federal');
    const rate = nextEffectiveRate(ctx.get('debt.effectiveRate'), ctx.get('macro.bondYield'), debt, ctx.get('budget.borrowing'), model(ctx.world));
    const programmes = withPensionSubsidy(programmeBudget(world, institution => institution.effective, gdp, id => ctx.assumption(id)), id => ctx.get(id), world);
    const figures = evaluateBudget(world, id => ctx.get(id), { round, gdp, outputGap: ctx.get('macro.outputGap'), debt, effectiveRate: rate, programmes });
    for (const line of world.fiscal.lines) ctx.set(`line.${line.id}`, figures.lines[line.id] ?? 0);
    ctx.set('budget.spending', figures.spending);
    ctx.set('budget.revenue', figures.revenue);
    ctx.set('budget.balance', figures.balance);
    ctx.set('budget.borrowing', figures.borrowing);
    ctx.set('budget.allowed', figures.allowance.total);
    ctx.set('budget.gap', figures.gap);
    ctx.set('budget.room', figures.room);
    ctx.set('budget.discretionary', figures.discretionary);
    ctx.set('budget.laenderRevenue', figures.laenderRevenue);
    for (const [component, value] of Object.entries(figures.allowance)) {
      if (component !== 'inForce' && component !== 'total') ctx.set(`debtBrake.${component}`, value as number);
    }
    const nextDebt = debt + figures.borrowing / 12;
    ctx.set('debt.federal', nextDebt);
    ctx.set('debt.ratio', nextDebt / gdp * 100);
    ctx.set('debt.effectiveRate', rate);
    // The finance ministry's planning: room under the debt brake in the next budget year at enacted rules.
    const planned = projectBudget(world, monthsToNextBudgetYear(world), id => ctx.get(id), id => ctx.assumption(id));
    if (planned) ctx.set('budget.plannedRoom', planned.allowance.inForce ? planned.room : 0);

    const year = calendarYear(world, round);
    const enactedFor = world.institutions.budget_law?.parameters.enactedForYear;
    const provisional = enactedFor !== undefined && year > enactedFor ? 1 : 0;
    if (provisional && ctx.get('budget.provisional') < 0.5) {
      const id = `provisional:${year}:${round}`;
      ctx.appendLog({
        id, round, kind: 'decision', actor: world.meta.ministries.Finanzen ?? world.meta.player,
        title: `Vorläufige Haushaltsführung: Kein Haushalt für ${year}`,
        description: 'Ohne beschlossenes Haushaltsgesetz laufen nur rechtlich gebundene Ausgaben weiter; neue Vorhaben ruhen, bis der Bundestag einen Haushalt beschließt (Art. 111 GG).',
        tone: 'negative',
      });
      const outlets = world.actors ? Object.values(world.actors).filter(actor => actor.kind === 'media_outlet') : [];
      ctx.setNarratives([...world.narratives, {
        id, round, title: `Kein Haushalt für ${year}`, issue: world.issues.budget_taxes ? 'budget_taxes' : null, subject: 'government', frame: 'crisis',
        stance: null, channel: 'press', intensity: 0.4, tones: Object.fromEntries(outlets.map(outlet => [outlet.id, -0.5])), sourceLogId: id,
      }]);
    }
    ctx.set('budget.provisional', provisional);
  },
};

/** The state variables a persistent shock may raise. */
const PERSISTENT_SHOCKS = ['trade.usTariff', 'energy.price'];

/**
 * Trade, the exchange rate and energy prices (L6, G8; October 26). US tariffs
 * and energy prices fade towards the start; the euro moves with the ECB's
 * rate and credibility; exports move towards what tariffs, the euro and the
 * rest of the euro area allow. The impulses this month — on the output gap
 * (the value added in exports, the energy price) and on inflation (import
 * prices, energy) — go to the economy.
 */
const trade: MechanicDefinition = {
  id: 'trade', label: 'Handel, Wechselkurs und Energiepreise', phase: 24,
  reads: ['trade.*', 'energy.*', 'fx.*', 'ecb.*', 'euro.*', 'reference.*', 'geo.*', 'industry.*'],
  writes: ['trade.usTariff', 'trade.exportGap', 'trade.outputImpulse', 'trade.inflationImpulse', 'fx.eurUsd', 'energy.price', 'energy.last', 'geo.counterTariffLast'],
  assumptions: [],
  run(ctx) {
    const world = ctx.world;
    if (world.variables['trade.exportGap'] === undefined) return;
    const t = model(world).trade;
    const f = model(world).fiscal;
    const tariffStart = ctx.get('reference.trade.usTariff');
    const tariff = ctx.get('trade.usTariff') + t.tariffDecay * (tariffStart - ctx.get('trade.usTariff'));
    const energy = ctx.get('energy.price') + t.energyDecay * (100 - ctx.get('energy.price'));
    const energyLast = ctx.get('energy.last');
    // The euro against the dollar: up with the ECB's rate, down with lost credibility.
    const fxStart = ctx.get('reference.fx.eurUsd');
    const before = (ctx.get('fx.eurUsd') / fxStart - 1) * 100;
    const ecb = world.variables['ecb.policyRate'] !== undefined;
    const target = ecb ? t.fxRate * (ctx.get('ecb.policyRate') - ctx.get('reference.ecb.policyRate')) - t.fxCredibility * (ctx.get('reference.ecb.credibility') - ctx.get('ecb.credibility')) : 0;
    const deviation = before + t.fxAdjustment * (target - before);
    // Exports: towards what tariffs, the euro and foreign demand allow.
    const foreign = world.variables['reference.euro.restOutputGap'] !== undefined ? ctx.get('euro.restOutputGap') - ctx.get('reference.euro.restOutputGap') : 0;
    // The world outside (December 14): tension with China costs exports there; its export controls stall supply chains;
    // EU counter-tariffs raise import prices once, when they come in.
    const geo = world.variables['geo.chinaTension'] !== undefined ? model(world).geo : null;
    const china = geo ? -geo.chinaShare * geo.tensionExports * (ctx.get('geo.chinaTension') - ctx.get('reference.geo.chinaTension')) : 0;
    const exportsAllowed = -t.tariffElasticity * (tariff - tariffStart) * t.usShare - t.fxElasticity * deviation + t.foreignElasticity * foreign + china;
    const exportsBefore = ctx.get('trade.exportGap');
    const exports = exportsBefore + t.adjustment * (exportsAllowed - exportsBefore);
    const energyGap = energy / 100 - 1;
    const energyGapLast = energyLast / 100 - 1;
    const supply = geo ? geo.controlsOutput * (ctx.get('geo.supplyHit') - f.gapPersistence * ctx.get('geo.supplyHitLast')) : 0;
    const counter = geo ? world.institutions.eu_countertariffs?.effective.pct ?? 0 : 0;
    const counterImpulse = geo ? geo.counterTariffInflation * (counter - ctx.get('geo.counterTariffLast')) : 0;
    if (geo) ctx.set('geo.counterTariffLast', counter);
    // What cheap goods from China do to factories and prices (T5.2, `china-trade.ts`).
    const fromChina = (id: string) => (world.industry ? ctx.get(id) : 0);
    // Level effects on output (the gap's persistence makes them last while the cause does), changes on inflation.
    ctx.set('trade.outputImpulse', t.valueAddedShare * (exports - f.gapPersistence * exportsBefore) - f.energyShockOutput * (energyGap - f.gapPersistence * energyGapLast) - supply + fromChina('industry.outputImpulse'));
    ctx.set('trade.inflationImpulse', t.importPassThrough * (before - deviation) + f.energyShockInflation * (energyGap - energyGapLast) + counterImpulse + fromChina('industry.inflationImpulse'));
    ctx.set('trade.usTariff', tariff);
    ctx.set('trade.exportGap', exports);
    ctx.set('fx.eurUsd', fxStart * (1 + deviation / 100));
    ctx.set('energy.price', energy);
    ctx.set('energy.last', energy);
  },
};

const shocks: MechanicDefinition = {
  id: 'shocks', label: 'Exogene Schocks', phase: 20, reads: [...PERSISTENT_SHOCKS], writes: ['shock.*', ...PERSISTENT_SHOCKS], assumptions: [],
  usesRandom: true, capabilities: ['narratives', 'log'],
  run(ctx) {
    // Always draw three numbers so every branch of a forecast consumes the same randomness.
    const occurs = ctx.random();
    const pick = ctx.random();
    const size = ctx.random();
    for (const issue of issueIds(ctx.world)) ctx.set(`shock.${issue}`, 0);
    if (occurs >= model(ctx.world).shockProbability) return;
    const library = ctx.world.shocks.filter(template => ctx.world.issues[template.issue]);
    if (!library.length) return;
    const total = library.reduce((sum, template) => sum + template.weight, 0);
    let cursor = pick * total;
    const template = library.find(candidate => (cursor -= candidate.weight) < 0) ?? library[library.length - 1];
    const magnitude = model(ctx.world).shockMin + (model(ctx.world).shockMax - model(ctx.world).shockMin) * size;
    ctx.set(`shock.${template.issue}`, magnitude);
    // A persistent shock raises a state variable, which its mechanic lets fade (L6).
    const persistent = template.persistent;
    if (persistent && PERSISTENT_SHOCKS.includes(persistent.variable) && ctx.world.variables[persistent.variable] !== undefined) {
      ctx.set(persistent.variable, ctx.get(persistent.variable) + persistent.by * magnitude / model(ctx.world).shockMax);
    }
    const round = ctx.world.meta.round;
    const id = `shock:${template.id}:${round}`;
    ctx.appendLog({ id, round, kind: 'shock', issue: template.issue, title: template.title, description: template.description, magnitude });
    const outlets = actorsOfKind(ctx.world, 'media_outlet');
    const narrative: Narrative = {
      id, round, title: template.title, issue: template.issue, subject: 'government', frame: 'crisis', stance: null,
      channel: 'press', intensity: 0.35 + magnitude, tones: Object.fromEntries(outlets.map(outlet => [outlet.id, -0.6])), sourceLogId: id,
    };
    ctx.setNarratives([...ctx.world.narratives, narrative]);
  },
};

/**
 * The Länder and the municipalities as budgets (G8; October 26), all together:
 * revenue with potential output, the cycle and what federal rules shift to
 * the Länder (part of it passed on to the municipalities); spending with
 * potential output (budgets do not shrink in a recession), municipal social
 * benefits also with unemployment. Measured against the start, their deficit
 * ratios press on public investment and schools and on the Länder's patience
 * in the Bundesrat.
 */
const subnational: MechanicDefinition = {
  id: 'subnational', label: 'Länder und Kommunen', phase: 28,
  reads: ['macro.*', 'budget.laenderRevenue', 'reference.*'],
  writes: ['laender.*', 'kommunen.*'], assumptions: [],
  run(ctx) {
    const world = ctx.world;
    if (world.variables['laender.revenue'] === undefined) return;
    const c = model(world).subnational;
    // Potential output at the start, as the economy was set up (GDP net of its gap).
    const scale = ctx.get('macro.potential') / (ctx.get('reference.macro.gdp') / (1 + ctx.get('reference.macro.outputGap') / 100));
    const cycle = 1 + c.cycle * (ctx.get('macro.outputGap') - ctx.get('reference.macro.outputGap')) / 100;
    const shifted = ctx.get('budget.laenderRevenue');
    const ref = (id: string) => ctx.get(`reference.${id}`);
    const laenderRevenue = ref('laender.revenue') * scale * cycle + (1 - c.municipalShare) * shifted;
    const planned = ref('laender.spending') * scale;
    // Their debt brake (Art. 109 Abs. 3 GG, as of March 2025): together 0.35 % of GDP structurally, plus what the cycle takes from
    // their revenue (the cyclical component, against a closed output gap). A gap above it is closed by cuts within a year.
    const brake = world.institutions.debt_brake;
    const rule = (parameter: string, fallback: number) => brake?.effective[parameter] ?? brake?.parameterDefinitions[parameter]?.reference ?? fallback;
    const binds = !!brake && rule('inForce', 1) >= 0.5;
    const allowed = rule('laenderLimitPct', 0.35) / 100 * ctx.get('macro.gdp') - ref('laender.revenue') * scale * c.cycle * ctx.get('macro.outputGap') / 100;
    const needed = binds ? Math.max(0, planned - laenderRevenue - allowed) : 0;
    const cuts = ctx.get('laender.cuts') + (needed - ctx.get('laender.cuts')) / Math.max(1, c.consolidationMonths);
    const laenderSpending = planned - cuts;
    ctx.set('laender.allowed', binds ? allowed : planned - laenderRevenue);
    ctx.set('laender.cuts', cuts);
    const social = ref('kommunen.social') * scale * (1 + c.socialSensitivity * (ctx.get('macro.unemployment') - ctx.get('reference.macro.unemployment')) / 100);
    const kommunenRevenue = ref('kommunen.revenue') * scale * cycle + c.municipalShare * shifted;
    const kommunenSpending = (ref('kommunen.spending') - ref('kommunen.social')) * scale + social;
    const ratio = (revenue: number, spending: number) => 100 * (spending - revenue) / spending;
    ctx.set('laender.revenue', laenderRevenue);
    ctx.set('laender.spending', laenderSpending);
    ctx.set('laender.balance', laenderRevenue - laenderSpending);
    // The hole before cuts: what a Land government feels in the Bundesrat, whether it shows as a deficit or as cuts.
    ctx.set('laender.stress', ratio(laenderRevenue, planned) - ratio(ref('laender.revenue'), ref('laender.spending')));
    ctx.set('kommunen.social', social);
    ctx.set('kommunen.revenue', kommunenRevenue);
    ctx.set('kommunen.spending', kommunenSpending);
    ctx.set('kommunen.balance', kommunenRevenue - kommunenSpending);
    ctx.set('kommunen.stress', ratio(kommunenRevenue, kommunenSpending) - ratio(ref('kommunen.revenue'), ref('kommunen.spending')));
  },
};

const problems: MechanicDefinition = {
  id: 'problems', label: 'Problemlagen', phase: 30,
  reads: ['problem.*', 'shock.*', 'budget.*', 'macro.*', 'line.interest', 'reference.*', 'port.problem.*', 'trade.exportGap', 'energy.price', 'geo.threat', 'geo.russia', 'geo.ukraine', 'abroad.displaced', 'laender.stress', 'laender.cuts', 'laender.spending', 'kommunen.stress', 'pension.rate', 'health.rate', 'care.rate'],
  writes: ['problem.*', 'problemDelta.*', 'record.*', 'fiscal.programmeCosts'],
  assumptions: ['rent_control_supply', 'wealth_tax_yield', 'minimum_wage_employment', 'works_council_firms', GROWN_ASSUMPTIONS],
  run(ctx) {
    const world = ctx.world;
    const change: Record<string, number> = Object.fromEntries(issueIds(world).map(issue => [issue, world.issues[issue].problemTrend]));
    // What the rules changed since the start do to each problem this month: the government's record (G58).
    const byLaw: Record<string, number> = {};
    let costs = 0;
    for (const institution of Object.values(world.institutions)) {
      for (const effect of institution.problemEffects) {
        const { active: units, full } = problemUnits(world, institution, effect.parameter);
        const scale = effect.assumption ? ctx.assumption(effect.assumption) : 1;
        change[effect.issue] = (change[effect.issue] ?? 0) + effect.perUnit * units * scale;
        // Enacted but not yet in effect: voters credit part of what the law promises (credit claiming at enactment).
        const announced = full - units;
        byLaw[effect.issue] = (byLaw[effect.issue] ?? 0) + effect.perUnit * (units + model(world).record.announcedShare * announced) * scale;
      }
      for (const cost of institution.costs) {
        costs += cost.bnPerUnit * (institution.effective[cost.parameter] - institution.parameterDefinitions[cost.parameter].reference);
      }
    }
    if (world.fiscal) {
      // The economy and the budget feed the problems people feel, measured from the start.
      const fiscal = model(ctx.world).fiscal;
      const gdp = ctx.get('macro.gdp');
      const pressure = (ctx.get('budget.gap') - fiscal.laenderRevenueWeight * ctx.get('budget.laenderRevenue')) / gdp * 100;
      const interestShare = ctx.get('line.interest') / Math.max(1, ctx.get('budget.revenue')) * 100;
      if (world.issues.budget_taxes) change.budget_taxes += fiscal.gapPressure * pressure + fiscal.interestPressure * (interestShare - ctx.get('reference.budget.interestShare'));
      if (world.issues.economy_industry) change.economy_industry -= fiscal.outputGapRelief * (ctx.get('macro.outputGap') - ctx.get('reference.macro.outputGap'));
      if (world.issues.labour) change.labour += fiscal.unemploymentPressure * (ctx.get('macro.unemployment') - ctx.get('reference.macro.unemployment'));
      // Exporters losing markets and energy prices above the start press on industry and energy (L6).
      if (world.variables['trade.exportGap'] !== undefined) {
        const t = model(ctx.world).trade;
        if (world.issues.economy_industry) change.economy_industry += t.industryPressure * Math.max(0, -ctx.get('trade.exportGap'));
        if (world.issues.climate_energy) change.climate_energy += t.energyPressure * Math.max(0, ctx.get('energy.price') / 100 - 1);
      }
      // The world outside (December 14): the threat people feel, the war itself and the refugees a weaker Ukraine sends.
      if (world.variables['geo.threat'] !== undefined) {
        const g = model(ctx.world).geo;
        const ref = (id: string) => ctx.get(`reference.${id}`);
        if (world.issues.security_defence) change.security_defence += g.threatPressure * (ctx.get('geo.threat') - ref('geo.threat'));
        if (world.issues.ukraine_russia) change.ukraine_russia += g.warPressure * (ctx.get('geo.russia') - ref('geo.russia') + ref('geo.ukraine') - ctx.get('geo.ukraine'));
        // Refugees: the people who had to leave, where the game counts them (T5.3); before, a weaker Ukraine stood for them.
        if (world.issues.migration) change.migration += world.war
          ? g.refugeePressure * model(ctx.world).abroad.displacedMigration * (ctx.get('abroad.displaced') / ref('abroad.displaced') - 1)
          : g.refugeePressure * Math.max(0, ref('geo.ukraine') - ctx.get('geo.ukraine'));
      }
      // Contributions above the start raise labour costs (the economy's problem).
      if (world.variables['pension.rate'] !== undefined && world.issues.economy_industry) {
        // Health and care contributions above the start count alike (October 28).
        const funds = world.variables['health.rate'] === undefined ? 0 : ctx.get('health.rate') - ctx.get('reference.health.rate') + ctx.get('care.rate') - ctx.get('reference.care.rate');
        change.economy_industry += model(ctx.world).pensions.laborCostPressure * Math.max(0, ctx.get('pension.rate') - ctx.get('reference.pension.rate') + funds);
      }
      // Municipalities short of money cut investment; Länder that their debt brake makes cut, schools (G8).
      if (world.variables['kommunen.stress'] !== undefined) {
        const c = model(ctx.world).subnational;
        if (world.issues.infrastructure) change.infrastructure += c.investmentPressure * Math.max(0, ctx.get('kommunen.stress'));
        if (world.issues.education) change.education += c.schoolPressure * 100 * ctx.get('laender.cuts') / Math.max(1, ctx.get('laender.spending') + ctx.get('laender.cuts'));
      }
      // The cost of living: inflation above the start, and expectations that it will stay.
      if (world.issues.money) {
        change.money += fiscal.inflationPressure * (ctx.get('macro.inflation') - ctx.get('reference.macro.inflation'));
        if (world.variables['macro.inflationExpectations'] !== undefined) {
          change.money += fiscal.expectationsPressure * (ctx.get('macro.inflationExpectations') - ctx.get('reference.macro.inflationExpectations'));
        }
      }
    } else {
      // Saves from before the fiscal core: programme costs as a single source of fiscal stress.
      ctx.set('fiscal.programmeCosts', costs);
      if (world.issues.budget_taxes) change.budget_taxes += costs * model(ctx.world).fiscalCostPressure;
    }
    const fade = Math.pow(0.5, 1 / model(ctx.world).record.halfLife);
    for (const issue of issueIds(world)) {
      const current = ctx.get(`problem.${issue}`);
      // What mechanics the Game Master wrote feed into the problem (architecture B.7).
      const raw = change[issue] + portSum(world, ctx.get, 'problem', issue);
      const taper = model(ctx.world).problemTaper;
      const factor = raw < 0
        ? (current / (current + taper)) * (1 + taper)
        : ((1 - current) / (1 - current + taper)) * (1 + taper);
      const next = clamp(current + raw * factor + ctx.get(`shock.${issue}`), 0.02, 0.98);
      ctx.set(`problem.${issue}`, next);
      ctx.set(`problemDelta.${issue}`, next - current);
      // The record: the relief the laws bring each month, as it builds up into credit (a law in force levels off at its
      // monthly relief × 1/(1 − fade); a repealed one is forgotten at the same pace). Saves from before it have none.
      if (world.variables[`record.${issue}`] !== undefined) ctx.set(`record.${issue}`, ctx.get(`record.${issue}`) * fade - (byLaw[issue] ?? 0) * factor);
    }
  },
};

const policy: MechanicDefinition = {
  id: 'policy', label: 'Regierungskurs', phase: 40, reads: ['reference.policy.*', 'port.course.*'], writes: ['policy.*'], assumptions: [],
  run(ctx) {
    const position: Record<string, number> = Object.fromEntries(issueIds(ctx.world).map(issue => [issue, ctx.get(`reference.policy.${issue}`)]));
    for (const institution of Object.values(ctx.world.institutions)) {
      for (const effect of institution.positionEffects) {
        const units = institution.parameters[effect.parameter] - institution.parameterDefinitions[effect.parameter].reference;
        position[effect.issue] += effect.perUnit * units;
      }
    }
    for (const [issue, value] of Object.entries(position)) ctx.set(`policy.${issue}`, clamp(value + portSum(ctx.world, ctx.get, 'course', issue)));
  },
};

const media: MechanicDefinition = {
  id: 'media', label: 'Nachrichtenzyklus', phase: 50, reads: [], writes: [], assumptions: ['news_half_life'],
  capabilities: ['narratives'],
  run(ctx) {
    const factor = decayFactor(ctx.assumption('news_half_life'));
    const round = ctx.world.meta.round;
    ctx.setNarratives(ctx.world.narratives
      .map(narrative => narrative.round === round ? narrative : { ...narrative, intensity: narrative.intensity * factor })
      .filter(narrative => narrative.intensity >= model(ctx.world).narrativeFloor));
  },
};

const profiles: MechanicDefinition = {
  id: 'profiles', label: 'Nachhall von Botschaften', phase: 55,
  reads: [], writes: ['profileStrength.*', 'mobilisation.*'], assumptions: [],
  run(ctx) {
    const factor = decayFactor(model(ctx.world).profileHalfLife);
    for (const party of partyIds(ctx.world)) {
      for (const issue of issueIds(ctx.world)) {
        ctx.set(`profileStrength.${party}.${issue}`, ctx.get(`profileStrength.${party}.${issue}`) * factor);
      }
      ctx.set(`mobilisation.${party}`, ctx.get(`mobilisation.${party}`) * model(ctx.world).mobilisationDecay);
    }
  },
};

const stances: MechanicDefinition = {
  id: 'stances', label: 'Wahrgenommene Parteipositionen', phase: 60,
  reads: ['policy.*', 'profile.*', 'profileStrength.*'], writes: ['stance.*'], assumptions: [],
  run(ctx) {
    for (const party of partyIds(ctx.world)) {
      for (const issue of issueIds(ctx.world)) {
        ctx.set(`stance.${party}.${issue}`, perceivedStance(ctx.world, ctx.get, party, issue));
      }
    }
  },
};

/** Average tone of current narratives about a subject on an issue (unweighted by audience). */
function storyTone(world: World, subject: string, issue: string): number {
  return world.narratives
    .filter(narrative => narrative.subject === subject && narrative.issue === issue)
    .reduce((sum, narrative) => {
      const tones = Object.values(narrative.tones);
      const mean = tones.length ? tones.reduce((total, tone) => total + tone, 0) / tones.length : 0;
      return sum + narrative.intensity * mean;
    }, 0);
}

const competence: MechanicDefinition = {
  id: 'competence', label: 'Kompetenzzuschreibung', phase: 70,
  reads: ['problemDelta.*', 'competence.*', 'reference.competence.*'], writes: ['competence.*'], assumptions: [],
  run(ctx) {
    const world = ctx.world;
    for (const party of world.meta.governingParties) {
      for (const issue of issueIds(world)) {
        const id = `competence.${party}.${issue}`;
        const current = ctx.get(id);
        const responsibility = issueResponsibility(world, party, issue);
        const tone = storyTone(world, party, issue) + responsibility * storyTone(world, 'government', issue);
        const next = current
          - model(ctx.world).competenceProblemSensitivity * responsibility * ctx.get(`problemDelta.${issue}`)
          + model(ctx.world).competenceMediaSensitivity * tone
          + model(ctx.world).competenceReversion * (ctx.get(`reference.competence.${party}.${issue}`) - current);
        ctx.set(id, clamp(next, 0.05, 0.95));
      }
    }
  },
};

interface SegmentView { exposure: Exposure; salience: Record<string, number> }

/**
 * Who wins and who loses: net household income per segment from the rules
 * in force (as implemented), measured from the start (vision Section 7).
 */
const distribution: MechanicDefinition = {
  id: 'distribution', label: 'Verteilung', phase: 75,
  reads: ['macro.gdp', 'pension.rate', 'pension.retirementAge', 'health.rate', 'care.rate', 'industry.*', 'geo.chinaSurge'], writes: ['income.*', 'incomeShare.*'], assumptions: ['wealth_tax_yield', 'china_shock', GROWN_ASSUMPTIONS],
  run(ctx) {
    const world = ctx.world;
    const segments = householdSegments(world);
    if (!world.fiscal || !segments.length) return;
    const incomes = householdIncomes(world, institution => institution.effective, ctx.get('macro.gdp'), id => ctx.assumption(id));
    for (const segment of segments) {
      ctx.set(`income.${segment.id}`, incomes[segment.id]);
      ctx.set(`incomeShare.${segment.id}`, incomes[segment.id] / segment.household!.netIncomeEur * 100);
    }
  },
};

const opinion: MechanicDefinition = {
  id: 'opinion', label: 'Öffentliche Meinung', phase: 80,
  reads: ['policy.*', 'problem.*', 'competence.*', 'stance.*', 'mobilisation.*', 'reference.*', 'calibration.*', 'months.inOffice', 'incomeShare.*', 'attention.*', 'norms.*', 'promises.*', 'record.*', 'coalition.stability', 'expectation.*'],
  writes: ['approval.*', 'gov.approval', 'poll.*', 'salience.*'],
  // social_echo is read through `segmentExposure` (`echoOf`), media_firewall when the stories are written (`coverageTone`).
  assumptions: ['opinion_inertia', 'cost_of_ruling', 'retrospective_voting', 'pocketbook_voting', 'norm_punishment', 'promise_punishment', 'credit_for_results', 'disunity_punishment', 'social_echo'],
  capabilities: ['trace', 'termCache'],
  run(ctx) {
    const world = ctx.world;
    const get = ctx.get;
    const issues = issueIds(world);
    const segments = actorsOfKind(world, 'voter_segment');
    const parties = partyIds(world);
    const player = world.meta.player;
    const inertia = ctx.assumption('opinion_inertia');
    const costOfRuling = ctx.assumption('cost_of_ruling');
    const retrospective = ctx.assumption('retrospective_voting');
    const months = get('months.inOffice');
    const pocketbook = world.assumptions.pocketbook_voting ? ctx.assumption('pocketbook_voting') : 0;
    const normPunishment = world.assumptions.norm_punishment ? ctx.assumption('norm_punishment') : 0;
    const promisePunishment = world.assumptions.promise_punishment ? ctx.assumption('promise_punishment') : 0;
    const credit = world.assumptions.credit_for_results ? ctx.assumption('credit_for_results') : 0;
    const unity = world.assumptions.disunity_punishment ? ctx.assumption('disunity_punishment') : 0;
    const previous = world.termCache.opinion;
    const cache: Record<string, number[]> = {};
    const views: SegmentView[] = [];

    // --- Government approval per segment ---
    const approvalBefore = get('gov.approval');
    const publicSalience: Record<string, number> = Object.fromEntries(issues.map(issue => [issue, 0]));
    const approvalByGroup: Record<string, number[]> = {};
    const zNow: number[] = [];
    const approvalPrev: number[] = [];
    const segmentApproval: number[] = [];
    segments.forEach((segment, k) => {
      const exposure = segmentExposure(world, segment);
      const salience = segmentSalience(world, get, segment, exposure);
      views.push({ exposure, salience });
      for (const issue of issues) (cache[`s:${issue}`] ??= [])[k] = salience[issue];
      const groups = approvalGroups(world, get, segment, salience, exposure, months, pocketbook, credit, unity);
      for (const issue of issues) publicSalience[issue] += segment.weight * salience[issue];
      const z = get('calibration.gov') + sumValues(groups);
      for (const [key, value] of Object.entries(groups)) (approvalByGroup[key] ??= [])[k] = value;
      zNow[k] = z;
      const prev = get(`approval.${segment.id}`);
      approvalPrev[k] = prev;
      const next = prev + inertia * (sigmoid(z) - prev);
      segmentApproval[k] = next;
      ctx.set(`approval.${segment.id}`, next);
    });
    for (const issue of issues) ctx.set(`salience.${issue}`, publicSalience[issue]);
    const approvalAfter = 100 * segments.reduce((sum, segment, k) => sum + segment.weight * segmentApproval[k], 0);
    ctx.set('gov.approval', approvalAfter);
    for (const [key, values] of Object.entries(approvalByGroup)) cache[`a:${key}`] = values;
    cache['a:z'] = zNow;

    // Explanation of the approval change (linearised around the midpoint).
    const approvalTarget = 100 * segments.reduce((sum, segment, k) => sum + segment.weight * sigmoid(zNow[k]), 0);
    if (previous?.['a:z']) {
      const zPrev = previous['a:z'];
      const slope = segments.map((_, k) => sigmoidSlope((zNow[k] + zPrev[k]) / 2));
      const drivers: Driver[] = [];
      for (const issue of issues) {
        for (const [prefix, label] of [['pos', 'Regierungskurs'], ['prob', 'Problemlage']] as const) {
          const key = `${prefix}:${issue}`;
          const value = 100 * inertia * segments.reduce((sum, segment, k) => sum + segment.weight * slope[k] * ((approvalByGroup[key]?.[k] ?? 0) - (previous[`a:${key}`]?.[k] ?? 0)), 0);
          drivers.push({ id: key, label: `${world.issues[issue].label}: ${label}`, value });
        }
      }
      for (const [key, label] of [['record', 'Bilanz der Gesetze'], ['belief', 'Was Menschen erlebt haben und deshalb wollen'], ['unity', 'Geschlossenheit der Koalition'], ['media', 'Medienecho'], ['attrition', 'Abnutzung im Amt'], ['income', 'Einkommen der Haushalte']] as const) {
        const value = 100 * inertia * segments.reduce((sum, segment, k) => sum + segment.weight * slope[k] * ((approvalByGroup[key]?.[k] ?? 0) - (previous[`a:${key}`]?.[k] ?? 0)), 0);
        drivers.push({ id: key, label, value });
      }
      drivers.push({
        id: 'catch_up', label: 'Nachwirkung früherer Entwicklungen',
        value: 100 * inertia * segments.reduce((sum, segment, k) => sum + segment.weight * (sigmoid(zPrev[k]) - approvalPrev[k]), 0),
      });
      ctx.explain({ metric: 'gov.approval', label: 'Zustimmung zur Regierung', before: approvalBefore, after: approvalAfter, target: approvalTarget, drivers: finishDrivers(drivers, approvalAfter - approvalBefore) });
    } else {
      ctx.explain({ metric: 'gov.approval', label: 'Zustimmung zur Regierung', before: approvalBefore, after: approvalAfter, target: approvalTarget, drivers: startDrivers(approvalAfter - approvalBefore) });
    }

    // --- Party support ---
    const utilities: number[][] = [];
    const shares: number[][] = [];
    const playerGroups: Record<string, number[]> = {};
    const authors = lawAuthors(world);
    const partyViews = Object.fromEntries(parties.map(party => [party, partyView(world, get, party, authors)]));
    segments.forEach((segment, k) => {
      const { exposure, salience } = views[k];
      const row = parties.map(party => {
        const groups = partyUtilityGroups(world, get, segment, party, salience, exposure, segmentApproval[k], { months, costOfRuling, retrospective, normPunishment, promisePunishment, credit }, partyViews[party]);
        const base = (segment.affinity?.[party] ?? 0) + get(`calibration.intercept.${party}`) + (world.variables[`calibration.segment.${segment.id}.${party}`] ?? 0);
        if (party === player) for (const [key, value] of Object.entries(groups)) (playerGroups[key] ??= [])[k] = value;
        return base + sumValues(groups);
      });
      utilities[k] = row;
      shares[k] = softmax(row);
    });
    const pollsBefore = Object.fromEntries(parties.map(party => [party, get(`poll.${party}`)]));
    const targets = parties.map((_, index) => 100 * segments.reduce((sum, segment, k) => sum + segment.weight * shares[k][index], 0));
    parties.forEach((party, index) => ctx.set(`poll.${party}`, pollsBefore[party] + inertia * (targets[index] - pollsBefore[party])));
    parties.forEach((party, index) => { cache[`u:${party}`] = utilities.map(row => row[index]); });
    for (const [key, values] of Object.entries(playerGroups)) cache[`p:${key}`] = values;
    const playerIndex = parties.indexOf(player);
    cache['p:target'] = [targets[playerIndex]];

    if (previous?.['p:target'] && playerIndex >= 0) {
      const own = (key: string) => 100 * inertia * segments.reduce((sum, segment, k) => {
        const share = shares[k][playerIndex];
        return sum + segment.weight * share * (1 - share) * ((playerGroups[key]?.[k] ?? 0) - (previous[`p:${key}`]?.[k] ?? 0));
      }, 0);
      const drivers: Driver[] = [];
      for (const issue of issues) {
        drivers.push({ id: `prox:${issue}`, label: `${world.issues[issue].label}: wahrgenommener Kurs`, value: own(`prox:${issue}`) });
        drivers.push({ id: `comp:${issue}`, label: `${world.issues[issue].label}: Kompetenz & Themenlage`, value: own(`comp:${issue}`) });
      }
      drivers.push({ id: 'retro', label: 'Regierungsbilanz', value: own('retro') });
      drivers.push({ id: 'credit', label: 'Eigene Erfolge: was deine Gesetze bewirken', value: own('credit') });
      drivers.push({ id: 'belief', label: 'Was Menschen erlebt haben und deshalb wollen', value: own('belief') });
      drivers.push({ id: 'ruling', label: 'Abnutzung im Amt', value: own('ruling') });
      drivers.push({ id: 'media', label: 'Medienecho', value: own('media') });
      drivers.push({ id: 'mobil', label: 'Mobilisierung', value: own('mobil') });
      drivers.push({ id: 'norms', label: 'Normbrüche (Urteil der Wähler)', value: own('norms') });
      drivers.push({ id: 'promises', label: 'Gebrochene Wahlversprechen', value: own('promises') });
      drivers.push({
        id: 'competitors', label: 'Bewegung anderer Parteien',
        value: 100 * inertia * segments.reduce((sum, segment, k) => {
          const share = shares[k][playerIndex];
          const others = parties.reduce((total, party, index) => index === playerIndex ? total
            : total + shares[k][index] * (utilities[k][index] - (previous[`u:${party}`]?.[k] ?? utilities[k][index])), 0);
          return sum - segment.weight * share * others;
        }, 0),
      });
      drivers.push({ id: 'catch_up', label: 'Nachwirkung früherer Entwicklungen', value: inertia * (previous['p:target'][0] - pollsBefore[player]) });
      const after = get(`poll.${player}`);
      ctx.explain({ metric: `poll.${player}`, label: `${player}-Umfrage`, before: pollsBefore[player], after, target: targets[playerIndex], drivers: finishDrivers(drivers, after - pollsBefore[player]) });
    } else if (playerIndex >= 0) {
      const after = get(`poll.${player}`);
      ctx.explain({ metric: `poll.${player}`, label: `${player}-Umfrage`, before: pollsBefore[player], after, target: targets[playerIndex], drivers: startDrivers(after - pollsBefore[player]) });
    }
    ctx.setTermCache('opinion', cache);
  },
};

function observedInteractions(world: World, wingParty: Party, partner: Party | null, wingId: string) {
  const round = world.meta.round;
  const wing = world.actors[wingId];
  let partnerTerm = 0;
  if (partner) {
    for (const entry of world.actors[partner].memory) {
      if (entry.from !== wingParty) continue;
      partnerTerm += 0.15 * entry.size * memoryWeight(round - entry.round, model(world).memoryHalfLife) * (wing.observedReactions?.[entry.kind] ?? 0);
    }
  }
  let direct = 0;
  for (const entry of wing.memory) {
    direct += 0.15 * entry.size * memoryWeight(round - entry.round, model(world).memoryHalfLife) * (wing.reactions?.[entry.kind] ?? 0);
  }
  return { partnerTerm, direct };
}

const party: MechanicDefinition = {
  id: 'party', label: 'Partei und Flügel', phase: 90,
  reads: ['stance.*', 'poll.*', 'reference.*', 'calibration.*'], writes: ['wing.*', 'members.*'],
  assumptions: ['opinion_inertia'], capabilities: ['trace', 'termCache'],
  run(ctx) {
    const world = ctx.world;
    const player = world.meta.player;
    const partner = world.meta.partner;
    const inertia = Math.min(0.8, ctx.assumption('opinion_inertia') * model(ctx.world).wingInertiaFactor);
    const wings = wingsOf(world, player);
    if (!wings.length) return;
    const issues = issueIds(world);
    const previous = world.termCache.party;
    const cache: Record<string, number[]> = {};
    const totalWeight = wings.reduce((sum, wing) => sum + wing.weight, 0);
    const membersBefore = ctx.get(`members.${player}`);
    const drivers: Record<string, Driver> = {};
    const memberVote = world.institutions.spd_member_vote?.parameters.enabled ?? 0;
    let membersAfter = 0;
    wings.forEach(wing => {
      const salienceTotal = issues.reduce((sum, issue) => sum + wing.preferences.salience[issue], 0);
      const groups: Record<string, number> = {};
      let contrast = 0;
      for (const issue of issues) {
        const weight = wing.preferences.salience[issue] / salienceTotal;
        const ideal = wing.preferences.ideal[issue];
        const stance = ctx.get(`stance.${player}.${issue}`);
        groups[`pos:${issue}`] = model(ctx.world).wingPositionWeight * weight * ((ideal - ctx.get(`reference.stance.${player}.${issue}`)) ** 2 - (ideal - stance) ** 2);
        if (partner) contrast += weight * Math.abs(stance - ctx.get(`stance.${partner}.${issue}`));
      }
      groups.profile = partner ? model(ctx.world).wingProfileWeight * (wing.traits.profileAppetite ?? 0) * (contrast - ctx.get(`reference.contrast.${wing.id}`)) : 0;
      const interactions = observedInteractions(world, player, partner, wing.id);
      groups.partner = interactions.partnerTerm;
      groups.inclusion = interactions.direct + 0.3 * memberVote;
      const pollStart = ctx.get(`reference.poll.${player}`);
      groups.poll = model(ctx.world).wingPollWeight * (wing.traits.pollSensitivity ?? 0) * (ctx.get(`poll.${player}`) - pollStart) / pollStart;
      const z = ctx.get(`calibration.wing.${wing.id}`) + Object.values(groups).reduce((sum, value) => sum + value, 0);
      const prev = ctx.get(`wing.${wing.id}`);
      const next = prev + inertia * (100 * sigmoid(z) - prev);
      ctx.set(`wing.${wing.id}`, next);
      membersAfter += (wing.weight / totalWeight) * next;
      for (const [key, value] of Object.entries(groups)) cache[`${wing.id}:${key}`] = [value];
      cache[`${wing.id}:z`] = [z];
      if (previous?.[`${wing.id}:z`]) {
        const zPrev = previous[`${wing.id}:z`][0];
        const scale = (wing.weight / totalWeight) * inertia * 100 * sigmoidSlope((z + zPrev) / 2);
        const add = (id: string, label: string, value: number) => {
          drivers[id] ??= { id, label, value: 0 };
          drivers[id].value += value;
        };
        for (const issue of issues) add(`pos:${issue}`, `${world.issues[issue].label}: Kurs der Partei`, scale * (groups[`pos:${issue}`] - (previous[`${wing.id}:pos:${issue}`]?.[0] ?? 0)));
        add('profile', 'Eigenes Profil gegenüber dem Partner', scale * (groups.profile - (previous[`${wing.id}:profile`]?.[0] ?? 0)));
        add('partner', 'Umgang mit dem Koalitionspartner', scale * (groups.partner - (previous[`${wing.id}:partner`]?.[0] ?? 0)));
        add('inclusion', 'Einbindung der Flügel', scale * (groups.inclusion - (previous[`${wing.id}:inclusion`]?.[0] ?? 0)));
        add('poll', 'Umfragelage der Partei', scale * (groups.poll - (previous[`${wing.id}:poll`]?.[0] ?? 0)));
        add('catch_up', 'Nachwirkung früherer Entwicklungen', (wing.weight / totalWeight) * inertia * (100 * sigmoid(zPrev) - prev));
      }
    });
    ctx.set(`members.${player}`, membersAfter);
    ctx.setTermCache('party', cache);
    ctx.explain({ metric: `members.${player}`, label: 'Parteibasis', before: membersBefore, after: membersAfter, target: membersAfter, drivers: previous ? finishDrivers(Object.values(drivers), membersAfter - membersBefore) : startDrivers(membersAfter - membersBefore) });
  },
};

const LEGITIMACY = {
  player: { high: 0.4, medium: 0.7, low: 0.9 },
  partner: { high: 1.4, medium: 1.2, low: 1 },
} as const;

const coalition: MechanicDefinition = {
  id: 'coalition', label: 'Koalitionspartner und Stabilität', phase: 100,
  reads: ['policy.*', 'stance.*', 'poll.*', 'members.*', 'reference.*', 'calibration.*', 'macro.*', 'budget.*', 'seats.*'],
  writes: ['satisfaction.*', 'trust.*', 'coalition.stability'],
  assumptions: ['opinion_inertia'], capabilities: ['trace', 'termCache', 'meta', 'log', 'memory'],
  run(ctx) {
    const world = ctx.world;
    const player = world.meta.player;
    // The player's coalition, or in opposition the government's: its junior partner judges the chancellor's party (vision 4.2).
    const pair = coalitionPair(world);
    if (!pair || world.variables[`satisfaction.${pair.partner}`] === undefined || world.variables['coalition.stability'] === undefined) return;
    const { partner, counterpart } = pair;
    const own = counterpart === player;
    const actor = world.actors[partner];
    if (!actor) return;
    const issues = issueIds(world);
    const previous = world.termCache.coalition;
    const inertia = Math.min(0.8, ctx.assumption('opinion_inertia') * model(ctx.world).partnerInertiaFactor);
    const stabilityInertia = Math.min(0.8, ctx.assumption('opinion_inertia') * model(ctx.world).stabilityInertiaFactor);
    const salienceTotal = issues.reduce((sum, issue) => sum + actor.preferences.salience[issue], 0);
    const groups: Record<string, number> = {};
    let contrast = 0;
    for (const issue of issues) {
      const weight = actor.preferences.salience[issue] / salienceTotal;
      const ideal = actor.preferences.ideal[issue];
      // The course since this coalition took office (the scenario's start in older saves).
      const base = world.variables[`reference.course.${issue}`] !== undefined ? ctx.get(`reference.course.${issue}`) : ctx.get(`reference.policy.${issue}`);
      let gain = weight * ((ideal - base) ** 2 - (ideal - ctx.get(`policy.${issue}`)) ** 2);
      if (gain < 0) {
        const priority = world.meta.agreement[world.issues[issue].cluster];
        const legitimacy = !priority ? 1 : priority.owningParty === partner ? LEGITIMACY.partner[priority.level] : LEGITIMACY.player[priority.level];
        gain *= (actor.traits.lossAversion ?? 1) * legitimacy;
      }
      groups[`pol:${issue}`] = model(ctx.world).partnerPolicyWeight * gain;
      contrast += weight * Math.abs(ctx.get(`stance.${counterpart}.${issue}`) - ideal);
    }
    // A crossed line rankles as firmly as the party holds it now (softer after a crisis or under a budget gap).
    const crossed = (actor.redLines ?? []).filter(line => beyondRedLine(line, redLineValue(world, line, id => ctx.get(id))));
    // The Game Master's judgement of the line on the law that crossed it, if it judged one, holds here too.
    groups.redlines = -(actor.traits.redLinePenalty ?? 1) * crossed.reduce((sum, line) => sum + redLineFirmness(world, line, id => ctx.get(id), consentedCrossing(world, partner, line),
      judgementFor(crossingLaw(world, line)?.judgements, partner, line.label)).value, 0);
    // Between two parties the player does not lead, the grudges run both ways: what the chancellor's party holds against its partner counts too.
    const memory = coalitionMemory(world, partner, counterpart, own);
    groups.memory = memory;
    // An outside option: parties outside the government that court the partner (saturating, December 2026).
    groups.courted = courtingPull(world, partner, counterpart);
    const pollStart = ctx.get(`reference.poll.${partner}`);
    groups.poll = (actor.traits.pollSensitivity ?? 0) * (ctx.get(`poll.${partner}`) - pollStart) / pollStart;
    groups.rivalry = -(actor.traits.rivalryAversion ?? 0) * (contrast - ctx.get('reference.contrast.partner'));
    const z = ctx.get('calibration.partner') + Object.values(groups).reduce((sum, value) => sum + value, 0);
    const satisfactionBefore = ctx.get(`satisfaction.${partner}`);
    const satisfaction = satisfactionBefore + inertia * (100 * sigmoid(z) - satisfactionBefore);
    ctx.set(`satisfaction.${partner}`, satisfaction);
    ctx.set(`trust.${partner}`, 50 + 50 * Math.tanh(memory * 1.5));

    // The members count for the player's own coalition; the other parties' members are not modelled (neutral).
    const members = own ? ctx.get(`members.${player}`) : 50;
    const zStability = ctx.get('calibration.stability')
      + model(ctx.world).stabilityPartnerWeight * (satisfaction - 50) / 50
      + model(ctx.world).stabilityMembersWeight * (members - 50) / 50;
    const stabilityBefore = ctx.get('coalition.stability');
    const stability = stabilityBefore + stabilityInertia * (100 * sigmoid(zStability) - stabilityBefore);
    ctx.set('coalition.stability', stability);

    const cache: Record<string, number[]> = { z: [z], zs: [zStability], members: [members] };
    for (const [key, value] of Object.entries(groups)) cache[key] = [value];
    ctx.setTermCache('coalition', cache);

    if (previous?.z) {
      // Chain: partner groups → satisfaction → stability; members → stability.
      const satisfactionScale = inertia * 100 * sigmoidSlope((z + previous.z[0]) / 2);
      const stabilitySlope = stabilityInertia * 100 * sigmoidSlope((zStability + previous.zs[0]) / 2);
      const perSatisfaction = stabilitySlope * model(ctx.world).stabilityPartnerWeight / 50;
      const drivers: Driver[] = [];
      for (const issue of issues) {
        drivers.push({ id: `pol:${issue}`, label: `${world.issues[issue].label}: Kurs aus Sicht des Partners`, value: perSatisfaction * satisfactionScale * (groups[`pol:${issue}`] - (previous[`pol:${issue}`]?.[0] ?? 0)) });
      }
      for (const [key, label] of [['redlines', 'Rote Linien des Partners'], ['memory', 'Umgang miteinander'], ['courted', 'Angebote der Opposition'], ['poll', 'Umfragelage des Partners'], ['rivalry', own ? 'Eigene Profilierung gegen den Partner' : 'Profilierung der Kanzlerpartei gegen den Partner']] as const) {
        drivers.push({ id: key, label, value: perSatisfaction * satisfactionScale * (groups[key] - (previous[key]?.[0] ?? 0)) });
      }
      drivers.push({ id: 'partner_catch_up', label: 'Nachwirkung beim Partner', value: perSatisfaction * inertia * (100 * sigmoid(previous.z[0]) - satisfactionBefore) });
      if (own) drivers.push({ id: 'members', label: 'Rückhalt in der eigenen Partei', value: stabilitySlope * model(ctx.world).stabilityMembersWeight / 50 * (members - previous.members[0]) });
      drivers.push({ id: 'catch_up', label: 'Nachwirkung früherer Entwicklungen', value: stabilityInertia * (100 * sigmoid(previous.zs[0]) - stabilityBefore) });
      ctx.explain({ metric: 'coalition.stability', label: 'Koalitionsstabilität', before: stabilityBefore, after: stability, target: 100 * sigmoid(zStability), drivers: finishDrivers(drivers, stability - stabilityBefore) });
    } else {
      ctx.explain({ metric: 'coalition.stability', label: 'Koalitionsstabilität', before: stabilityBefore, after: stability, target: 100 * sigmoid(zStability), drivers: startDrivers(stability - stabilityBefore) });
    }

    // A government the player does not belong to manages itself: when the partner grows unhappy, the chancellor's party
    // comes towards it in the coalition committee — the same act a player has (interact: concession), never a number.
    const p = model(ctx.world).parties;
    // After an election the outgoing government only stays in office until the new one is formed (Art. 69 Abs. 3 GG):
    // nobody bargains in its coalition committee or leaves it, and no early election follows the new government.
    const caretaker = !!world.meta.formationPending;
    // The partner's line: lower while the early election its exit would cause costs it seats by today's polls (G13).
    const line = exitLine(world, partner);
    if (!own && !caretaker && satisfaction < p.conciliateBelow && stability >= line.value) {
      const senior = world.actors[counterpart];
      const last = actor.memory.filter(entry => entry.from === counterpart && entry.kind === 'concession').reduce((latest, entry) => Math.max(latest, entry.round), -Infinity);
      if (senior && world.meta.round - last >= p.conciliateCooldown) {
        const id = `conciliate:${counterpart}:${world.meta.round}`;
        // A deeper crisis brings a bigger package (a night in the coalition committee).
        const size = satisfaction < p.conciliateBelow - 10 ? 2 : 1;
        ctx.remember(partner, { id, round: world.meta.round, from: counterpart, kind: 'concession', size, note: `Koalitionsausschuss: ${subjectName(senior.displayName)} ${verbFor(senior.displayName, 'kommt', 'kommen')} ${withArticle(actor.displayName, 'dative')} entgegen` });
        ctx.appendLog({
          id, round: world.meta.round, kind: 'decision', actor: counterpart,
          title: `Koalitionsausschuss: ${subjectName(senior.displayName)} ${verbFor(senior.displayName, 'kommt', 'kommen')} ${withArticle(actor.displayName, 'dative')} entgegen`,
          description: `Die Unzufriedenheit ${withArticle(actor.displayName, 'genitive')} wächst ${numbers(`${Math.round(satisfaction)} von 100`)}. Die Kanzlerpartei sucht den Ausgleich, um die Koalition zu halten.`,
          tone: 'negative',
        });
      }
    }

    // Between two other parties, nobody leaves in the last months of the term: the regular election comes anyway.
    const regular = world.meta.electionRound;
    const waits = !own && regular !== undefined && regular - world.meta.round <= p.exitHorizon;
    if (stability < line.value && !waits && !caretaker) {
      // The government loses its majority: the vote of confidence fails and the Bundestag is dissolved (Art. 68 GG).
      const early = world.meta.round + EARLY_ELECTION_MONTHS;
      ctx.endCoalition(partner, early);
      const seniorName = world.actors[counterpart]?.displayName ?? counterpart;
      // It leaves although the election costs it seats: say so, it is why it held on so long.
      const stake = seatsAtStake(line);
      const fear = stake > 0 ? ` Selbst die Neuwahl schreckt ${withArticle(actor.displayName, 'accusative')} nicht mehr, obwohl ${partyPronoun(actor.displayName)} nach heutigen Umfragen ${stake} ${stake === 1 ? 'Sitz' : 'Sitze'} verlöre.` : '';
      ctx.appendLog({
        id: `decision:exit:${world.meta.round}`, round: world.meta.round, kind: 'decision', actor: partner,
        title: own ? `${actor.displayName} beendet die Koalition` : `${actor.displayName} ${verbFor(actor.displayName, 'verlässt', 'verlassen')} die Regierung`,
        description: own
          ? `Die Koalitionsstabilität ist unter die Schwelle gefallen, bei der der Partner das Bündnis verlässt.${fear} ${subjectName(seniorName)} ${verbFor(seniorName, 'regiert', 'regieren')} bis zur vorgezogenen Neuwahl allein ohne Mehrheit; gewählt wird im ${monthLabel(world, world.meta.electionRound ?? early)}.`
          : `Die Koalition ist zerbrochen: Die Stabilität fiel unter die Schwelle, bei der ${withArticle(actor.displayName, 'nominative')} das Bündnis ${verbFor(actor.displayName, 'verlässt', 'verlassen')}.${fear} ${subjectName(seniorName)} ${verbFor(seniorName, 'regiert', 'regieren')} ohne Mehrheit weiter; die Vertrauensfrage scheitert, gewählt wird im ${monthLabel(world, world.meta.electionRound ?? early)}.`,
        ...(own ? {} : { tone: 'positive' as const }),
      });
    }
  },
};

/** What a group's members and fund make of its campaign, where that differs from the start of the game (L10, T1). */
function campaignMeans({ members = 1, funded = 1 }: CampaignStance): string {
  const size = members >= 1.05 ? ' Hinter der Kampagne stehen mehr Mitglieder als zu Beginn.' : members <= 0.95 ? ' Hinter der Kampagne stehen weniger Mitglieder als zu Beginn.' : '';
  return `${size}${funded < 1 ? ` Die Kampagnenkasse deckt nur noch ${deNumber(funded * 100, 0)} % einer vollen Kampagne.` : ''}`;
}

/**
 * Proposals move through their procedures. When a stage is due, its deciding
 * actors vote (legislation.ts) and the procedure's rule decides; a proposal
 * that passes every stage is enacted, one that fails a stage is dead. The
 * outcome enters the log as the decision of the bodies involved.
 */
/**
 * Interest groups react to bills while they are pending (vision L2: lobby
 * campaigns emerge from the actors): a group whose channels a bill moves
 * enough campaigns for or against it, in public and towards its allies.
 */
const lobbying: MechanicDefinition = {
  id: 'lobbying', label: 'Verbände', phase: 7,
  // The groups' members and funds are read through `campaignPower`; the `organisations` mechanic books what the campaigns cost.
  reads: ['policy.*', 'macro.gdp', 'organisation.*', 'industry.*', 'geo.chinaSurge'], writes: [], assumptions: ['wealth_tax_yield', 'china_shock', 'membership_power', GROWN_ASSUMPTIONS],
  capabilities: ['proposals', 'narratives', 'log'],
  run(ctx) {
    const world = ctx.world;
    const groups = actorsOfKind(world, 'interest_group');
    const pending = (world.proposals ?? []).filter(proposal => proposal.status === 'pending' && !isCourtCase(world, proposal));
    if (!groups.length || !pending.length || !world.fiscal) return;
    const round = world.meta.round;
    const outlets = actorsOfKind(world, 'media_outlet');
    let changed = false;
    const narratives = [...world.narratives];
    // What each group has spent this month so far: its bills share one campaign fund (L10, T1).
    const committed: Record<string, number> = {};
    const proposals = (world.proposals ?? []).map(proposal => {
      if (!pending.includes(proposal)) return proposal;
      const impact = changeImpact(world, proposal.changes);
      const campaigns = [...(proposal.campaigns ?? [])];
      const issue = Object.entries(impact.course).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]?.[0] ?? null;
      for (const entry of campaignStances(world, impact.parameters, id => ctx.assumption(id), proposal.author, committed)) {
        const { stance, stake, strength } = entry;
        const group = world.actors[entry.group];
        if (campaigns.some(campaign => campaign.actor === group.id)) continue;
        campaigns.push(campaignRecord(entry, round));
        committed[group.id] = (committed[group.id] ?? 0) + (entry.cost ?? 0);
        const id = `campaign:${proposal.id}:${group.id}`;
        // Civil society takes to the streets against the author (L7): a story about it in the accountability frame.
        if (group.interests?.[RULES_OF_COMPETITION]) {
          const author = world.actors[proposal.author]?.displayName ?? proposal.author;
          ctx.appendLog({
            id, round, kind: 'decision', actor: group.id,
            title: `${group.displayName}: Proteste gegen „${proposal.title}“`,
            description: `${group.identity} Sie werfen ${author} vor, die Regeln des Wettbewerbs zu den eigenen Gunsten zu ändern (Vorteil ${stake.toLocaleString('de-DE', { maximumFractionDigits: 1 })} Punkte), und werben bei ${Object.entries(group.affinity ?? {}).filter(([, tie]) => (tie ?? 0) >= 0.5).map(([party]) => world.actors[party]?.displayName ?? party).join(', ') || 'den Parteien'} um ein Nein.`,
            tone: 'neutral',
          });
          const story = ruleChangeStory(world, proposal.author, proposal.title, round, id);
          narratives.push({ ...story, title: `Proteste gegen „${proposal.title}“: ${group.displayName} gehen auf die Straße`, intensity: model(ctx.world).lobby.intensity + model(ctx.world).lobby.intensityPerStrength * strength });
          changed = true;
          continue;
        }
        ctx.appendLog({
          id, round, kind: 'decision', actor: group.id,
          title: `${group.displayName}: Kampagne ${stance === 'for' ? 'für' : 'gegen'} „${proposal.title}“`,
          description: `${group.identity} Sie werben bei ${Object.entries(group.affinity ?? {}).filter(([, tie]) => (tie ?? 0) >= 0.5).map(([party]) => world.actors[party]?.displayName ?? party).join(', ') || 'den Parteien'} um Unterstützung.${entry.about === 'control' ? ' Es geht ihnen darum, wem die Wohnungen gehören und wer dort mitredet.' : ''}${campaignMeans(entry)}`,
          tone: 'neutral',
        });
        // The course the bill would set on its main issue is what the campaign argues about. A bill of a governing party
        // is the government's story; a motion from the opposition is its author's (second audit: unions campaigning for
        // the Linke's wealth tax read as good press for the coalition that opposed it).
        // The papers read the bill's direction as well as where it would end (G55).
        const from = issue ? ctx.get(`policy.${issue}`) : null;
        const position = from !== null ? clamp(from + (impact.course[issue!] ?? 0)) : null;
        const subject = (world.meta.governingParties as string[]).includes(proposal.author) ? 'government' : proposal.author;
        const base = { issue, stance: position, from, frame: stance === 'for' ? 'mobilisation' as const : 'conflict' as const, subject };
        narratives.push({
          id, round, title: `${group.displayName} ${stance === 'for' ? 'für' : 'gegen'} „${proposal.title}“`, channel: 'press',
          intensity: model(ctx.world).lobby.intensity + model(ctx.world).lobby.intensityPerStrength * strength, sourceLogId: id, ...base,
          tones: Object.fromEntries(outlets.map(outlet => [outlet.id, coverageTone(world, outlet, base)])),
        });
        changed = true;
      }
      return campaigns.length !== (proposal.campaigns ?? []).length ? { ...proposal, campaigns } : proposal;
    });
    if (changed) {
      ctx.setProposals(proposals);
      ctx.setNarratives(narratives);
    }
  },
};

/** Decides a proposal's due stage: records the votes, then fails it, enacts it or moves it to the next stage. */
function decideDueStage(ctx: Parameters<MechanicDefinition['run']>[0], world: World, original: Proposal, stage: ProcedureStage, stages: ProcedureStage[], round: number): Proposal {
    const record = decideStage(world, original, ctx.get, { onTheDay: true });
    if (!record.passed) {
      // What the deciders weighed stays with the defeat, for a later attempt (L10, T4).
      const weighed = weighAt(world, original, stage.kind, ctx.get, { onTheDay: true });
      if (weighed) record.weighed = weighed;
    }
    const proposal: Proposal = { ...original, record: [...original.record, record] };
    // What the SPD's vote leaves with the partner and the wings (M3, third slice).
    voteConsequences(ctx, world, original, record);
    if (stage.kind === 'court') {
      // The court's judgement: a voided law returns to its former state; either way the ruling is news.
      proposal.status = record.passed ? 'enacted' : 'failed';
      const subject = world.institutions[proposal.changes[0]?.institution]?.label ?? proposal.title;
      const facts = record.passed ? ctx.enact(proposal.changes, proposal.sourceLogId) : [];
      const id = `ruling:${round}:${world.log.length}`;
      ctx.appendLog({
        id, round, kind: 'decision', actor: 'bverfg',
        title: `Bundesverfassungsgericht: ${subject} ${record.passed ? 'verfassungswidrig' : 'verfassungsgemäß'}`,
        description: `${record.note}${facts.length ? ` ${facts.join('; ')}` : ''}`,
        tone: record.passed ? 'negative' : 'neutral',
      });
      if (record.passed) {
        const outlets = Object.values(world.actors).filter(actor => actor.kind === 'media_outlet');
        ctx.setNarratives([...world.narratives, {
          id, round, title: `Karlsruhe kippt: ${subject}`, issue: world.institutions[proposal.changes[0]?.institution]?.issue ?? null, subject: 'government',
          frame: 'accountability', stance: null, channel: 'press', intensity: 0.35, tones: Object.fromEntries(outlets.map(outlet => [outlet.id, -0.4])), sourceLogId: id,
        }]);
      }
      return proposal;
    }
    // The Bundesrat refused its consent to a government bill: the mediation committee looks for a compromise, once (Art. 77 Abs. 2 GG).
    // (Not the player's own bills: accepting a weaker version is the player's decision; G9.)
    if (!record.passed && stage.kind === 'bundesrat' && stage.rule === 'consent' && !original.mediated && original.author !== world.meta.player
      && (world.meta.governingParties as string[]).includes(original.author)) {
      const compromise = mediationCompromise(world, original, ctx.get);
      if (compromise) {
        const title = original.title.endsWith('(Vermittlungsausschuss)') ? original.title : `${original.title} (Vermittlungsausschuss)`;
        ctx.appendLog({
          id: `mediation:${round}:${world.log.length}`, round, kind: 'decision', actor: original.author,
          title: `Vermittlungsausschuss: Kompromiss zu „${original.title}“`,
          description: compromise.price
            ? `${record.note} Der Ausschuss schnürt ein Paket mit dem Preis ${withArticle(world.actors[compromise.price]?.displayName ?? compromise.price, 'genitive')}${compromise.scale < 1 ? `, den Entwurf auf ${Math.round(compromise.scale * 100)} % abgeschwächt` : ''}; der Bundestag bestätigt es, der Bundesrat stimmt erneut ab – die Parteien legen ihre Linie neu fest.`
            : `${record.note} Der Ausschuss schlägt eine auf ${Math.round(compromise.scale * 100)} % abgeschwächte Fassung vor; der Bundestag bestätigt sie, der Bundesrat stimmt erneut ab – die Parteien legen ihre Linie neu fest.`,
          tone: 'neutral',
        });
        return { ...proposal, title, changes: compromise.changes, lines: undefined, prices: undefined, mediated: { round, scale: compromise.scale, ...(compromise.price ? { price: compromise.price } : {}) }, stageStartedRound: round };
      }
      record.note = `${record.note} Der Vermittlungsausschuss findet keinen Kompromiss.`;
    }
    if (!record.passed) {
      proposal.status = 'failed';
      // A governing party's proposal blocked by its partner is an open dispute the partner remembers.
      const blocker = record.kind === 'coalition' ? Object.entries(record.votes?.byActor ?? {}).find(([, vote]) => vote.vote !== 'yes')?.[0] : undefined;
      if (blocker && blocker !== proposal.author && world.actors[blocker]) {
        ctx.remember(blocker, { id: `dispute:${proposal.id}`, round, from: proposal.author, kind: 'unilateral', size: 1, note: `Streit um „${proposal.title}“` });
      }
      const logId = `decision:${round}:${world.log.length}`;
      // A governing party's bill that fails is its author's defeat in the press (December 22, 2026).
      const defeat = defeatStory(ctx.world, proposal, stage, changeImpact(world, proposal.changes), round, logId);
      ctx.appendLog({
        id: logId, round, kind: 'decision', actor: proposal.author,
        title: `Gescheitert (${stage.label}): ${proposal.title}`, description: record.note,
        tone: proposal.author === world.meta.player ? 'negative' : 'neutral',
      });
      if (defeat) ctx.setNarratives([...ctx.world.narratives, defeat]);
    } else if (proposal.stage + 1 >= stages.length) {
      proposal.status = 'enacted';
      // A change of the rules of competition in the author's own favour is news (L7).
      const impact = changeImpact(world, proposal.changes);
      const favoured = touchesPower(world, impact) && powerStake(world, proposal.author, impact, proposal.author, ctx.get).own > 0;
      const logId = `decision:${round}:${world.log.length}`;
      // The law's passage is its author's success in the press, judged by each outlet's line (December 22, 2026); the course
      // it starts from is today's, before the law takes effect.
      const law = lawStory(ctx.world, proposal, impact, round, logId);
      const facts = ctx.enact(proposal.changes, proposal.sourceLogId);
      if (favoured) ctx.setNarratives([...ctx.world.narratives, ruleChangeStory(world, proposal.author, proposal.title, round, `rules:${proposal.id}`)]);
      ctx.appendLog({
        id: logId, round, kind: 'decision', actor: proposal.author,
        title: `Beschlossen: ${proposal.title}`, description: `${record.note} ${facts.join('; ')}`,
        tone: proposal.agreedBy.includes(world.meta.player) ? 'positive' : 'neutral',
      });
      if (law) ctx.setNarratives([...ctx.world.narratives, law]);
    } else {
      proposal.stage += 1;
      // A suspensive veto: the next stage waits the months the body's rule sets.
      proposal.stageStartedRound = round + (record.delay ?? 0);
      if (record.delay) {
        ctx.appendLog({
          id: `delay:${round}:${world.log.length}`, round, kind: 'decision', actor: stage.body ?? proposal.author,
          title: `${stage.label}: Einspruch gegen „${proposal.title}“`, description: record.note,
          tone: proposal.author === world.meta.player ? 'negative' : 'neutral',
        });
      }
    }
    return proposal;
}

const legislation: MechanicDefinition = {
  id: 'legislation', label: 'Gesetzgebung', phase: 8,
  reads: ['policy.*', 'seats.*', 'satisfaction.*', 'wing.*', 'macro.*', 'budget.*', 'line.*', 'calibration.*', 'problem.*', 'reference.*', 'poll.*', 'court.partisan.*', 'laender.stress', 'eu.excessiveDeficit', 'housing.*', 'organisation.*'], writes: [], assumptions: ['membership_power', 'tenant_say', 'workplace_say', GROWN_ASSUMPTIONS],
  capabilities: ['proposals', 'institutions', 'log', 'memory', 'narratives'],
  run(ctx) {
    const world = ctx.world;
    // Laws that break a review rule reach the court through an applicant or a referring court.
    const cases = newCourtCases(world, ctx.get);
    if (cases.length) {
      ctx.setProposals([...(world.proposals ?? []), ...cases]);
      for (const filed of cases) {
        const procedure = world.procedures?.[filed.procedure];
        ctx.appendLog({
          id: `case:${world.meta.round}:${world.log.length}`, round: world.meta.round, kind: 'decision', actor: filed.author,
          title: `Karlsruhe prüft: ${world.institutions[filed.changes[0]?.institution]?.label ?? filed.title}`,
          description: `${procedure?.label ?? 'Normenkontrolle'}${filed.author !== 'bverfg' ? ` auf Antrag von ${world.actors[filed.author]?.displayName ?? filed.author}` : ''} (${procedure?.legalBasis ?? ''}).`,
          tone: 'neutral',
        });
      }
    }
    if (!world.proposals?.some(proposal => proposal.status === 'pending')) return;
    const round = world.meta.round;
    const updated: Proposal[] = [];
    for (const original of world.proposals) {
      const stages = world.procedures?.[original.procedure]?.stages ?? [];
      let proposal: Proposal = original;
      // A stage of 0 months follows in the same month (expedited procedures), so a proposal can pass several stages at once.
      for (let stage = stages[proposal.stage]; proposal.status === 'pending' && stage && round - proposal.stageStartedRound >= stage.months; stage = stages[proposal.stage]) {
        proposal = decideDueStage(ctx, world, proposal, stage, stages, round);
        if (proposal.status !== 'pending' || stages[proposal.stage]?.months !== 0) break;
      }
      updated.push(proposal);
    }
    ctx.setProposals(updated);
  },
};

/** The mechanics a month runs: the core in phase order, with the world's generated mechanics before the problems they feed. */
export function mechanicsOf(world: World): MechanicDefinition[] {
  const generated = generatedMechanics(world);
  if (!generated.length) return CORE_MECHANICS;
  const at = CORE_MECHANICS.findIndex(mechanic => mechanic.id === 'problems');
  return [...CORE_MECHANICS.slice(0, at), ...generated, ...CORE_MECHANICS.slice(at)];
}

export const CORE_MECHANICS: MechanicDefinition[] = [
  clock, personsMechanic, partiesMechanic, lobbying, legislation, normsMechanic, promisesMechanic, implementation, housingMechanic, shocks, geopoliticsMechanic, abroadMechanic, attackMechanic, industryMechanic, trade, economy, monetaryPolicy, pensionsMechanic, healthMechanic, publicFinances, freightMechanic, subnational, euFiscalMechanic, problems, emissionsMechanic, policy, agendaMechanic, broadcastingMechanic, media, profiles, stances, competence, distribution, alliancesMechanic, experienceMechanic, organisationsMechanic, opinion, votersMechanic, electionMechanic, party, coalition, personnel, courtMechanic, laenderMechanic, memberElections, internationalMechanic,
].sort((a, b) => a.phase - b.phase);
