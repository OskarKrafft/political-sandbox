/**
 * What lies on the player's desk this month (owner, December 29, 2026: „es muss einfach greifbarer werden für Spieler,
 * woher Sachen kommen, was so die Handlungsoptionen sind“). Lage showed every matter unfolded, one below the other:
 * nine phone screens with some fifty buttons, and no line said who had put a matter there. The desk is one list: each
 * matter with where it comes from, what it is and where it stands, in one sentence each; everything the matter offers
 * opens in its place. A projection of the game state: it decides nothing and holds no rule.
 */

import type { GameState } from '../types/game-state';
import type { CampaignDilemma } from '../types/campaign';
import type { Proposal, World } from '../types/world';
import { dilemmaFor } from '../game-data/campaign-events';
import { billOutlook } from './bill-outlook';
import { cockpitKpis } from './cockpit';
import { motionView, pendingMotions, type MotionView } from './motions';
import { describeCondition, describeTarget, evaluateGoal, goalVocabulary, isYesNo, measureRef, measureWords } from './goals';
import { freeAssignments, suggestedTalk } from './team';
import { billVoice, motionVoice, ownVoice, situationVoice, teamVoice, type DeskVoice } from './desk-voices';
import { motionReading } from './wedge';
import { monthLabel } from './world/fiscal';
import { previewProcedure, stagePhrase, stageVoteRound } from './world/legislation';
import { subjectName, withArticle } from './world/party-names';

export type DeskKind = 'dilemma' | 'move' | 'contest' | 'conference' | 'motion' | 'bill' | 'team';

export interface DeskItem {
  id: string;
  kind: DeskKind;
  /** The bill or motion it is about. */
  proposal?: string;
  /** Who or what put it on the desk („Die Linke beantragt“, „Dein Gesetz, seit März 2025“). */
  from: string;
  /** The party behind it, for its colour. */
  party?: string;
  title: string;
  /** Where it stands and what happens without the player. */
  line: string;
  /** `now`: holds the month; `open`: waits for the player; `may`: has a default; `runs`: under way; `done`: decided this month. */
  status: 'now' | 'open' | 'may' | 'runs' | 'done';
  /** The state in a word or two. */
  word: string;
  /** The person behind it and what they say to the player (`desk-voices.ts`); none where no one fits. */
  voice?: DeskVoice;
}

/** A title without what stands above it already: whose motion it is, and that a bill changes a law. */
function shortTitle(title: string): string {
  const short = title.replace(/^Antrag (?:der|des|von) [^:„]+: /, '').replace(/^Gesetz zur Änderung: /, '');
  return short.charAt(0).toUpperCase() + short.slice(1);
}

const nameOf = (world: World, id: string) => world.actors[id]?.displayName ?? id;

/** Why a situation arose, from its trigger. */
export function situationSource(world: World, dilemma: CampaignDilemma, id: string): { from: string; party?: string } {
  const trigger = dilemma.trigger;
  const player = world.meta.player;
  switch (trigger.kind) {
    case 'initiative':
      if (/^(wedge|firewall):/.test(id) || (trigger.actor as string) === player) return { from: 'Aus deiner Fraktion', party: player };
      return { from: `Von ${withArticle(nameOf(world, trigger.actor), 'dative')}`, party: trigger.actor };
    case 'issue': return { from: `Weil ein Thema drängt: ${world.issues[trigger.issue]?.label ?? 'die Lage im Land'}` };
    case 'metric_below': return trigger.metric === 'stability' ? { from: 'Weil die Koalition wackelt', ...(world.meta.partner ? { party: world.meta.partner } : {}) } : { from: 'Weil deine Mitglieder unzufrieden sind', party: player };
    case 'budget': return { from: `Jedes Jahr fällig: der Haushalt ${trigger.year}` };
    case 'calendar': return { from: 'Steht im Kalender' };
  }
}

const LINE_WORD = { no: 'dagegen', yes: 'dafür', free: 'mit freigegebener Abstimmung' } as const;

/** A motion before its vote: whose it is, how it stands and what the player's party does without a word from them. */
function motionItem(world: World, view: MotionView): DeskItem {
  const { proposal } = view;
  const own = nameOf(world, world.meta.player);
  const where = view.chamber === 'bundesrat' ? 'Abstimmung im Bundesrat' : 'Abstimmung';
  const same = view.options.every(option => option.passes === view.options[0].passes);
  const chance = !same ? 'Deine Stimmen entscheiden.' : view.options[0].passes ? 'Er geht so oder so durch.' : 'Er scheitert so oder so.';
  const set = view.line !== undefined;
  const without = view.chamber === 'bundesrat' ? 'Ohne dich entscheiden deine Landesregierungen selbst.' : `Ohne dich stimmt deine Partei ${LINE_WORD[view.standing]}.`;
  return {
    id: `motion:${proposal.id}`, kind: 'motion', proposal: proposal.id, party: proposal.author,
    from: view.government ? 'Gesetz der Regierung' : `Antrag ${withArticle(proposal.author === world.meta.player ? own : view.author, 'genitive')}`,
    title: shortTitle(proposal.title),
    line: `${where} ${view.decides}. ${view.government ? chance.replace(/^Er /, 'Es ') : chance} ${set ? `Deine Linie: ${LINE_WORD[view.line!]}.` : without}`,
    status: set ? 'done' : 'may', word: set ? 'Entschieden' : 'Wenn du willst',
    voice: motionVoice(world, view),
  };
}

/** The player's own bill in its procedure: which act of theirs it came from, where it is, whether it would pass today. */
function billItem(world: World, proposal: Proposal): DeskItem {
  const preview = previewProcedure(world, proposal);
  const failed = preview.find(entry => !entry.passed);
  const reading = motionReading(world, proposal, preview);
  const governs = (world.meta.governingParties as string[]).includes(proposal.author);
  const vote = stageVoteRound(world, proposal);
  const when = vote <= world.meta.round ? 'Ende dieses Monats' : `Ende ${monthLabel(world, vote)}`;
  const where = stagePhrase(world, proposal);
  const outlook = billOutlook(world, proposal, failed);
  const stages = world.procedures?.[proposal.procedure]?.stages ?? [];
  const failsAt = failed ? stages[failed.stage]?.label.replace(/ \(.*\)$/, '') : '';
  const chance = reading ? `${reading.word}.` : !failed ? 'Heute käme es überall durch.'
    : failed.stage === proposal.stage ? 'Heute würde es dort scheitern.' : `Heute würde es später scheitern: ${failsAt}.`;
  const said = `${where ? `Liegt ${where}` : 'Läuft'}, Entscheidung ${when}.`;
  return {
    id: `bill:${proposal.id}`, kind: 'bill', proposal: proposal.id, party: proposal.author,
    from: `${governs ? 'Dein Gesetz' : 'Dein Antrag'} vom ${monthLabel(world, proposal.createdRound)}`,
    title: shortTitle(proposal.title),
    line: `${said} ${chance}`,
    status: 'runs', word: reading ? 'Läuft' : outlook.passes ? 'Mehrheit' : outlook.word === 'knapp' ? 'Knapp' : 'In Gefahr',
    voice: billVoice(world, proposal, failed),
  };
}

/** The month's desk: what holds the month first, the player's own move, what has a default, what runs, the team. */
export function deskItems(state: GameState): DeskItem[] {
  const world = state.world;
  if (!world) return [];
  const items: DeskItem[] = [];
  const pending = state.campaign.pendingDilemma;
  if (pending) {
    const dilemma = dilemmaFor(pending, world);
    items.push({
      id: 'dilemma', kind: 'dilemma', ...(dilemma ? situationSource(world, dilemma, pending.dilemmaId) : { from: 'Aus der Lage' }),
      title: dilemma?.title ?? 'Politische Entscheidung', line: 'Der Monat geht erst weiter, wenn du entschieden hast.', status: 'now', word: 'Jetzt entscheiden',
      voice: dilemma ? situationVoice(world, dilemma, pending.dilemmaId) : undefined,
    });
  }
  const played = state.actionPlayed ? [...state.events].reverse().find(event => event.round === state.round.number && event.sourceActionId) : undefined;
  items.push(state.actionPlayed
    ? { id: 'move', kind: 'move', from: 'Dein Zug', party: world.meta.player, title: played?.title ?? 'Für diesen Monat gespielt', line: 'Was er bewirkt, zeigt die Monatsbilanz.', status: 'done', word: 'Gespielt' }
    : { id: 'move', kind: 'move', from: 'Dein Zug', party: world.meta.player, title: 'Was willst du diesen Monat erreichen?', line: pending ? 'Danach, wenn die Entscheidung oben gefallen ist.' : 'Ein Zug im Monat. Ohne Zug vergeht er trotzdem.', status: 'open', word: pending ? 'Danach' : 'Du bist dran' });

  const people = world.people;
  if (people?.contest) {
    const { contest } = people;
    const name = (id: string) => people.persons[id]?.name ?? id;
    const decides = monthLabel(world, contest.decides);
    items.push({
      id: 'contest', kind: 'contest', from: 'Aus deiner Partei', party: world.meta.player, title: `${name(contest.challenger)} will den Parteivorsitz von ${name(contest.holder)}`,
      line: contest.backing === undefined ? `Der Parteitag entscheidet im ${decides}. Ohne dich bleibst du neutral.` : contest.backing ? `Du stehst hinter ${name(contest.backing)}. Der Parteitag entscheidet im ${decides}.` : `Du bleibst neutral. Der Parteitag entscheidet im ${decides}.`,
      status: contest.backing === undefined ? 'may' : 'done', word: contest.backing === undefined ? 'Wenn du willst' : 'Entschieden',
      voice: ownVoice(world, contest.challenger, 'Die Partei braucht einen neuen Anfang. Ich trete an.'),
    });
  }
  if (people?.motion) {
    const { motion } = people;
    items.push({
      id: 'conference', kind: 'conference', from: `Aus deiner Partei: ${nameOf(world, motion.wing)}`, party: world.meta.player, title: shortTitle(motion.title),
      line: motion.response ? 'Deine Antwort steht. Der Parteitag stimmt ab, wenn der Monat endet.' : 'Der Parteitag stimmt ab, wenn der Monat endet. Mit einer Rede kannst du ihn noch umstimmen.',
      status: motion.response ? 'done' : 'may', word: motion.response ? 'Entschieden' : 'Wenn du willst',
      voice: ownVoice(world, motion.mover, motion.response ? 'Deine Antwort haben wir gehört. Jetzt entscheiden die Delegierten.' : 'Daran wird nichts mehr abgeschwächt.'),
    });
  }

  if (world.procedures) {
    const motions = pendingMotions(world).map(proposal => motionView(world, proposal)).filter(view => !view.firewall);
    items.push(...motions.map(view => motionItem(world, view)).sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done')));
    items.push(...ownBills(world).map(proposal => billItem(world, proposal)));
  }

  if (people && !pending) {
    const free = freeAssignments(world);
    const talk = suggestedTalk(world);
    const says = teamVoice(world, talk, free);
    const given = people.assignments.filter(entry => entry.round === world.meta.round).length;
    if (free > 0 || given > 0) {
      items.push(talk && free > 0
        ? {
          id: 'team', kind: 'team', from: 'Vorschlag aus deinem Team', party: world.meta.player,
          title: `Mit ${world.actors[talk.actor]?.kind === 'party' ? withArticle(talk.actorName, 'dative') : talk.actorName} reden`,
          line: `Es geht um „${talk.proposal.title}“. Gespräche kosten dich keinen Zug.`, status: 'may', word: 'Wenn du willst', voice: says,
        }
        : {
          id: 'team', kind: 'team', from: 'Aus deinem Team', party: world.meta.player, title: given ? 'Deine Leute sind unterwegs' : 'Deine Leute haben Zeit',
          line: free > 0 ? 'Gespräche, Auftritte, Arbeit an der Basis. Das kostet dich keinen Zug.' : 'Alle Aufträge dieses Monats sind vergeben.', status: free > 0 ? 'may' : 'done', word: free > 0 ? 'Wenn du willst' : 'Vergeben', voice: says,
        });
    }
  }
  return items;
}

/** The player's bills still in their procedure, the one that would fail today first, then the furthest along (as `focusBill` picks). */
export function ownBills(world: World): Proposal[] {
  return (world.proposals ?? [])
    .filter(proposal => proposal.status === 'pending' && proposal.author === world.meta.player && world.procedures?.[proposal.procedure])
    .map(proposal => ({ proposal, fails: previewProcedure(world, proposal).some(entry => !entry.passed) }))
    .sort((a, b) => Number(b.fails) - Number(a.fails) || b.proposal.stage - a.proposal.stage || a.proposal.createdRound - b.proposal.createdRound || a.proposal.id.localeCompare(b.proposal.id))
    .map(entry => entry.proposal);
}

/** Motions that offer the player no choice (a firewall), said in one line below the desk. */
export function settledMotions(world: World): string[] {
  if (!world.procedures) return [];
  const own = nameOf(world, world.meta.player);
  return pendingMotions(world).map(proposal => motionView(world, proposal)).filter(view => view.firewall)
    .map(view => `${view.proposal.title}: ${subjectName(own)} ${own === 'Grüne' ? 'lehnen' : 'lehnt'} ab, Abstimmung ${view.decides}.`);
}

/** The matter that is open when the month opens: what holds the month, or else the player's move. */
export const leadItem = (items: DeskItem[]): string | null => (items.find(item => item.status === 'now') ?? items.find(item => item.kind === 'move'))?.id ?? null;

export interface LeadGoal {
  text: string;
  met: boolean;
  /** Where it stands against where it should be („Heute 18,3 %, Ziel: mindestens 21 %“). */
  standing: string;
  /** How much of the way to the target is done, where a share means something. */
  share: number | null;
  /** The player's other goals. */
  others: number;
}

/** The goal the month is played for: the first one not met yet, or the first of those met. */
export function leadGoal(state: GameState): LeadGoal | null {
  const world = state.world;
  const goals = world?.goals ?? [];
  if (!world || !goals.length) return null;
  const read = goals.map(goal => ({ goal, evaluation: evaluateGoal(state, goal) }));
  const { goal, evaluation } = read.find(entry => !entry.evaluation.met) ?? read[0];
  const at = Math.max(0, evaluation.conditions.findIndex(condition => !condition.met));
  const condition = goal.conditions[at];
  const value = evaluation.conditions[at]?.value ?? NaN;
  const option = condition ? goalVocabulary(world).find(entry => entry.ref === measureRef(condition.measure)) : undefined;
  const others = goals.length - 1;
  if (!condition || !option || !Number.isFinite(value) || isYesNo(option.unit)) {
    return { text: goal.text, met: evaluation.met, standing: condition ? describeCondition(world, condition) : goal.summary, share: null, others };
  }
  // A floor on a quantity that starts at zero reads as a way; a ceiling or an index from the middle does not. The
  // party's own poll starts at its last election: 17 of 21 per cent are not four fifths of the way.
  const own = condition.measure.kind === 'variable' && condition.measure.variable === `poll.${world.meta.player}`;
  const start = own ? cockpitKpis(state).find(entry => entry.id === `poll.${world.meta.player}`)?.meter.reference?.at ?? 0 : 0;
  const share = condition.op === '>=' && condition.target > start && option.unit === '%' ? Math.max(0, Math.min(1, (value - start) / (condition.target - start))) : null;
  return { text: goal.text, met: evaluation.met, standing: `Heute ${measureWords(world, option, value)}, Ziel: ${describeTarget(world, condition)}`, share, others };
}
