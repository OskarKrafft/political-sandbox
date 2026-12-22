/**
 * The party conference as an event screen (concept art round 5, "Parteitag"):
 * a read-only projection of the pending motion, its forecast wing by wing,
 * the speakers and the leadership's moves with the reasons they are blocked.
 */

import type { Actor, ConferenceMotion, ConferenceMove, Person, Proposal, World } from '@/lib/types/world';
import { amendmentMover, motionForecast, wingIsPlural, type MotionForecast } from './world/conference';
import { assignmentBlockReason } from './world/people';
import { officesOf } from './world/people-core';

export interface Speaker {
  person: Person; wing: string | null; role: string; note: string; atLectern?: boolean;
  /** Speaks for the player's move. */
  yours?: boolean;
}

export interface ConferenceMoveView {
  move: ConferenceMove;
  title: string;
  hint: string;
  person: Person | null;
  blocked: string | null;
  /** The forecast if the leadership made this move. */
  after: MotionForecast | null;
}

export interface ConferenceView {
  motion: ConferenceMotion;
  wing: Actor;
  proposal: Proposal | null;
  mover: Person | null;
  /** Who carries out the player's answer, once there is one. */
  responder: Person | null;
  forecast: MotionForecast;
  /** "knapp dahinter", "klar vorn" … */
  standing: { word: string; ahead: boolean; missing: number };
  speakers: Speaker[];
  moves: ConferenceMoveView[];
  /** One sentence on who decides and what they want. */
  swingNote: string | null;
}

const roleOf = (world: World, person: Person): string => {
  const held = officesOf(world.people!, person.id);
  return held.length ? held.map(office => (office.kind === 'minister' ? `Ministerium ${office.label}` : office.label)).join(' · ') : person.background.split(/[;.]/)[0];
};

function standing(forecast: MotionForecast): ConferenceView['standing'] {
  const margin = forecast.finalYes - forecast.needed;
  const ahead = margin >= 0;
  const close = Math.abs(margin) <= 40;
  return { word: close ? 'knapp' : 'klar', ahead, missing: Math.max(0, forecast.needed - forecast.yes) };
}

/** The pending motion as the conference screen shows it, or null. */
export function conferenceView(world: World): ConferenceView | null {
  const people = world.people;
  const motion = people?.motion;
  if (!people || !motion || !world.actors[motion.wing]) return null;
  const wing = world.actors[motion.wing];
  const proposal = (world.proposals ?? []).find(entry => entry.id === motion.proposal) ?? null;
  const mover = motion.mover ? people.persons[motion.mover] ?? null : null;
  const forecast = motionForecast(world, motion);
  const chairId = Object.values(people.offices).find(office => office.kind === 'party_chair')?.holder ?? null;
  const secretaryId = Object.values(people.offices).find(office => office.kind === 'general_secretary')?.holder ?? null;
  const chair = chairId ? people.persons[chairId] : null;
  const amender = amendmentMover(world, motion);
  const referrer = [chairId, secretaryId].map(id => (id ? people.persons[id] : null))
    .find(person => person && !assignmentBlockReason(world, person.id, { kind: 'conference', move: 'refer' })) ?? (secretaryId ? people.persons[secretaryId] : chair);
  const make = (move: ConferenceMove, person: Person | null, title: string, hint: string): ConferenceMoveView => {
    const blocked = person ? assignmentBlockReason(world, person.id, { kind: 'conference', move }) : 'Niemand im Team kann das gerade übernehmen.';
    const after = !blocked && person ? motionForecast(world, { ...motion, response: { move, person: person.id } }) : null;
    return { move, title, hint, person, blocked, after };
  };
  const moves = [
    make('speech', chair, 'Selbst ans Pult', `${chair?.name ?? 'Der Vorsitz'} spricht gegen die Bindung. Holt Unentschiedene; die Antragsteller nehmen es übel.`),
    make('amend', amender, `Änderungsantrag: „Ziel ja, Weg offen“`, `${amender?.name ?? 'Jemand aus einem anderen Flügel'} bringt ihn ein. Die Antragsteller bekommen ihr Ziel, du behältst Spielraum.`),
    make('refer', referrer ?? null, 'An den Parteivorstand überweisen', 'Heute Ruhe. Die Antragsteller sind verärgert, die Presse schreibt vom Kneifen.'),
  ];
  // The speakers: the mover at the lectern, then who asked to speak from another wing, then the counter-speech from the wing least for it.
  // The player's answer takes its place on the list (persona run Dec 22: a teasing "Änderungsantrag?" looked tappable, and the
  // list never showed a move).
  const response = motion.response;
  const responder = response ? people.persons[response.person] ?? null : null;
  const speakers: Speaker[] = [];
  const speaker = (person: Person, note: string, extra: Partial<Speaker> = {}): Speaker => ({ person, wing: person.wing ?? null, role: roleOf(world, person), note, ...extra });
  if (mover) speakers.push(speaker(mover, 'am Pult', { atLectern: true }));
  if (amender && amender.id !== mover?.id) speakers.push(speaker(amender, 'Wortmeldung'));
  if (responder && response) {
    const note = response.move === 'speech' ? 'deine Rede' : response.move === 'amend' ? 'dein Änderungsantrag' : 'Überweisung';
    const listed = speakers.findIndex(entry => entry.person.id === responder.id);
    if (listed >= 0) speakers[listed] = { ...speakers[listed], note: listed === 0 ? speakers[listed].note : note, yours: true };
    else speakers.splice(mover ? 1 : 0, 0, speaker(responder, note, { yours: true }));
  }
  const against = [...forecast.wings].sort((a, b) => a.lean - b.lean)[0]?.wing;
  const counter = against ? Object.values(people.persons).filter(person => !person.left && person.wing === against.id && !speakers.some(entry => entry.person.id === person.id))
    .sort((a, b) => b.popularity - a.popularity || a.id.localeCompare(b.id))[0] : null;
  if (counter) speakers.push({ person: counter, wing: counter.wing ?? null, role: roleOf(world, counter), note: 'Gegenrede' });
  const swing = forecast.swing ? forecast.wings.find(entry => entry.wing.id === forecast.swing!.id) : null;
  const swingNote = swing && swing.open > 0
    ? `${wingIsPlural(swing.wing.displayName) ? 'Die ' : ''}${swing.wing.displayName} ${wingIsPlural(swing.wing.displayName) ? 'entscheiden' : 'entscheidet'}: ${swing.open} Delegierte sind noch offen, ${swing.lean >= 0.6 ? 'mit Sympathie für den Antrag' : swing.lean <= 0.4 ? 'eher bei der Führung' : 'hin- und hergerissen zwischen Ziel und Spielraum'}.`
    : null;
  return { motion, wing, proposal, mover, responder, forecast, standing: standing(forecast), speakers, moves, swingNote };
}
