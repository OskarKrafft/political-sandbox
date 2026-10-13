/**
 * The team as the player sees it (data model 2.10): projections of the
 * world's people for the game screen – who holds which office and has
 * assignments left, who is without office and restless, what each person has
 * developed, and which talks could still save a bill. Nothing here changes
 * the world.
 */

import type { AssignmentTask, Office, Person, Proposal, Skill, World } from '../types/world';
import { model } from './world/settings';
import { freeSlots, officeFit, officeOf, officeTitle, SKILL_LABELS, SKILLS, skillLevel } from './world/people-core';
import { judgeProposal } from './world/legislation';
import { talkPreview, talkTargets, type TalkTarget } from './world/people';

type Tone = 'positive' | 'negative' | 'warning' | 'neutral';

export interface Mood { word: string; tone: Tone }

/** How a person feels about their role, in a word (never by colour alone). */
export function personMood(person: Pick<Person, 'satisfaction'>): Mood {
  if (person.satisfaction >= 60) return { word: 'zufrieden', tone: 'positive' };
  if (person.satisfaction >= 35) return { word: 'gemischt', tone: 'neutral' };
  return { word: 'unzufrieden', tone: 'warning' };
}

/** "14,6" – a skill for experts. */
export const formatSkill = (value: number): string => value.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** What a person has developed since entering the game (skills up by at least half a point). */
export function grown(person: Person): { skill: Skill; label: string; from: number; to: number }[] {
  const initial = person.initialSkills;
  if (!initial) return [];
  return SKILLS
    .filter(skill => person.skills[skill] - initial[skill] >= 0.5)
    .map(skill => ({ skill, label: SKILL_LABELS[skill], from: initial[skill], to: person.skills[skill] }));
}

/** The two best skills in words: "Verhandlung stark · Organisation stark". */
export function strengths(person: Pick<Person, 'skills'>): string[] {
  return SKILLS.map(skill => ({ skill, value: person.skills[skill] }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 2)
    .map(entry => `${SKILL_LABELS[entry.skill]} ${skillLevel(entry.value)}`);
}

export interface TeamOffice { office: Office; person: Person | null; free: number; fit: number }

/** The offices in the order the player reads them: the party's, then the ministries. */
export function teamOffices(world: World): TeamOffice[] {
  const people = world.people;
  if (!people) return [];
  const order = (office: Office) => (office.kind === 'group_leader' ? 0 : office.kind === 'general_secretary' ? 1 : 2);
  return Object.values(people.offices)
    .sort((a, b) => order(a) - order(b))
    .map(office => {
      const person = office.holder ? people.persons[office.holder] : null;
      return { office, person, free: person ? freeSlots(world, office) : 0, fit: person ? officeFit(person, office) : 0 };
    });
}

/** People without office: the most popular first, then by name. */
export function bench(world: World): Person[] {
  const people = world.people;
  if (!people) return [];
  return Object.values(people.persons)
    .filter(person => !officeOf(people, person.id))
    .sort((a, b) => b.popularity - a.popularity || a.name.localeCompare(b.name));
}

/** Assignments the team still has this month. */
export function freeAssignments(world: World): number {
  return teamOffices(world).reduce((sum, entry) => sum + entry.free, 0);
}

export interface TeamWarning { tone: Tone; text: string; detail: string }

/** People who are unhappy enough to matter soon: passed over, ambitious, and – worse – not loyal. */
export function teamWarnings(world: World): TeamWarning[] {
  const people = world.people;
  if (!people) return [];
  const p = model(world).people;
  return Object.values(people.persons)
    .filter(person => !officeOf(people, person.id) && person.ambition > 10 && person.satisfaction < 40)
    .sort((a, b) => a.satisfaction - b.satisfaction)
    .slice(0, 3)
    .map(person => ({
      tone: 'warning' as const,
      text: `${person.name} ist unzufrieden`,
      detail: `Ohne Amt und ehrgeizig${person.loyalty < p.criticismLoyalty ? '; wenig loyal – könnte die Parteiführung öffentlich kritisieren' : ''}. Ein Amt oder eine Umbesetzung ändert das.`,
    }));
}

export interface TalkOption { proposal: Proposal; targets: TalkTarget[] }

/** The player's pending bills and whom to talk to about each. */
export function talkOptions(world: World): TalkOption[] {
  return (world.proposals ?? [])
    .filter(proposal => proposal.status === 'pending' && proposal.author === world.meta.player)
    .map(proposal => ({ proposal, targets: talkTargets(world, proposal) }))
    .filter(option => option.targets.length > 0);
}

export interface SuggestedTalk {
  person: Person;
  office: Office;
  proposal: Proposal;
  actor: string;
  actorName: string;
  reasons: string[];
  risk?: string;
}

/**
 * The advisers' talk: an own bill that a decider would reject today, and the
 * free negotiator who does best with them. Null when no such bill or nobody
 * free.
 */
export function suggestedTalk(world: World): SuggestedTalk | null {
  const free = teamOffices(world).filter(entry => entry.person && entry.free > 0);
  if (!free.length) return null;
  for (const { proposal, targets } of talkOptions(world)) {
    for (const target of targets) {
      const verdict = judgeProposal(world, proposal, target.actor);
      if (!verdict || verdict.vote === 'yes') continue;
      const candidates = free.filter(entry => !(proposal.talks ?? []).some(talk => talk.actor === target.actor && talk.person === entry.person!.id));
      const best = candidates.sort((a, b) => b.person!.skills.negotiation - a.person!.skills.negotiation)[0];
      if (!best) continue;
      const preview = talkPreview(world, proposal, target.actor, best.person!);
      const reasons = [
        `${target.label} lehnt „${proposal.title}“ heute ab: ${verdict.reason}`,
        `${best.person!.name} (${officeTitle(best.office)}) verhandelt ${skillLevel(best.person!.skills.negotiation)}`,
      ];
      const risk = preview.after?.vote === 'yes' ? undefined
        : preview.price !== null ? `Danach wäre ein Kompromiss nötig: ${Math.round(preview.price * 100)} % des Vorhabens`
        : 'Auch nach dem Gespräch ist kein Kompromiss in Sicht';
      return { person: best.person!, office: best.office, proposal, actor: target.actor, actorName: target.label, reasons, risk };
    }
  }
  return null;
}

/** "Lars Klingbeil: Gespräch mit CDU/CSU" */
export function assignmentTitle(world: World, personId: string, task: AssignmentTask): string {
  const name = world.people?.persons[personId]?.name ?? personId;
  if (task.kind === 'talk') return `${name}: Gespräch mit ${world.actors[task.actor]?.displayName ?? task.actor}`;
  if (task.kind === 'appearance') return `${name}: Auftritt zu ${world.issues[task.issue]?.label ?? task.issue}`;
  if (task.kind === 'base') return task.target === 'members' ? `${name}: Mitglieder mobilisieren` : `${name}: Gespräch mit ${world.actors[task.target]?.displayName ?? task.target}`;
  return `${name}: Umsetzung im Ressort beschleunigen`;
}
