/**
 * The grand bargain (Tauschgeschäft; vision pillar 4 and Section 5, idea mode
 * in Section 10; owner, October 14: "Union gets an SPD red line … for a wealth
 * tax" — the player must be able to explore every path).
 *
 * When an idea fails, the engine works out what it would take: which decider
 * blocks it at the first stage it fails, what that decider wants in return —
 * from its own preferences, over the whole vocabulary of rules in force, never
 * an authored wish list (vision 11.2, shortcut 4) — and what each price would
 * cost the player's party (its wings, its red lines, a party conference). It
 * then judges every package with the same procedure as any bill: the partner
 * in the coalition committee, the parties in the Bundestag, the Länder in the
 * Bundesrat. The result is a menu of packages, cheapest for the SPD first, each
 * an ordinary draft for the bill workshop: nothing here writes game state.
 *
 * The search is bounded and deterministic: the idea as drafted and met halfway,
 * up to three prices, a few branches per step; ties break by stable keys.
 */

import { withArticle } from './world/party-names';
import type { Party } from '../types/enums';
import type { Actor, ActorId, Institution, Proposal, RedLineJudgement, StageRecord, World, WorldChange } from '../types/world';
import { billTitle, capacity, draftCost, parameterStep, type BillDraft } from './bills';
import {
  atStage, changeImpact, coalitionChance, conferenceScore, draftProposal, fiscalJudgement, judgeMargin, landsInterest, lineCrossings, oppositionAssessment, policyGain,
  previewActs, previewEveryStage, procedureFor, procedureParts, pressure, refusesCooperation, scaleChanges, withProcedure, type ChangeImpact, type LineCrossing, type ProcedurePreview,
} from './world/legislation';
import { describeBill, describeBillWords, partyGenitive } from './world/parties';
import { actorsOfKind, wingsOf, type Getter } from './world/model';
import { directGetter } from './world/fiscal';
import { talkTargets, talkValue, type TalkTarget } from './world/people';
import { model } from './world/settings';

/** Procedures a price may need: ordinary laws and the government's regulations (a constitutional change only if the package needs one anyway). */
const ASK_PROCEDURES = new Set(['federal_law', 'consent_law', 'executive']);
/** Set by the budget cycle, automatically or by an emergency, never as a price. */
const EXCLUDED = new Set(['budget_law', 'emergency_borrowing']);
/** How far a price may move a rule: a tenth, a quarter, half, three quarters or all of its range, up to the model value `bargains.maxShare`. */
const SHARES = [0.1, 0.25, 0.5, 0.75, 1];
const BLOCKERS_PER_STEP = 2;
const MIN_GAIN = 0.02;

type SetChange = Extract<WorldChange, { kind: 'set_parameter' }>;

export interface BargainAsk {
  /** The party whose vote the price buys, and where it is needed. */
  party: ActorId;
  at: 'coalition' | 'bundestag' | 'bundesrat';
  change: SetChange;
  /** "Migrationspolitik: Restriktivität 0,5 → 0,63 Index 0–1" */
  label: string;
  /** What it gains that party, given the rest of the package (decision units). */
  gain: number;
}

export interface BargainCost {
  /** The package's policy gain for the player's party (its wings by weight) minus the idea's alone: what the prices cost. */
  price: number;
  /** Each wing's gain from the whole package. */
  wings: { id: ActorId; name: string; gain: number }[];
  /** The party's red lines the package crosses. */
  lines: { label: string; reason: string }[];
  /** Share of delegates who would follow the leadership at a party conference today (wings by weight, with their mood). */
  conference: number;
  /** What the package does to the budget (€ bn a year): borrowing that counts against the debt brake, borrowing it exempts, revenue of the Länder. */
  budget: { counted: number; exempt: number; laenderRevenue: number } | null;
  /** One number to rank by: the price, what crossing red lines costs and the party's fiscal judgement (lower is cheaper). */
  rank: number;
}

export interface Bargain {
  key: string;
  asks: BargainAsk[];
  /** 1: the idea as drafted; 0.5: met halfway. */
  scale: number;
  /** The package as a draft for the bill workshop. */
  draft: BillDraft;
  title: string;
  /** How the package would fare if every stage were decided today. */
  preview: ProcedurePreview;
  /** Whether it passes with a cushion at every stage (else, if it passes today, only just). */
  secure: boolean;
  cost: BargainCost;
  /** What it would bind of the government's capacity, and whether that is free now. */
  bind: number;
  fits: boolean;
}

export interface BargainSearch {
  /** The idea alone, today. */
  alone: ProcedurePreview | null;
  /** Whether the idea alone passes with room to spare (then no bargain is needed); it may pass today only just. */
  secure: boolean;
  /** Packages that would pass today, cheapest for the player's party first. */
  bargains: Bargain[];
  /** If none passes: the packages that get furthest, with where they stop. */
  partial: Bargain[];
  /** How many packages the search judged. */
  judged: number;
}

interface Node {
  asks: BargainAsk[];
  scale: number;
  changes: WorldChange[];
  proposal: Proposal;
  scope: World;
  /** Every stage decided today, also those after the first that fails. */
  records: StageRecord[];
  /** Passes with a cushion at every stage (what the search offers). */
  passes: boolean;
  /** Passes today, if only just. */
  today: boolean;
  /** Index of the first stage it fails at (Infinity if it passes). */
  reach: number;
  /** How far from passing, over all stages: per failing stage 1 plus the share of votes missing there. */
  distance: number;
  /** The blockers' margins (≤ 0 each), summed: closer to 0 is closer to a yes. */
  closeness: number;
  /** Whose votes are missing: at the first failing stage the weightiest two, at each later one the weightiest. */
  blockers: Blocker[];
  /** Stages that pass today but without the cushion a deal needs to hold until the vote ("knapp"). */
  tight: number[];
  cost: BargainCost;
}

/** Every stage decided today, each as if the earlier passed (see `previewEveryStage`). */
const allStages = (world: World, proposal: Proposal, get: Getter): StageRecord[] => previewEveryStage(world, proposal, get);

/**
 * The votes the search measures against. At the Bundestag's simple majority it is the votes over the no side (no + 1),
 * the measure the cushions were calibrated with (October 14); `votes.required` names half of the votes cast plus one
 * since December 22, the same pass or fail.
 */
const target = (record: StageRecord, rule: string | undefined): number =>
  record.kind === 'bundestag' && rule === 'majority_cast' && record.votes ? record.votes.no + 1 : record.votes?.required ?? 0;

const shortfall = (record: StageRecord, rule: string | undefined): number => {
  const needed = target(record, rule);
  return record.passed ? 0 : 1 + (record.votes && needed > 0 ? Math.max(0, Math.min(1, (needed - record.votes.yes) / needed)) : 1);
};

const keyOf = (scale: number, asks: BargainAsk[]): string =>
  [`x${scale}`, ...asks.map(ask => `${ask.change.institution}.${ask.change.parameter}=${ask.change.value}`).sort()].join('|');

/** The values a party might ask for on a rule: steps of its range either way (on the workshop's grid), or a switch flipped. */
function askValues(institution: Institution, parameter: string, maxShare: number): number[] {
  const definition = institution.parameterDefinitions[parameter];
  const current = institution.parameters[parameter];
  if (definition.unit === '0/1') return [current >= 0.5 ? 0 : 1];
  if (definition.unit === 'Jahr') return [];
  const step = parameterStep(definition);
  const range = definition.max - definition.min;
  const values = SHARES.filter(share => share <= maxShare + 1e-9).flatMap(share => [current - share * range, current + share * range])
    .map(value => Math.min(definition.max, Math.max(definition.min, Math.round(value / step) * step)))
    .map(value => Math.round(value * 1e6) / 1e6);
  return [...new Set(values)].filter(value => Math.abs(value - current) > 1e-9);
}

/** The policy gain of the player's party: its wings by weight, or the party itself. */
function partyGain(world: World, impact: ChangeImpact): number {
  const weight = model(world).legislation.policyWeight;
  const player = world.actors[world.meta.player];
  const wings = wingsOf(world, world.meta.player as Party);
  if (!wings.length) return player ? weight * policyGain(world, player, impact) : 0;
  const total = wings.reduce((sum, wing) => sum + wing.weight, 0) || 1;
  return wings.reduce((sum, wing) => sum + wing.weight * weight * policyGain(world, wing, impact), 0) / total;
}

/** The policy price and red lines of a package for the player's party (cheap: the search ranks every candidate price with it). */
function policyPrice(world: World, ideaGain: number, impact: ChangeImpact): { price: number; lines: LineCrossing[]; rank: number } {
  const player = world.actors[world.meta.player];
  const lines = player ? lineCrossings(world, player, impact) : [];
  const price = partyGain(world, impact) - ideaGain;
  return { price, lines, rank: -price + lines.reduce((sum, line) => sum + line.cost, 0) };
}

/** What a package costs the player's party, measured against the idea alone: policy, red lines, the budget, a party conference. */
export function bargainCost(world: World, idea: WorldChange[], changes: WorldChange[]): BargainCost {
  const weight = model(world).legislation.policyWeight;
  const impact = changeImpact(world, changes);
  const ideaImpact = changeImpact(world, idea);
  const player = world.actors[world.meta.player];
  const wings = wingsOf(world, world.meta.player as Party);
  const { price, lines, rank } = policyPrice(world, partyGain(world, ideaImpact), impact);
  const total = wings.reduce((sum, wing) => sum + wing.weight, 0);
  const following = wings.filter(wing => conferenceScore(world, wing.id, impact) >= 0).reduce((sum, wing) => sum + wing.weight, 0);
  // The party judges the budget as it judges any bill (its fiscal discipline): a price that must be borrowed for costs more.
  const fiscal = player ? fiscalJudgement(world, player, impact) : null;
  const fiscalPrice = player ? fiscal!.score - fiscalJudgement(world, player, ideaImpact).score : 0;
  return {
    price,
    wings: wings.map(wing => ({ id: wing.id, name: wing.displayName, gain: weight * policyGain(world, wing, impact) })),
    lines: lines.map(line => ({ label: line.label, reason: line.reason })),
    conference: total > 0 ? following / total : 1,
    budget: fiscal?.fiscal ? { counted: fiscal.fiscal.counted, exempt: Math.max(0, fiscal.fiscal.borrowing - fiscal.fiscal.counted), laenderRevenue: fiscal.fiscal.laenderRevenue } : null,
    rank: rank - fiscalPrice,
  };
}

interface Blocker { party: ActorId; at: BargainAsk['at']; weight: number; margin: number }

/** The parties whose votes the package lacks at a stage, the weightiest first; parties the player will not deal with are left out. */
function blockersAt(world: World, proposal: Proposal, record: StageRecord | undefined, impact: ChangeImpact, get: Getter): Blocker[] {
  if (!record?.votes) return [];
  const player = world.meta.player;
  const dealable = (party: string) => world.actors[party]?.kind === 'party' && party !== player
    && !refusesCooperation(world, party, proposal.author) && !refusesCooperation(world, player, party);
  const weights: Record<string, number> = {};
  if (record.kind === 'coalition' || record.kind === 'bundestag') {
    for (const [actor, vote] of Object.entries(record.votes.byActor)) {
      if (vote.vote === 'yes' || actor.includes(':') || !dealable(actor)) continue;
      weights[actor] = (weights[actor] ?? 0) + (record.kind === 'coalition' ? 1 : vote.weight);
    }
  } else if (record.kind === 'bundesrat') {
    // A Land votes yes only if every party in its government does: the opposition parties that hold a Land back.
    const { landInterest } = landsInterest(world, impact, get);
    for (const land of actorsOfKind(world, 'land_government')) {
      if (record.votes.byActor[land.id]?.vote === 'yes') continue;
      for (const party of land.government ?? []) {
        if ((world.meta.governingParties as string[]).includes(party) || !dealable(party)) continue;
        const { vote } = oppositionAssessment(world, party, impact, get, landInterest, pressure(world, proposal, party), proposal.judgements);
        if (vote.vote !== 'yes') weights[party] = (weights[party] ?? 0) + land.weight;
      }
    }
  } else {
    return [];
  }
  return Object.entries(weights)
    .map(([party, weight]) => ({ party, at: record.kind as BargainAsk['at'], weight, margin: Math.min(0, judgeMargin(world, proposal, party, impact, get) ?? 0) }))
    .sort((a, b) => b.weight - a.weight || a.party.localeCompare(b.party));
}

/** Prices a party might ask for in this package: rules it would move its way, the best for it per unit of the player's loss first. */
function asksOf(world: World, node: Node, blocker: Blocker, idea: WorldChange[], pending: Set<string>): BargainAsk[] {
  const party = blocker.party;
  const actor = world.actors[party];
  if (!actor) return [];
  const weight = model(world).legislation.policyWeight;
  const taken = new Set(node.changes.map(change => `${change.institution}.${change.parameter}`));
  const constitutional = procedureParts(node.proposal.procedure).includes('constitutional_amendment');
  const before = weight * policyGain(world, actor, changeImpact(world, node.changes));
  const ideaGain = partyGain(world, changeImpact(world, idea));
  const ownBefore = policyPrice(world, ideaGain, changeImpact(world, node.changes)).rank;
  const asks: (BargainAsk & { efficiency: number })[] = [];
  for (const institution of Object.values(world.institutions)) {
    if (EXCLUDED.has(institution.id) || !institution.amendment || !world.procedures?.[institution.amendment]) continue;
    if (!ASK_PROCEDURES.has(institution.amendment) && !(constitutional && institution.amendment === 'constitutional_amendment')) continue;
    for (const parameter of Object.keys(institution.parameterDefinitions)) {
      const key = `${institution.id}.${parameter}`;
      if (taken.has(key) || pending.has(key)) continue;
      let best: (BargainAsk & { efficiency: number }) | null = null;
      for (const value of askValues(institution, parameter, model(world).bargains.maxShare)) {
        const change: SetChange = { kind: 'set_parameter', institution: institution.id, parameter, value };
        if (weight * policyGain(world, actor, changeImpact(world, [change])) <= MIN_GAIN) continue;
        const gain = weight * policyGain(world, actor, changeImpact(world, [...node.changes, change])) - before;
        if (gain <= MIN_GAIN) continue;
        const loss = policyPrice(world, ideaGain, changeImpact(world, [...node.changes, change])).rank - ownBefore;
        const efficiency = gain / Math.max(0.05, loss);
        const ask = { party, at: blocker.at, change, label: describeBill(world, { kind: 'bill', institution: institution.id, parameter, value }), gain, efficiency };
        if (!best || efficiency > best.efficiency) best = ask;
        // A larger price on the same rule is a separate option: it may be what tips the decider.
        if (gain > 0.3 && ask !== best) asks.push(ask);
      }
      if (best) asks.push(best);
    }
  }
  // A price that moves the same course by less, and for more, is no other way to win the party: it would only take a place in the search.
  const courseOf = (ask: BargainAsk): string => Object.entries(changeImpact(world, [ask.change]).course).filter(([, by]) => Math.abs(by) > 1e-9).map(([issue]) => issue).sort().join('|');
  const fields = asks.map(courseOf);
  return asks
    .filter((ask, index) => !asks.some((other, at) => fields[at] === fields[index] && other.change.institution !== ask.change.institution && other.gain > ask.gain && other.efficiency > ask.efficiency))
    .sort((a, b) => b.efficiency - a.efficiency || keyOf(1, [a]).localeCompare(keyOf(1, [b])))
    .slice(0, model(world).bargains.pricesPerBlocker)
    .map(ask => ({ party: ask.party, at: ask.at, change: ask.change, label: ask.label, gain: ask.gain }));
}

/**
 * A deal must hold until it is decided: moods and memories move in the months
 * a procedure takes. The search only offers packages with a cushion — the
 * partner this far above a yes, a chamber this many votes above what it needs.
 * A heuristic of the search, not of the world: it decides what is offered, and
 * the procedure still decides what passes. Checked October 14: with the
 * campaigns a bill draws counted in the preview, every package offered for six
 * ideas (two seeds, two months) was enacted.
 */


/** Votes to spare at a chamber's stage (for an objection: Länder votes short of an objection). */
function slack(record: StageRecord, rule: string | undefined): number {
  const votes = record.votes!;
  return rule === 'objection' ? votes.required - 1 - votes.no : votes.yes - target(record, rule);
}

function evaluate(world: World, author: ActorId, idea: WorldChange[], scale: number, asks: BargainAsk[], judgements?: RedLineJudgement[], talks: { actor: ActorId; person: string }[] = []): Node | null {
  const base = scale === 1 ? idea : scaleChanges(world, idea, scale);
  const changes = [...base, ...asks.map(ask => ask.change)];
  const required = procedureFor(world, changes);
  if (!required) return null;
  const scope = withProcedure(world, required);
  const drafted = draftProposal(scope, author, changes, billTitle(world, changes));
  if (!drafted) return null;
  const judged = judgements?.length ? { ...drafted, judgements } : drafted;
  // Talks the player's people would hold on the package before it is decided (the builder's talk cards): each adds its value to that decider, as a held talk does.
  const people = world.people?.persons ?? {};
  const held = talks.flatMap(talk => (people[talk.person] ? [{ actor: talk.actor, person: talk.person, round: world.meta.round, value: talkValue(scope, people[talk.person], judged, talk.actor) }] : []));
  const proposal = held.length ? { ...judged, talks: held } : judged;
  // One getter and one impact for every judgement of this package: its fiscal impact is computed once per stage.
  const get = directGetter(scope);
  const impact = changeImpact(scope, changes);
  const records = allStages(scope, proposal, get);
  const stages = scope.procedures![proposal.procedure].stages;
  let distance = 0;
  const blockers: Blocker[] = [];
  const tight: number[] = [];
  let first = true;
  for (const record of records) {
    let missing = 0;
    let found: Blocker[] = [];
    if (record.kind === 'coalition') {
      // One party decides: how far it is from a yes with a cushion is the measure (capped).
      found = (world.meta.governingParties as string[])
        .filter(party => party !== author && !proposal.agreedBy.includes(party as Party))
        .map(party => ({ party, at: 'coalition' as const, weight: 1, margin: (judgeMargin(scope, proposal, party, impact, get) ?? 0) - model(world).bargains.cushionCoalition }))
        .filter(blocker => blocker.margin < 0);
      const short = -found.reduce((sum, blocker) => sum + blocker.margin, 0);
      missing = found.length ? (record.passed ? 0 : 1) + Math.min(1, short / 2) : record.passed ? 0 : 1;
    } else if ((record.kind === 'bundestag' || record.kind === 'bundesrat') && record.votes) {
      const cushion = record.kind === 'bundesrat' ? model(world).bargains.cushionBundesrat : Math.ceil(model(world).bargains.cushionBundestag * record.votes.total);
      const spare = slack(record, stages[record.stage]?.rule);
      if (!record.passed) missing = shortfall(record, stages[record.stage]?.rule);
      else if (spare < cushion) missing = 0.5 * (cushion - spare) / cushion;
      if (missing > 0) found = blockersAt(scope, proposal, record, impact, get);
    } else {
      missing = shortfall(record, stages[record.stage]?.rule);
      if (missing > 0) found = blockersAt(scope, proposal, record, impact, get);
    }
    if (missing > 0 && record.passed) tight.push(record.stage);
    if (missing > 0) {
      blockers.push(...found.slice(0, first ? BLOCKERS_PER_STEP : 1));
      first = false;
    }
    distance += missing;
  }
  const merged = [...new Map(blockers.map(blocker => [blocker.party, blocker])).values()];
  const failing = records.find(record => !record.passed);
  return {
    asks, scale, changes, proposal, scope, records, passes: distance === 0, today: !failing,
    reach: failing ? failing.stage : Infinity,
    distance,
    closeness: merged.reduce((sum, blocker) => sum + blocker.margin, 0),
    blockers: merged,
    tight,
    cost: bargainCost(world, idea, changes),
  };
}

/** How far a package is from passing: the votes missing over all stages, and how far the deciders who withhold them are from a yes. */
const objective = (node: Node): number => (node.passes ? 0 : node.distance - 0.1 * node.closeness);

/** How much closer per unit of what it costs the player's party. */
const efficiency = (child: Node, parent: Node): number =>
  (objective(parent) - objective(child)) / Math.max(0.05, child.cost.rank - parent.cost.rank);

/** Whether a package gets as far as another: it passes if that one does, else misses no more votes. */
const asFar = (candidate: Node, node: Node): boolean =>
  node.passes ? candidate.passes : candidate.passes || (candidate.distance <= node.distance + 1e-9 && objective(candidate) <= objective(node) + 0.05);

/**
 * A package with each price set to what serves the player's party best while
 * the package still gets as far: a smaller concession where the party pays
 * for it (two rounds, since lowering one price can make room for another).
 */
function trimmed(world: World, author: ActorId, idea: WorldChange[], node: Node, judgements?: RedLineJudgement[]): { node: Node; judged: number } {
  let current = node;
  let judged = 0;
  for (let round = 0; round < 2; round++) {
    let changed = false;
    for (let index = 0; index < current.asks.length; index++) {
      const ask = current.asks[index];
      const institution = world.institutions[ask.change.institution];
      const from = institution.parameters[ask.change.parameter];
      const smaller = askValues(institution, ask.change.parameter, model(world).bargains.maxShare)
        .filter(value => Math.sign(value - from) === Math.sign(ask.change.value - from) && Math.abs(value - from) < Math.abs(ask.change.value - from) - 1e-9)
        .sort((a, b) => Math.abs(a - from) - Math.abs(b - from));
      let best = current;
      for (const value of smaller) {
        const change: SetChange = { ...ask.change, value };
        const asks = current.asks.map((entry, i) => (i === index ? { ...entry, change, label: describeBill(world, { kind: 'bill', institution: change.institution, parameter: change.parameter, value }) } : entry));
        const candidate = evaluate(world, author, idea, current.scale, asks, judgements);
        judged++;
        if (candidate && asFar(candidate, current) && candidate.cost.rank < best.cost.rank + 0.02) { best = candidate; break; }
      }
      if (best !== current) { current = best; changed = true; }
    }
    if (!changed) break;
  }
  return { node: current, judged };
}

function toBargain(world: World, idea: WorldChange[], node: Node, judgements?: RedLineJudgement[]): Bargain {
  const title = billTitle(world, node.changes);
  const preview = previewActs(world, world.meta.player, [{ kind: 'propose', changes: node.changes, title }], judgements)[0];
  // The asks' gains in the final package, for the record.
  const weight = model(world).legislation.policyWeight;
  const asks = node.asks.map(ask => {
    const actor = world.actors[ask.party] as Actor;
    const without = node.changes.filter(change => change !== ask.change);
    return { ...ask, gain: weight * (policyGain(world, actor, changeImpact(world, node.changes)) - policyGain(world, actor, changeImpact(world, without))) };
  });
  const bind = draftCost(world, node.changes);
  return {
    key: keyOf(node.scale, node.asks), asks, scale: node.scale, title, preview, secure: node.passes, cost: bargainCost(world, idea, node.changes), bind,
    fits: bind <= capacity(world).free + 1e-9,
    draft: { changes: node.changes.flatMap(change => (change.kind === 'set_parameter' ? [{ institution: change.institution, parameter: change.parameter, value: change.value }] : [])) },
  };
}

/** A package judged through every stage of its procedure today (the majority builder's board). */
export interface PackageJudgement {
  /** The package as it would be introduced: the idea at its scale, then the prices. */
  changes: WorldChange[];
  title: string;
  /** Every stage decided today, each as if the earlier ones had passed. */
  records: StageRecord[];
  /** Passes every stage today (if only just). */
  today: boolean;
  /** Passes with the cushion a deal needs to hold until it is decided. */
  secure: boolean;
  /** Stages that pass today without that cushion. */
  tight: number[];
  /**
   * The chance that each stage passes when it is decided: in the coalition
   * committee the partners' form on the day (`coalitionChance`), elsewhere
   * today's verdict (1 or 0).
   */
  chances: number[];
  /** The chance that the whole procedure passes (the product). */
  chance: number;
  /** Who has a say on the package and is worth a talk (the coalition partner, parties whose votes are needed, wings at a conference). */
  targets: TalkTarget[];
  /**
   * Whose votes are missing, where (the parties a price could win), and how far each is from a yes with the cushion a
   * deal needs (≤ 0; closer to 0 is closer): a price that moves a party without turning it shows here first.
   */
  blockers: { party: ActorId; at: BargainAsk['at']; margin: number }[];
  /** How far from passing with the cushion, over all stages: per failing stage 1 plus the share of votes missing there (the bargain search's measure). */
  distance: number;
  /** The interest groups' campaigns the package draws (for or against), as the lobbying mechanic starts them when it is introduced. */
  campaigns: { actor: ActorId; stance: 'for' | 'against'; strength: number }[];
  cost: BargainCost;
  /** The procedure's name and its stages (label, typical months). */
  procedure: { label: string; legalBasis: string; stages: { label: string; phrase: string; months: number }[] };
}

/**
 * One package — the idea at a scale and a set of prices — judged as the search
 * judges its candidates. Pure; nothing is introduced (the majority builder,
 * December 13: the player assembles the package by hand and sees every stage).
 */
export function judgePackage(world: World, idea: WorldChange[], scale: number, asks: BargainAsk[], judgements?: RedLineJudgement[], talks: { actor: ActorId; person: string }[] = []): PackageJudgement | null {
  const node = evaluate(world, world.meta.player, idea, scale, asks, judgements, talks);
  if (!node) return null;
  const impact = changeImpact(node.scope, node.changes);
  const get = directGetter(node.scope);
  const chances = node.records.map(record => (record.kind === 'coalition' ? coalitionChance(node.scope, { ...node.proposal, stage: record.stage }, impact, get) : record.passed ? 1 : 0));
  return {
    changes: node.changes, title: billTitle(world, node.changes), records: node.records, today: node.today, secure: node.passes, tight: node.tight,
    chances, chance: chances.reduce((product, chance) => product * chance, 1),
    targets: talkTargets(node.scope, node.proposal),
    blockers: node.blockers.map(blocker => ({ party: blocker.party, at: blocker.at, margin: blocker.margin })), distance: node.distance, cost: node.cost,
    campaigns: (node.proposal.campaigns ?? []).map(campaign => ({ actor: campaign.actor, stance: campaign.stance, strength: campaign.strength })),
    procedure: (() => {
      const procedure = node.scope.procedures![node.proposal.procedure];
      return { label: procedure.label, legalBasis: procedure.legalBasis, stages: procedure.stages.map(stage => ({ label: stage.label, phrase: atStage(stage), months: stage.months })) };
    })(),
  };
}

/**
 * The prices on offer for an idea: what the parties that withhold their votes
 * would want in return, at each scale of the idea, from their own preferences
 * over the whole vocabulary of rules (as the bargain search asks; never an
 * authored wish list). At most `perParty` per party, the best for it per unit
 * of the player's loss first; the packages the search found are always in.
 */
export function priceMenu(world: World, idea: WorldChange[], scales: number[], options: { perParty?: number; include?: BargainAsk[]; judgements?: RedLineJudgement[] } = {}): BargainAsk[] {
  const perParty = options.perParty ?? 3;
  if (!idea.length || !world.procedures) return [];
  const author = world.meta.player;
  const pending = new Set((world.proposals ?? [])
    .filter(proposal => proposal.status === 'pending' && (proposal.author === author || (world.meta.governingParties as string[]).includes(proposal.author)))
    .flatMap(proposal => proposal.changes.map(change => `${change.institution}.${change.parameter}`)));
  const found: BargainAsk[] = [...(options.include ?? [])];
  for (const scale of scales) {
    const node = evaluate(world, author, idea, scale, [], options.judgements);
    if (!node) continue;
    for (const blocker of node.blockers) found.push(...asksOf(world, node, blocker, idea, pending));
  }
  const ideaKeys = new Set(idea.map(change => `${change.institution}.${change.parameter}`));
  const byKey = new Map<string, BargainAsk>();
  for (const ask of found) {
    const key = `${ask.party}|${ask.change.institution}.${ask.change.parameter}`;
    if (ideaKeys.has(`${ask.change.institution}.${ask.change.parameter}`) || byKey.has(key)) continue;
    byKey.set(key, ask);
  }
  const counts: Record<string, number> = {};
  const menu: BargainAsk[] = [];
  for (const ask of byKey.values()) {
    const included = (options.include ?? []).some(entry => entry.party === ask.party && entry.change.institution === ask.change.institution && entry.change.parameter === ask.change.parameter);
    if (!included && (counts[ask.party] ?? 0) >= perParty) continue;
    counts[ask.party] = (counts[ask.party] ?? 0) + 1;
    menu.push(ask);
  }
  return menu;
}

/** "für die Zustimmung der CDU/CSU" */
export const forWhom = (world: World, party: ActorId): string => `für die Zustimmung ${partyGenitive(world, party)}`;

/**
 * The searches made in a world, by idea and options. The search is pure, and
 * a new idea asks it twice for the same package: the routes in `startIdea`
 * and the builder's offers (December 23, 2026: on a slow phone the start
 * page's wealth tax took four seconds to open its builder, half of it the
 * second search). Worlds are values: a new month is a new world. Callers read
 * the result and never change it.
 */
const searches = new WeakMap<World, Map<string, BargainSearch>>();

/**
 * What it would take to carry the player's idea today: packages of the idea
 * (as drafted or met halfway) with what the blocking deciders want in return,
 * judged through the whole procedure. Pure; nothing is introduced.
 */
export function findBargains(world: World, idea: WorldChange[], options: { limit?: number; judgements?: RedLineJudgement[] } = {}): BargainSearch {
  const key = `${options.limit ?? 4}|${JSON.stringify(idea)}|${JSON.stringify(options.judgements ?? null)}`;
  let made = searches.get(world);
  if (!made) { made = new Map(); searches.set(world, made); }
  const known = made.get(key);
  if (known) return known;
  const search = searchBargains(world, idea, options);
  made.set(key, search);
  return search;
}

/**
 * The searches run on this world, for a copy of it on another thread
 * (December 23, 2026): the engine worker prepares the start page's example
 * and hands its searches over with it, so that the builder's offers on the
 * copy need no second search (a second and a half on a phone). A cache, not
 * game state: the copy is the same world, so the searches are its own.
 */
export function bargainSearches(world: World): [string, BargainSearch][] {
  return [...(searches.get(world) ?? [])];
}

/** Takes the searches a copy of this world ran elsewhere; a search this thread ran stays. */
export function adoptBargainSearches(world: World, entries: [string, BargainSearch][]): void {
  let made = searches.get(world);
  if (!made) { made = new Map(); searches.set(world, made); }
  for (const [key, search] of entries) if (!made.has(key)) made.set(key, search);
}

function searchBargains(world: World, idea: WorldChange[], options: { limit?: number; judgements?: RedLineJudgement[] }): BargainSearch {
  const limit = options.limit ?? 4;
  const author = world.meta.player;
  const judgements = options.judgements;
  if (!idea.length || !world.procedures) return { alone: null, secure: false, bargains: [], partial: [], judged: 0 };
  const alone = previewActs(world, author, [{ kind: 'propose', changes: idea, title: billTitle(world, idea) }], judgements)[0] ?? null;
  // Rules the coalition's own bills already change cannot be part of another bill.
  const pending = new Set((world.proposals ?? [])
    .filter(proposal => proposal.status === 'pending' && (proposal.author === author || (world.meta.governingParties as string[]).includes(proposal.author)))
    .flatMap(proposal => proposal.changes.map(change => `${change.institution}.${change.parameter}`)));
  const scalable = scaleChanges(world, idea, 0.5).some((change, index) => JSON.stringify(change) !== JSON.stringify(idea[index]));
  const roots = [1, ...(scalable ? [0.5] : [])].map(scale => evaluate(world, author, idea, scale, [], judgements)).filter((node): node is Node => !!node);
  let judged = roots.length;
  const seen = new Set(roots.map(node => keyOf(node.scale, node.asks)));
  const passing: Node[] = roots.filter(node => node.passes && node.scale !== 1);
  const stuck: Node[] = [];
  const secure = !!roots[0]?.passes && roots[0].scale === 1;
  if (secure) return { alone, secure, bargains: [], partial: [], judged };

  let frontier = roots.filter(node => !node.passes);
  for (let depth = 1; depth <= model(world).bargains.maxPrices && frontier.length; depth++) {
    const next: { node: Node; parent: Node }[] = [];
    for (const parent of frontier) {
      for (const blocker of parent.blockers) {
        for (const ask of asksOf(world, parent, blocker, idea, pending)) {
          const asks = [...parent.asks, ask];
          const key = keyOf(parent.scale, asks);
          if (seen.has(key)) continue;
          seen.add(key);
          const child = evaluate(world, author, idea, parent.scale, asks, judgements);
          judged++;
          if (child) next.push({ node: child, parent });
        }
      }
    }
    for (const { node } of next.filter(entry => entry.node.passes)) {
      const result = trimmed(world, author, idea, node, judgements);
      judged += result.judged;
      passing.push(result.node);
    }
    if (passing.length >= limit) break;
    const open = next.filter(entry => !entry.node.passes);
    const byKey = (a: { node: Node }, b: { node: Node }) => keyOf(a.node.scale, a.node.asks).localeCompare(keyOf(b.node.scale, b.node.asks));
    const closest = [...open].sort((a, b) => objective(a.node) - objective(b.node) || a.node.cost.rank - b.node.cost.rank || byKey(a, b));
    const cheapest = open.filter(entry => objective(entry.node) < objective(entry.parent) - 1e-9)
      .sort((a, b) => efficiency(b.node, b.parent) - efficiency(a.node, a.parent) || byKey(a, b));
    // Keep the branches different (one per newest price), for the idea as drafted and met halfway: the closest, then the cheapest steps.
    const width = depth === 1 ? 3 : 2;
    const chosen: Node[] = [];
    const prices = new Set<string>();
    for (const root of roots) {
      let taken = 0;
      const mine = (entry: { node: Node }) => entry.node.scale === root.scale;
      for (const { node } of [...closest.filter(mine).slice(0, 1), ...cheapest.filter(mine), ...closest.filter(mine).slice(1)]) {
        if (taken >= width) break;
        const last = node.asks.at(-1)!;
        const price = `${node.scale}:${last.change.institution}.${last.change.parameter}`;
        if (prices.has(price)) continue;
        prices.add(price);
        chosen.push(node);
        taken++;
      }
    }
    stuck.push(...chosen);
    frontier = chosen;
  }

  const unique = (nodes: Node[]) => [...new Map(nodes.map(node => [keyOf(node.scale, node.asks), node])).values()];
  const ranked = unique(passing)
    .sort((a, b) => a.cost.rank - b.cost.rank || b.scale - a.scale || a.asks.length - b.asks.length || keyOf(a.scale, a.asks).localeCompare(keyOf(b.scale, b.asks)));
  // A package that only adds prices to a cheaper one on the list is no new path.
  const distinct: Node[] = [];
  const priceKeys = (node: Node) => node.asks.map(ask => `${ask.change.institution}.${ask.change.parameter}`);
  for (const node of ranked) {
    const own = new Set(priceKeys(node));
    if (distinct.some(other => other.scale === node.scale && priceKeys(other).every(key => own.has(key)))) continue;
    distinct.push(node);
    if (distinct.length >= limit) break;
  }
  const bargains = distinct.map(node => toBargain(world, idea, node, judgements));
  const partial = bargains.length ? [] : unique(stuck)
    .sort((a, b) => objective(a) - objective(b) || a.cost.rank - b.cost.rank || keyOf(a.scale, a.asks).localeCompare(keyOf(b.scale, b.asks)))
    .slice(0, Math.min(2, limit))
    .map(node => {
      const result = trimmed(world, author, idea, node, judgements);
      judged += result.judged;
      return toBargain(world, idea, result.node, judgements);
    });
  return { alone, secure, bargains, partial, judged };
}

const AT: Record<BargainAsk['at'], string> = {
  coalition: 'im Koalitionsausschuss',
  bundestag: 'im Bundestag',
  bundesrat: 'im Bundesrat (über ihre Landesregierungen)',
};

const bnText = (value: number) => `${Math.abs(value).toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} Mrd. €`;

/** "gewinnt deutlich" … "verliert deutlich": a wing's gain from a package, in words. */
export function gainWord(gain: number): string {
  return gain >= 0.3 ? 'gewinnt deutlich' : gain >= 0.05 ? 'gewinnt' : gain > -0.05 ? 'kaum betroffen' : gain > -0.3 ? 'verliert' : 'verliert deutlich';
}

/** What the prices cost the player's party, in one phrase. */
export function priceWord(cost: BargainCost, party = 'SPD'): string {
  const whom = withArticle(party, 'accusative');
  return cost.rank <= -0.05 ? `Für ${whom} unterm Strich ein Gewinn`
    : cost.rank <= 0.15 ? `Kaum ein Preis für ${whom}`
    : cost.rank <= 0.5 ? `Ein spürbarer Preis für ${whom}`
    : `Ein hoher Preis für ${whom}`;
}

export interface BargainText {
  /** The idea as it goes into the package ("Vermögensteuer: Steuersatz 0 → 0,5 % (halber Schritt)"). */
  idea: string;
  /** The prices, by whose vote they buy and where. */
  groups: { who: string; items: string[] }[];
  price: string;
  wings: string;
  lines: string | null;
  conference: string;
  budget: string | null;
  /** "Bindet 52 Gestaltungskraft" with a warning when more than is free. */
  capacity: string;
  /** The verdict today ("heute mit Puffer mehrheitsfähig" or where it stops). */
  verdict: string;
}

/** A bargain in German, for the workshop, the Game Master's moves and the idea mode. */
export function describeBargain(world: World, bargain: Bargain): BargainText {
  const priced = new Set(bargain.asks.map(ask => `${ask.change.institution}.${ask.change.parameter}`));
  const idea = bargain.draft.changes
    .filter(change => !priced.has(`${change.institution}.${change.parameter}`))
    .map(change => describeBill(world, { kind: 'bill', ...change }))
    .join(', ');
  const groups: BargainText['groups'] = [];
  for (const ask of bargain.asks) {
    const who = `${forWhom(world, ask.party)} ${AT[ask.at]}`;
    const group = groups.find(entry => entry.who === who);
    // The price in words, its numbers on tap (owner's ballot, Dec 3 2026: "Wie im Vorschlag, Zahlen auf Antippen").
    const item = describeBillWords(world, { kind: 'bill', institution: ask.change.institution, parameter: ask.change.parameter, value: ask.change.value });
    if (group) group.items.push(item); else groups.push({ who, items: [item] });
  }
  const { cost } = bargain;
  const own = world.actors[world.meta.player]?.displayName ?? world.meta.player;
  const budget = cost.budget;
  const conference = Math.round(cost.conference * 100);
  return {
    idea: bargain.scale < 1 ? `${idea} (halber Schritt)` : idea,
    groups,
    price: priceWord(cost, own),
    wings: cost.wings.map(wing => `${wing.name} ${gainWord(wing.gain)}`).join(', '),
    lines: cost.lines.length ? `Überschreitet ${cost.lines.length === 1 ? 'die rote Linie' : 'die roten Linien'} ${withArticle(own, 'genitive')}: ${cost.lines.map(line => `„${line.label}“`).join(', ')}` : null,
    conference: conference >= 100 ? 'Ein Parteitag würde heute geschlossen folgen' : conference <= 0 ? 'Ein Parteitag würde heute nicht folgen' : `Ein Parteitag würde heute mit rund ${conference} % der Delegierten folgen`,
    budget: budget
      ? [
        budget.counted > 0.05 ? `Bund: ${bnText(budget.counted)} im Jahr, die unter der Schuldenbremse gegenfinanziert werden müssen` : budget.counted < -0.05 ? `Bund: entlastet den Haushalt um ${bnText(budget.counted)} im Jahr` : 'Bund: kaum Wirkung auf den Saldo unter der Schuldenbremse',
        budget.exempt > 0.5 ? `dazu ${bnText(budget.exempt)} neue Kredite im Jahr, die die Schuldenbremse ausnimmt` : '',
        Math.abs(budget.laenderRevenue) >= 0.05 ? `Länder: ${budget.laenderRevenue > 0 ? '+' : '−'}${bnText(budget.laenderRevenue)} Einnahmen` : '',
      ].filter(Boolean).join(' · ')
      : null,
    capacity: `Bindet ${Math.round(bargain.bind)} Gestaltungskraft${bargain.fits ? '' : ' – mehr als derzeit frei ist'}`,
    verdict: bargain.preview.passes && bargain.secure
      ? `${bargain.preview.procedure}: heute mehrheitsfähig, mit Puffer · rund ${bargain.preview.months} Monate`
      : bargain.preview.passes ? `${bargain.preview.procedure}: heute nur knapp mehrheitsfähig – kann bis zur Abstimmung kippen`
      : `${bargain.preview.procedure}: scheitert heute ${bargain.preview.failsAtPhrase} – ${bargain.preview.note ?? ''}`.trim(),
  };
}
