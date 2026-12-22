/**
 * Party-conference motions (December 2026, concept art round 5, "Parteitag"):
 * a wing that wants one of the party's own pending bills and distrusts the
 * leadership moves to bind it — no compromise below the bill as drafted. The
 * delegates vote wing by wing in the next month's step; until then the
 * leadership can answer (an assignment of kind 'conference'): the chair
 * speaks, someone moves an amendment that keeps the goal and frees the way,
 * or the leadership refers the motion to the executive committee.
 *
 * Motives, not scripts: a wing files because the bill moves the world
 * towards its ideal (policy gain) and its mood towards the leadership is low;
 * every wing votes by the same two motives and its own stake as movers. A
 * wing also files when a stage ahead would refuse the bill as drafted:
 * then a softened compromise is in the air, and the wing moves to stop it. The
 * same function forecasts and decides (deterministic: undecided delegates
 * split by their wing's lean). An adopted motion binds the player: no
 * amendment that softens the bill (`amendmentBlockReason`).
 */

import type { Actor, ConferenceMotion, ConferenceMove, Narrative, PeopleState, Person, PersonId, Proposal, World } from '@/lib/types/world';
import type { Party } from '@/lib/types/enums';
import { model } from './settings';
import { actorsOfKind, wingsOf } from './model';
import { coverageTone } from './media-norm';
import { changeImpact, policyGain, previewEveryStage } from './legislation';
import { officesOf, freeSlots } from './people-core';

export interface WingVote {
  wing: Actor;
  delegates: number;
  yes: number;
  no: number;
  open: number;
  /** The wing's lean towards binding the leadership (0–1). */
  lean: number;
}

export interface MotionForecast {
  wings: WingVote[];
  yes: number;
  no: number;
  open: number;
  delegates: number;
  /** Votes needed for a majority of all delegates. */
  needed: number;
  /** The wing with the most undecided delegates: it decides. */
  swing: Actor | null;
  /** The outcome if the vote were today (the undecided split by their wing's lean). */
  outcome: 'adopted' | 'amended' | 'rejected' | 'referred';
  /** Final yes votes after the undecided split. */
  finalYes: number;
}

const sigmoid = (value: number) => 1 / (1 + Math.exp(-value));

/** The delegates per wing, by weight, summing exactly to the conference's size. */
export function delegatesByWing(world: World): { wing: Actor; delegates: number }[] {
  const wings = wingsOf(world, world.meta.player as Party);
  const total = model(world).persons.delegates;
  const weight = wings.reduce((sum, wing) => sum + wing.weight, 0) || 1;
  const seats = wings.map(wing => ({ wing, delegates: Math.floor(total * wing.weight / weight) }));
  let rest = total - seats.reduce((sum, entry) => sum + entry.delegates, 0);
  for (const entry of [...seats].sort((a, b) => b.wing.weight - a.wing.weight || a.wing.id.localeCompare(b.wing.id))) {
    if (rest <= 0) break;
    entry.delegates += 1;
    rest -= 1;
  }
  return seats;
}

/** What a wing gains from a bill, in decision units (as the conference stage weighs it). */
function stake(world: World, wing: Actor, proposal: Proposal): number {
  return model(world).legislation.policyWeight * policyGain(world, wing, changeImpact(world, proposal.changes));
}

/** How the delegates would vote on the motion today, wing by wing, with the leadership's answer counted. */
export function motionForecast(world: World, motion: ConferenceMotion): MotionForecast {
  const p = model(world).persons;
  const proposal = (world.proposals ?? []).find(entry => entry.id === motion.proposal);
  const seats = delegatesByWing(world);
  const total = seats.reduce((sum, entry) => sum + entry.delegates, 0);
  const needed = Math.floor(total / 2) + 1;
  const response = motion.response;
  const speaker = response?.move === 'speech' ? world.people?.persons[response.person] : null;
  const wings: WingVote[] = seats.map(({ wing, delegates }) => {
    const mood = world.variables[`wing.${wing.id}`] ?? 50;
    let score = (proposal ? p.motionPolicy * stake(world, wing, proposal) : 0) + p.motionMoodWeight * (50 - mood) / 50 + (wing.id === motion.wing ? p.motionOwnWing : 0);
    if (speaker) score -= p.speechWeight * (speaker.skills.media / 20) * (wing.id === motion.wing ? 0.5 : 1);
    if (response?.move === 'amend') score += p.amendBonus;
    const lean = sigmoid(p.motionSteepness * score);
    const openShare = p.motionOpen * (1 - Math.abs(2 * lean - 1));
    const open = Math.round(delegates * openShare);
    const yes = Math.round((delegates - open) * lean);
    return { wing, delegates, yes, no: delegates - open - yes, open, lean };
  });
  const yes = wings.reduce((sum, entry) => sum + entry.yes, 0);
  const no = wings.reduce((sum, entry) => sum + entry.no, 0);
  const open = wings.reduce((sum, entry) => sum + entry.open, 0);
  const finalYes = wings.reduce((sum, entry) => sum + entry.yes + Math.round(entry.open * entry.lean), 0);
  const swing = [...wings].sort((a, b) => b.open - a.open || a.wing.id.localeCompare(b.wing.id))[0]?.wing ?? null;
  const outcome = response?.move === 'refer' ? 'referred' : finalYes >= needed ? (response?.move === 'amend' ? 'amended' : 'adopted') : 'rejected';
  return { wings, yes, no, open, delegates: total, needed, swing, outcome, finalYes };
}

/** The squad's person who would move a wing's motion: the most popular of that wing, without a cabinet office first. */
function moverOf(people: PeopleState, wing: string): Person | null {
  return Object.values(people.persons).filter(person => !person.left && person.wing === wing)
    .sort((a, b) => Number(officesOf(people, a.id).some(office => office.kind === 'minister')) - Number(officesOf(people, b.id).some(office => office.kind === 'minister'))
      || b.popularity - a.popularity || a.id.localeCompare(b.id))[0] ?? null;
}

/**
 * The motion a wing would file this month, or null: on the party's own
 * pending bill that gains a wing most, when that gain is large enough, the
 * wing's mood low enough, no conference has spoken on the bill, no motion or
 * challenge is pending and the cooldown has passed.
 */
export function motionToFile(world: World, people: PeopleState, proposals: Proposal[]): ConferenceMotion | null {
  const p = model(world).persons;
  const round = world.meta.round;
  if (people.motion || people.contest) return null;
  if (people.lastMotion !== undefined && round - people.lastMotion < p.motionCooldown) return null;
  const player = world.meta.player;
  let best: { wing: Actor; proposal: Proposal; gain: number } | null = null;
  for (const proposal of proposals) {
    if (proposal.status !== 'pending' || proposal.author !== player || proposal.conference || proposal.createdRound >= round) continue;
    // A compromise is in the air when a stage ahead (the coalition committee, the Bundesrat …) would refuse the bill as drafted:
    // judged as the bill stands, with the voices raised so far (the persons speak in this very step, so nothing is anticipated).
    let atRisk: boolean | null = null;
    for (const wing of wingsOf(world, player as Party)) {
      const gain = stake(world, wing, proposal);
      if (gain < p.motionGain) continue;
      if ((world.variables[`wing.${wing.id}`] ?? 50) >= p.motionMood) {
        atRisk ??= previewEveryStage({ ...world, proposals }, proposal, undefined, { reactions: false }).some(record => !record.passed && record.kind !== 'party_conference');
        if (!atRisk) continue;
      }
      if (!best || gain > best.gain || (gain === best.gain && `${wing.id}${proposal.id}` < `${best.wing.id}${best.proposal.id}`)) best = { wing, proposal, gain };
    }
  }
  if (!best) return null;
  const mover = moverOf(people, best.wing.id);
  return {
    id: `motion:${round}:${best.wing.id}`, wing: best.wing.id, mover: mover?.id ?? null, proposal: best.proposal.id,
    title: `Antrag ${genitiveWing(best.wing.displayName)}: keine Abstriche an „${best.proposal.title}“`, filed: round, decides: round + 1,
  };
}

/** Wings named in the plural ("die Jusos wollen"). */
export const wingIsPlural = (name: string): boolean => /^(Jusos|Realos|Reformer|Nationalkonservative)/.test(name);

/** "der Jusos", "der Parlamentarischen Linken", "des Seeheimer Kreises": a wing's name in the genitive. */
export function genitiveWing(name: string): string {
  const masculine = /^(Seeheimer Kreis|Lager|Wirtschaftsflügel)/.exec(name);
  if (masculine) return `des ${name.replace(/(Kreis|Lager|Wirtschaftsflügel)/, word => (word === 'Kreis' ? 'Kreises' : `${word}s`))}`;
  return `der ${name.split(' ').map(word => (/(ische|linke|konservative|^Grüne|^Junge)$/i.test(word) ? `${word}n` : word)).join(' ')}`;
}

/** "den Jusos", "der Parlamentarischen Linken", "dem Seeheimer Kreis": a wing's name in the dative. */
export function dativeWing(name: string): string {
  if (wingIsPlural(name)) return `den ${name}`;
  if (/^(Seeheimer Kreis|Lager|Wirtschaftsflügel)/.test(name)) return `dem ${name}`;
  // Feminine names read the same in the dative as in the genitive.
  return genitiveWing(name);
}

function story(world: World, base: Omit<Narrative, 'tones'>): Narrative {
  return { ...base, tones: Object.fromEntries(actorsOfKind(world, 'media_outlet').map(outlet => [outlet.id, coverageTone(world, outlet, base)])) };
}

/**
 * The delegates decide (in the persons' step of `motion.decides`): the
 * bill's record, the wings' memory and a story. Returns the log line.
 */
export function decideMotion(world: World, motion: ConferenceMotion, proposals: Proposal[], narratives: Narrative[], remember: (wing: string, kind: 'concession' | 'unilateral', size: 1 | 2, note: string) => void): { title: string; description: string; tone: 'positive' | 'negative' | 'neutral' } | null {
  const index = proposals.findIndex(entry => entry.id === motion.proposal);
  const wing = world.actors[motion.wing];
  const round = world.meta.round;
  const player = world.meta.player as Party;
  if (index < 0 || proposals[index].status !== 'pending' || !wing) return { title: 'Parteitag: Der Antrag hat sich erledigt', description: 'Über den Entwurf ist schon entschieden.', tone: 'neutral' };
  const forecast = motionForecast({ ...world, proposals }, motion);
  const proposal = proposals[index];
  proposals[index] = { ...proposal, conference: { wing: motion.wing, round, outcome: forecast.outcome } };
  const count = `${forecast.finalYes} von ${forecast.delegates} Delegierten dafür`;
  const push = (title: string, frame: Narrative['frame'], intensity: number) =>
    narratives.push(story(world, { id: `motion:${round}:${motion.wing}`, round, title, issue: null, subject: player, frame, stance: null, channel: 'party', intensity }));
  if (forecast.outcome === 'adopted') {
    const title = `Parteitag bindet die Führung: keine Abstriche an „${proposal.title}“`;
    remember(motion.wing, 'concession', 1, title);
    push(title, 'mobilisation', 0.2);
    return { title, description: `${count}. Die Parteiführung kann dem Entwurf keine Abschwächung mehr zustimmen.`, tone: 'negative' };
  }
  if (forecast.outcome === 'amended') {
    const title = `Parteitag: Ziel ja, Weg offen bei „${proposal.title}“`;
    remember(motion.wing, 'concession', 1, title);
    push(title, 'unity', 0.15);
    return { title, description: `Der Änderungsantrag geht durch (${count}). Die Antragsteller bekommen ihr Ziel, die Führung behält Spielraum.`, tone: 'positive' };
  }
  if (forecast.outcome === 'referred') {
    const title = `Parteiführung überweist den Antrag ${genitiveWing(wing.displayName)} an den Vorstand`;
    remember(motion.wing, 'unilateral', 2, title);
    push(title, 'conflict', 0.2);
    return { title, description: `Heute Ruhe, aber die Antragsteller sind verärgert; die Presse spricht vom Kneifen.`, tone: 'neutral' };
  }
  const title = `Parteitag lehnt den Antrag ${genitiveWing(wing.displayName)} ab`;
  remember(motion.wing, 'unilateral', 1, title);
  push(title, 'conflict', 0.15);
  return { title, description: `Nur ${count}. Die Führung behält ihren Spielraum; die Antragsteller nehmen es übel.`, tone: 'positive' };
}

/** Who answers for the leadership with a move: the chair speaks; an amendment comes from a person of another wing; a referral from chair or general secretary. */
export function conferenceBlockReason(world: World, personId: PersonId, move: ConferenceMove): string | null {
  const people = world.people;
  const motion = people?.motion;
  if (!people || !motion) return 'Es liegt kein Antrag für den Parteitag vor.';
  if (motion.response) return 'Die Parteiführung hat auf diesen Antrag schon geantwortet.';
  if (motion.decides < world.meta.round) return 'Der Parteitag hat schon entschieden.';
  const held = officesOf(people, personId);
  if (move === 'speech' && !held.some(office => office.kind === 'party_chair')) return 'Ans Pult geht der Parteivorsitz.';
  if (move === 'refer' && !held.some(office => office.kind === 'party_chair' || office.kind === 'general_secretary')) return 'Überweisen kann nur die Parteiführung.';
  if (move === 'amend' && people.persons[personId]?.wing === motion.wing) return 'Ein Änderungsantrag aus dem eigenen Lager der Antragsteller wäre keiner.';
  return null;
}

/** The person best placed to move an amendment: from the wing with the most undecided delegates (not the movers), with a free assignment. */
export function amendmentMover(world: World, motion: ConferenceMotion): Person | null {
  const people = world.people;
  if (!people) return null;
  const forecast = motionForecast(world, motion);
  const order = [...forecast.wings].filter(entry => entry.wing.id !== motion.wing).sort((a, b) => b.open - a.open || a.wing.id.localeCompare(b.wing.id)).map(entry => entry.wing.id);
  for (const wing of order) {
    const person = Object.values(people.persons)
      .filter(candidate => !candidate.left && candidate.wing === wing && officesOf(people, candidate.id).some(office => freeSlots(world, office) > 0))
      .sort((a, b) => b.skills.negotiation - a.skills.negotiation || a.id.localeCompare(b.id))[0];
    if (person) return person;
  }
  return null;
}
