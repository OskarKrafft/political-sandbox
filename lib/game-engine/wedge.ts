/**
 * The wedge builder (Keil-Baukasten; December 14, 2026): the majority
 * builder's opposition side. In opposition a motion rarely passes; what it
 * can do is split the government. The player picks a rule and how far to
 * push it, and sees at once how the Bundestag would vote and what the vote
 * does to the coalition:
 *
 * - the junior partner votes with the opposition (wechselnde Mehrheit) when
 *   it wants the rule more than its coalition discipline is worth
 *   (`ranksGain` above `parties.breakRanks`, the Bundestag's own measure);
 * - it votes against its own wish (Koalitionszwang) when it wants the rule
 *   (`parties.disciplineStake`) but not enough — the coalition mechanic
 *   remembers that against the chancellor's party;
 * - otherwise the coalition stands.
 *
 * Nothing here writes game state: the menu reads the parties' preferences
 * over the rule set (as `findWedge` does), the vote is the Bundestag stage
 * decided today (`decideStage`), the strain is what `coalitionStrain` will
 * remember. The score is a lens on the result and never touches the world.
 *
 * Talks: the player's people can work the junior partner's group before the
 * vote (`talkTargets` lists the governing groups on an opposition motion);
 * each talk adds what it adds in play, and a split may need one.
 *
 * Stepping stone (gap G48): one motion, voted in the Bundestag; the timing
 * before a Landtag election and a campaign around the vote are not builder
 * moves yet.
 */

import type { Party } from '../types/enums';
import { PARTY_COLORS } from '../types/enums';
import type { Proposal, StageRecord, World, WorldChange } from '../types/world';
import { pressedCoalition } from './opposition';
import { changeImpact, decideStage, draftProposal, inComingMonth, policyGain, pressure, ranksGain, refusesCooperation, withReactions } from './world/legislation';
import { candidateValues, describeBill, EXCLUDED_PARAMETERS, OPPOSITION_PROCEDURES } from './world/parties';
import { billTitle } from './bills';
import { model } from './world/settings';
import { wingsOf } from './world/model';
import { recordGate, TALK_COST, MAX_TALKS, type Gate } from './majority';
import { teamOffices } from './team';
import { officeTitle } from './world/people-core';
import { talkValue } from './world/people';
import { formatParameter, levelWord, parameterChangeWords } from './world/changes';
import { withoutNumbers } from '../text/model-numbers';
import { partyPronoun, verbFor, withArticle } from './world/party-names';

/** A rule the opposition could table, with the values it could ask for. */
export interface WedgeRule {
  /** institution.parameter */
  id: string;
  institution: string;
  parameter: string;
  /** "Gesetzlicher Mindestlohn: Mindestlohn" in words. */
  label: string;
  /** The rule ("Gesetzlicher Mindestlohn") and what the motion sets ("Mindestlohn"). */
  topic: string;
  measure: string;
  /** The value the rule has today. */
  current: number;
  /** The values that make a wedge: the player's party wants them, the chancellor's party does not (ascending). */
  values: number[];
  /** The value that splits the government most (the menu's suggestion). */
  best: number;
}

export type WedgeOutcome = 'split' | 'bound' | 'holds';

/** A talk with the junior partner's group: one person of the player's team. */
export interface WedgeTalk { id: string; person: string; personName: string; office: string; cost: number }

/** The team's free negotiators, most skilled first, at most `MAX_TALKS` (a person once). */
export function wedgeTalks(world: World): WedgeTalk[] {
  return teamOffices(world).filter(entry => entry.person && entry.free > 0)
    .sort((a, b) => b.person!.skills.negotiation - a.person!.skills.negotiation || a.person!.name.localeCompare(b.person!.name))
    .filter((entry, index, all) => all.findIndex(other => other.person!.id === entry.person!.id) === index)
    .slice(0, MAX_TALKS + 1)
    .map(entry => ({ id: entry.person!.id, person: entry.person!.id, personName: entry.person!.name, office: officeTitle(entry.office), cost: TALK_COST }));
}

export interface WedgeBoard {
  rule: string;
  value: number;
  changes: WorldChange[];
  title: string;
  /** "Mindestlohn: Stundenlohn 12,82 → 15 €/h" */
  motion: string;
  junior: Party;
  juniorName: string;
  chancellor: Party;
  chancellorName: string;
  /** How much the junior partner wants it, in the Bundestag's measure; the meter's marks are `stake` and `breakRanks`. */
  want: number;
  stake: number;
  breakRanks: number;
  /** What the junior partner makes of the rule alone (at `stake` or above it wants it: a no is Koalitionszwang). */
  juniorWish: number;
  /** What the chancellor's party makes of it (below 0: against). */
  chancellorWant: number;
  /** The talks held with the junior partner's group (ids). */
  talks: string[];
  /** The Bundestag vote, decided today. */
  gate: Gate;
  passes: boolean;
  outcome: WedgeOutcome;
  /** How much the player's own party wants it, and its wings that do not. */
  ownWant: number;
  wingsAgainst: string[];
  score: WedgeScore;
}

export interface WedgeScore { total: number; lines: { label: string; points: number }[] }

const OUTCOME_POINTS: Record<WedgeOutcome, number> = { split: 70, bound: 40, holds: 0 };
/** Points if the motion becomes law (only with a split: the coalition has the majority). */
export const LAW_POINTS = 30;
/** Points per own wing that does not want the motion. */
export const WING_COST = 15;

export const OUTCOME_WORDS: Record<WedgeOutcome, string> = {
  split: 'Wechselnde Mehrheit',
  bound: 'Koalitionszwang',
  holds: 'Die Koalition steht',
};

/** The same outcome said as what happens in the chamber: for the full game, where nothing is scored and no term is known. */
export function outcomeInPlain(outcome: WedgeOutcome, junior: string): string {
  const party = withArticle(junior, 'nominative');
  const votes = verbFor(junior, 'stimmt', 'stimmen');
  return outcome === 'split' ? `${party.charAt(0).toUpperCase()}${party.slice(1)} ${votes} mit dir`
    : outcome === 'bound' ? `${party.charAt(0).toUpperCase()}${party.slice(1)} ${votes} gegen den eigenen Wunsch` : 'Die Koalition hält zusammen';
}

/**
 * The rules worth a wedge today: by simple law, not in a procedure, wanted
 * by the player's party and the junior partner, rejected by the chancellor's
 * party (for some value). The strongest splits first, at most `limit`.
 */
export function wedgeMenu(world: World, limit = 6): WedgeRule[] {
  const pressed = pressedCoalition(world);
  if (!pressed || !world.procedures) return [];
  const player = world.meta.player;
  if (refusesCooperation(world, pressed.junior, player)) return [];
  const weight = model(world).legislation.policyWeight;
  // Not a rule in a procedure now, nor one the player tabled recently (the same motion again wears out; as `findWedge`).
  const retry = model(world).parties.retryCooldown;
  const pending = new Set((world.proposals ?? []).filter(proposal => proposal.status === 'pending' || (proposal.author === player && world.meta.round - proposal.createdRound < retry))
    .flatMap(proposal => proposal.changes.map(change => `${change.institution}.${'parameter' in change ? change.parameter : ''}`)));
  const rules: WedgeRule[] = [];
  const strengths = new Map<string, number>();
  for (const institution of Object.values(world.institutions)) {
    if (!institution.amendment || !OPPOSITION_PROCEDURES.has(institution.amendment) || institution.amendment === 'constitutional_amendment') continue;
    if (!world.procedures[institution.amendment]) continue;
    for (const parameter of Object.keys(institution.parameterDefinitions)) {
      const id = `${institution.id}.${parameter}`;
      if (EXCLUDED_PARAMETERS.has(id) || pending.has(id)) continue;
      const values: number[] = [];
      let best: number | null = null;
      let strength = 0;
      for (const value of candidateValues(institution, parameter)) {
        const impact = changeImpact(world, [{ kind: 'set_parameter', institution: institution.id, parameter, value }]);
        if (weight * policyGain(world, world.actors[player], impact) <= 0) continue;
        if (weight * policyGain(world, world.actors[pressed.chancellor], impact) >= 0) continue;
        values.push(value);
        const junior = weight * policyGain(world, world.actors[pressed.junior], impact);
        if (junior > strength) { strength = junior; best = value; }
      }
      if (best === null) continue;
      const definition = institution.parameterDefinitions[parameter];
      rules.push({
        id, institution: institution.id, parameter, label: `${institution.label}: ${definition.label}`, topic: institution.label, measure: definition.label,
        current: institution.parameters[parameter], values: values.sort((a, b) => a - b), best,
      });
      strengths.set(id, strength);
    }
  }
  return rules.sort((a, b) => strengths.get(b.id)! - strengths.get(a.id)! || a.id.localeCompare(b.id)).slice(0, limit);
}

/** The motion at a value, voted in the Bundestag today, and what the vote does to the coalition. */
export function buildWedge(world: World, rule: Pick<WedgeRule, 'institution' | 'parameter'>, value: number, talks: WedgeTalk[] = []): WedgeBoard | null {
  const pressed = pressedCoalition(world);
  if (!pressed) return null;
  const player = world.meta.player;
  const changes: WorldChange[] = [{ kind: 'set_parameter', institution: rule.institution, parameter: rule.parameter, value }];
  const title = billTitle(world, changes);
  const drafted = draftProposal(world, player, changes, title);
  if (!drafted) return null;
  const people = world.people?.persons ?? {};
  const held = talks.filter(talk => people[talk.person]).slice(0, MAX_TALKS)
    .map(talk => ({ actor: pressed.junior as string, person: talk.person, round: world.meta.round, value: talkValue(world, people[talk.person], drafted, pressed.junior) }));
  const proposal = held.length ? { ...drafted, talks: held } : drafted;
  const stage = world.procedures?.[proposal.procedure]?.stages[proposal.stage];
  if (stage?.kind !== 'bundestag') return null;
  const record: StageRecord = decideStage(world, proposal);
  const impact = changeImpact(world, changes);
  const weight = model(world).legislation.policyWeight;
  const p = model(world).parties;
  const want = ranksGain(world, pressed.junior, impact, undefined, pressure(world, proposal, pressed.junior), proposal);
  const juniorVote = record.votes?.byActor[pressed.junior]?.vote;
  const juniorWish = weight * policyGain(world, world.actors[pressed.junior], impact);
  const outcome: WedgeOutcome = juniorVote === 'yes' ? 'split' : juniorWish >= p.disciplineStake ? 'bound' : 'holds';
  const ownWant = weight * policyGain(world, world.actors[player], impact);
  const wingsAgainst = wingsOf(world, player as Party).filter(wing => weight * policyGain(world, wing, impact) < -p.wingStake).map(wing => wing.displayName);
  const passes = record.passed;
  const name = (party: string) => world.actors[party]?.displayName ?? party;
  return {
    rule: `${rule.institution}.${rule.parameter}`, value, changes, title,
    motion: describeBill(world, { kind: 'bill', institution: rule.institution, parameter: rule.parameter, value }),
    junior: pressed.junior, juniorName: name(pressed.junior), chancellor: pressed.chancellor, chancellorName: name(pressed.chancellor),
    want, juniorWish, stake: p.disciplineStake, breakRanks: p.breakRanks,
    chancellorWant: weight * policyGain(world, world.actors[pressed.chancellor], impact),
    talks: held.map(talk => talk.person),
    gate: recordGate(world, record, stage.label, 'im Bundestag'),
    passes, outcome, ownWant, wingsAgainst,
    score: scoreWedge(outcome, passes, wingsAgainst, talks.filter(talk => held.some(entry => entry.person === talk.person))),
  };
}

/**
 * A value as a chip: "18,8 €/h", or in words on an index scale ("deutlich
 * höher" against the rule's value today; today's own value as a level,
 * "mittel": second audit, the card read "heute 0,4 (Index 0–1)").
 */
export function valueChip(world: World, rule: Pick<WedgeRule, 'institution' | 'parameter'>, value: number): string {
  const institution = world.institutions[rule.institution];
  const definition = institution?.parameterDefinitions[rule.parameter];
  if (!institution || !definition) return String(value);
  if (definition.unit === '0/1') return value >= 0.5 ? 'ja' : 'nein';
  if (/\d\s*[–-]\s*\d/.test(definition.unit)) {
    if (Math.abs(value - institution.parameters[rule.parameter]) < 1e-9) return levelWord((value - definition.min) / ((definition.max - definition.min) || 1));
    return withoutNumbers(parameterChangeWords('', definition.unit, institution.parameters[rule.parameter], value, definition.min, definition.max)).trim();
  }
  return `${formatParameter(value, definition.unit)}${definition.unit && definition.unit !== 'Jahr' ? ` ${definition.unit}` : ''}`;
}

/** How close the junior partner comes to breaking ranks, in percent of the Bundestag's threshold (100: it votes with you). */
export const edgePercent = (board: Pick<WedgeBoard, 'want' | 'breakRanks'>): number => Math.max(0, Math.round((board.want / board.breakRanks) * 100));

/**
 * The score of a wedge: 70 for a split (the junior partner votes with the
 * opposition), 40 for a vote against its own wish, nothing when the coalition
 * stands; 30 more if the motion becomes law; minus 15 per own wing that does
 * not want it. After the play it is scored from the real vote.
 */
export function scoreWedge(outcome: WedgeOutcome, passes: boolean, wingsAgainst: string[], talks: Pick<WedgeTalk, 'personName' | 'cost'>[] = []): WedgeScore {
  const lines = [{ label: OUTCOME_WORDS[outcome], points: OUTCOME_POINTS[outcome] }];
  if (passes) lines.push({ label: 'Mehrheit für deinen Antrag', points: LAW_POINTS });
  for (const talk of talks) lines.push({ label: `Gespräch: ${talk.personName}`, points: -talk.cost });
  for (const wing of wingsAgainst) lines.push({ label: `Eigener Flügel dagegen: ${wing}`, points: -WING_COST });
  return { total: lines.reduce((sum, line) => sum + line.points, 0), lines };
}

/** The outcome of a decided motion from its Bundestag record (after the play). */
export function wedgeOutcomeOf(world: World, record: StageRecord, changes: WorldChange[]): WedgeOutcome {
  const pressed = pressedCoalition(world);
  if (!pressed) return 'holds';
  if (record.votes?.byActor[pressed.junior]?.vote === 'yes') return 'split';
  const wish = model(world).legislation.policyWeight * policyGain(world, world.actors[pressed.junior], changeImpact(world, changes));
  return wish >= model(world).parties.disciplineStake ? 'bound' : 'holds';
}

/** An opposition motion before its Bundestag vote, read as the wedge it is. */
export interface MotionReading {
  outcome: WedgeOutcome;
  /** What happens, in a few words ("Die SPD stimmt gegen den eigenen Wunsch"). */
  word: string;
  /** What the vote does, in today's terms ("Nach heutigem Stand stimmt die SPD gegen den eigenen Wunsch …"). */
  line: string;
  /**
   * The coalition the motion presses, for the builder's picture of it (`CoalitionRift`): how much the junior partner
   * wants the motion in the Bundestag's measure, against the line where it breaks ranks. Absent behind a firewall,
   * where the motion presses the chancellor's party instead.
   */
  rift?: Pick<WedgeBoard, 'want' | 'breakRanks' | 'junior' | 'juniorName' | 'chancellor' | 'chancellorName'>;
}

/**
 * The player's motion in opposition before its Bundestag vote, read as the
 * wedge it is (December 23, 2026): the Lage card said „keine Mehrheit“ in
 * warning colours for a motion that binds the junior partner, which is the
 * opposition's win, since a motion rarely passes. The outcome is the
 * builder's (`wedgeOutcomeOf` on today's preview of the vote), and the words
 * are those of the vote's own scene (`wedgeScene`; behind the junior
 * partner's firewall `firewallScene`'s, about the chancellor's party). Null
 * for a bill of the government, without a pressed coalition, or once the
 * Bundestag has voted.
 */
export function motionReading(world: World, proposal: Proposal, preview: StageRecord[]): MotionReading | null {
  const pressed = pressedCoalition(world);
  if (!pressed || (world.meta.governingParties as string[]).includes(proposal.author)) return null;
  const stages = world.procedures?.[proposal.procedure]?.stages ?? [];
  // `previewProcedure` holds only the stages still to come: a motion the Bundestag has decided has no such record.
  const record = preview.find(entry => stages[entry.stage]?.kind === 'bundestag');
  if (!record?.votes) return null;
  const name = (party: string) => world.actors[party]?.displayName ?? party;
  const junior = name(pressed.junior);
  const chancellor = name(pressed.chancellor);
  const tally = `${record.votes.yes} Ja, ${record.votes.no} Nein`;
  if (refusesCooperation(world, pressed.junior, proposal.author)) return firewallReading(world, proposal, record, pressed, tally);
  const outcome = wedgeOutcomeOf(world, record, proposal.changes);
  const votes = verbFor(junior, 'stimmt', 'stimmen');
  const line = outcome === 'split'
    ? `Nach heutigem Stand ${votes} ${withArticle(junior, 'nominative')} mit dir, gegen ${withArticle(chancellor, 'accusative')}: Im Koalitionsausschuss wird es laut. ${record.passed ? `Dein Antrag hätte eine Mehrheit (${tally}).` : `Eine Mehrheit hat dein Antrag trotzdem nicht (${tally}).`}`
    : outcome === 'bound'
      ? `Nach heutigem Stand ${votes} ${withArticle(junior, 'nominative')} gegen den eigenen Wunsch: In ${partyPronoun(junior) === 'es' ? 'seiner' : 'ihrer'} Fraktion würden viele zustimmen, ${withArticle(chancellor, 'nominative')} ${verbFor(chancellor, 'will', 'wollen')} es nicht. Das bleibt hängen, auch wenn der Antrag scheitert (${tally}).`
      : `Nach heutigem Stand ${votes} ${withArticle(junior, 'nominative')} mit ${withArticle(chancellor, 'dative')} dagegen: Dein Antrag spaltet die Koalition nicht und scheitert (${tally}).`;
  // The junior partner's want as the vote weighs it (`previewProcedure`: the coming month, the reactions still to come).
  const judged = inComingMonth(world);
  const met = withReactions(world, proposal);
  const want = ranksGain(judged, pressed.junior, changeImpact(judged, met.changes), undefined, pressure(judged, met, pressed.junior), met);
  const rift = { want, breakRanks: model(world).parties.breakRanks, junior: pressed.junior, juniorName: junior, chancellor: pressed.chancellor, chancellorName: chancellor };
  return { outcome, word: outcomeInPlain(outcome, junior), line, rift };
}

/**
 * Behind the junior partner's firewall the motion takes the chancellor's
 * party at its word (`findFirewallWedge`): read with the words of the vote's
 * own scene (`firewallScene`). It votes with the player (the firewall
 * breaks), against its own demand (held by its firewall or by the peace with
 * its partner), or the rule is not its demand and everyone else votes no.
 */
function firewallReading(world: World, proposal: Proposal, record: StageRecord, pressed: { junior: Party; chancellor: Party }, tally: string): MotionReading {
  const name = (party: string) => world.actors[party]?.displayName ?? party;
  const chancellor = name(pressed.chancellor);
  const subject = withArticle(chancellor, 'nominative');
  const votes = verbFor(chancellor, 'stimmt', 'stimmen');
  const vote = record.votes?.byActor[pressed.chancellor]?.vote;
  if (vote === 'yes') {
    return {
      outcome: 'split', word: 'Brandmauer bricht',
      line: `Nach heutigem Stand ${votes} ${subject} mit dir: Der Koalitionspartner nimmt es übel, und über die Brandmauer wird laut gestritten. ${record.passed ? `Dein Antrag hätte eine Mehrheit (${tally}).` : `Eine Mehrheit hat dein Antrag trotzdem nicht (${tally}).`}`,
    };
  }
  const wants = model(world).legislation.policyWeight * policyGain(world, world.actors[pressed.chancellor], changeImpact(world, proposal.changes)) >= model(world).parties.disciplineStake;
  if (!wants) return { outcome: 'holds', word: 'Die Brandmauer steht', line: `Nach heutigem Stand stimmen alle anderen Fraktionen gegen deinen Antrag (${tally}).` };
  const firewall = refusesCooperation(world, pressed.chancellor, proposal.author);
  const why = firewall ? 'aber nicht mit deinen Stimmen' : `der Frieden mit ${withArticle(name(pressed.junior), 'dative')} ist ${verbFor(chancellor, 'ihr', 'ihnen')} wichtiger`;
  return {
    outcome: 'bound', word: firewall ? 'Brandmauer hält' : 'Koalitionsdisziplin',
    line: `Nach heutigem Stand ${votes} ${subject} gegen die eigene Forderung: Inhaltlich ${verbFor(chancellor, 'will', 'wollen')} ${partyPronoun(chancellor)} dasselbe, ${why}. Darüber wird gestritten, und das Thema bleibt oben (${tally}).`,
  };
}

/** The best wedge the menu knows today (every rule, every value): the highest score. */
export function bestWedge(world: World, menu: WedgeRule[], talks: WedgeTalk[] = []): WedgeBoard | null {
  const sets: WedgeTalk[][] = [[]];
  for (const talk of talks) {
    const count = sets.length;
    for (let index = 0; index < count; index++) if (sets[index].length < MAX_TALKS) sets.push([...sets[index], talk]);
  }
  let best: WedgeBoard | null = null;
  for (const rule of menu) for (const value of rule.values) for (const set of sets) {
    const board = buildWedge(world, rule, value, set);
    if (board && (!best || board.score.total > best.score.total)) best = board;
  }
  return best;
}

/** The party colour of an actor (for the meter and the cards). */
export const partyColor = (party: string): string => PARTY_COLORS[party as keyof typeof PARTY_COLORS] ?? 'var(--color-muted-foreground)';
