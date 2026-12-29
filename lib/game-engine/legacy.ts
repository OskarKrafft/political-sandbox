/**
 * The era's balance (December 14, 2026; vision Section 8: "at the end it
 * gives an honest account of what changed, for whom and at what cost"). When
 * a game ends — the player stops after an election, steps down, or the party
 * takes the leadership away — the whole game is read once more: the verdict
 * (the legacy's rank from the milestones and the era's character), what
 * changed in the rules, who gained and who lost, what it cost, how the papers
 * would sum it up, the moments that made it, and a text to share.
 *
 * Like the milestones it is a lens: read from the world and its record, never
 * written into it. Every sentence states a computed fact; the papers' lines
 * are templates in their registers over those facts and say they are fiction.
 */

import type { GameState } from '../types/game-state';
import type { Proposal, World } from '../types/world';
import { ELECTION_2025 } from '../game-data/election-2025';
import { isCourtCase } from './world/legislation';
import { parameterChangeText } from './world/changes';
import { eraRemains, type EraRemains } from './remains';
import { calendarYear, monthLabel } from './world/fiscal';
import { evaluateGoal } from './goals';
import { BOOKKEEPING, legacyPoints, milestoneFacts, milestones, rankFor, TIER_POINTS, type MilestoneStatus, type Rank } from './milestones';

export interface EraChange {
  id: string;
  /** "Gesetzlicher Mindestlohn" */
  rule: string;
  /** "Mindestlohn 12,82 → 17,82 €/h" */
  text: string;
  /** Share of the parameter's range it moved (0–1). */
  share: number;
  /** Who enacted its last change: the player, another party, or nobody on record (a default, an emergency). */
  by: 'player' | string | null;
  byName: string | null;
}

export interface EraGroup { id: string; label: string; euros: number; percent: number }
export interface EraProblem { id: string; label: string; from: number; to: number }
export interface EraLine { text: string; tone: 'gain' | 'cost' | 'neutral' }
export interface EraVoice { paper: 'BILD' | 'taz' | 'FAZ'; headline: string }
export interface EraMoment { round: number; when: string; text: string; tier?: MilestoneStatus['tier'] }

export interface EraArchetype { id: string; title: string; line: string }

export interface EraBalance {
  party: string;
  partyName: string;
  from: number;
  to: number;
  months: number;
  monthsGoverning: number;
  monthsChancellery: number;
  terms: number;
  ending: 'election' | 'party_revolt' | 'resignation' | 'coalition_collapse' | 'ongoing';
  archetype: EraArchetype;
  points: number;
  rank: Rank;
  next: Rank | null;
  milestones: MilestoneStatus[];
  /** Big numbers for the verdict: laws, rules, goals, years. */
  numbers: { label: string; value: string }[];
  changes: EraChange[];
  changesTotal: number;
  winners: EraGroup[];
  losers: EraGroup[];
  eased: EraProblem[];
  worsened: EraProblem[];
  price: EraLine[];
  /** What became of the player's laws, and how the conditions of later majorities moved (L10, T6). */
  remains: EraRemains;
  voices: EraVoice[];
  moments: EraMoment[];
  share: string;
  /** The player's own goals: met of all (the current term's, or the last term's at an election). */
  goals: { met: number; total: number };
  /** The party's share at the start (2025) and at the end (the last election, or today's polls). */
  vote: { from: number | null; to: number; atElection: boolean };
}

const de = (value: number, digits = 1) => value.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const euros = (value: number) => `${value >= 0 ? '+' : '−'}${Math.abs(Math.round(value)).toLocaleString('de-DE')} €`;
const decided = (proposal: Proposal) => proposal.record.at(-1)?.round ?? proposal.createdRound;
const governs = (world: World) => (world.meta.governingParties as string[]).includes(world.meta.player);

/** Every rule that ends the game away from where it began (bookkeeping years aside), largest move first. */
export function eraChanges(world: World): EraChange[] {
  const enacted = (world.proposals ?? []).filter(proposal => proposal.status === 'enacted' && !isCourtCase(world, proposal)).sort((a, b) => decided(b) - decided(a));
  const changes: EraChange[] = [];
  for (const institution of Object.values(world.institutions)) {
    if (institution.id === 'budget_law') continue;
    for (const [parameter, definition] of Object.entries(institution.parameterDefinitions)) {
      const id = `${institution.id}.${parameter}`;
      const value = institution.parameters[parameter];
      if (BOOKKEEPING.has(id) || definition.unit === 'Jahr' || value === undefined || Math.abs(value - definition.reference) < 1e-9) continue;
      const law = enacted.find(proposal => proposal.changes.some(change => change.institution === institution.id && change.parameter === parameter));
      const span = definition.max > definition.min ? definition.max - definition.min : Math.max(1, Math.abs(definition.reference));
      changes.push({
        id, rule: institution.label, text: parameterChangeText(definition.label, definition.unit, definition.reference, value),
        share: Math.min(1, Math.abs(value - definition.reference) / span),
        by: law ? (law.author === world.meta.player ? 'player' : law.author) : null,
        byName: law ? (law.author === world.meta.player ? 'du' : world.actors[law.author]?.displayName ?? law.author) : null,
      });
    }
  }
  return changes.sort((a, b) => Number(b.by === 'player') - Number(a.by === 'player') || b.share - a.share || a.id.localeCompare(b.id));
}

/** Household groups by their monthly net income against the rules of 2025. */
function groups(world: World): EraGroup[] {
  return Object.values(world.actors)
    .filter(actor => actor.kind === 'voter_segment' && world.variables[`income.${actor.id}`] !== undefined)
    .map(actor => ({ id: actor.id, label: actor.displayName, euros: world.variables[`income.${actor.id}`], percent: world.variables[`incomeShare.${actor.id}`] ?? 0 }))
    .sort((a, b) => b.euros - a.euros);
}

function problems(world: World): EraProblem[] {
  return Object.entries(world.issues)
    .map(([id, issue]) => ({ id, label: issue.problemLabel, from: world.history[`problem.${id}`]?.[0] ?? world.variables[`problem.${id}`], to: world.variables[`problem.${id}`] }))
    .filter(entry => entry.from !== undefined && entry.to !== undefined);
}

/** The era's character, from its record (first match): named for the years, never for the person. */
export function archetypeOf(facts: { ending: EraBalance['ending']; monthsGoverning: number; months: number; toppled: boolean; constitution: boolean; enacted: number; failed: number; rules: number; chancellery: boolean }): EraArchetype {
  if (facts.ending === 'party_revolt') return { id: 'fall', title: 'Ein jähes Ende', line: 'Die eigene Partei hat dir die Führung genommen.' };
  if (facts.monthsGoverning === 0 && facts.toppled) return { id: 'resistance', title: 'Die Jahre des Widerstands', line: 'Aus der Opposition eine Regierung zu Fall gebracht.' };
  if (facts.monthsGoverning === 0) return { id: 'bench', title: 'Die Jahre auf der Oppositionsbank', line: 'Ohne Regierungsamt, mit eigener Stimme.' };
  if (facts.constitution) return { id: 'constitution', title: 'Die Jahre, die das Grundgesetz änderten', line: 'Zwei Drittel gefunden, wo andere nur Gegner sahen.' };
  if (facts.rules >= 12 || facts.enacted >= 15) return { id: 'rebuild', title: 'Die Jahre des Umbaus', line: 'Kaum eine Regel blieb, wie sie war.' };
  if (facts.failed >= 4 && facts.failed >= facts.enacted) return { id: 'blockade', title: 'Die Jahre der Blockade', line: 'Viel gewollt, oft gescheitert.' };
  if (facts.chancellery) return { id: 'chancellery', title: 'Die Jahre im Kanzleramt', line: 'Die Richtung bestimmt – und dafür geradegestanden.' };
  if (facts.enacted <= 2) return { id: 'quiet', title: 'Die ruhigen Jahre', line: 'Regiert, ohne viel zu verändern.' };
  return { id: 'steps', title: 'Die Jahre der kleinen Schritte', line: 'Nicht alles auf einmal, aber einiges.' };
}

/** How the three papers would sum it up: their registers (lib/personas.ts) over computed facts. Fiction, said so on screen. */
export function eraVoices(facts: { winners: EraGroup[]; losers: EraGroup[]; signature: EraChange | null; debt: { from: number; to: number } | null; archetype: EraArchetype; years: number; governing: boolean }): EraVoice[] {
  const loser = facts.losers[0];
  const winner = facts.winners[0];
  const short = (label: string) => label.split(' & ')[0];
  const bild = loser && loser.euros <= -100 ? `${short(loser.label).toUpperCase()} ZAHLEN DIE ZECHE: ${Math.abs(Math.round(loser.euros))} € WENIGER IM MONAT!`
    : winner && winner.euros >= 50 ? `JUBEL BEI DEN ${short(winner.label).toUpperCase()}: ${Math.round(winner.euros)} € MEHR IM MONAT!`
    : facts.signature ? `${facts.signature.rule.toUpperCase()}: DAS HABEN SIE DARAUS GEMACHT!`
    : `${facts.years === 1 ? 'EIN JAHR' : `${facts.years} JAHRE`} – UND WAS HAT ES GEBRACHT?`;
  const precarious = [...facts.winners, ...facts.losers].find(group => group.id === 'precarious');
  const taz = facts.archetype.id === 'blockade' ? 'Viel gewollt, wenig gekonnt'
    : facts.archetype.id === 'resistance' ? 'Der Sturz als Programm'
    : facts.archetype.id === 'bench' ? 'Nicht regiert, aber nicht stumm'
    : precarious && precarious.euros >= 50 ? 'Ein bisschen Umverteilung. Immerhin.'
    : precarious && precarious.euros <= -25 ? 'Gespart wurde wieder unten'
    : facts.signature ? `${facts.signature.rule}: Mehr war wohl nicht drin`
    : 'Die Macht und ihre Kompromisse';
  const faz = facts.debt && facts.debt.to - facts.debt.from >= 5 ? `Die Rechnung kommt später: Schuldenquote steigt auf ${de(facts.debt.to, 0)} Prozent`
    : facts.debt && facts.debt.from - facts.debt.to >= 2 ? `Solide gewirtschaftet: Schuldenquote sinkt auf ${de(facts.debt.to, 0)} Prozent`
    : facts.signature ? `${facts.signature.rule}: Was bleibt, was es kostet`
    : facts.governing ? 'Bilanz einer Regierungszeit' : 'Bilanz einer Oppositionszeit';
  return [{ paper: 'BILD', headline: bild }, { paper: 'taz', headline: taz }, { paper: 'FAZ', headline: faz }];
}

const ENDING_LINES: Record<EraBalance['ending'], string> = {
  election: 'Nach der Wahl abgetreten.',
  resignation: 'Auf eigenen Wunsch abgetreten.',
  party_revolt: 'Von der eigenen Basis gestürzt.',
  coalition_collapse: 'Die Koalition ist zerbrochen.',
  ongoing: 'Noch im Amt.',
};

/** The whole era in one object, read once at the end (or at any time, for a look ahead). */
export function eraBalance(state: GameState): EraBalance | null {
  const facts = milestoneFacts(state);
  if (!facts) return null;
  const world = facts.world;
  const player = facts.player;
  const partyName = world.actors[player]?.displayName ?? player;
  const terms = state.campaign.terms ?? [];
  const result = state.campaign.result;
  const ending: EraBalance['ending'] = result ? result.reason : 'ongoing';
  // A game stopped on election night has not begun the next term.
  const termCount = Math.max(1, terms.length + (world.meta.formationPending ? 0 : 1));

  // Time in office: by the term each month fell in; the chancellery by who led at a term's end (and now).
  let monthsGoverning = 0;
  for (let round = world.meta.startRound; round < world.meta.round; round++) if (facts.governedAt(round)) monthsGoverning++;
  const monthsChancellery = terms.filter(term => term.governing && term.chancellor === player).reduce((sum, term) => sum + Math.max(0, term.election.round - term.from), 0)
    + (governs(world) && world.meta.chancellorParty === player && !world.meta.formationPending ? Math.max(0, world.meta.round - (world.meta.governmentSince ?? world.meta.startRound)) : 0);

  const statuses = milestones(state);
  const points = legacyPoints(statuses);
  const { rank, next } = rankFor(points);
  const done = (id: string) => statuses.find(status => status.id === id)?.done ?? false;

  const changes = eraChanges(world);
  const ownChanges = changes.filter(change => change.by === 'player');
  const failed = facts.own.filter(proposal => proposal.status === 'failed');
  const archetype = archetypeOf({
    ending, monthsGoverning, months: facts.months, toppled: done('toppled'), constitution: done('constitution'),
    enacted: facts.enacted.length, failed: failed.length, rules: ownChanges.length, chancellery: monthsChancellery >= 12,
  });

  const all = groups(world);
  const winners = all.filter(group => group.euros >= 10).slice(0, 3);
  const losers = all.filter(group => group.euros <= -10).reverse().slice(0, 3);
  const problemList = problems(world);
  const eased = problemList.filter(entry => entry.from - entry.to >= 0.05).sort((a, b) => (b.from - b.to) - (a.from - a.to)).slice(0, 3);
  const worsened = problemList.filter(entry => entry.to - entry.from >= 0.05).sort((a, b) => (b.to - b.from) - (a.to - a.from)).slice(0, 3);

  // The goals: the current ones (measured at the end), else those of the last term.
  const goalEvaluations = result?.goals?.length ? result.goals : (world.goals ?? []).map(goal => evaluateGoal(state, goal));
  const lastTermGoals = terms.at(-1)?.goals ?? [];
  const goalSet = goalEvaluations.length ? goalEvaluations : lastTermGoals;
  const goals = { met: goalSet.filter(goal => goal.met).length, total: goalSet.length };

  const start2025 = (ELECTION_2025.results as Record<string, { percentage: number }>)[player]?.percentage ?? null;
  const lastElection = world.meta.elections?.at(-1);
  const vote = lastElection && (result?.reason === 'election' || world.meta.formationPending)
    ? { from: start2025, to: lastElection.shares[player] ?? 0, atElection: true }
    : { from: start2025, to: (state.polls as Record<string, number>)[player] ?? world.variables[`poll.${player}`] ?? 0, atElection: false };

  // The price: what the era cost, said plainly (and what it saved, where it did).
  const price: EraLine[] = [];
  const debtHistory = world.history['debt.ratio'];
  const debt = debtHistory?.length && world.variables['debt.ratio'] !== undefined ? { from: debtHistory[0], to: world.variables['debt.ratio'] } : null;
  if (debt && Math.abs(debt.to - debt.from) >= 1) {
    price.push(debt.to > debt.from
      ? { text: `Die Schulden des Bundes stiegen von ${de(debt.from, 0)} auf ${de(debt.to, 0)} % des BIP.`, tone: 'cost' }
      : { text: `Die Schulden des Bundes sanken von ${de(debt.from, 0)} auf ${de(debt.to, 0)} % des BIP.`, tone: 'gain' });
  }
  const behind = all.filter(group => group.euros <= -25);
  if (behind.length) {
    const most = behind[behind.length - 1];
    price.push({ text: `${behind.length} von ${all.length} Gruppen haben am Ende weniger im Monat als 2025, am meisten ${most.label} (${euros(most.euros)}).`, tone: 'cost' });
  } else if (all.length) price.push({ text: 'Keine Gruppe hat am Ende spürbar weniger im Monat als 2025.', tone: 'gain' });
  if (worsened.length) price.push({ text: `Schärfer geworden: ${worsened.map(entry => entry.label).join(', ')}.`, tone: 'cost' });
  const members = world.history[`members.${player}`];
  if (members?.length && Math.abs(state.memberApproval - members[0]) >= 8) {
    price.push(state.memberApproval < members[0]
      ? { text: `Deine Basis ist unzufriedener als zu Beginn: ${Math.round(members[0])} → ${Math.round(state.memberApproval)}.`, tone: 'cost' }
      : { text: `Deine Basis steht stärker hinter dir als zu Beginn: ${Math.round(members[0])} → ${Math.round(state.memberApproval)}.`, tone: 'gain' });
  }
  if (failed.length) price.push({ text: `${failed.length} ${failed.length === 1 ? 'eigener Entwurf ist' : 'eigene Entwürfe sind'} gescheitert${failed.length ? `, zuletzt „${[...failed].sort((a, b) => decided(b) - decided(a))[0].title}“` : ''}.`, tone: 'cost' });
  const conceded = facts.enacted.filter(proposal => proposal.amendments?.length || proposal.mediated).length;
  if (conceded) price.push({ text: `${conceded} ${conceded === 1 ? 'Gesetz kam' : 'Gesetze kamen'} nur mit Zugeständnissen durch.`, tone: 'neutral' });
  const ownInstitutions = new Set(facts.enacted.flatMap(proposal => proposal.changes.map(change => change.institution)));
  const annulled = (world.proposals ?? []).filter(proposal => isCourtCase(world, proposal) && proposal.status === 'enacted' && proposal.changes.some(change => ownInstitutions.has(change.institution)));
  if (annulled.length) price.push({ text: `Karlsruhe hat ${annulled.length === 1 ? 'eines deiner Gesetze' : `${annulled.length} deiner Gesetze`} gekippt.`, tone: 'cost' });
  const promises = (world.proposals ?? []).flatMap(proposal => proposal.status === 'enacted' ? (proposal.brokenPromises ?? []).filter(entry => entry.party === player) : []);
  if (promises.length) price.push({ text: `Gebrochene Versprechen: ${[...new Set(promises.map(entry => entry.label))].slice(0, 3).join(', ')}.`, tone: 'cost' });
  const broken = terms.filter(term => term.election.early && term.governing).length;
  if (broken) price.push({ text: broken === 1 ? 'Eine Koalition ist unter dir zerbrochen.' : `${broken} Koalitionen sind unter dir zerbrochen.`, tone: 'cost' });
  if (vote.from !== null) {
    const delta = vote.to - vote.from;
    price.push({ text: `${partyName}: ${de(vote.from)} % bei der Wahl 2025, ${de(vote.to)} % ${vote.atElection ? 'bei der letzten Wahl' : 'in den Umfragen am Ende'}.`, tone: delta > 0.5 ? 'gain' : delta < -0.5 ? 'cost' : 'neutral' });
  }

  const signature = ownChanges[0] ?? null;
  const from = calendarYear(world, world.meta.startRound);
  const to = calendarYear(world, world.meta.round);
  const years = Math.max(1, Math.round(facts.months / 12));
  const voices = eraVoices({ winners, losers, signature, debt, archetype, years, governing: monthsGoverning > 0 });

  // The moments that made it: elections and milestones with a date, in order.
  const moments: EraMoment[] = [
    ...(world.meta.elections ?? []).map((election): EraMoment => ({ round: election.round, when: monthLabel(world, election.round), text: `${election.early ? 'Vorgezogene ' : ''}Bundestagswahl: ${partyName} ${de(election.shares[player] ?? 0)} %` })),
    ...statuses.filter(status => status.done && status.round !== undefined).map(status => ({ round: status.round!, when: monthLabel(world, status.round!), text: status.title, tier: status.tier })),
  ].sort((a, b) => a.round - b.round || Number(!a.tier) - Number(!b.tier));
  if (result) moments.push({ round: world.meta.round, when: monthLabel(world, world.meta.round), text: ENDING_LINES[ending] });

  const numbers = [
    { label: facts.enacted.length === 1 ? 'Gesetz' : 'Gesetze', value: String(facts.enacted.length) },
    { label: ownChanges.length === 1 ? 'Regel verändert' : 'Regeln verändert', value: String(ownChanges.length) },
    { label: years === 1 ? 'Jahr' : 'Jahre', value: String(years) },
    ...(goals.total ? [{ label: 'Ziele erreicht', value: `${goals.met}/${goals.total}` }] : []),
  ];
  const doneCount = statuses.filter(status => status.done).length;
  const share = [
    'Mehrheiten · Meine Ära',
    `${partyName} ${from}–${to} · „${archetype.title}“`,
    [termCount > 1 ? `🏛️ ${termCount} Legislaturen` : null, monthsChancellery >= 12 ? `👑 ${Math.round(monthsChancellery / 12)} ${Math.round(monthsChancellery / 12) === 1 ? 'Jahr' : 'Jahre'} Kanzleramt` : null, monthsGoverning === 0 ? '🪑 Opposition' : null].filter(Boolean).join(' · '),
    `📜 ${facts.enacted.length} Gesetze · 🔁 ${ownChanges.length} Regeln${goals.total ? ` · 🎯 ${goals.met}/${goals.total} Ziele` : ''}`,
    `🏅 ${doneCount} Meilensteine · Urteil: ${rank.title} (${points})`,
  ].filter(line => line.length > 0).join('\n');

  return {
    party: player, partyName, from, to, months: facts.months, monthsGoverning, monthsChancellery, terms: termCount, ending, archetype,
    points, rank, next, milestones: statuses, numbers, changes: changes.slice(0, 6), changesTotal: changes.length, winners, losers, eased, worsened,
    price, remains: eraRemains(world), voices, moments, share, goals, vote,
  };
}

/** A milestone's points, for the screen. */
export const pointsOf = (status: MilestoneStatus) => TIER_POINTS[status.tier];
