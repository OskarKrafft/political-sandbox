/**
 * Who wants something of the player, and what they say (review of December 29, 2026, finding 13: politics is people, and
 * the desk had none). Each matter on the desk is spoken for by the person it concerns: a leading figure of the party
 * that brought a motion, the partner's figure who blocks a bill and why, the player's minister in charge, the challenger.
 *
 * A projection. The game writes the lines, no model does, and a line only says what the world already holds: how the
 * votes stand, why a decider refuses, what line is set. Where nobody fits (an old save without figures, a body without
 * a face) there is no voice; nobody is made up. Persons are fictional (owner, December 15, 2026).
 */

import type { CampaignDilemma } from '../types/campaign';
import type { ActorVote, Person, Proposal, StageRecord, World, WorldChange } from '../types/world';
import type { MotionView } from './motions';
import type { SuggestedTalk } from './team';
import { withoutNumbers } from '../text/model-numbers';
import { changeImpact } from './world/legislation';
import { withArticle } from './world/party-names';

export interface DeskVoice {
  person: Pick<Person, 'id' | 'name' | 'party' | 'real'>;
  /** What they say to the player, in one or two short sentences. */
  says: string;
}

/** The issue a set of changes moves most, or null when it moves none. */
export function mainIssue(world: World, changes: WorldChange[]): string | null {
  if (!changes.length) return null;
  const course = changeImpact(world, changes).course;
  return Object.entries(course).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]?.[0] ?? null;
}

/** The same matter always gets the same choice among several (never the game's random numbers). */
function pick<T>(list: T[], key: string): T {
  let hash = 0x811c9dc5;
  for (let index = 0; index < key.length; index++) hash = Math.imul(hash ^ key.charCodeAt(index), 0x01000193) >>> 0;
  return list[hash % list.length];
}

const voice = (person: Person | undefined | null, says: string): DeskVoice | undefined =>
  person ? { person: { id: person.id, name: person.name, party: person.party, real: person.real }, says } : undefined;

/** Who speaks for a party in Berlin: its chairs, its group's leaders, its general secretary. */
const LEADS = /vorsitz|sprecher|generalsekretär|spitzenkandidat|landesgruppe/i;

/** A leading figure of another party; which one follows from the matter, so that not one face speaks for all of them. */
export function figureOf(world: World, party: string, key: string): Person | null {
  const figures = Object.values(world.people?.figures ?? {}).filter(person => person.party === party).sort((a, b) => a.id.localeCompare(b.id));
  const leads = figures.filter(person => LEADS.test(person.role ?? person.background));
  const from = leads.length ? leads : figures;
  return from.length ? pick(from, key) : null;
}

/** The person in one of the player's offices, the first of them that is filled. */
function inOffice(world: World, ...offices: (string | null | undefined)[]): Person | null {
  const people = world.people;
  for (const id of offices) {
    const holder = id ? people?.offices[id]?.holder : null;
    if (holder && people?.persons[holder]) return people.persons[holder];
  }
  return null;
}

/** The player's minister in charge of an issue, else who leads the group. */
const inCharge = (world: World, issue: string | null): Person | null =>
  inOffice(world, issue && world.issues[issue] ? `minister:${world.issues[issue].ministry}` : null, 'group_leader', 'general_secretary', 'party_chair');

/** A decider's no in their own words, from the reasons the world gives for it. */
export function refusal(reason: string): string {
  const plain = withoutNumbers(reason);
  const line = plain.match(/^Rote Linie: (.+?)(?: ·.*)?$/)?.[1]?.replace(/\s*\(.*\)$/, '');
  if (line) return `${line}: Davon rücken wir nicht ab.`;
  if (/gegen ihre Linie/.test(plain)) return 'So, wie es dasteht, passt das nicht zu uns.';
  if (/greift in ihr Vertragsfeld ein/.test(plain)) return 'Laut Koalitionsvertrag ist das unser Feld.';
  if (/geht über den Koalitionsvertrag hinaus/.test(plain)) return 'Das haben wir im Koalitionsvertrag nicht vereinbart.';
  if (/nicht gegenfinanziert/.test(plain)) return 'Und wer soll das bezahlen?';
  if (/lockert die Schuldenbremse/.test(plain)) return 'An die Schuldenbremse gehen wir nicht.';
  if (/offene Rechnungen/.test(plain)) return 'Zwischen uns ist noch einiges offen. Darum nein.';
  if (/angespanntes Koalitionsklima/.test(plain)) return 'So, wie es gerade zwischen uns läuft, nicht.';
  return 'So stimmen wir nicht zu.';
}

/** The party whose no stops a bill at the stage where it fails, if a party decides there. */
function blockerAt(world: World, failed: StageRecord): [string, ActorVote] | undefined {
  return Object.entries(failed.votes?.byActor ?? {}).filter(([id, vote]) => vote.vote === 'no' && id !== world.meta.player && world.actors[id]?.kind === 'party')
    // In the Bundestag many refuse; the partner's no is the one that can be turned.
    .sort(([a, x], [b, y]) => Number(b === world.meta.partner) - Number(a === world.meta.partner) || y.weight - x.weight)[0];
}

/** The player's own bill: who stands in its way, or who carries it for the player. */
export function billVoice(world: World, proposal: Proposal, failed: StageRecord | undefined): DeskVoice | undefined {
  const governs = (world.meta.governingParties as string[]).includes(proposal.author);
  const own = inCharge(world, mainIssue(world, proposal.changes));
  if (!governs) {
    return voice(inOffice(world, 'group_leader', 'party_chair'), failed ? pick(['Eine Mehrheit haben wir nicht. Aber alle müssen dazu abstimmen.', 'Durchkommen wird er kaum. Reden werden sie trotzdem darüber.', 'Sollen sie ihn ablehnen. Dann wissen die Leute, woran sie sind.'], proposal.id) : 'Dafür gibt es gerade eine Mehrheit!');
  }
  if (!failed) return voice(own, pick(['Heute hätten wir überall eine Mehrheit. Dranbleiben!', 'Es läuft. Heute käme es durch.', 'Die Stimmen reichen, Stand heute.'], proposal.id));
  const blocker = blockerAt(world, failed);
  const figure = blocker && figureOf(world, blocker[0], proposal.id);
  if (blocker && figure) return voice(figure, refusal(blocker[1].reason));
  return voice(own, 'Uns fehlen noch Stimmen. Da müssen wir ran.');
}

/** Another party's motion, or the government's bill: what its people want from the player. */
export function motionVoice(world: World, view: MotionView): DeskVoice | undefined {
  const { proposal, line } = view;
  const person = figureOf(world, proposal.author, proposal.id);
  const governs = (world.meta.governingParties as string[]).includes(world.meta.player);
  const first = view.options[0]?.passes;
  const decides = view.options.some(option => option.passes !== first);
  const say = (...lines: string[]) => voice(person, pick(lines, proposal.id));
  if (view.chamber === 'bundesrat') return say(decides ? 'Im Bundesrat kommt es auf eure Länder an.' : 'Im Bundesrat haben wir uns schon sortiert.');
  if (line === 'yes') return say(view.government ? 'Gut, dass ihr mitgeht.' : 'Dass ihr zustimmt, vergessen wir nicht.');
  if (line === 'no') return say(view.government ? 'Dann eben ohne euch.' : 'Schade. Das Thema bleibt.');
  if (line === 'free') return say('Dann entscheiden eure Leute selbst. Immerhin.');
  if (decides) return say('Auf eure Stimmen kommt es an. Traut ihr euch?');
  if (view.government) return say(first ? 'Die Mehrheit steht. Ihr könnt trotzdem zustimmen.' : 'Uns fehlen Stimmen. Macht ihr mit?');
  if (first) return say('Das geht durch, mit euch oder ohne euch.');
  if (view.standing === 'yes') return say('Gut, dass ihr dabei seid. Reichen wird es trotzdem nicht.');
  return governs
    ? say('Ihr werdet uns überstimmen. Dann erklärt es den Leuten auch.', 'Sagt wenigstens, warum ihr dagegen seid.', 'Es wird nicht reichen. Aber dann sehen alle, wer dafür ist.')
    : say('Allein schaffen wir das nicht. Stimmt ihr mit uns?', 'Lasst uns die Regierung gemeinsam stellen.');
}

/** A situation that holds the month: the person it comes from, or the one who has to answer for it. */
export function situationVoice(world: World, dilemma: CampaignDilemma, id: string): DeskVoice | undefined {
  const { trigger } = dilemma;
  const player = world.meta.player;
  // In opposition: a rule the junior partner wants and its coalition blocks.
  if (id.startsWith('wedge:')) return voice(inOffice(world, 'group_leader', 'party_chair'), 'Da ist ein Riss in der Regierung. Nutzen wir ihn?');
  switch (trigger.kind) {
    case 'initiative':
      if (id.startsWith('firewall:') || (trigger.actor as string) === player) return voice(inOffice(world, 'group_leader', 'party_chair'), 'Die Fraktion braucht jetzt eine Linie von dir.');
      return voice(figureOf(world, trigger.actor, id), (trigger.actor as string) === world.meta.partner && (world.meta.governingParties as string[]).includes(player)
        ? 'Das ist uns wichtig. Zieht ihr mit?' : 'Wir wollen wissen, wo ihr steht.');
    case 'issue': return voice(inCharge(world, trigger.issue), pick(['Das können wir nicht aussitzen. Was ist deine Linie?', 'Alle fragen, was wir dazu sagen. Was sagen wir?', 'Eine bequeme Antwort gibt es nicht. Wofür bist du?'], id));
    case 'metric_below': return trigger.metric === 'stability'
      ? voice(world.meta.partner ? figureOf(world, world.meta.partner, id) : null, 'So geht es zwischen uns nicht weiter.')
      : voice(inOffice(world, 'general_secretary', 'party_chair'), 'An der Basis rumort es. Du musst etwas sagen.');
    case 'budget': return voice(inOffice(world, 'minister:Finanzen', 'group_leader', 'party_chair'), 'Der Haushalt muss stehen. Wo setzen wir an?');
    case 'calendar': return voice(inOffice(world, 'general_secretary', 'party_chair'), 'Jetzt schauen alle auf uns. Was zeigen wir ihnen?');
  }
}

/** The team: the person who offers a talk, or the one who keeps the diary. */
export function teamVoice(world: World, talk: SuggestedTalk | null, free: number): DeskVoice | undefined {
  if (talk && free > 0) {
    const name = world.actors[talk.actor]?.kind === 'party' ? withArticle(talk.actorName, 'dative') : talk.actorName;
    return voice(talk.person, talk.risk ? `Lass mich mit ${name} reden. Ein Anfang wäre es.` : `Lass mich mit ${name} reden. Das könnte reichen.`);
  }
  return voice(inOffice(world, 'general_secretary', 'party_chair', 'group_leader'), free > 0 ? 'Wir haben noch Leute frei. Wo sollen sie hin?' : 'Alle sind unterwegs.');
}

/** Someone of the player's own party who wants something: the challenger for the chair, the mover of a wing's motion. */
export const ownVoice = (world: World, person: string | null, says: string): DeskVoice | undefined => voice(person ? world.people?.persons[person] : null, says);
