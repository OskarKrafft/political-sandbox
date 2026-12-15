/**
 * Milestones (December 14, 2026): what a player has achieved in the craft of
 * politics across a whole game, read from the world's record — laws through
 * their procedures, elections, coalitions, the party, rules rewritten. They
 * give a long game direction (the next ones are always in view) and pull a
 * player back (a collection across games, `lib/era-collection.ts`).
 *
 * A milestone is a lens, like the builder's score: pure functions over the
 * game state, never written into the world and never read by the engine, so
 * it cannot change what happens (vision 11.2, shortcuts 1 and 7). It rewards
 * process, not a political direction (shortcut 9): a law counts whatever it
 * does, a goal counts because the player set it.
 */

import type { GameState } from '../types/game-state';
import type { Proposal, World } from '../types/world';
import { ELECTION_2025 } from '../game-data/election-2025';
import { isCourtCase } from './world/legislation';
import { evaluateGoal } from './goals';

export type MilestoneTier = 'bronze' | 'silver' | 'gold';
export type MilestoneGroup = 'laws' | 'majorities' | 'power' | 'opposition' | 'party' | 'world';

export const GROUP_LABELS: Record<MilestoneGroup, string> = {
  laws: 'Gesetze', majorities: 'Mehrheiten', power: 'Macht und Wahlen', opposition: 'Opposition', party: 'Partei', world: 'Welt und Regeln',
};

/** Points by tier: a legacy is built from many small steps and a few great ones. */
export const TIER_POINTS: Record<MilestoneTier, number> = { bronze: 10, silver: 25, gold: 50 };
export const TIER_LABELS: Record<MilestoneTier, string> = { bronze: 'Bronze', silver: 'Silber', gold: 'Gold' };

export interface MilestoneStatus {
  id: string;
  group: MilestoneGroup;
  tier: MilestoneTier;
  title: string;
  /** What it takes, in one sentence. */
  description: string;
  done: boolean;
  /** 0–1: how far along (1 when done). */
  progress: number;
  /** What is still missing, or how it was reached. */
  hint: string;
  /** The round it was reached, where the record says so. */
  round?: number;
}

/** What a milestone is evaluated on: the game and a few facts read once. */
export interface MilestoneFacts {
  state: GameState;
  world: World;
  player: string;
  own: Proposal[];
  enacted: Proposal[];
  /** Whether the player's party governed in a round (by the term it fell in). */
  governedAt: (round: number) => boolean;
  /** Months played. */
  months: number;
}

interface MilestoneDefinition {
  id: string;
  group: MilestoneGroup;
  tier: MilestoneTier;
  title: string;
  description: string;
  evaluate: (facts: MilestoneFacts) => { done: boolean; progress: number; hint: string; round?: number };
}

const decided = (proposal: Proposal) => proposal.record.at(-1)?.round ?? proposal.createdRound;
const stagesOf = (world: World, proposal: Proposal) => world.procedures?.[proposal.procedure]?.stages ?? [];
const firstRound = (proposals: Proposal[]) => proposals.length ? Math.min(...proposals.map(decided)) : undefined;
/** The n-th proposal's round (by decision), when there are n. */
const nthRound = (proposals: Proposal[], n: number) => proposals.length >= n ? proposals.map(decided).sort((a, b) => a - b)[n - 1] : undefined;
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Counting milestones: reached at n, progress on the way. */
function count(items: Proposal[], n: number, one: string, many: string) {
  const have = items.length;
  return {
    done: have >= n, progress: Math.min(1, have / n), round: nthRound(items, n),
    hint: have >= n ? `${plural(have, one, many)}` : `${have} von ${n}: noch ${plural(n - have, one, many)}`,
  };
}

/** The player's share at each election the world held, with the share before it (2025's official result for the first). */
function electionGains(facts: MilestoneFacts) {
  const elections = facts.world.meta.elections ?? [];
  return elections.map((election, index) => {
    const before = index > 0 ? elections[index - 1].shares[facts.player] : (ELECTION_2025.results as Record<string, { percentage: number }>)[facts.player]?.percentage;
    const share = election.shares[facts.player] ?? 0;
    const first = Object.entries(election.shares).every(([party, value]) => party === facts.player || value < share);
    return { round: election.round, share, gain: before === undefined ? 0 : share - before, first };
  });
}

/** The rules the player's own laws moved, by `institution.parameter`, with the round each first moved. */
function rulesMoved(facts: MilestoneFacts): Map<string, number> {
  const moved = new Map<string, number>();
  for (const proposal of [...facts.enacted].sort((a, b) => decided(a) - decided(b))) {
    for (const change of proposal.changes) {
      const key = `${change.institution}.${change.parameter}`;
      if (!moved.has(key) && !BOOKKEEPING.has(key)) moved.set(key, decided(proposal));
    }
  }
  return moved;
}

/** Parameters that record a year, not a rule's content. */
export const BOOKKEEPING = new Set(['budget_law.enactedForYear', 'emergency_borrowing.validForYear', 'budget_law.validForYear']);

const historyOf = (world: World, id: string) => world.history[id] ?? [];
/** The first round (1-based index into the history) at which a predicate held. */
const firstWhere = (values: number[], predicate: (value: number) => boolean) => {
  const index = values.findIndex(predicate);
  return index < 0 ? undefined : index + 1;
};

const MILESTONES: MilestoneDefinition[] = [
  // --- Laws: an idea through the whole procedure ---
  {
    id: 'first-law', group: 'laws', tier: 'bronze', title: 'Dein erstes Gesetz',
    description: 'Ein eigener Entwurf übersteht jede Station und wird Gesetz.',
    evaluate: facts => count(facts.enacted, 1, 'Gesetz', 'Gesetze'),
  },
  {
    id: 'five-laws', group: 'laws', tier: 'silver', title: 'Handschrift',
    description: 'Fünf eigene Gesetze sind beschlossen.',
    evaluate: facts => count(facts.enacted, 5, 'Gesetz', 'Gesetze'),
  },
  {
    id: 'fifteen-laws', group: 'laws', tier: 'gold', title: 'Gesetzesmaschine',
    description: 'Fünfzehn eigene Gesetze sind beschlossen.',
    evaluate: facts => count(facts.enacted, 15, 'Gesetz', 'Gesetze'),
  },
  {
    id: 'idea-law', group: 'laws', tier: 'silver', title: 'Aus einer Idee wird Gesetz',
    description: 'Eine Idee in deinen eigenen Worten wird Gesetz.',
    evaluate: facts => {
      const laws = facts.enacted.filter(proposal => proposal.intent);
      return { done: laws.length > 0, progress: laws.length ? 1 : facts.own.some(proposal => proposal.intent) ? 0.5 : 0, round: firstRound(laws),
        hint: laws.length ? `„${laws[0].intent!.text}“` : 'Schreib unter „Ich möchte …“, was du ändern willst.' };
    },
  },
  {
    id: 'second-attempt', group: 'laws', tier: 'silver', title: 'Zweiter Anlauf',
    description: 'Ein Gesetz kommt durch, nachdem dein Entwurf zur selben Regel gescheitert war.',
    evaluate: facts => {
      const failed = facts.own.filter(proposal => proposal.status === 'failed');
      const comeback = facts.enacted.filter(law => failed.some(attempt => decided(attempt) < decided(law)
        && attempt.changes.some(change => law.changes.some(other => change.institution === other.institution && change.parameter === other.parameter))));
      return { done: comeback.length > 0, progress: comeback.length ? 1 : failed.length ? 0.5 : 0, round: firstRound(comeback),
        hint: comeback.length ? comeback[0].title : failed.length ? `${failed[0].title} ist gescheitert – versuch es noch einmal.` : 'Erst scheitern, dann gewinnen.' };
    },
  },
  {
    id: 'compromise', group: 'majorities', tier: 'bronze', title: 'Der Preis der Mehrheit',
    description: 'Ein Gesetz kommt durch, nachdem du ihn nach einem Gespräch geändert hast oder der Vermittlungsausschuss ihn gerettet hat.',
    evaluate: facts => {
      const laws = facts.enacted.filter(proposal => proposal.amendments?.length || proposal.mediated || proposal.talks?.length);
      return { done: laws.length > 0, progress: laws.length ? 1 : 0, round: firstRound(laws), hint: laws.length ? laws[0].title : 'Schick jemanden ins Gespräch, bevor entschieden wird.' };
    },
  },
  {
    id: 'consent', group: 'majorities', tier: 'silver', title: 'Die Länder überzeugt',
    description: 'Ein eigenes Gesetz, das die Zustimmung des Bundesrats braucht, bekommt sie.',
    evaluate: facts => {
      const laws = facts.enacted.filter(proposal => stagesOf(facts.world, proposal).some(stage => stage.kind === 'bundesrat' && (stage.rule === 'consent' || stage.rule === 'two_thirds_votes')));
      return { done: laws.length > 0, progress: laws.length ? 1 : 0, round: firstRound(laws), hint: laws.length ? laws[0].title : 'Gesetze, die die Länder betreffen, brauchen 35 von 69 Stimmen im Bundesrat.' };
    },
  },
  {
    id: 'constitution', group: 'majorities', tier: 'gold', title: 'Das Grundgesetz geändert',
    description: 'Ein eigenes Gesetz findet Zweidrittelmehrheiten in Bundestag und Bundesrat.',
    evaluate: facts => {
      const laws = facts.enacted.filter(proposal => stagesOf(facts.world, proposal).some(stage => stage.rule === 'two_thirds_members' || stage.rule === 'two_thirds_votes'));
      const tried = facts.own.some(proposal => stagesOf(facts.world, proposal).some(stage => stage.rule === 'two_thirds_members'));
      return { done: laws.length > 0, progress: laws.length ? 1 : tried ? 0.5 : 0, round: firstRound(laws), hint: laws.length ? laws[0].title : 'Zwei Drittel: ohne die halbe Opposition geht es nicht.' };
    },
  },
  {
    id: 'europe', group: 'majorities', tier: 'gold', title: 'Europa bewegt',
    description: 'Ein eigenes Vorhaben übersteht ein europäisches Verfahren: die Mitgliedstaaten, die Kommission, das Parlament oder den Rat.',
    evaluate: facts => {
      const laws = facts.enacted.filter(proposal => stagesOf(facts.world, proposal).some(stage => ['member_states', 'commission', 'european_parliament', 'council'].includes(stage.kind)));
      return { done: laws.length > 0, progress: laws.length ? 1 : 0, round: firstRound(laws), hint: laws.length ? laws[0].title : 'Manches entscheidet Berlin nicht allein.' };
    },
  },
  {
    id: 'court', group: 'majorities', tier: 'silver', title: 'Karlsruhe hält',
    description: 'Das Bundesverfassungsgericht bestätigt ein Gesetz, das du gemacht hast.',
    evaluate: facts => {
      const touched = new Set(facts.enacted.flatMap(proposal => proposal.changes.map(change => change.institution)));
      const upheld = (facts.world.proposals ?? []).filter(proposal => isCourtCase(facts.world, proposal) && proposal.status === 'failed'
        && proposal.changes.some(change => touched.has(change.institution)));
      return { done: upheld.length > 0, progress: upheld.length ? 1 : 0, round: firstRound(upheld), hint: upheld.length ? upheld[0].title : 'Wer an die Grenzen der Verfassung geht, landet in Karlsruhe.' };
    },
  },
  // --- Power and elections ---
  {
    id: 'gain', group: 'power', tier: 'bronze', title: 'Zugelegt',
    description: 'Deine Partei gewinnt bei einer Bundestagswahl Stimmen dazu.',
    evaluate: facts => {
      const won = electionGains(facts).filter(entry => entry.gain > 0.05);
      return { done: won.length > 0, progress: won.length ? 1 : 0, round: won[0]?.round, hint: won.length ? `+${won[0].gain.toLocaleString('de-DE', { maximumFractionDigits: 1 })} Punkte` : 'Die nächste Wahl entscheidet.' };
    },
  },
  {
    id: 'landslide', group: 'power', tier: 'gold', title: 'Erdrutsch',
    description: 'Fünf Punkte oder mehr dazu bei einer Bundestagswahl.',
    evaluate: facts => {
      const gains = electionGains(facts);
      const won = gains.filter(entry => entry.gain >= 5);
      const best = Math.max(0, ...gains.map(entry => entry.gain));
      return { done: won.length > 0, progress: Math.min(1, best / 5), round: won[0]?.round, hint: won.length ? `+${won[0].gain.toLocaleString('de-DE', { maximumFractionDigits: 1 })} Punkte` : best > 0 ? `Bestes Plus bisher: ${best.toLocaleString('de-DE', { maximumFractionDigits: 1 })} Punkte` : 'Fünf Punkte in einer Wahl.' };
    },
  },
  {
    id: 'strongest', group: 'power', tier: 'gold', title: 'Stärkste Kraft',
    description: 'Deine Partei liegt bei einer Bundestagswahl vorn.',
    evaluate: facts => {
      const first = electionGains(facts).filter(entry => entry.first);
      const polls = facts.state.polls as Record<string, number>;
      const own = polls[facts.player] ?? 0;
      const top = Math.max(...Object.values(polls));
      return { done: first.length > 0, progress: first.length ? 1 : top > 0 ? Math.min(0.95, own / top) : 0, round: first[0]?.round,
        hint: first.length ? `${first[0].share.toLocaleString('de-DE', { maximumFractionDigits: 1 })} %` : `In den Umfragen ${own.toLocaleString('de-DE', { maximumFractionDigits: 1 })} % – vorn liegen ${top.toLocaleString('de-DE', { maximumFractionDigits: 1 })} %` };
    },
  },
  {
    id: 'chancellery', group: 'power', tier: 'gold', title: 'Ins Kanzleramt',
    description: 'Deine Partei stellt die Kanzlerin oder den Kanzler.',
    evaluate: facts => {
      const terms = facts.state.campaign.terms ?? [];
      const now = facts.world.meta.chancellorParty === facts.player && governsNow(facts.world);
      const term = terms.find(entry => entry.governing && entry.chancellor === facts.player);
      const round = term ? term.from : now ? facts.world.meta.governmentSince ?? facts.world.meta.startRound : undefined;
      return { done: now || !!term, progress: now || term ? 1 : 0, round, hint: now || term ? 'Richtlinienkompetenz' : 'Wer die meisten Sitze hinter sich hat, führt die Regierung.' };
    },
  },
  {
    id: 'full-term', group: 'power', tier: 'silver', title: 'Durchregiert',
    description: 'Eine Legislatur in der Regierung bis zur regulären Wahl.',
    evaluate: facts => {
      const term = (facts.state.campaign.terms ?? []).find(entry => entry.governing && !entry.election.early);
      const progress = term ? 1 : governsNow(facts.world) && facts.world.meta.electionRound
        ? Math.min(0.95, (facts.world.meta.round - (facts.world.meta.governmentSince ?? facts.world.meta.startRound)) / Math.max(1, facts.world.meta.electionRound - (facts.world.meta.governmentSince ?? facts.world.meta.startRound))) : 0;
      return { done: !!term, progress, round: term?.election.round, hint: term ? `Bis zur Wahl ${yearOf(facts.world, term.election.round)}` : 'Die Koalition muss halten.' };
    },
  },
  {
    id: 'coalition', group: 'power', tier: 'silver', title: 'Koalition geschmiedet',
    description: 'Nach einer Wahl verhandelst du eine Regierung mit deiner Partei.',
    evaluate: facts => {
      const terms = facts.state.campaign.terms ?? [];
      const elections = facts.world.meta.elections ?? [];
      const later = terms.slice(1).find(entry => entry.governing);
      const now = elections.length > 0 && governsNow(facts.world) && !facts.world.meta.formationPending;
      return { done: !!later || now, progress: later || now ? 1 : 0, round: later?.from ?? (now ? facts.world.meta.governmentSince : undefined), hint: later || now ? 'Unterschrieben' : 'Nach der nächsten Wahl.' };
    },
  },
  {
    id: 're-elected', group: 'power', tier: 'gold', title: 'Wiedergewählt',
    description: 'Nach einer Legislatur in der Regierung regierst du auch in der nächsten.',
    evaluate: facts => {
      const terms = facts.state.campaign.terms ?? [];
      const governed = [...terms.map(term => term.governing), governsNow(facts.world) && !facts.world.meta.formationPending];
      const index = governed.findIndex((value, at) => at > 0 && value && governed[at - 1]);
      return { done: index > 0, progress: index > 0 ? 1 : governed[0] ? 0.5 : 0, round: index > 0 ? (terms[index]?.from ?? facts.world.meta.governmentSince) : undefined, hint: index > 0 ? 'Die Wähler wollten mehr davon.' : 'Regieren, wählen lassen, weiterregieren.' };
    },
  },
  {
    id: 'two-terms', group: 'power', tier: 'silver', title: 'Zweite Legislatur',
    description: 'Du führst deine Partei über eine Bundestagswahl hinaus.',
    evaluate: facts => termsReached(facts, 2),
  },
  {
    id: 'three-terms', group: 'power', tier: 'gold', title: 'Drei Legislaturen',
    description: 'Du führst deine Partei durch drei Legislaturen.',
    evaluate: facts => termsReached(facts, 3),
  },
  {
    id: 'decade', group: 'power', tier: 'gold', title: 'Ein Jahrzehnt',
    description: 'Zehn Jahre an der Spitze deiner Partei.',
    evaluate: facts => ({ done: facts.months >= 120, progress: Math.min(1, facts.months / 120), round: facts.months >= 120 ? facts.world.meta.startRound + 119 : undefined,
      hint: facts.months >= 120 ? `${Math.floor(facts.months / 12)} Jahre` : `${Math.floor(facts.months / 12)} von 10 Jahren` }),
  },
  // --- Opposition ---
  {
    id: 'motion', group: 'opposition', tier: 'silver', title: 'Aus der Opposition durchgesetzt',
    description: 'Ein Antrag deiner Partei findet in der Opposition eine Mehrheit.',
    evaluate: facts => {
      const motions = facts.enacted.filter(proposal => !facts.governedAt(proposal.createdRound));
      return { done: motions.length > 0, progress: motions.length ? 1 : 0, round: firstRound(motions), hint: motions.length ? motions[0].title : 'Ein Antrag, dem Teile der Regierung nicht widerstehen können.' };
    },
  },
  {
    id: 'toppled', group: 'opposition', tier: 'gold', title: 'Die Regierung gestürzt',
    description: 'In der Opposition bringst du die Koalition zu Fall: Es kommt zur vorgezogenen Wahl.',
    evaluate: facts => {
      const term = (facts.state.campaign.terms ?? []).find(entry => !entry.governing && entry.election.early);
      return { done: !!term, progress: term ? 1 : 0, round: term?.election.round, hint: term ? `Vorgezogene Wahl ${yearOf(facts.world, term.election.round)}` : 'Druck auf den kleineren Partner, bis er geht.' };
    },
  },
  {
    id: 'comeback', group: 'opposition', tier: 'gold', title: 'Zurück an die Macht',
    description: 'Aus der Opposition in die Regierung.',
    evaluate: facts => {
      const terms = facts.state.campaign.terms ?? [];
      const governed = [...terms.map(term => term.governing), governsNow(facts.world) && !facts.world.meta.formationPending];
      const index = governed.findIndex((value, at) => at > 0 && value && governed.slice(0, at).some(before => !before));
      return { done: index > 0, progress: index > 0 ? 1 : governed.some(value => !value) ? 0.5 : 0, round: index > 0 ? (terms[index]?.from ?? facts.world.meta.governmentSince) : undefined, hint: index > 0 ? 'Die Bank getauscht.' : 'Erst die Opposition, dann die Regierung.' };
    },
  },
  // --- The party ---
  {
    id: 'united', group: 'party', tier: 'bronze', title: 'Geschlossen',
    description: 'Die Zustimmung deiner Basis steigt auf 65 oder mehr.',
    evaluate: facts => {
      const values = historyOf(facts.world, `members.${facts.player}`);
      const round = firstWhere(values, value => value >= 65);
      const best = Math.max(0, ...values, facts.state.memberApproval);
      return { done: round !== undefined, progress: Math.min(1, best / 65), round, hint: round ? 'Die Basis steht hinter dir.' : `Bestwert bisher ${Math.round(best)} von 65` };
    },
  },
  {
    id: 'brink', group: 'party', tier: 'silver', title: 'Am Abgrund',
    description: 'Die Basis war kurz davor, dich zu stürzen – und du hast sie zurückgewonnen.',
    evaluate: facts => {
      const threshold = facts.world.actors[facts.player]?.traits.leadershipThreshold ?? 20;
      const values = historyOf(facts.world, `members.${facts.player}`);
      const low = values.findIndex(value => value <= threshold + 8);
      const back = low < 0 ? -1 : values.findIndex((value, index) => index > low && value >= threshold + 25);
      return { done: back > 0, progress: back > 0 ? 1 : low >= 0 ? 0.5 : 0, round: back > 0 ? back + 1 : undefined, hint: back > 0 ? 'Überlebt.' : low >= 0 ? 'Gewinn die Basis zurück.' : 'Nicht zur Nachahmung empfohlen.' };
    },
  },
  {
    id: 'own-goal', group: 'party', tier: 'bronze', title: 'Ein Ziel erreicht',
    description: 'Eines deiner eigenen Ziele ist erfüllt.',
    evaluate: facts => {
      const goals = facts.world.goals ?? [];
      const now = goals.filter(goal => evaluateGoal(facts.state, goal).met).length;
      const past = (facts.state.campaign.terms ?? []).some(term => term.goals.some(goal => goal.met));
      return { done: now > 0 || past, progress: now > 0 || past ? 1 : goals.length ? 0.3 : 0, hint: now > 0 || past ? 'Wort gehalten.' : goals.length ? `${goals.length} ${goals.length === 1 ? 'Ziel' : 'Ziele'} offen` : 'Setz dir Ziele für die Legislatur.' };
    },
  },
  {
    id: 'all-goals', group: 'party', tier: 'gold', title: 'Alles erreicht',
    description: 'Alle Ziele einer Legislatur sind am Wahltag erfüllt (mindestens zwei).',
    evaluate: facts => {
      const term = (facts.state.campaign.terms ?? []).find(entry => entry.goals.length >= 2 && entry.goals.every(goal => goal.met));
      const goals = facts.world.goals ?? [];
      const met = goals.filter(goal => evaluateGoal(facts.state, goal).met).length;
      return { done: !!term, progress: term ? 1 : goals.length >= 2 ? Math.min(0.95, met / goals.length) : 0, round: term?.election.round,
        hint: term ? `${term.goals.length} von ${term.goals.length} Zielen` : goals.length >= 2 ? `Jetzt ${met} von ${goals.length} – gezählt wird am Wahltag` : 'Mindestens zwei Ziele für eine Legislatur.' };
    },
  },
  // --- The world and its rules ---
  {
    id: 'five-rules', group: 'world', tier: 'silver', title: 'Regeln umgeschrieben',
    description: 'Deine Gesetze haben fünf verschiedene Regeln verändert.',
    evaluate: facts => rulesCount(facts, 5),
  },
  {
    id: 'twelve-rules', group: 'world', tier: 'gold', title: 'Umbau',
    description: 'Deine Gesetze haben zwölf verschiedene Regeln verändert.',
    evaluate: facts => rulesCount(facts, 12),
  },
  {
    id: 'big-move', group: 'world', tier: 'gold', title: 'Der große Wurf',
    description: 'Eine Regel steht am Ende um mindestens die Hälfte ihres Spielraums woanders als zu Beginn – durch deine Gesetze.',
    evaluate: facts => {
      const moved = rulesMoved(facts);
      let best = 0;
      let label = '';
      for (const key of moved.keys()) {
        const [institution, parameter] = key.split('.');
        const rule = facts.world.institutions[institution];
        const definition = rule?.parameterDefinitions[parameter];
        if (!rule || !definition || definition.max <= definition.min) continue;
        const share = Math.abs(rule.parameters[parameter] - definition.reference) / (definition.max - definition.min);
        if (share > best) { best = share; label = `${rule.label}: ${definition.label}`; }
      }
      return { done: best >= 0.5, progress: Math.min(1, best / 0.5), hint: best >= 0.5 ? label : best > 0 ? `Am weitesten: ${label} (${Math.round(best * 100)} % des Spielraums)` : 'Nicht ein bisschen, sondern richtig.' };
    },
  },
  {
    id: 'new-rule', group: 'world', tier: 'gold', title: 'Eine neue Regel erfunden',
    description: 'Eine Regel, die es zu Beginn nicht gab, wird durch dein Gesetz Wirklichkeit.',
    evaluate: facts => {
      const laws = facts.enacted.filter(proposal => proposal.changes.some(change => change.institution.startsWith('gen_')));
      const grown = facts.world.log.some(entry => entry.kind === 'extension');
      return { done: laws.length > 0, progress: laws.length ? 1 : grown ? 0.5 : 0, round: firstRound(laws), hint: laws.length ? laws[0].title : 'Wünsch dir etwas, das das Spiel noch nicht kennt.' };
    },
  },
  {
    id: 'problem', group: 'world', tier: 'silver', title: 'Ein Problem entschärft',
    description: 'Der Druck eines Problems fällt um mindestens 0,2 unter seinen Stand zu Beginn.',
    evaluate: facts => {
      let best = 0;
      let label = '';
      let round: number | undefined;
      for (const [issue, definition] of Object.entries(facts.world.issues)) {
        const values = historyOf(facts.world, `problem.${issue}`);
        if (!values.length) continue;
        const drop = values[0] - (facts.world.variables[`problem.${issue}`] ?? values[0]);
        if (drop > best) { best = drop; label = definition.problemLabel; round = firstWhere(values, value => values[0] - value >= 0.2); }
      }
      return { done: best >= 0.2, progress: Math.min(1, best / 0.2), round: best >= 0.2 ? round : undefined, hint: best > 0 ? `${label}: −${best.toLocaleString('de-DE', { maximumFractionDigits: 2 })}` : 'Wo der Druck am größten ist, zählt es am meisten.' };
    },
  },
];

function governsNow(world: World): boolean {
  return (world.meta.governingParties as string[]).includes(world.meta.player);
}

function yearOf(world: World, round: number): number {
  return (world.fiscal?.calendarYear ?? 2025) + Math.floor(round / 12);
}

function termsReached(facts: MilestoneFacts, n: number) {
  // A game stopped on election night has not begun the next term (as in the era's balance).
  const reached = Math.max(1, (facts.state.campaign.terms ?? []).length + (facts.world.meta.formationPending ? 0 : 1));
  const term = (facts.state.campaign.terms ?? [])[n - 2];
  return { done: reached >= n, progress: Math.min(1, reached / n), round: term?.election.round, hint: reached >= n ? `${reached}. Legislatur` : `Jetzt die ${reached}. von ${n}` };
}

function rulesCount(facts: MilestoneFacts, n: number) {
  const moved = rulesMoved(facts);
  const rounds = [...moved.values()].sort((a, b) => a - b);
  return { done: moved.size >= n, progress: Math.min(1, moved.size / n), round: rounds[n - 1], hint: moved.size >= n ? `${moved.size} Regeln` : `${moved.size} von ${n}` };
}

/** The facts every milestone reads, gathered once. */
export function milestoneFacts(state: GameState): MilestoneFacts | null {
  const world = state.world;
  if (!world) return null;
  const player = world.meta.player;
  const own = (world.proposals ?? []).filter(proposal => proposal.author === player && !isCourtCase(world, proposal));
  const terms = state.campaign.terms ?? [];
  const governedAt = (round: number) => {
    const term = terms.find(entry => round >= entry.from && round < entry.election.round);
    return term ? term.governing : governsNow(world);
  };
  return { state, world, player, own, enacted: own.filter(proposal => proposal.status === 'enacted'), governedAt, months: Math.max(0, world.meta.round - world.meta.startRound) };
}

/** Every milestone with its state in this game. */
export function milestones(state: GameState): MilestoneStatus[] {
  const facts = milestoneFacts(state);
  if (!facts) return [];
  return MILESTONES.map(definition => {
    const result = definition.evaluate(facts);
    const done = result.done;
    return {
      id: definition.id, group: definition.group, tier: definition.tier, title: definition.title, description: definition.description,
      done, progress: done ? 1 : Math.max(0, Math.min(0.99, result.progress)), hint: result.hint, ...(done && result.round !== undefined ? { round: result.round } : {}),
    };
  });
}

export const MILESTONE_COUNT = MILESTONES.length;
export const milestoneById = (id: string) => MILESTONES.find(definition => definition.id === id);

export function legacyPoints(statuses: MilestoneStatus[]): number {
  return statuses.filter(status => status.done).reduce((sum, status) => sum + TIER_POINTS[status.tier], 0);
}

/**
 * The verdict on an era: how much of the republic's story it wrote, named for
 * the era, not the person (no gender, no ideology). Thresholds are authored
 * presentation bands over the legacy points (calibrated on self-play runs:
 * the advisers' SPD reaches about 300 in two terms).
 */
export const RANKS: { min: number; id: string; title: string; line: string }[] = [
  { min: 0, id: 'footnote', title: 'Eine Fußnote', line: 'In den Geschichtsbüchern ein Satz – wenn überhaupt.' },
  { min: 50, id: 'interlude', title: 'Ein Zwischenspiel', line: 'Man wird sich erinnern, dass es diese Zeit gab.' },
  { min: 130, id: 'signature', title: 'Eine Handschrift', line: 'Man erkennt, was du gewollt hast.' },
  { min: 250, id: 'era', title: 'Eine Ära', line: 'Diese Jahre tragen deinen Namen.' },
  { min: 420, id: 'epoch', title: 'Eine Epoche', line: 'Danach war die Republik eine andere.' },
  { min: 650, id: 'turning-point', title: 'Ein Wendepunkt der Republik', line: 'Lehrbücher werden ein Kapitel über dich schreiben.' },
];

export interface Rank { id: string; title: string; line: string; min: number }

export function rankFor(points: number): { rank: Rank; next: Rank | null; toNext: number } {
  const index = RANKS.reduce((found, rank, at) => (points >= rank.min ? at : found), 0);
  const next = RANKS[index + 1] ?? null;
  return { rank: RANKS[index], next, toNext: next ? next.min - points : 0 };
}

/**
 * The next milestones to aim for: the closest unfinished ones, those that fit
 * the player's role first (opposition milestones in opposition), at most `n`.
 */
export function nextMilestones(state: GameState, statuses = milestones(state), n = 3): MilestoneStatus[] {
  const world = state.world;
  const opposition = !!world && !governsNow(world);
  const fits = (status: MilestoneStatus) => (status.group === 'opposition' ? (opposition ? 0.25 : -0.4) : 0);
  return statuses.filter(status => !status.done)
    .map(status => ({ status, weight: status.progress + fits(status) + (status.tier === 'bronze' ? 0.05 : 0) }))
    .sort((a, b) => b.weight - a.weight || a.status.id.localeCompare(b.status.id))
    .slice(0, n).map(entry => entry.status);
}
