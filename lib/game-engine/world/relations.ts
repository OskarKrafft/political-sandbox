/**
 * People with history (owner, October 27: "relationships, rivalries,
 * careers"; vision pillar 5: "team chemistry matters ... people plot").
 *
 * Relations between persons are not authored — above all not for real
 * people: they grow from what happens in the game. Whoever is dismissed for
 * someone, passed over for an office they could fill, challenged for the
 * chair or criticised in public remembers it; whoever stands by the chair
 * under fire is remembered too. Relations fade (`people.relationHalfLife`)
 * and act through the persons' own motives — rivals criticise and challenge
 * more readily, a rival in a higher office wears on satisfaction — and
 * through the government's capacity when rivals sit in office together.
 */

import type { PeopleState, Person, PersonId, World } from '@/lib/types/world';
import { model } from './settings';

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

/** How one person stands to another (−1 rivalry … 1 trust); 0 without a history. */
export const relation = (people: Pick<PeopleState, 'persons'>, from: PersonId, to: PersonId): number => people.persons[from]?.relations?.[to] ?? 0;

/** Moves one person's relation to another; tiny relations are forgotten. */
export function shiftRelation(person: Person | undefined, to: PersonId, by: number): void {
  if (!person || person.id === to || !by) return;
  const value = clamp((person.relations?.[to] ?? 0) + by);
  const relations = { ...(person.relations ?? {}) };
  if (Math.abs(value) < 0.02) delete relations[to]; else relations[to] = value;
  person.relations = relations;
}

/** Relations fade month by month: after the half-life, half of a grudge or a bond is left. */
export function fadeRelations(world: World, people: PeopleState): void {
  const keep = Math.pow(0.5, 1 / Math.max(1, model(world).people.relationHalfLife));
  for (const person of Object.values(people.persons)) {
    if (!person.relations) continue;
    const relations: Record<PersonId, number> = {};
    for (const [other, value] of Object.entries(person.relations)) if (Math.abs(value * keep) >= 0.02) relations[other] = value * keep;
    person.relations = relations;
  }
}

/** Whether two persons are rivals: either holds a grudge at the rivalry threshold or below. */
export const rivals = (people: Pick<PeopleState, 'persons'>, a: PersonId, b: PersonId, threshold: number): boolean =>
  Math.min(relation(people, a, b), relation(people, b, a)) <= threshold;

/** Pairs of the player's office holders who are rivals. */
export function rivalsInOffice(world: World): [Person, Person][] {
  const people = world.people;
  if (!people) return [];
  const threshold = model(world).people.rivalryThreshold;
  const holders = [...new Set(Object.values(people.offices).map(office => office.holder).filter((id): id is PersonId => !!id))].sort();
  const pairs: [Person, Person][] = [];
  for (let i = 0; i < holders.length; i++) {
    for (let j = i + 1; j < holders.length; j++) {
      if (rivals(people, holders[i], holders[j], threshold)) pairs.push([people.persons[holders[i]], people.persons[holders[j]]]);
    }
  }
  return pairs;
}

/** Rivals in office together cost the government capacity (Gestaltungskraft): turf wars, leaks, slow agreement. */
export function rivalryFactor(world: World): { label: string; value: number } | null {
  const pairs = rivalsInOffice(world);
  if (!pairs.length) return null;
  const p = model(world).people;
  return {
    label: `Rivalitäten im Team: ${pairs.map(([a, b]) => `${a.name} und ${b.name}`).join(', ')}`,
    value: 1 - Math.min(p.rivalryCapacityMax, p.rivalryCapacity * pairs.length),
  };
}

export interface RelationView {
  id: PersonId;
  name: string;
  /** How the person stands to the other, and the other to them. */
  toward: number;
  from: number;
  label: 'Rivalität' | 'Spannungen' | 'Vertrauen' | 'enge Verbündete';
}

/** A person's notable relations, strongest first (for the team view). */
export function relationsOf(world: World, id: PersonId): RelationView[] {
  const people = world.people;
  if (!people) return [];
  const threshold = model(world).people.rivalryThreshold;
  const others = new Set([...Object.keys(people.persons[id]?.relations ?? {}), ...Object.values(people.persons).filter(person => person.relations?.[id] !== undefined).map(person => person.id)]);
  return [...others].filter(other => people.persons[other]).map(other => {
    const toward = relation(people, id, other);
    const from = relation(people, other, id);
    const worst = Math.min(toward, from);
    const best = Math.max(toward, from);
    const label: RelationView['label'] = worst <= threshold ? 'Rivalität' : worst <= -0.1 ? 'Spannungen' : best >= 0.4 ? 'enge Verbündete' : 'Vertrauen';
    return { id: other, name: people.persons[other].name, toward, from, label };
  }).filter(view => Math.max(Math.abs(view.toward), Math.abs(view.from)) >= 0.1)
    .sort((a, b) => Math.max(Math.abs(b.toward), Math.abs(b.from)) - Math.max(Math.abs(a.toward), Math.abs(a.from)) || a.name.localeCompare(b.name));
}
