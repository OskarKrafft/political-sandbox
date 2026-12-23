/**
 * Opposition as a full role (vision 4.2; December 2026, self-play: an
 * opposition player met almost no decision in two years). The situations an
 * opposition party meets are found in the world, for any party, never
 * authored per party:
 *
 * - a **wedge**: a rule the player's party wants, the government's junior
 *   partner wants too and the chancellor's party does not — tabled as a
 *   motion, it makes the partner choose between its own wish and its
 *   coalition (the coalition mechanic remembers either);
 * - the **Bundesrat**: a government bill whose fate the Länder the player's
 *   party co-governs decide;
 * - an **alliance**: another opposition party's motion on which the player's
 *   votes or wings matter;
 * - the **general debate** in the budget week (every September);
 * - a **government in crisis**: the coalition's stability near the line at
 *   which the partner leaves.
 *
 * What follows from a choice is computed by the world: votes by the parties'
 * motives and the procedures, coalition strain by the coalition mechanic,
 * public effects through narratives. Nothing here sets a number.
 */

import type { Party } from '../types/enums';
import type { CampaignDecision } from '../types/campaign';
import type { Proposal, World, WorldChange } from '../types/world';
import { coalitionPair } from './world/formation';
import { changeImpact, decideStage, governmentPays, isCourtCase, MEDIATION_SCALES, policyGain, pricePackage, refusesCooperation, scaleChanges } from './world/legislation';

const MEDIATION_PRICE_SCALES = [1, ...MEDIATION_SCALES];
import { candidateValues, EXCLUDED_PARAMETERS, OPPOSITION_PROCEDURES } from './world/parties';
import { model } from './world/settings';
import { issueIds, wingsOf } from './world/model';
import { calendarMonth, calendarYear } from './world/fiscal';
import { parameterChangeText } from './world/changes';
import { alternativeFor, exitLine, type Alternative, type ExitLine } from './world/coalition-mood';
import { FORECAST_ROUNDS } from './world/forecast';
import { deNumber } from './world/math';

/** Months between two wedge situations. */
export const WEDGE_COOLDOWN = 6;
/** Months between two situations about a government in crisis. */
export const CRISIS_COOLDOWN = 8;
/** The government is in crisis this far above the partner's exit line (stability points). */
export const CRISIS_BAND = 15;
/** The budget week with the general debate (Haushaltswoche). */
export const GENERAL_DEBATE_MONTH = 9;

const governs = (world: World): boolean => (world.meta.governingParties as string[]).includes(world.meta.player);
const lastRound = (decisions: CampaignDecision[], prefix: string): number =>
  decisions.filter(decision => decision.dilemmaId.startsWith(prefix)).reduce((last, decision) => Math.max(last, decision.round), -Infinity);
const decided = (decisions: CampaignDecision[], id: string): boolean => decisions.some(decision => decision.dilemmaId === id);
const stageKind = (world: World, proposal: Proposal) => world.procedures?.[proposal.procedure]?.stages[proposal.stage]?.kind;

/** The government the opposition presses: its junior partner and the chancellor's party (null while the player governs, or for one party alone). */
export function pressedCoalition(world: World): { junior: Party; chancellor: Party } | null {
  if (governs(world)) return null;
  const pair = coalitionPair(world);
  return pair ? { junior: pair.partner, chancellor: pair.counterpart } : null;
}

export interface Wedge {
  institution: string;
  parameter: string;
  value: number;
  junior: Party;
  chancellor: Party;
  /** Decision units: how much each side gains from the rule (negative: loses). */
  playerGain: number;
  juniorGain: number;
  chancellorGain: number;
}

/**
 * The motion that would split the government most: a rule the player's party
 * wants, that the junior partner wants enough to resent voting it down, and
 * that the chancellor's party rejects. Null if there is none, or if the junior
 * partner would not touch a motion of the player's party (its firewall).
 */
export function findWedge(world: World): Wedge | null {
  const pressed = pressedCoalition(world);
  if (!pressed || !world.procedures) return null;
  const player = world.meta.player;
  const self = world.actors[player];
  const junior = world.actors[pressed.junior];
  const chancellor = world.actors[pressed.chancellor];
  if (!self || !junior || !chancellor || (world.variables[`seats.${player}`] ?? 0) <= 0) return null;
  if (refusesCooperation(world, pressed.junior, player)) return null;
  const weight = model(world).legislation.policyWeight;
  const stake = model(world).parties.disciplineStake;
  let best: Wedge | null = null;
  let bestScore = 0;
  for (const candidate of wedgeCandidates(world)) {
    const changes: WorldChange[] = [{ kind: 'set_parameter', ...candidate }];
    const impact = changeImpact(world, changes);
    const playerGain = weight * policyGain(world, self, impact);
    if (playerGain <= 0) continue;
    const juniorGain = weight * policyGain(world, junior, impact);
    if (juniorGain < stake) continue;
    const chancellorGain = weight * policyGain(world, chancellor, impact);
    if (chancellorGain >= 0) continue;
    const score = juniorGain + 0.5 * playerGain;
    if (score > bestScore) {
      bestScore = score;
      best = { ...candidate, junior: pressed.junior, chancellor: pressed.chancellor, playerGain, juniorGain, chancellorGain };
    }
  }
  return best;
}

/**
 * The rules an opposition motion could set: by simple law (no constitutional
 * amendment), not in a procedure now, not one the player's party tabled
 * recently (the same motion again wears out).
 */
function wedgeCandidates(world: World): { institution: string; parameter: string; value: number }[] {
  const player = world.meta.player;
  const keys = (proposal: Proposal) => proposal.changes.map(change => `${change.institution}.${'parameter' in change ? change.parameter : ''}`);
  const retry = model(world).parties.retryCooldown;
  const pending = new Set((world.proposals ?? []).filter(proposal => proposal.status === 'pending'
    || (proposal.author === player && world.meta.round - proposal.createdRound < retry)).flatMap(keys));
  const candidates: { institution: string; parameter: string; value: number }[] = [];
  for (const institution of Object.values(world.institutions)) {
    if (!institution.amendment || !OPPOSITION_PROCEDURES.has(institution.amendment) || institution.amendment === 'constitutional_amendment') continue;
    if (!world.procedures?.[institution.amendment]) continue;
    for (const parameter of Object.keys(institution.parameterDefinitions)) {
      const key = `${institution.id}.${parameter}`;
      if (EXCLUDED_PARAMETERS.has(key) || pending.has(key)) continue;
      for (const value of candidateValues(institution, parameter)) candidates.push({ institution: institution.id, parameter, value });
    }
  }
  return candidates;
}

/** A wedge situation is due: in opposition, no own motion pending, the last wedge (of either kind) long enough ago. */
export function wedgeDue(world: World, decisions: CampaignDecision[]): boolean {
  if (!pressedCoalition(world)) return false;
  if ((world.proposals ?? []).some(proposal => proposal.status === 'pending' && proposal.author === world.meta.player)) return false;
  return world.meta.round - Math.max(lastRound(decisions, 'wedge:'), lastRound(decisions, 'firewall:')) >= WEDGE_COOLDOWN;
}

/**
 * Whether the government's junior partner has declared a firewall against the
 * player's party (trait `cooperation_<party>` 0). Whether it holds in a vote
 * is the assumption `firewall`; the firewall motion is there either way.
 */
export function behindFirewall(world: World): boolean {
  const pressed = pressedCoalition(world);
  return !!pressed && (world.actors[pressed.junior]?.traits[`cooperation_${world.meta.player}`] ?? 1) <= 0;
}

/**
 * The firewall motion (Brandmauer-Antrag; December 2026, for a party every
 * government party refuses): a rule the player's party wants and the
 * chancellor's party wants too, but its junior partner rejects. The
 * chancellor's party will not pass it with the player's votes (its firewall
 * holds, by model value), so it votes against its own demand — and the
 * dispute puts the issue on the agenda. Null unless the junior partner refuses the
 * player's party (if the chancellor's party does not, the assumption
 * `firewall` lets it take the votes when the rule matters enough).
 */
export function findFirewallWedge(world: World): Wedge | null {
  const pressed = pressedCoalition(world);
  if (!pressed || !world.procedures || !behindFirewall(world)) return null;
  const player = world.meta.player;
  const self = world.actors[player];
  const junior = world.actors[pressed.junior];
  const chancellor = world.actors[pressed.chancellor];
  if (!self || !junior || !chancellor || (world.variables[`seats.${player}`] ?? 0) <= 0) return null;
  const weight = model(world).legislation.policyWeight;
  const stake = model(world).parties.disciplineStake;
  let best: Wedge | null = null;
  let bestScore = 0;
  for (const candidate of wedgeCandidates(world)) {
    const impact = changeImpact(world, [{ kind: 'set_parameter', institution: candidate.institution, parameter: candidate.parameter, value: candidate.value }]);
    const playerGain = weight * policyGain(world, self, impact);
    if (playerGain <= 0) continue;
    const chancellorGain = weight * policyGain(world, chancellor, impact);
    if (chancellorGain < stake) continue;
    const juniorGain = weight * policyGain(world, junior, impact);
    if (juniorGain >= 0) continue;
    const score = chancellorGain + 0.5 * playerGain;
    if (score > bestScore) {
      bestScore = score;
      best = { ...candidate, junior: pressed.junior, chancellor: pressed.chancellor, playerGain, juniorGain, chancellorGain };
    }
  }
  return best;
}

/** The Länder in whose governments a party sits, with their Bundesrat votes. */
export const landsOf = (world: World, party: string) => Object.values(world.actors)
  .filter(actor => actor.kind === 'land_government' && (actor.government ?? []).includes(party as Party))
  .map(actor => ({ id: actor.id, name: actor.displayName, votes: actor.weight }));

/** Whether the player's line decides a bill at its current stage: with a yes it passes, with a no it fails (or the other way round). */
export function playerDecides(world: World, proposal: Proposal): boolean {
  const player = world.meta.player;
  const yes = decideStage(world, { ...proposal, lines: { ...(proposal.lines ?? {}), [player]: 'yes' } }).passed;
  const no = decideStage(world, { ...proposal, lines: { ...(proposal.lines ?? {}), [player]: 'no' } }).passed;
  return yes !== no;
}

/**
 * A government bill in the Bundesrat whose fate the Länder the player's party
 * co-governs decide, not yet answered. The most consequential first (the
 * oldest bill).
 */
export function bundesratLeverage(world: World, decisions: CampaignDecision[]): Proposal | null {
  if (governs(world) || landsOf(world, world.meta.player).length === 0) return null;
  const governing = world.meta.governingParties as string[];
  return (world.proposals ?? []).find(proposal => proposal.status === 'pending' && governing.includes(proposal.author)
    && stageKind(world, proposal) === 'bundesrat' && !decided(decisions, `bundesrat:${proposal.id}`) && playerDecides(world, proposal)) ?? null;
}

/** A price the player's party can name for its Länder's consent: the package the mediation committee would carry. */
export interface BundesratPrice {
  /** The rule the party wants in return. */
  change: WorldChange;
  /** "Mindestlohn: Mindestlohn 12,82 → 15 €/h" */
  label: string;
  /** How much of the government's bill survives in the package. */
  scale: number;
  /** What the party gains by it (its own course). */
  gain: number;
}

const priceMemo = new WeakMap<World, Map<string, BundesratPrice[]>>();

/**
 * The prices the player's party could name for its Länder's consent to a
 * government bill (December 14, 2026; Art. 77 Abs. 2 GG): rules by simple
 * law it wants, not in a procedure now, that the governing parties would
 * still pay for their bill and with which the Länder pass the package on
 * their own judgement (`pricePackage`, the mediation committee's own test).
 * The most valuable first. Only for a consent law not mediated yet.
 */
export function bundesratPrices(world: World, proposal: Proposal, limit = 3): BundesratPrice[] {
  const stage = world.procedures?.[proposal.procedure]?.stages[proposal.stage];
  if (stage?.kind !== 'bundesrat' || stage.rule !== 'consent' || proposal.mediated || governs(world)) return [];
  let byProposal = priceMemo.get(world);
  if (!byProposal) { byProposal = new Map(); priceMemo.set(world, byProposal); }
  const memoKey = `${proposal.id}:${proposal.stage}:${limit}`;
  const known = byProposal.get(memoKey);
  if (known) return known;
  const player = world.meta.player;
  const weight = model(world).legislation.policyWeight;
  const key = (change: { institution: string; parameter: string }) => `${change.institution}.${change.parameter}`;
  const taken = new Set([
    ...proposal.changes.map(key),
    ...(world.proposals ?? []).filter(entry => entry.status === 'pending').flatMap(entry => entry.changes.map(key)),
  ]);
  const candidates: { change: WorldChange; gain: number }[] = [];
  for (const institution of Object.values(world.institutions)) {
    if (!institution.amendment || !OPPOSITION_PROCEDURES.has(institution.amendment) || institution.amendment === 'constitutional_amendment') continue;
    if (!world.procedures?.[institution.amendment]) continue;
    for (const parameter of Object.keys(institution.parameterDefinitions)) {
      const id = `${institution.id}.${parameter}`;
      if (EXCLUDED_PARAMETERS.has(id) || taken.has(id)) continue;
      // The value the party wants most among those the government would still pay with its bill (the course alone, cheap).
      let best: { change: WorldChange; gain: number } | null = null;
      for (const value of candidateValues(institution, parameter)) {
        const change: WorldChange = { kind: 'set_parameter', institution: institution.id, parameter, value };
        const gain = weight * policyGain(world, world.actors[player], changeImpact(world, [change]));
        if (gain <= 0 || (best && gain <= best.gain)) continue;
        if (MEDIATION_PRICE_SCALES.some(scale => governmentPays(world, [...(scale < 1 ? scaleChanges(world, proposal.changes, scale) : proposal.changes), change]))) best = { change, gain };
      }
      if (best) candidates.push(best);
    }
  }
  const prices: BundesratPrice[] = [];
  for (const candidate of candidates.sort((a, b) => b.gain - a.gain || key(a.change).localeCompare(key(b.change))).slice(0, 12)) {
    const found = pricePackage(world, proposal, [candidate.change]);
    if (!found) continue;
    const institution = world.institutions[candidate.change.institution];
    const definition = institution.parameterDefinitions[candidate.change.parameter];
    const value = (candidate.change as Extract<WorldChange, { kind: 'set_parameter' }>).value;
    prices.push({ change: candidate.change, label: `${institution.label}: ${parameterChangeText(definition.label, definition.unit, institution.parameters[candidate.change.parameter], value)}`, scale: found.scale, gain: candidate.gain });
    if (prices.length >= limit) break;
  }
  byProposal.set(memoKey, prices);
  return prices;
}

/**
 * Another opposition party's motion before the Bundestag on which the
 * player's party has no line yet and that matters: its votes decide, or one
 * of its wings wants it. Never a party the player's party refuses to work
 * with (its firewall, a model value).
 */
export function allianceMotion(world: World, decisions: CampaignDecision[]): Proposal | null {
  if (governs(world)) return null;
  const player = world.meta.player;
  const governing = world.meta.governingParties as string[];
  const weight = model(world).legislation.policyWeight;
  const stake = model(world).parties.wingStake;
  const wings = wingsOf(world, player as Party);
  return (world.proposals ?? []).find(proposal => {
    if (proposal.status !== 'pending' || proposal.author === player || governing.includes(proposal.author) || world.actors[proposal.author]?.kind !== 'party') return false;
    if (isCourtCase(world, proposal) || stageKind(world, proposal) !== 'bundestag' || proposal.lines?.[player] || decided(decisions, `alliance:${proposal.id}`)) return false;
    if (refusesCooperation(world, player, proposal.author)) return false;
    const impact = changeImpact(world, proposal.changes);
    return playerDecides(world, proposal) || wings.some(wing => weight * policyGain(world, wing, impact) >= stake);
  }) ?? null;
}

/** The general debate of the budget week falls in this month and the player's party has not spoken in it yet. */
export function generalDebateDue(world: World, decisions: CampaignDecision[]): number | null {
  if (governs(world) || calendarMonth(world.meta.round) !== GENERAL_DEBATE_MONTH || world.meta.formationPending) return null;
  // A government that has just taken office has no budget before the Bundestag yet (an election in September).
  if (world.meta.governmentSince !== undefined && world.meta.round - world.meta.governmentSince < 2) return null;
  const year = calendarYear(world);
  return decided(decisions, `general-debate:${year}`) ? null : year;
}

/** Where the government's course lies furthest from the player's party, weighted by what it cares about and how pressing the issue is. */
export function sorestIssue(world: World): string | null {
  return soreIssues(world)[0] ?? null;
}

/**
 * The issues where the government's course hurts the player most, sorest
 * first: the player's salience × the distance from its ideal × (1 + the
 * problem's pressure), each above zero (ties keep the issues' order). An
 * Aktuelle Stunde may take any of the first few (`DEBATE_TOPICS`; December 23,
 * 2026: the topic is the player's choice, and it decides whom the debate
 * serves: the own profile, the government's standing or the coalition's
 * unity).
 */
export function soreIssues(world: World): string[] {
  const self = world.actors[world.meta.player];
  if (!self) return [];
  const scored: { issue: string; value: number }[] = [];
  for (const issue of issueIds(world)) {
    const ideal = self.preferences.ideal[issue];
    const course = world.variables[`policy.${issue}`];
    if (ideal === undefined || course === undefined) continue;
    const value = (self.preferences.salience[issue] ?? 1) * Math.abs(ideal - course) * (1 + (world.variables[`problem.${issue}`] ?? 0));
    if (value > 0) scored.push({ issue, value });
  }
  return scored.sort((a, b) => b.value - a.value).map(entry => entry.issue);
}

/** How many topics an Aktuelle Stunde offers: the sorest few (a lens on the choice, not a model value). */
export const DEBATE_TOPICS = 3;

/** The issues a party cares about most (its salience), at most `count`. */
export function ownIssues(world: World, party: string, count = 2): string[] {
  const salience = world.actors[party]?.preferences.salience ?? {};
  return issueIds(world).filter(issue => salience[issue] !== undefined).sort((a, b) => (salience[b] ?? 0) - (salience[a] ?? 0) || a.localeCompare(b)).slice(0, count);
}

/** The government's coalition is near breaking and the opposition has not answered that in a while. */
export function governmentCrisis(world: World, decisions: CampaignDecision[]): { stability: number; exit: number } | null {
  const pressed = pressedCoalition(world);
  const stability = world.variables['coalition.stability'];
  if (!pressed || stability === undefined || world.variables[`satisfaction.${pressed.junior}`] === undefined) return null;
  const exit = exitLine(world, pressed.junior).value;
  if (stability >= exit + CRISIS_BAND || world.meta.round - lastRound(decisions, 'government-crisis') < CRISIS_COOLDOWN) return null;
  return { stability, exit };
}

/** What weighs on the junior partner's mood, by the coalition mechanic's groups (labels for the player). */
const PRESSURE_LABELS: Record<string, string> = {
  redlines: 'Rote Linien, die die Regierung überschreitet',
  memory: 'Streit und Koalitionszwang',
  courted: 'Angebote der Opposition',
  poll: 'eigene Umfragen',
  rivalry: 'Profilierung der Kanzlerpartei',
};

export interface BreakChain {
  junior: Party;
  chancellor: Party;
  /** The junior partner's satisfaction, 0–100. */
  satisfaction: number;
  /** Below this satisfaction the chancellor's party comes towards its partner (coalition committee). */
  conciliateBelow: number;
  stability: number;
  /** Below this stability the junior partner leaves (the line the coalition mechanic reads, `exitLine`). */
  exit: number;
  /** The line's parts: the partner's own threshold and what an early election would cost it by today's polls (G13). */
  line: ExitLine;
  /** Months to the regular election; within the horizon no partner leaves any more. */
  monthsLeft: number | null;
  /** In the last months before the election nobody leaves (the regular election comes anyway). */
  closed: boolean;
  exitHorizon: number;
  /** What pulls the partner's mood down now, strongest first (the mechanic's own groups, at most three). */
  pressing: { id: string; label: string }[];
  /** When nothing presses yet: the group that pulls the mood down most, however slightly (quick check 13: „noch nichts“ read flat). */
  nearest: { id: string; label: string } | null;
  /** The majority behind the player's offers to the junior partner (December 22, 2026); null behind its firewall. */
  alternative: Alternative | null;
}

/**
 * The chain from the opposition's small levers to a coalition break, as the
 * coalition mechanic computes it (persona run 12: "Koalitionsbruch als
 * mögliche Kette deutlicher vorbereiten"): what weighs on the junior partner
 * → its satisfaction → the coalition's stability → below the partner's exit
 * threshold it leaves, and an early election follows. A projection only: it
 * reads the mechanic's last groups and thresholds and sets nothing.
 */
export function breakChain(world: World): BreakChain | null {
  const pressed = pressedCoalition(world);
  const satisfaction = pressed ? world.variables[`satisfaction.${pressed.junior}`] : undefined;
  const stability = world.variables['coalition.stability'];
  if (!pressed || satisfaction === undefined || stability === undefined) return null;
  const p = model(world).parties;
  const regular = world.meta.electionRound;
  const monthsLeft = regular !== undefined ? regular - world.meta.round : null;
  const groups = world.termCache.coalition ?? {};
  const negative = Object.entries(groups)
    .filter(([id, values]) => (id.startsWith('pol:') || id in PRESSURE_LABELS) && (values[0] ?? 0) < 0)
    .sort((a, b) => a[1][0] - b[1][0] || a[0].localeCompare(b[0]));
  const label = (id: string) => ({ id, label: id.startsWith('pol:') ? `Kurs der Regierung: ${world.issues[id.slice(4)]?.label ?? id.slice(4)}` : PRESSURE_LABELS[id] });
  const pressing = negative.filter(([, values]) => values[0] < -0.02).slice(0, 3).map(([id]) => label(id));
  const nearest = !pressing.length && negative.length ? label(negative[0][0]) : null;
  const line = exitLine(world, pressed.junior);
  return {
    junior: pressed.junior, chancellor: pressed.chancellor, satisfaction, conciliateBelow: p.conciliateBelow,
    stability, exit: line.value, line,
    monthsLeft, closed: monthsLeft !== null && monthsLeft <= p.exitHorizon, exitHorizon: p.exitHorizon, pressing, nearest,
    alternative: refusesCooperation(world, pressed.junior, world.meta.player) ? null : alternativeFor(world, pressed.junior, world.meta.player, pressed.chancellor),
  };
}

/**
 * The way from a gauge's value down to its line in tenths, as far as a push gets: 0 for less than a twentieth, 10 only
 * where it crosses the line (9 at most short of it); null where no line applies (a gain, already below, no line).
 */
export function pushTenths(value: number, delta: number, line: number | null): number | null {
  if (line === null || delta >= 0 || value <= line) return null;
  const share = -delta / (value - line);
  return share >= 1 ? 10 : Math.min(9, Math.round(share * 10));
}

/** Tenths of the way, as a player says them. */
const TENTHS = ['ein kleines Stück des Wegs', 'etwa ein Zehntel des Wegs', 'etwa ein Fünftel des Wegs', 'knapp ein Drittel des Wegs', 'etwa zwei Fünftel des Wegs', 'etwa die Hälfte des Wegs', 'etwa drei Fünftel des Wegs', 'gut zwei Drittel des Wegs', 'etwa vier Fünftel des Wegs', 'fast den ganzen Weg'];

/**
 * How far a move pushes a gauge of the break chain, by the advisers' forecast
 * against doing nothing (Jonas's quick check, December 23, 2026: „ob die SPD
 * daran wirklich zerschellt oder nur kurz murrt“): the share of the way to the
 * line in words (in tenths, as the gauge's pips light them), the number behind
 * it. `delta` is the change of the gauge's value (the forecast's `opposition.*`
 * items are inverted: pass −delta); `line` null where the line does not apply
 * (no exit in the last months). A projection: it sets nothing.
 */
export function pushWords(value: number, delta: number, line: number | null): string {
  if (Math.abs(delta) < 0.05) return `Dein Zug: keine messbare Bewegung (Prognose für ${FORECAST_ROUNDS} Monate).`;
  const amount = `${delta < 0 ? '−' : '+'}${deNumber(Math.abs(delta), 1)} in ${FORECAST_ROUNDS} Monaten, Prognose`;
  if (Math.abs(delta) < 0.3) return `Dein Zug: kaum Bewegung (${amount}).`;
  if (line === null) return `Dein Zug: ${amount}.`;
  if (delta > 0) return `Dein Zug: weg von der Schwelle (${amount}).`;
  if (value <= line) return `Dein Zug: noch tiefer unter der Schwelle (${amount}).`;
  const tenths = pushTenths(value, delta, line)!;
  if (tenths === 10) return `Dein Zug: unter die Schwelle (${amount}).`;
  return `Dein Zug: ${TENTHS[tenths]} bis zur Schwelle (${amount}).`;
}
