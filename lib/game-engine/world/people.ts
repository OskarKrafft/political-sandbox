/**
 * The player's actions on their people (data model 2.10; owner, October
 * 2026: "your people are your budget"): assignments that office holders carry
 * out, appointments and reshuffles, and amendments a talk makes possible.
 *
 * Every action is an input logged in the world and replayed exactly. Its
 * effects run through existing kinds of change: acts (messages, interactions,
 * mobilisation), the talk's weight in one decider's assessment of one bill,
 * the ramp of a rule's implementation, and the persons' own state.
 */

import { numbers } from '../../text/model-numbers';
import { blockSentence, reasonWords } from '../reason-words';
import { groupDative, partyPronoun, subjectName, verbFor, withArticle } from './party-names';
import type { Party } from '@/lib/types/enums';
import type { ActorAct, ActorId, ActorVote, Assignment, AssignmentTask, Intensity, InterviewAnswer, NarrativeFrame, Office, Person, PersonId, Proposal, World, WorldChange } from '@/lib/types/world';
import { model } from './settings';
import { hasOpenProjects, hastenProjects, isDelivery } from './housing';
import { applyActs, makeNarrative } from './engine';
import { changeImpact, decideStage, euHoldouts, inComingMonth, judgeProposal, policyGain, refusesCooperation, ruleRequired, scaleChanges, withReactions } from './legislation';
import { parameterChangeText } from './changes';
import { actorsOfKind, partyIds, wingsOf } from './model';
import { chairInCabinet, fieldMatch, freeSlots, ministryFields, officeFit, officeOf, officesOf, officeTitle, secondOffice, SECOND_OFFICES, separationBars, separationWords, theOffice } from './people-core';
import { allianceOutcome, signedAlliance } from './alliances';
import { relation, rivals, shiftRelation } from './relations';
import { conferenceBlockReason, dativeWing, genitiveWing } from './conference';
import { alternativeFor, alternativeWords, exitLine } from './coalition-mood';

/**
 * Parties the player's party does not negotiate with: those it refuses to
 * cooperate with, and those that refuse it (the firewalls of 2025, traits
 * `cooperation_<party>`: the SPD rules out deals with the AfD, the Union with
 * the AfD and the Linke, and every other party with the AfD).
 */
function excludedFrom(world: World, player: Party): Set<string> {
  const refuses = (party: string, other: string) => refusesCooperation(world, party, other);
  return new Set(partyIds(world).filter(party => party !== player && (refuses(player, party) || refuses(party, player))));
}

export interface TalkTarget {
  actor: ActorId;
  label: string;
  /** Why this actor matters for the bill. */
  why: string;
}

/** Who has a say on a pending bill from here on and is worth talking to. */
export function talkTargets(world: World, proposal: Proposal): TalkTarget[] {
  if (proposal.status !== 'pending' || !world.procedures) return [];
  const stages = world.procedures[proposal.procedure]?.stages.slice(proposal.stage) ?? [];
  const player = world.meta.player;
  const governing = world.meta.governingParties;
  const excluded = excludedFrom(world, player);
  const targets: TalkTarget[] = [];
  const add = (actor: ActorId, why: string) => {
    if (!targets.some(target => target.actor === actor) && world.actors[actor]) targets.push({ actor, label: world.actors[actor].displayName, why });
  };
  for (const stage of stages) {
    if (stage.kind === 'coalition') {
      for (const party of governing) if (party !== proposal.author && !proposal.agreedBy.includes(party)) add(party, 'entscheidet im Koalitionsausschuss');
    } else if (stage.kind === 'bundestag') {
      const seats = (party: Party) => world.variables[`seats.${party}`] ?? 0;
      const total = partyIds(world).reduce((sum, party) => sum + seats(party), 0);
      const own = governing.reduce((sum, party) => sum + seats(party), 0);
      const required = stage.rule === 'majority_cast' ? Math.floor(total / 2) + 1 : ruleRequired(stage.rule, total, stage.share);
      if (own < required) {
        for (const party of partyIds(world)) {
          if (!governing.includes(party) && seats(party) > 0 && !excluded.has(party)) add(party, `Stimmen im Bundestag nötig (${required} von ${total})`);
        }
      }
      // An opposition motion (December 14, the wedge builder): the governing parties' groups decide it against their coalition discipline;
      // a talk can tip one of them into voting with the opposition (`ranksGain` weighs talks as it weighs campaigns).
      // The group that wants the motion comes first (quick check, December 23, 2026: the team sent its chair to the
      // chancellor's party, which rejects the motion on its merits, while the junior partner that wants it votes no
      // only for coalition discipline, as `wedgeOutcome` judges it).
      if (!governing.includes(proposal.author as Party)) {
        const impact = changeImpact(world, proposal.changes);
        const wish = (party: Party) => model(world).legislation.policyWeight * policyGain(world, world.actors[party], impact);
        const groups = governing.filter(party => seats(party) > 0 && !excluded.has(party)).map(party => ({ party, wish: wish(party) })).sort((a, b) => b.wish - a.wish);
        for (const { party, wish: value } of groups) {
          add(party, value >= model(world).parties.disciplineStake ? 'Regierungsfraktion, will den Antrag: stimmt sie mit dir, bricht sie die Koalitionsdisziplin' : 'Regierungsfraktion, lehnt den Antrag ab');
        }
      }
    } else if (stage.kind === 'bundesrat' && (stage.rule === 'consent' || stage.rule === 'two_thirds_votes')) {
      for (const land of actorsOfKind(world, 'land_government')) {
        for (const party of land.government ?? []) {
          // Not the player's own party (in opposition it governs in Länder too; it is not a partner to talk round).
          if (!governing.includes(party) && !excluded.has(party) && party !== player && party !== proposal.author) add(party, 'regiert in Ländern mit, deren Stimmen im Bundesrat nötig sind');
        }
      }
    } else if (stage.kind === 'party_conference') {
      const party = (world.actors[proposal.author]?.party ?? proposal.author) as Party;
      for (const wing of wingsOf(world, party)) add(wing.id, 'stimmt auf dem Parteitag ab');
    } else if (stage.kind === 'council') {
      // Diplomacy (December 14): the governments that would not vote yes in the Council, the most populous first.
      for (const state of euHoldouts(world, proposal, 'council')) add(state, 'Stimme im Rat der EU nötig (55 % der Staaten, 65 % der Bevölkerung)');
    } else if (stage.kind === 'member_states' && stage.rule !== 'ratification') {
      for (const state of euHoldouts(world, proposal, 'member_states')) add(state, 'kann die Vertragsänderung allein blockieren (Einstimmigkeit)');
    }
  }
  return targets;
}

/** The policy fields a bill touches. */
function billFields(world: World, proposal: Proposal): string[] {
  const course = changeImpact(world, proposal.changes).course;
  return Object.entries(course).filter(([, value]) => Math.abs(value) > 1e-9).map(([issue]) => world.issues[issue]?.cluster).filter((field): field is string => !!field);
}

/** What a talk by this person adds to a decider's assessment of the bill. */
export function talkValue(world: World, person: Person, proposal: Proposal, actor?: ActorId): number {
  const p = model(world).people;
  const skill = p.talkFloor + (1 - p.talkFloor) * Math.min(20, person.skills.negotiation) / 20;
  const own = billFields(world, proposal).some(field => person.fields.includes(field));
  // A chair at the cabinet table speaks for the party and the government at once: the partner listens more (owner, October 15).
  const partner = !!actor && actor !== world.meta.player && (world.meta.governingParties as string[]).includes(actor);
  const cabinet = partner && chairInCabinet(world.people, person.id) ? p.cabinetChairWeight : 1;
  return p.talkWeight * skill * (own ? p.fieldBonus : 1) * cabinet;
}

/** The office through which a person carries out a task: ministry work through the ministry, anything else through an office with time left. */
export function taskOffice(world: World, personId: PersonId, task: AssignmentTask): Office | null {
  const held = world.people ? officesOf(world.people, personId) : [];
  if (task.kind === 'ministry') return held.find(office => office.kind === 'minister') ?? null;
  // A parliamentary question is the group's: its chair files it.
  if (task.kind === 'inquiry') return held.find(office => office.kind === 'group_leader') ?? null;
  // At the party conference the chair speaks; a referral is the leadership's (chair or general secretary).
  if (task.kind === 'conference' && task.move === 'speech') return held.find(office => office.kind === 'party_chair') ?? null;
  if (task.kind === 'conference' && task.move === 'refer') return held.find(office => (office.kind === 'party_chair' || office.kind === 'general_secretary') && freeSlots(world, office) > 0) ?? held.find(office => office.kind === 'party_chair' || office.kind === 'general_secretary') ?? null;
  // An Aussprache is the party's business: its chair or general secretary calls it.
  if (task.kind === 'reconcile') return held.find(office => (office.kind === 'party_chair' || office.kind === 'general_secretary') && freeSlots(world, office) > 0) ?? held.find(office => office.kind === 'party_chair' || office.kind === 'general_secretary') ?? null;
  return held.find(office => freeSlots(world, office) > 0) ?? held[0] ?? null;
}

/**
 * The share of a bill's changes at which a decider would agree (1 = as
 * drafted), searched downwards; null if not even a small step would do or the
 * bill cannot be met halfway (switches and years only). Each share is judged
 * as the decider will meet the bill: with the campaigns and voices it would
 * still draw (`withReactions`, December 22, 2026), so that a price met is a
 * yes on the day.
 */
export function talkPrice(world: World, proposal: Proposal, actor: ActorId, extra = 0): number | null {
  const yes = (scale: number) => {
    const scaled = scale === 1 ? proposal : { ...proposal, changes: scaleChanges(world, proposal.changes, scale) };
    return judgeProposal(inComingMonth(world), withReactions(world, scaled), actor, extra)?.vote === 'yes';
  };
  if (yes(1)) return 1;
  const scalable = scaleChanges(world, proposal.changes, 0.5).some((change, index) => JSON.stringify(change) !== JSON.stringify(proposal.changes[index]));
  if (!scalable || !yes(0.05)) return null;
  let low = 0.05;
  let high = 1;
  for (let step = 0; step < 14; step++) {
    const middle = (low + high) / 2;
    if (yes(middle)) low = middle; else high = middle;
  }
  return Math.floor(low * 100) / 100;
}

/** "Mindestlohn 12,82 → 13,40 €/h" for the bill at a scale. */
export function describeChanges(world: World, changes: WorldChange[]): string {
  return changes.map(change => {
    const institution = world.institutions[change.institution];
    const definition = institution?.parameterDefinitions[change.parameter];
    if (!institution || !definition) return change.institution;
    const from = institution.parameters[change.parameter];
    const to = change.kind === 'set_parameter' ? change.value : from + change.by;
    return `${institution.label}: ${parameterChangeText(definition.label, definition.unit, from, to)}`;
  }).join(', ');
}

export interface TalkPreview {
  value: number;
  before: ActorVote | null;
  after: ActorVote | null;
  price: number | null;
  /** A governing group on an opposition motion: its vote is the Bundestag's, coalition discipline included, and a talk can only pull it across the line, not buy it with a smaller motion. */
  bound?: boolean;
}

/** What a talk would do before the player commits to it, judged on the bill as the decider will meet it (with the reactions still to come). */
/**
 * A governing group judging an opposition motion in the Bundestag: it votes with its coalition's discipline (quick
 * check, December 23, 2026: the SPD, which wants the motion, read „stimmt zu“ while it would vote no), so its vote is
 * the stage's, and a talk can pull it across the line, not buy it with a smaller motion.
 */
function boundOnMotion(world: World, proposal: Proposal, actor: ActorId): boolean {
  const governing = world.meta.governingParties as string[];
  return world.procedures?.[proposal.procedure]?.stages[proposal.stage]?.kind === 'bundestag' && !governing.includes(proposal.author) && governing.includes(actor);
}

/**
 * What a talk did with a bound group (quick check, December 23, 2026: the report said „SPD trägt den Antrag der Grünen
 * mit“ while the SPD, still short of its edge, voted no with its coalition): its Bundestag vote after the talk. It
 * votes with the player, or it wants the motion and stays with its coalition for now (the talk moved it towards the
 * edge where it breaks ranks), or it does not want it or will not work with the player at all.
 */
function boundTalkOutcome(world: World, proposal: Proposal, actor: ActorId): { outcome: string; tone: Assignment['tone'] } {
  const name = world.actors[actor]?.displayName ?? actor;
  const subject = withArticle(name, 'nominative').replace(/^./, letter => letter.toUpperCase());
  const vote = decideStage(inComingMonth(world), withReactions(world, proposal)).votes?.byActor[actor];
  if (vote?.vote === 'yes') return { outcome: `Nach heutigem Stand ${verbFor(name, 'stimmt', 'stimmen')} ${withArticle(name, 'nominative')} für deinen Antrag, gegen die Koalitionsdisziplin.`, tone: 'positive' };
  const p = model(world);
  const wish = p.legislation.policyWeight * policyGain(world, world.actors[actor], changeImpact(world, proposal.changes)) >= p.parties.disciplineStake;
  if (wish && !refusesCooperation(world, actor, proposal.author)) {
    return { outcome: `${subject} ${verbFor(name, 'will', 'wollen')} deinen Antrag, ${verbFor(name, 'stimmt', 'stimmen')} nach heutigem Stand aber mit der Koalition dagegen. Das Gespräch rückt ${partyPronoun(name)} näher an die Bruchkante.`, tone: 'neutral' };
  }
  return { outcome: `${subject} ${verbFor(name, 'bleibt', 'bleiben')} beim Nein (${vote?.reason ?? 'Koalitionsdisziplin'}).`, tone: 'negative' };
}

/** How the decider votes on the bill as it will meet it: its own judgement, or for a bound group the Bundestag's vote. */
export function talkVerdict(world: World, proposal: Proposal, actor: ActorId): ActorVote | null {
  const met = withReactions(world, proposal);
  const judged = inComingMonth(world);
  return boundOnMotion(world, proposal, actor) ? decideStage(judged, met).votes?.byActor[actor] ?? null : judgeProposal(judged, met, actor);
}

export function talkPreview(world: World, proposal: Proposal, actor: ActorId, person: Person): TalkPreview {
  const value = talkValue(world, person, proposal, actor);
  const met = withReactions(world, proposal);
  const judged = inComingMonth(world);
  // A bound group: today the stage's vote, after the talk the stage's with the talk weighed in, as the wedge builder weighs it.
  if (boundOnMotion(world, proposal, actor)) {
    const talked = { ...met, talks: [...(met.talks ?? []), { actor, person: person.id, round: world.meta.round, value }] };
    return { value, before: decideStage(judged, met).votes?.byActor[actor] ?? null, after: decideStage(judged, talked).votes?.byActor[actor] ?? null, price: null, bound: true };
  }
  return {
    value,
    before: judgeProposal(judged, met, actor),
    after: judgeProposal(judged, met, actor, value * model(world).people.repeatDecay ** (proposal.talks ?? []).filter(talk => talk.actor === actor).length),
    price: talkPrice(world, proposal, actor, value),
  };
}

/** Rules the ministry works on whose implementation is still under way. */
export function implementationsInProgress(world: World, office: Office): { institution: string; parameter: string; label: string }[] {
  if (office.kind !== 'minister' || !office.ministry) return [];
  const ownIssues = Object.values(world.issues).filter(issue => issue.ministry === office.ministry).map(issue => issue.id);
  const fields = ministryFields(office.ministry);
  const issues = new Set(ownIssues.length ? ownIssues : Object.values(world.issues).filter(issue => fields.includes(issue.cluster)).map(issue => issue.id));
  const round = world.meta.round;
  return Object.values(world.institutions).flatMap(institution => {
    if (!issues.has(institution.issue) || institution.implementationLag <= 0) return [];
    return Object.entries(institution.ramps)
      .filter(([parameter, ramp]) => isDelivery(world, institution, parameter)
        ? parameter === institution.delivery!.parameter && hasOpenProjects(world, institution.id)
        : ramp.to !== ramp.from && (round - ramp.startRound) / institution.implementationLag < 1)
      .map(([parameter]) => ({ institution: institution.id, parameter, label: `${institution.label}: ${institution.parameterDefinitions[parameter]?.label ?? parameter}` }));
  });
}

/**
 * Why the player's team cannot talk with this group this month, whoever
 * goes: only in opposition, only a group in the Bundestag the party does not
 * refuse (or that refuses it), once a month each.
 */
export function groupBlockReason(world: World, party: ActorId): string | null {
  const player = world.meta.player;
  if ((world.meta.governingParties as string[]).includes(player)) return 'Gespräche mit anderen Fraktionen führt die Opposition; in der Regierung verhandelst du im Koalitionsausschuss und über deine Entwürfe.';
  const name = world.actors[party]?.displayName ?? party;
  if (party === player || world.actors[party]?.kind !== 'party' || (world.variables[`seats.${party}`] ?? 0) <= 0) return 'Mit dieser Fraktion ist nichts zu besprechen.';
  if (excludedFrom(world, player).has(party)) return `Mit ${name} redet ihr nicht: Eine der beiden Parteien schließt die Zusammenarbeit aus.`;
  if ((world.people?.assignments ?? []).some(entry => entry.round === world.meta.round && entry.task.kind === 'group' && entry.task.party === party)) return `Mit ${name} hat dein Team diesen Monat schon gesprochen.`;
  return null;
}

/** Why the player cannot give this assignment now, or null. */
export function assignmentBlockReason(world: World, personId: PersonId, task: AssignmentTask): string | null {
  const people = world.people;
  if (!people) return 'In diesem älteren Spielstand nicht verfügbar.';
  const person = people.persons[personId];
  if (!person) return 'Unbekannte Person.';
  if (!officeOf(people, personId)) return `${person.name} hat kein Amt; Aufträge gib deinem Team in seinen Ämtern.`;
  if (task.kind === 'ministry' && !officesOf(people, personId).some(held => held.kind === 'minister')) return 'Ressortarbeit leisten nur Ministerinnen und Minister.';
  const governing = (world.meta.governingParties as string[]).includes(world.meta.player);
  if ((task.kind === 'group' || task.kind === 'inquiry') && governing) {
    return task.kind === 'group' ? 'Gespräche mit anderen Fraktionen führt die Opposition; in der Regierung verhandelst du im Koalitionsausschuss und über deine Entwürfe.' : 'Anfragen stellt die Opposition; die Regierung beantwortet sie.';
  }
  if (task.kind === 'inquiry' && !officesOf(people, personId).some(held => held.kind === 'group_leader')) return 'Anfragen stellt die Fraktion: Das ist Sache des Fraktionsvorsitzes.';
  if (task.kind === 'conference') {
    const reason = conferenceBlockReason(world, personId, task.move);
    if (reason) return reason;
  }
  if (task.kind === 'reconcile') {
    const reason = reconcileBlockReason(world, personId, task.a, task.b);
    if (reason) return reason;
  }
  const office = taskOffice(world, personId, task)!;
  if (!freeSlots(world, office)) return `${person.name} hat diesen Monat keine freien Aufträge mehr${officesOf(people, personId).length > 1 ? ' – zwei Ämter, ein Kalender' : ''}.`;
  if (task.kind === 'talk') {
    const proposal = world.proposals?.find(entry => entry.id === task.proposal);
    if (!proposal || proposal.status !== 'pending') return 'Dieser Entwurf ist nicht mehr im Verfahren.';
    if (!talkTargets(world, proposal).some(target => target.actor === task.actor)) return `Mit ${world.actors[task.actor]?.displayName ?? task.actor} ist zu diesem Entwurf nichts zu entscheiden.`;
    if ((proposal.talks ?? []).some(talk => talk.actor === task.actor && talk.person === personId)) return `${person.name} hat dieses Gespräch schon geführt.`;
  }
  if ((task.kind === 'appearance' || task.kind === 'inquiry' || task.kind === 'statement') && !world.issues[task.issue]) return 'Unbekanntes Thema.';
  if (task.kind === 'appearance' && task.answers) {
    if (!task.answers.length || task.answers.length > INTERVIEW_MAX_ANSWERS) return `Ein Interview hat eine bis ${INTERVIEW_MAX_ANSWERS} Antworten.`;
    if (task.answers.some(answer => !world.issues[answer.issue] || !ANSWER_LINES.includes(answer.line))) return 'Eine Antwort passt zu keinem Thema.';
  }
  if (task.kind === 'statement' && !ANSWER_LINES.includes(task.line)) return 'Unbekannte Linie.';
  const thisMonth = people.assignments.filter(entry => entry.round === world.meta.round);
  if (task.kind === 'alliance') {
    if (!world.alliances) return 'In diesem älteren Spielstand nicht verfügbar.';
    if (!world.actors[task.group]?.organisation) return 'Unbekannter Verband.';
    if (world.institutions[task.demand.institution]?.parameters[task.demand.parameter] === undefined) return 'Unbekannte Regel.';
    if (thisMonth.some(entry => entry.task.kind === 'alliance' && entry.task.group === task.group)) return 'Mit diesem Verband hat dein Team diesen Monat schon gesprochen.';
  }
  if (task.kind === 'group') {
    const reason = groupBlockReason(world, task.party);
    if (reason) return reason;
  }
  if (task.kind === 'inquiry' && thisMonth.some(entry => entry.task.kind === 'inquiry' && entry.task.issue === task.issue)) return 'Zu diesem Thema läuft diesen Monat schon eine Anfrage.';
  const p = model(world).people;
  if (task.kind === 'appearance' && thisMonth.filter(entry => entry.task.kind === 'appearance').length >= p.appearancesPerMonth) {
    return `Die Sendeplätze dieses Monats sind vergeben (${p.appearancesPerMonth} ${p.appearancesPerMonth === 1 ? 'Auftritt' : 'Auftritte'}); mehr Sendezeit bekommt die Partei nicht.`;
  }
  if (task.kind === 'base' && task.target === 'members' && thisMonth.filter(entry => entry.task.kind === 'base' && entry.task.target === 'members').length >= p.mobilisationsPerMonth) {
    return 'Die Mitglieder sind diesen Monat schon mobilisiert; ein zweiter Aufruf verpufft.';
  }
  if (task.kind === 'base' && task.target !== 'members' && !wingsOf(world, world.meta.player).some(wing => wing.id === task.target)) return 'Unbekannter Parteiflügel.';
  if (task.kind === 'ministry') {
    if (office.kind !== 'minister') return 'Ressortarbeit leisten nur Ministerinnen und Minister.';
    if (!implementationsInProgress(world, office).length) return 'Im Ressort läuft gerade keine Umsetzung.';
  }
  return null;
}

/**
 * Why the chair or general secretary cannot call this Aussprache now, or
 * null: only the party's leadership calls one, for two different people of
 * the squad who do not trust each other already, and not again for the same
 * pair within the cooldown.
 */
export function reconcileBlockReason(world: World, personId: PersonId, a: PersonId, b: PersonId): string | null {
  const people = world.people;
  if (!people) return 'In diesem älteren Spielstand nicht verfügbar.';
  if (a === b || !people.persons[a] || !people.persons[b]) return 'Eine Aussprache braucht zwei Menschen aus deinem Team.';
  if (people.persons[a].left || people.persons[b].left) return 'Wer die Partei verlassen hat, kommt nicht mehr an den Tisch.';
  if (!officesOf(people, personId).some(held => held.kind === 'party_chair' || held.kind === 'general_secretary')) return 'Zu einer Aussprache lädt der Parteivorsitz oder das Generalsekretariat ein.';
  const p = model(world).people;
  if (Math.min(relation(people, a, b), relation(people, b, a)) >= 0.4) return `${people.persons[a].name} und ${people.persons[b].name} vertrauen sich schon.`;
  const recent = people.assignments.some(entry => entry.task.kind === 'reconcile' && world.meta.round - entry.round < p.reconcileCooldown
    && ((entry.task.a === a && entry.task.b === b) || (entry.task.a === b && entry.task.b === a)));
  if (recent) return `Die beiden saßen gerade erst zusammen; eine neue Aussprache hat frühestens nach ${p.reconcileCooldown} Monaten Sinn.`;
  return null;
}

/** At most this many answers in one interview. */
export const INTERVIEW_MAX_ANSWERS = 5;
const ANSWER_LINES: InterviewAnswer['line'][] = ['course', 'bridge', 'sharpen'];
const LINE_WORDS: Record<InterviewAnswer['line'], string> = { course: 'Kurs gehalten', bridge: 'Brücke gebaut', sharpen: 'zugespitzt' };
/** What an answer did, in words; holding course on the issue of the player's own bill is standing by it. */
const lineWords = (world: World, answer: InterviewAnswer): string =>
  answer.line === 'course' && ownBillOn(world, answer.issue) ? 'zum eigenen Gesetz gestanden' : LINE_WORDS[answer.line];
const INTENSITIES: Intensity[] = ['low', 'medium', 'high'];
const lowerIntensity = (level: Intensity, steps: number): Intensity => INTENSITIES[Math.max(0, INTENSITIES.indexOf(level) - steps)];

/**
 * The party an answer reaches out to or sets itself apart from: the given
 * one, else in government the largest coalition partner, in opposition the
 * chancellor's party (the one the player has to beat or win over).
 */
export function answerCounterpart(world: World, partner?: ActorId): ActorId | null {
  const player = world.meta.player;
  if (partner && partner !== player && world.actors[partner]) return partner;
  const governing = world.meta.governingParties as string[];
  if (governing.includes(player)) {
    return governing.filter(party => party !== player)
      .sort((a, b) => (world.variables[`seats.${b}`] ?? 0) - (world.variables[`seats.${a}`] ?? 0) || a.localeCompare(b))[0] ?? null;
  }
  return world.meta.chancellorParty && world.actors[world.meta.chancellorParty] ? world.meta.chancellorParty : null;
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

/** The issue a bill moves the government's course on most: what the bill is about. Ties go to the issue id. */
export function billIssue(world: World, proposal: Proposal): string | null {
  const course = changeImpact(world, proposal.changes).course;
  const [issue, delta] = Object.entries(course).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]) || a[0].localeCompare(b[0]))[0] ?? [];
  return issue && world.issues[issue] && Math.abs(delta) > 1e-9 ? issue : null;
}

/** The player's own pending bill about an issue, where it would take the government's course, and in which direction. */
export interface BillLine { proposal: string; title: string; stance: number; direction: 1 | -1 }

/**
 * The first of the player's own pending bills that is about this issue
 * (`billIssue`), and the course it would set: the stance the party stands by
 * when it speaks on the issue while the bill is in the procedure.
 */
export function ownBillOn(world: World, issue: string): BillLine | null {
  for (const proposal of world.proposals ?? []) {
    if (proposal.status !== 'pending' || proposal.author !== world.meta.player || billIssue(world, proposal) !== issue) continue;
    const delta = changeImpact(world, proposal.changes).course[issue];
    return { proposal: proposal.id, title: proposal.title, stance: clamp01((world.variables[`policy.${issue}`] ?? 0.5) + delta), direction: delta > 0 ? 1 : -1 };
  }
  return null;
}

/**
 * The stance and frame of an answer (or statement) on its issue: the
 * platform; a bridge part of the way to the counterpart's ideal, told as
 * unity; or a sharpened position beyond the platform, away from the
 * counterpart, told to mobilise. Without a counterpart a bridge or a
 * sharpening falls back to the platform's stance.
 *
 * While the player's own bill on the issue is in the procedure, the
 * platform is the bill: holding course means standing by it, and a bridge or
 * a sharpening starts from it (screen audit 2: "Kurs halten" said the party's
 * ideal, "mehr öffentliche Ausgaben", while the player's own bill cut).
 */
export function answerLine(world: World, answer: InterviewAnswer): { stance: number; frame: NarrativeFrame; counterpart: ActorId | null; bill: BillLine | null; from?: number } {
  const p = model(world).people;
  const bill = ownBillOn(world, answer.issue);
  const own = bill?.stance ?? world.actors[world.meta.player].preferences.ideal[answer.issue] ?? 0.5;
  const counterpart = answer.line === 'course' ? null : answerCounterpart(world, answer.partner);
  const other = counterpart ? world.actors[counterpart].preferences.ideal[answer.issue] ?? own : own;
  if (answer.line === 'bridge') return { stance: clamp01(own + (other - own) * p.bridgeShare), frame: 'unity', counterpart, bill };
  if (answer.line === 'sharpen') {
    const away = own === other ? (own >= 0.5 ? 1 : -1) : Math.sign(own - other);
    return { stance: clamp01(own + away * p.sharpenStep), frame: 'mobilisation', counterpart, bill };
  }
  // Standing by the bill is news about its change: the press reads the way it moves, not only where it ends (G55).
  return { stance: own, frame: 'profile', counterpart: null, bill, ...(bill ? { from: world.variables[`policy.${answer.issue}`] ?? 0.5 } : {}) };
}

const growSkill = (world: World, person: Person, skill: keyof Person['skills']) => {
  person.skills[skill] = Math.min(20, person.skills[skill] + model(world).people.practiceGrowth * Math.max(0, person.potential - person.skills[skill]));
};

const clampMood = (value: number) => Math.max(0, Math.min(100, value));

/**
 * A person in office carries out an assignment this month. Talks take effect
 * on the bill's next decision; messages, interactions and mobilisation are
 * acts like any other; pushing implementation brings a rule's ramp forward.
 */
export function assign(world: World, personId: PersonId, task: AssignmentTask): World {
  if (assignmentBlockReason(world, personId, task)) return world;
  const round = world.meta.round;
  const player = world.meta.player;
  const p = model(world).people;
  const source = (title: string) => ({ id: `assignment:${personId}:${round}:${world.log.length}`, title });
  const name = world.people!.persons[personId].name;
  const original = world.people!.persons[personId];
  const officeId = taskOffice(world, personId, task)!.id;

  let acts: ActorAct[] = [];
  let title = '';
  if (task.kind === 'talk') {
    acts = [{ kind: 'interact', target: task.actor, interaction: 'consultation', size: 1 }];
    title = `${name}: Gespräch mit ${world.actors[task.actor]?.displayName ?? task.actor}`;
  } else if (task.kind === 'appearance') {
    const media = original.skills.media;
    const level: Intensity = media >= p.appearanceHigh ? 'high' : media >= p.appearanceMedium ? 'medium' : 'low';
    if (task.answers) {
      // A live interview: every answer is its own message; the first carries the person's full weight, each later one a level less (attention fades).
      acts = task.answers.map((answer, index) => {
        const { stance, frame, from } = answerLine(world, answer);
        return { kind: 'communicate', issues: [answer.issue], stance, ...(from !== undefined ? { from } : {}), frame, intensity: lowerIntensity(level, index), channel: 'tv', subject: 'self' } as ActorAct;
      });
      title = `${name}: Interview zu ${[...new Set(task.answers.map(answer => world.issues[answer.issue].label))].join(', ')}`;
    } else {
      acts = [{ kind: 'communicate', issues: [task.issue], stance: 'platform', frame: 'profile', intensity: level, channel: 'tv', subject: 'self' }];
      title = `${name}: Auftritt zu ${world.issues[task.issue].label}`;
    }
  } else if (task.kind === 'statement') {
    // A statement to the press reaches less far than prime time: one level below the person's TV weight.
    const media = original.skills.media;
    const { stance, frame, from } = answerLine(world, { issue: task.issue, line: task.line });
    acts = [{ kind: 'communicate', issues: [task.issue], stance, ...(from !== undefined ? { from } : {}), frame, intensity: lowerIntensity(media >= p.appearanceHigh ? 'high' : media >= p.appearanceMedium ? 'medium' : 'low', 1), channel: 'press', subject: 'self' }];
    title = `${name}: Erklärung zu ${world.issues[task.issue].label}`;
  } else if (task.kind === 'conference') {
    title = `${name}: ${task.move === 'speech' ? 'Rede auf dem Parteitag' : task.move === 'amend' ? 'Änderungsantrag auf dem Parteitag' : 'Antrag an den Parteivorstand überweisen'}`;
  } else if (task.kind === 'base') {
    const organisation = original.skills.organisation;
    if (task.target === 'members') {
      acts = [{ kind: 'mobilise', intensity: organisation >= p.baseLarge ? 'high' : organisation >= p.baseMedium ? 'medium' : 'low' }];
      title = `${name}: Mitglieder mobilisieren`;
    } else {
      const size = Math.min(3, (organisation >= p.baseLarge ? 3 : organisation >= p.baseMedium ? 2 : 1) + (original.wing === task.target ? 1 : 0)) as 1 | 2 | 3;
      acts = [{ kind: 'interact', target: task.target, interaction: 'consultation', size }];
      title = `${name}: Gespräch mit ${world.actors[task.target]?.displayName ?? task.target}`;
    }
  } else if (task.kind === 'group') {
    acts = [{ kind: 'interact', target: task.party, interaction: 'cooperation', size: original.skills.negotiation >= p.baseMedium ? 2 : 1 }];
    title = `${name}: Gespräch mit der Fraktion ${world.actors[task.party]?.displayName ?? task.party}`;
  } else if (task.kind === 'alliance') {
    title = `${name}: Bündnis mit ${groupDative(world.actors[task.group].displayName)}`;
  } else if (task.kind === 'inquiry') {
    // The government's own course on the issue is what the answer reveals; the press reports it as a dispute.
    const expertise = original.skills.expertise;
    acts = [{ kind: 'communicate', issues: [task.issue], stance: 'policy', frame: 'conflict', subject: 'government', channel: 'press', intensity: expertise >= p.appearanceHigh ? 'high' : expertise >= p.appearanceMedium ? 'medium' : 'low' }];
    title = `${name}: Kleine Anfrage zu ${world.issues[task.issue].label}`;
  }
  const next = acts.length ? applyActs(world, player, acts, source(title)).world : structuredClone(world);
  const people = next.people!;
  const person = people.persons[personId];
  const office = people.offices[officeId];
  let outcome = '';
  let tone: Assignment['tone'] = 'neutral';
  let price: number | undefined;

  if (task.kind === 'talk') {
    const proposal = next.proposals!.find(entry => entry.id === task.proposal)!;
    const value = talkValue(next, person, proposal, task.actor);
    proposal.talks = [...(proposal.talks ?? []), { actor: task.actor, person: personId, round, value }];
    const actorName = next.actors[task.actor]?.displayName ?? task.actor;
    // The decider answers for the bill as it will meet it, with the campaigns and voices still to come (December 22, 2026),
    // so that "trägt mit" holds on the day. Judged on a snapshot: `next` is still being written, and previews keep the
    // reactions they computed per world object.
    const snapshot: World = { ...next };
    const verdict = judgeProposal(inComingMonth(snapshot), withReactions(snapshot, proposal), task.actor);
    if (boundOnMotion(snapshot, proposal, task.actor)) {
      ({ outcome, tone } = boundTalkOutcome(snapshot, proposal, task.actor));
    } else if (verdict?.vote === 'yes') {
      outcome = `${actorName} trägt „${proposal.title}“ mit (${verdict.reason}).`;
      tone = 'positive';
      price = 1;
    } else {
      const found = talkPrice(snapshot, proposal, task.actor);
      if (found !== null) {
        price = found;
        outcome = `${actorName} wäre dabei mit ${describeChanges(next, scaleChanges(next, proposal.changes, found))}. Zum ganzen Entwurf: ${blockSentence(actorName, verdict?.reason ?? '')}`;
      } else {
        outcome = `${actorName} bleibt beim Nein: ${reasonWords(verdict?.reason ?? 'gegen ihre Linie')}.`;
        tone = 'negative';
      }
    }
    growSkill(next, person, 'negotiation');
    person.satisfaction = clampMood(person.satisfaction + (tone === 'positive' ? 4 : tone === 'neutral' ? 2 : -2));
  } else if (task.kind === 'appearance') {
    const level = acts[0].kind === 'communicate' ? acts[0].intensity : 'low';
    person.popularity = Math.min(100, person.popularity + p.popularityGain * (person.skills.media / 20) * (1 - person.popularity / 100));
    outcome = task.answers
      ? `${person.name} stellt sich im Fernsehen den Fragen zu ${[...new Set(task.answers.map(answer => next.issues[answer.issue].label))].join(', ')} (${level === 'high' ? 'starke' : level === 'medium' ? 'solide' : 'schwache'} Wirkung; ${task.answers.map(answer => lineWords(world, answer)).join(', ')}).`
      : `${person.name} vertritt die Position ${withArticle(next.actors[next.meta.player]?.displayName ?? next.meta.player, 'genitive')} zu ${next.issues[task.issue].label} im Fernsehen (${level === 'high' ? 'starke' : level === 'medium' ? 'solide' : 'schwache'} Wirkung).`;
    tone = level === 'low' ? 'neutral' : 'positive';
    growSkill(next, person, 'media');
    person.satisfaction = clampMood(person.satisfaction + 2);
  } else if (task.kind === 'conference') {
    const motion = people.motion!;
    motion.response = { move: task.move, person: personId };
    const wing = next.actors[motion.wing];
    const proposal = next.proposals?.find(entry => entry.id === motion.proposal);
    if (task.move === 'speech') {
      // Overruling the movers in public: their wing remembers it.
      wing?.memory.push({ id: `conference:${round}:${motion.wing}`, round, from: player, kind: 'unilateral', size: 1, note: `${person.name} spricht auf dem Parteitag gegen den Antrag` });
      outcome = `${person.name} geht ans Pult und wirbt gegen die Bindung: ${proposal ? `„${proposal.title}“ braucht Spielraum.` : ''}`.trim();
      growSkill(next, person, 'media');
    } else if (task.move === 'amend') {
      outcome = `${person.name} bringt einen Änderungsantrag ein: Ziel ja, Weg offen.`;
      growSkill(next, person, 'negotiation');
    } else {
      outcome = `${person.name} lässt den Antrag an den Parteivorstand überweisen. Heute Ruhe, morgen Ärger.`;
    }
    tone = 'neutral';
  } else if (task.kind === 'statement') {
    const level = acts[0].kind === 'communicate' ? acts[0].intensity : 'low';
    outcome = `${person.name} gibt eine Erklärung zu ${next.issues[task.issue].label} ab: ${lineWords(world, { issue: task.issue, line: task.line })} (${level === 'high' ? 'große' : level === 'medium' ? 'solide' : 'geringe'} Reichweite).`;
    tone = level === 'low' ? 'neutral' : 'positive';
    growSkill(next, person, 'media');
    person.satisfaction = clampMood(person.satisfaction + 1);
  } else if (task.kind === 'base') {
    const act = acts[0];
    outcome = act.kind === 'mobilise'
      ? `${person.name} mobilisiert die Mitglieder (${act.intensity === 'high' ? 'stark' : act.intensity === 'medium' ? 'spürbar' : 'wenig'}).`
      : `${person.name} spricht mit ${next.actors[(task.target as string)]?.displayName ?? task.target}${act.kind === 'interact' && act.size >= 2 ? ' – ausführlich und auf Augenhöhe' : ''}.`;
    tone = 'positive';
    growSkill(next, person, 'organisation');
    person.satisfaction = clampMood(person.satisfaction + 2);
  } else if (task.kind === 'group') {
    outcome = groupTalkOutcome(next, task.party, person.name, acts[0].kind === 'interact' ? acts[0].size : 1);
    tone = 'positive';
    growSkill(next, person, 'negotiation');
    person.satisfaction = clampMood(person.satisfaction + 2);
  } else if (task.kind === 'inquiry') {
    const level = acts[0].kind === 'communicate' ? acts[0].intensity : 'low';
    outcome = inquiryOutcome(next, task.issue, level);
    tone = level === 'low' ? 'neutral' : 'positive';
    growSkill(next, person, 'expertise');
    person.satisfaction = clampMood(person.satisfaction + 2);
  } else if (task.kind === 'alliance') {
    ({ text: outcome, tone } = allianceOutcome(world, player, task.group, task.demand));
    const alliance = signedAlliance(world, player, task.group, task.demand, round);
    if (alliance) next.alliances = [...next.alliances!, alliance];
    growSkill(next, person, 'organisation');
    person.satisfaction = clampMood(person.satisfaction + (alliance ? 3 : 0));
  } else if (task.kind === 'reconcile') {
    const gain = model(next).people.reconcileGain * person.skills.negotiation / 20;
    const a = people.persons[task.a];
    const b = people.persons[task.b];
    shiftRelation(a, b.id, gain);
    shiftRelation(b, a.id, gain);
    for (const side of [a, b]) if (side.id !== personId) side.satisfaction = clampMood(side.satisfaction + 2);
    const direct = personId === a.id || personId === b.id;
    const other = personId === a.id ? b : a;
    outcome = direct
      ? `${person.name} sucht die Aussprache mit ${other.name}: ${gain >= 0.2 ? 'Man kommt sich spürbar näher.' : 'Ein Anfang, mehr nicht.'}`
      : `${person.name} holt ${a.name} und ${b.name} an einen Tisch: ${gain >= 0.2 ? 'Sie gehen versöhnlicher auseinander.' : 'Die Stimmung bleibt kühl, aber man redet.'}`;
    tone = gain >= 0.2 ? 'positive' : 'neutral';
    growSkill(next, person, 'negotiation');
    person.satisfaction = clampMood(person.satisfaction + 1);
  } else {
    const p2 = model(next).people;
    const pushed: string[] = [];
    for (const entry of implementationsInProgress(next, office)) {
      const institution = next.institutions[entry.institution];
      if (isDelivery(next, institution, entry.parameter)) {
        if (hastenProjects(next, institution.id, p2.ministryPush)) pushed.push(entry.label);
        continue;
      }
      const ramp = institution.ramps[entry.parameter];
      const earliest = round - institution.implementationLag;
      const startRound = Math.max(earliest, ramp.startRound - p2.ministryPush);
      if (startRound < ramp.startRound) {
        institution.ramps[entry.parameter] = { ...ramp, startRound };
        pushed.push(entry.label);
      }
    }
    outcome = `Umsetzung beschleunigt: ${pushed.join(', ')}.`;
    tone = 'positive';
    growSkill(next, person, 'expertise');
    person.satisfaction = clampMood(person.satisfaction + 2);
  }

  person.history.push({ round, text: outcome, tone });
  people.assignments.push({ id: `assignment:${round}:${people.assignments.length}`, round, person: personId, office: office.id, task, outcome, tone, ...(price !== undefined ? { price } : {}) });
  next.log.push({ id: `assignment:${round}:${next.log.length}`, round, kind: 'assignment', person: personId, office: office.id, task });
  return next;
}

/** The government's junior partner while the player is in opposition (the coalition the opposition presses), or null. */
function juniorPartner(world: World): string | null {
  const governing = world.meta.governingParties as string[];
  if (governing.includes(world.meta.player) || world.meta.coalitionEndedBy) return null;
  const chancellor = world.meta.chancellorParty;
  if (!chancellor || !governing.includes(chancellor)) return null;
  return governing.filter(party => party !== chancellor)
    .sort((a, b) => (world.variables[`seats.${b}`] ?? 0) - (world.variables[`seats.${a}`] ?? 0) || a.localeCompare(b))[0] ?? null;
}

/** How the junior partner feels about its coalition, as a sentence. */
const coalitionMood = (satisfaction: number, party: string) => `${subjectName(party)} ${
  satisfaction >= 65 ? `${verbFor(party, 'ist', 'sind')} mit der Koalition zufrieden` : satisfaction >= 50 ? `${verbFor(party, 'trägt', 'tragen')} die Koalition mit, aber ohne Begeisterung`
    : satisfaction >= 35 ? `${verbFor(party, 'ist', 'sind')} in der Koalition verärgert` : `${verbFor(party, 'geht', 'gehen')} in der Koalition auf Konfrontation`}`;

/** What a talk with another group means, in words: for the junior partner a way out of its coalition, for anyone else a remembered cooperation. */
export function groupTalkOutcome(world: World, party: string, person: string, size: number): string {
  const name = world.actors[party]?.displayName ?? party;
  const depth = size >= 2 ? ' – ausführlich, mit einem Angebot' : '';
  if (juniorPartner(world) === party) {
    const satisfaction = world.variables[`satisfaction.${party}`];
    const stability = world.variables['coalition.stability'];
    const exit = exitLine(world, party).value;
    const state = satisfaction !== undefined && stability !== undefined
      ? ` ${coalitionMood(satisfaction, name)} ${numbers(`Zufriedenheit ${Math.round(satisfaction)} von 100, die Regierung hält mit ${Math.round(stability)}, unter ${Math.round(exit)} geht ${name}`)}.`
      : '';
    // How far the way out carries: by the majority behind it (December 22, 2026).
    const chancellor = world.meta.chancellorParty;
    const alternative = chancellor ? alternativeFor(world, party, world.meta.player, chancellor) : null;
    const counts = `ab dem nächsten Monat in ${withArticle(name, 'genitive')} Zufriedenheit mit der Regierung`;
    const way = !alternative ? `Ein Weg aus der Koalition wird vorstellbar: Das zählt ${counts}.`
      : alternative.when === 'now' ? `Ein Weg aus der Koalition wird vorstellbar. ${alternativeWords(world, alternative)} Das zählt ${counts}.`
      : alternative.when === 'polls' ? `Ein Weg aus der Koalition wird vorstellbar. ${alternativeWords(world, alternative)} Das zählt zum Teil ${counts}.`
      : `Einen Weg aus der Koalition sieht ${withArticle(name, 'nominative')} kaum. ${alternativeWords(world, alternative)} Das zählt nur wenig ${counts}.`;
    return `${person} spricht mit der Fraktion ${name}${depth}. ${way}${state}`;
  }
  if ((world.meta.governingParties as string[]).includes(party)) {
    return `${person} spricht mit der Fraktion ${name}${depth}. ${name} merkt es sich: Es zählt, wenn ihr einmal gemeinsam verhandelt.`;
  }
  return `${person} spricht mit der Fraktion ${name}${depth}. Die Opposition rückt zusammen; ${name} merkt es sich, falls ihr einmal gemeinsam regiert.`;
}

/** What a parliamentary question brings to light: the government's course on the issue against the player's party, and how loudly the press reports it. */
export function inquiryOutcome(world: World, issue: string, level: 'low' | 'medium' | 'high'): string {
  const definition = world.issues[issue];
  const course = world.variables[`policy.${issue}`];
  const ideal = world.actors[world.meta.player]?.preferences.ideal[issue];
  const pole = (value: number) => (value >= 0.5 ? definition.highPole : definition.lowPole);
  const gap = course !== undefined && ideal !== undefined
    ? ` Ihr Kurs liegt näher an „${pole(course)}“${Math.abs(course - ideal) >= 0.1 ? `; deine Partei will weiter Richtung „${ideal > course ? definition.highPole : definition.lowPole}“` : ', kaum weg von deiner Linie'}.`
    : '';
  return `Die Bundesregierung muss zu ${definition.label} antworten.${gap} Die Presse greift die Antwort auf (${level === 'high' ? 'starke' : level === 'medium' ? 'solide' : 'schwache'} Wirkung).`;
}

/** Why the player cannot put this person into this office, or null. */
export function appointmentBlockReason(world: World, officeId: string, personId: PersonId): string | null {
  const people = world.people;
  if (!people) return 'In diesem älteren Spielstand nicht verfügbar.';
  const office = people.offices[officeId];
  const person = people.persons[personId];
  if (!office || !person) return 'Unbekanntes Amt oder unbekannte Person.';
  if (office.holder === personId) return `${person.name} hat dieses Amt bereits.`;
  // The chair is elected by the party conference (owner, October 14): the manager fills it at the start and when it falls vacant.
  if (office.kind === 'party_chair' && office.holder) {
    return `Den Parteivorsitz wählt der Parteitag: ${people.persons[office.holder]?.name ?? 'Die Vorsitzende'} bleibt im Amt, bis sie zurücktritt oder eine Kampfkandidatur verliert.`;
  }
  // The chair may take a second office — a ministry or the group — where the party's statute allows it (owner, October 15).
  if (people.offices.party_chair?.holder === personId) {
    if (!SECOND_OFFICES.includes(office.kind)) return `${person.name} führt die Partei; ${officeTitle(office)} und Vorsitz zugleich gehen nicht.`;
    if (separationBars(world, world.meta.player, office.kind)) {
      return `Die Satzung der ${world.actors[world.meta.player]?.displayName ?? world.meta.player} trennt ${separationWords(office.kind)}: ${person.name} müsste erst den Vorsitz abgeben – oder ein Parteitag ändert die Satzung.`;
    }
  }
  if (people.contest && office.kind === 'party_chair') return 'Über den Vorsitz entscheidet gerade der Parteitag.';
  return null;
}

/**
 * The office an appointee leaves for the new one: for the chair, their second
 * office (the chair stays); none for a minister or group leader who takes the
 * vacant chair and may keep their office under the party's statute.
 */
function leftOffice(world: World, officeId: string, personId: PersonId): Office | null {
  const people = world.people!;
  if (people.offices.party_chair?.holder === personId) return secondOffice(people, personId);
  const current = officeOf(people, personId);
  if (current && people.offices[officeId]?.kind === 'party_chair' && SECOND_OFFICES.includes(current.kind) && !separationBars(world, world.meta.player, current.kind)) return null;
  return current;
}

export interface AppointmentPreview {
  /** Who leaves the office and loses it altogether. */
  dismissed: Person | null;
  /** Who moves into the appointee's former office (a swap). */
  swapped: Person | null;
  /** The appointee's former office, left vacant. */
  vacated: Office | null;
  consequences: string[];
}

/** Who would feel passed over if the person got the office: ambitious, without office, and as fit for it (October 27). */
function passedOver(people: NonNullable<World['people']>, office: Office, personId: PersonId, previousId: PersonId | null): Person[] {
  const fit = officeFit(people.persons[personId], office);
  return Object.values(people.persons).filter(other => other.id !== personId && other.id !== previousId && !other.left && !officeOf(people, other.id)
    && other.ambition >= 13 && officeFit(other, office) >= fit);
}

/** What a reshuffle would set off, before the player decides. */
export function appointmentPreview(world: World, officeId: string, personId: PersonId): AppointmentPreview {
  const people = world.people!;
  const office = people.offices[officeId];
  const person = people.persons[personId];
  const previous = office.holder ? people.persons[office.holder] : null;
  const current = leftOffice(world, officeId, personId);
  const p = model(world).people;
  const consequences: string[] = [];
  const wing = (entry: Person) => (entry.wing ? world.actors[entry.wing]?.displayName : null);
  const chair = people.offices.party_chair?.holder === personId;
  // The previous holder is the chair giving up a second office: they keep the chair.
  const chairGivesUp = !!previous && people.offices.party_chair?.holder === previous.id;
  consequences.push(`${person.name} freut sich über das Amt ${numbers(`Zufriedenheit +${p.appointment}`)}${wing(person) ? `; das gefällt ${dativeWing(wing(person)!)}` : ''}.`);
  const keeps = office.kind === 'party_chair' && !current && !!officeOf(people, personId);
  if (keeps) consequences.push(`${person.name} behält ${theOffice(officeOf(people, personId)!, true)}: Die Satzung erlaubt Vorsitz und dieses Amt zugleich – zwei Ämter, ein Kalender.`);
  if (chair && !current) {
    consequences.push(`${person.name} bleibt Parteivorsitz: zwei Ämter, ein Kalender – je Amt ein Auftrag weniger${office.kind === 'minister' ? `, weniger Fachkenntnis fürs Ressort ${numbers(`${Math.round(p.doubleOfficeFocus * 100)} %`)}, mehr Gewicht im Koalitionsausschuss; die Kompromisse der Regierung fallen auf den Vorsitz zurück` : ''}.`);
  }
  if (previous && chairGivesUp) consequences.push(`${previous.name} gibt ${theOffice(office, true)} ab und bleibt Parteivorsitz.`);
  else if (previous && current) consequences.push(`${previous.name} wechselt in ${theOffice(current, true)}.`);
  if (previous && !current && !chairGivesUp) consequences.push(`${previous.name} verliert das Amt und ist verärgert ${numbers(`Zufriedenheit −${p.dismissal}`)}${wing(previous) ? `; Unmut bei ${dativeWing(wing(previous)!)}` : ''}${previous.popularity >= 25 ? '; die Presse berichtet' : ''}.`);
  if (!previous && current) consequences.push(`Frei wird ${theOffice(current)}.`);
  if (office.kind === 'minister') consequences.push(`Einarbeitung: In den ersten ${p.settlingMonths} Monaten zählt die Fachkenntnis noch nicht voll ${numbers(`${Math.round(p.settlingFactor * 100)} %`)}${fieldMatch(person, office) ? '' : '; das Fachgebiet passt nicht'}.`);
  // People with history (October 27): grudges the reshuffle would leave, and rivals it would seat together.
  if (previous && !current && !chairGivesUp) consequences.push(`${previous.name} wird ${person.name} das nicht vergessen.`);
  const overlooked = passedOver(people, office, personId, previous?.id ?? null);
  if (overlooked.length) consequences.push(`Übergangen ${overlooked.length === 1 ? 'fühlt sich' : 'fühlen sich'} ${overlooked.map(other => other.name).join(', ')}: Sie wären ebenso geeignet.`);
  const holders = Object.values(people.offices).filter(held => held.id !== officeId && held.holder && held.holder !== personId && held.holder !== previous?.id).map(held => held.holder!);
  const rivalsAt = [...new Set(holders)].filter(id => rivals(people, personId, id, p.rivalryThreshold)).map(id => people.persons[id]?.name).filter(Boolean);
  if (rivalsAt.length) consequences.push(`Rivalität im Team: ${person.name} säße mit ${rivalsAt.join(', ')} in Ämtern – das kostet Gestaltungskraft.`);
  return { dismissed: previous && !current && !chairGivesUp ? previous : null, swapped: previous && current && !chairGivesUp ? previous : null, vacated: !previous && current ? current : null, consequences };
}

/**
 * The player puts a person into an office. Someone who held another office
 * swaps with the previous holder; a previous holder without a new office is
 * dismissed: they and their wing remember it, and a popular one makes news.
 * The appointee's wing sees itself represented.
 */
export function appoint(world: World, officeId: string, personId: PersonId): World {
  if (appointmentBlockReason(world, officeId, personId)) return world;
  const next = structuredClone(world);
  const people = next.people!;
  const round = next.meta.round;
  const player = next.meta.player;
  const p = model(next).people;
  const office = people.offices[officeId];
  const previousId = office.holder;
  const current = leftOffice(next, officeId, personId);
  const person = people.persons[personId];
  const chairGivesUp = !!previousId && people.offices.party_chair?.holder === previousId;

  office.holder = personId;
  office.since = round;
  office.appointed = true;
  // A swap: the previous holder takes the appointee's old office (the chair only one it may hold beside the chair).
  if (current) {
    const allowed = !chairGivesUp || (SECOND_OFFICES.includes(current.kind) && !separationBars(next, player, current.kind));
    current.holder = allowed ? previousId : null;
    current.since = round;
    current.appointed = true;
  }
  person.satisfaction = clampMood(person.satisfaction + p.appointment);
  person.history.push({ round, text: `Neu im Amt: ${officeTitle(office)}`, tone: 'positive' });
  // People with history (October 27): whoever could have filled the office as well and has none remembers who got it.
  for (const other of passedOver(people, office, personId, previousId)) {
    shiftRelation(other, personId, -p.grudgePassedOver);
    other.history.push({ round, text: `Übergangen: ${person.name} wird ${officeTitle(office)}`, tone: 'negative' });
  }
  if (person.wing && next.actors[person.wing]) {
    next.actors[person.wing].memory.push({ id: `appointment:${round}:${personId}`, round, from: player, kind: 'concession', size: 1, note: `${person.name} wird ${officeTitle(office)}` });
  }
  if (previousId && chairGivesUp) {
    // The chair hands over the second office and keeps the party: no dismissal.
    people.persons[previousId].history.push({ round, text: `Gibt ${theOffice(office, true)} ab, bleibt Parteivorsitz`, tone: 'neutral' });
  } else if (previousId) {
    const previous = people.persons[previousId];
    if (current) {
      previous.history.push({ round, text: `Wechsel in ${theOffice(current, true)}`, tone: 'neutral' });
    } else {
      previous.satisfaction = clampMood(previous.satisfaction - p.dismissal);
      previous.history.push({ round, text: `Aus dem Amt: ${officeTitle(office)}`, tone: 'negative' });
      shiftRelation(previous, personId, -p.grudgeReplaced);
      if (previous.wing && next.actors[previous.wing]) {
        next.actors[previous.wing].memory.push({ id: `dismissal:${round}:${previousId}`, round, from: player, kind: 'unilateral', size: previous.popularity >= 40 ? 2 : 1, note: `${previous.name} muss gehen` });
      }
      if (previous.popularity >= 25) {
        next.narratives.push(makeNarrative(next, {
          id: `dismissal:${round}:${previousId}`, round, title: `${previous.name} muss gehen`, issue: null, subject: player, frame: 'conflict',
          stance: null, channel: 'press', intensity: 0.1 + 0.2 * previous.popularity / 100,
        }));
      }
    }
  }
  next.log.push({ id: `appointment:${round}:${next.log.length}`, round, kind: 'appointment', office: officeId, person: personId, from: previousId });
  return next;
}

/** Why the player cannot amend this bill to this share, or null. */
export function amendmentBlockReason(world: World, proposalId: string, scale: number): string | null {
  const proposal = world.proposals?.find(entry => entry.id === proposalId);
  if (!proposal || proposal.status !== 'pending') return 'Dieser Entwurf ist nicht mehr im Verfahren.';
  if (proposal.author !== world.meta.player) return 'Nur eigene Entwürfe lassen sich ändern.';
  if (!(scale > 0 && scale < 1)) return 'Eine Änderung schwächt den Entwurf ab, ohne ihn aufzugeben.';
  if (proposal.conference?.outcome === 'adopted') return `Der Parteitag hat die Parteiführung gebunden: keine Abstriche an diesem Entwurf (Antrag ${genitiveWing(world.actors[proposal.conference.wing]?.displayName ?? proposal.conference.wing)}).`;
  return null;
}

/**
 * The player accepts a decider's price: the pending bill's changes are scaled
 * towards today's rules (an amendment before the next decision). The stage
 * reached and the talks held stay.
 */
export function amend(world: World, proposalId: string, actor: ActorId, personId: PersonId, scale: number): World {
  if (amendmentBlockReason(world, proposalId, scale)) return world;
  const next = structuredClone(world);
  const proposal = next.proposals!.find(entry => entry.id === proposalId)!;
  const before = proposal.changes;
  proposal.changes = scaleChanges(next, before, scale);
  proposal.amendments = [...(proposal.amendments ?? []), { round: next.meta.round, actor, person: personId, scale, before }];
  next.log.push({ id: `amendment:${next.meta.round}:${next.log.length}`, round: next.meta.round, kind: 'amendment', proposal: proposalId, actor, person: personId, scale });
  return next;
}

// ------------------------------------------------------------------
// A challenge for the chair: the manager's public backing (owner, October 14)
// ------------------------------------------------------------------

/** Why the manager cannot take a side (or stay neutral) in the pending contest now, or null. */
export function backingBlockReason(world: World, personId: PersonId | null): string | null {
  const contest = world.people?.contest;
  if (!contest) return 'Es läuft keine Kampfkandidatur.';
  if (contest.backing !== undefined) return 'Du hast dich in dieser Kampfkandidatur schon festgelegt.';
  if (personId !== null && personId !== contest.holder && personId !== contest.challenger) return 'Diese Person kandidiert nicht.';
  return null;
}

/**
 * The manager backs a side in the pending challenge for the chair, or stays
 * neutral (a logged input). Backing weighs with the delegates; the side not
 * backed takes it badly and their wing remembers, the backed side's wing sees
 * a concession. Neutrality costs nothing and wins nothing.
 */
export function backContest(world: World, personId: PersonId | null): World {
  if (backingBlockReason(world, personId)) return world;
  const next = structuredClone(world);
  const people = next.people!;
  const contest = people.contest!;
  const round = next.meta.round;
  const player = next.meta.player;
  contest.backing = personId;
  if (personId !== null) {
    const backed = people.persons[personId];
    const other = people.persons[personId === contest.holder ? contest.challenger : contest.holder];
    other.satisfaction = clampMood(other.satisfaction - model(next).people.dismissal / 2);
    other.history.push({ round, text: `Die Parteiführung stellt sich hinter ${backed.name}`, tone: 'negative' });
    if (other.wing && next.actors[other.wing]) {
      next.actors[other.wing].memory.push({ id: `backing:${round}:${other.id}`, round, from: player, kind: 'unilateral', size: 1, note: `Die Parteiführung stellt sich gegen ${other.name}` });
    }
    if (backed.wing && next.actors[backed.wing] && backed.wing !== other.wing) {
      next.actors[backed.wing].memory.push({ id: `backing:${round}:${backed.id}`, round, from: player, kind: 'concession', size: 1, note: `Die Parteiführung stellt sich hinter ${backed.name}` });
    }
  }
  next.log.push({ id: `backing:${round}:${next.log.length}`, round, kind: 'backing', person: personId });
  return next;
}
