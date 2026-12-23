/**
 * Persons as actors (G29; vision pillars 5 and 6; litmus L5).
 *
 * Until now the player's people only carried out assignments. Here every
 * person — the player's party and the other parties' leading figures — acts
 * on their own: speaks for or against a bill, breaks ranks with followers in
 * a Bundestag vote, criticises or backs their party's leadership, resigns,
 * challenges the chair, leaves the party.
 *
 * The engine decides what is possible and why (motives from convictions,
 * ambition, loyalty, satisfaction and the situation); who does what is chosen
 * by a model among those actions (owner: "immer KI") and logged, or — without
 * a logged choice — by the rules below. The consequences run through existing
 * channels: a voice weighs in a party's or wing's judgement of a bill,
 * dissent moves seats in a vote, stories enter the media, wings remember,
 * offices fall vacant, seats change party, a lost challenge ends the player's
 * leadership. No person writes a metric.
 */

import type { Party } from '@/lib/types/enums';
import type {
  Actor, ActorId, Contest, IssueId, MemoryEntry, Narrative, Office, PeopleState, Person, PersonAction, PersonChoice, PersonId, Proposal, World,
} from '@/lib/types/world';
import type { MechanicContext, MechanicDefinition } from './context';
import { model } from './settings';
import { actorsOfKind, issueIds, wingsOf } from './model';
import { coverageTone } from './media-norm';
import { changeImpact, isCourtCase, judgeProposal, partyDative, refusesCooperation, sharedJudgement, type ChangeImpact, type SharedJudgement } from './legislation';
import { partyAccusative, partyGenitive } from './parties';
import { chairInCabinet, officeFit, officeOf, officesOf, officesTitle, officeTitle, SECOND_OFFICES, SELF_FILLED, selfFillRound, separationBars, separationStatute } from './people-core';
import { monthLabel } from './fiscal';
import { subjectName, verbFor, withArticle } from './party-names';
import { seededHash } from './people-model';
import { combine, electionCloseness, recentCrisis, type Situational } from './situation';
import { loggedPersons } from './gm-records';
import { foundingFor } from './founding';
import { relation, shiftRelation } from './relations';
import { decideMotion, motionToFile } from './conference';

// ------------------------------------------------------------------
// Who the persons are and what they believe
// ------------------------------------------------------------------

/** Every person in the world: the player's party and the other parties' figures. */
export function allPersons(world: World): Person[] {
  const people = world.people;
  if (!people) return [];
  return [...Object.values(people.persons), ...Object.values(people.figures ?? {})].sort((a, b) => a.id.localeCompare(b.id));
}

export function findPerson(world: World, id: PersonId): Person | null {
  return world.people?.persons[id] ?? world.people?.figures?.[id] ?? null;
}

/** A person's name, or their id when they are unknown (a save from another scenario). */
export const personName = (world: World, id: PersonId): string => findPerson(world, id)?.name ?? id;

/** The actor whose ideal a person starts from: their wing, or without one their party. */
export function baseActor(world: World, person: Person): Actor | null {
  const wing = person.wing ? world.actors[person.wing] : undefined;
  if (wing && wing.party === person.party) return wing;
  return world.actors[person.party] ?? null;
}

/** Where a person stands on an issue (0–1): their wing's or party's ideal plus their own conviction. */
export function personIdeal(world: World, person: Person, issue: IssueId): number | null {
  const base = baseActor(world, person)?.preferences.ideal[issue];
  if (base === undefined) return null;
  return Math.min(1, Math.max(0, base + (person.convictions?.[issue] ?? 0)));
}

/**
 * A person's weights depend only on their wing's (or party's) salience and the
 * world's issues, so they are kept per person while both stay the same objects
 * (the engine replaces an actor or the issues when it changes them). Previews
 * ask for them for every person and every draft (`anticipatedVoices`).
 */
const weightsMemo = new WeakMap<Person, { base: Actor | null; issues: string[]; weights: Record<string, number> }>();
function salienceWeights(world: World, person: Person): Record<string, number> {
  const base = baseActor(world, person);
  const issues = issueIds(world);
  const memo = weightsMemo.get(person);
  if (memo && memo.base === base && memo.issues === issues) return memo.weights;
  const total = issues.reduce((sum, issue) => sum + (base?.preferences.salience[issue] ?? 0), 0) || 1;
  const weights = Object.fromEntries(issues.map(issue => [issue, (base?.preferences.salience[issue] ?? 0) / total]));
  weightsMemo.set(person, { base, issues, weights });
  return weights;
}

/** What a change does to a person's convictions, in decision units (as a party's policy gain in the legislation). */
export function personGain(world: World, person: Person, impact: ChangeImpact): number {
  const weights = salienceWeights(world, person);
  let gain = 0;
  for (const [issue, delta] of Object.entries(impact.course)) {
    const ideal = personIdeal(world, person, issue);
    if (ideal === null) continue;
    const current = world.variables[`policy.${issue}`] ?? 0.5;
    gain += (weights[issue] ?? 0) * ((ideal - current) ** 2 - (ideal - Math.min(1, Math.max(0, current + delta))) ** 2);
  }
  return model(world).legislation.policyWeight * gain;
}

/** How the government's course since the start sits with a person's convictions (decision units; negative: it moved away). */
export function courseStake(world: World, person: Person): number {
  const weights = salienceWeights(world, person);
  let stake = 0;
  for (const issue of issueIds(world)) {
    const ideal = personIdeal(world, person, issue);
    const now = world.variables[`policy.${issue}`];
    const start = world.variables[`reference.policy.${issue}`];
    if (ideal === null || now === undefined || start === undefined) continue;
    stake += (weights[issue] ?? 0) * ((ideal - start) ** 2 - (ideal - now) ** 2);
  }
  return model(world).legislation.policyWeight * stake;
}

/** Talents who came up during play and whose convictions are still open (owner: the Game Master decides them, adjustable). */
export function talentsWithoutConvictions(world: World): Person[] {
  return Object.values(world.people?.persons ?? {}).filter(person => !person.real && !person.convictions).sort((a, b) => a.id.localeCompare(b.id));
}

/** The issues a person cares most about (their wing's or party's salience), most important first. */
export function salientIssues(world: World, person: Person, count = 4): IssueId[] {
  const base = baseActor(world, person);
  return issueIds(world)
    .filter(issue => base?.preferences.ideal[issue] !== undefined)
    .sort((a, b) => (base!.preferences.salience[b] ?? 0) - (base!.preferences.salience[a] ?? 0) || a.localeCompare(b))
    .slice(0, count);
}

const idHash = (id: string): number => {
  let h = 2166136261;
  for (let index = 0; index < id.length; index++) h = Math.imul(h ^ id.charCodeAt(index), 16777619) >>> 0;
  return h;
};

/**
 * Convictions for a talent when no model set them (or the setting gives the
 * decision to the rules): deterministic offsets from the wing on the issues
 * the wing cares most about, within the configured spread.
 */
export function ruleConvictions(world: World, person: Person): Partial<Record<IssueId, number>> {
  const spread = model(world).persons.talentSpread;
  return Object.fromEntries(salientIssues(world, person).map((issue, index) => {
    const draw = (seededHash(world.meta.seed, idHash(person.id) % 100_000, 20 + index) % 2001) / 1000 - 1;
    return [issue, Math.round(draw * spread * 1000) / 1000];
  }));
}

/** Convictions a model proposed, held to known issues and the configured spread. */
export function boundedConvictions(world: World, convictions: Partial<Record<IssueId, number>>): Partial<Record<IssueId, number>> {
  const spread = model(world).persons.talentSpread;
  return Object.fromEntries(Object.entries(convictions)
    .filter(([issue, value]) => world.issues[issue] && typeof value === 'number' && Number.isFinite(value))
    .map(([issue, value]) => [issue, Math.max(-spread, Math.min(spread, value as number))]));
}

/** Salience-weighted distance between a person's convictions and an actor's ideal. */
export function distanceTo(world: World, person: Person, actor: Actor): number {
  const weights = salienceWeights(world, person);
  let distance = 0;
  for (const issue of issueIds(world)) {
    const own = personIdeal(world, person, issue);
    const other = actor.preferences.ideal[issue];
    if (own === null || other === undefined) continue;
    distance += (weights[issue] ?? 0) * Math.abs(own - other);
  }
  return distance;
}

/** Salience-weighted distance between a person's convictions and the government's current course. */
export function distanceToCourse(world: World, person: Person): number {
  const weights = salienceWeights(world, person);
  let distance = 0;
  for (const issue of issueIds(world)) {
    const own = personIdeal(world, person, issue);
    const course = world.variables[`policy.${issue}`];
    if (own === null || course === undefined) continue;
    distance += (weights[issue] ?? 0) * Math.abs(own - course);
  }
  return distance;
}

const isOwn = (world: World, person: Person) => person.party === world.meta.player;
const pollDropped = (world: World, party: string, share: number) => {
  const now = world.variables[`poll.${party}`];
  const start = world.variables[`reference.poll.${party}`];
  return now !== undefined && start !== undefined && start > 0 && now < start * (1 - share);
};

// ------------------------------------------------------------------
// What a person could do this month, and why
// ------------------------------------------------------------------

export interface PersonOption {
  /** Stable reference for a model's choice ("statement:proposal:4:0:against"). */
  ref: string;
  action: PersonAction;
  /** In German, for the player and the model. */
  label: string;
  /** The rules' estimate of how strongly the person wants it (decision units; above 0 they would act). */
  motive: number;
}

const DRAMATIC = new Set<PersonAction['kind']>(['resign', 'challenge', 'defect', 'found']);

/** The bills decided in the Bundestag in the step that `round` begins. */
function bundestagDue(world: World, proposal: Proposal, round: number): boolean {
  const stage = world.procedures?.[proposal.procedure]?.stages[proposal.stage];
  return !!stage && stage.kind === 'bundestag' && round - proposal.stageStartedRound >= stage.months;
}

/** Whether a bill comes from the coalition (the player's or a governing party's), not from the opposition. */
const coalitionBill = (world: World, proposal: Proposal) => (world.meta.governingParties as string[]).includes(proposal.author);

/**
 * A party's line on a bill: the author and those who agreed are for it; a line
 * the leadership set counts (a free vote has none); a governing party rejects
 * opposition motions by coalition discipline; otherwise its own judgement.
 */
function partyLine(world: World, proposal: Proposal, party: string, shared?: SharedJudgement): 'for' | 'against' | null {
  if (proposal.author === party || proposal.agreedBy.includes(party)) return 'for';
  const line = proposal.lines?.[party];
  if (line === 'free') return null;
  if (line) return line === 'yes' ? 'for' : 'against';
  if ((world.meta.governingParties as string[]).includes(party) && !coalitionBill(world, proposal)) return 'against';
  const vote = judgeProposal(world, proposal, party, 0, 1, shared);
  return !vote || vote.vote === 'yes' ? 'for' : 'against';
}

/** Whether the person's party (or wing, at a party conference) decides at the bill's current stage. */
function decidesNow(world: World, proposal: Proposal, person: Person): boolean {
  const stage = world.procedures?.[proposal.procedure]?.stages[proposal.stage];
  if (!stage) return false;
  if (stage.kind === 'coalition' || stage.kind === 'cabinet') return (world.meta.governingParties as string[]).includes(person.party) && proposal.author !== person.party;
  if (stage.kind === 'bundestag') return (world.variables[`seats.${person.party}`] ?? 0) > 0;
  if (stage.kind === 'party_conference') return !!person.wing && world.actors[person.wing]?.party === (world.actors[proposal.author]?.party ?? proposal.author);
  return false;
}

const loyaltyCost = (world: World, person: Person) => model(world).persons.loyaltyCost * Math.max(0, person.loyalty - 10);
const standing = (person: Person) => 0.5 + person.popularity / 100;
/** What a person's statement on a bill weighs in their party's (or wing's) judgement: more for the popular, half again for a leader. */
const voiceWeight = (world: World, person: Person) => model(world).persons.voiceWeight * standing(person) * (person.leads ? 1.5 : 1);

/**
 * Whether a person would speak on a pending bill in the step that begins at
 * `round`, for or against it, and how strongly they want to (G29); null when
 * they would not. They speak on a bill that touches their convictions, once
 * per bill: news when it goes against their own party's line or comes from
 * another party (backing one's own party's bill is routine and no story); one
 * voice per party and side (the most motivated speaks), not every month from
 * the same person, and nobody speaks up for a motion of a party their own
 * party refuses to work with (the firewall binds its members). Speaking
 * matters most where their own party (or wing) decides the bill now. The
 * month's options (`personOptions`) and the preview's anticipation
 * (`anticipatedVoices`) share this rule.
 */
function statementMotive(world: World, person: Person, proposal: Proposal, gain: number, line: () => 'for' | 'against' | null, round: number): { stance: 'for' | 'against'; motive: number } | null {
  const p = model(world).persons;
  if (Math.abs(gain) < p.statementStake) return null;
  const stance = gain > 0 ? 'for' : 'against';
  const ownBill = proposal.author === person.party || proposal.agreedBy.includes(person.party);
  const spoken = (proposal.voices ?? []).some(voice => voice.person === person.id || (findPerson(world, voice.person)?.party === person.party && voice.stance === stance));
  const recent = person.lastVoice !== undefined && round - person.lastVoice < p.voiceCooldown;
  const shunned = stance === 'for' && refusesCooperation(world, person.party, proposal.author);
  if (spoken || recent || shunned) return null;
  // The party's line is judged last, and only for those still in question (it is the costly part).
  const current = line();
  const againstLine = current !== null && current !== stance;
  if (!againstLine && ownBill) return null;
  return { stance, motive: statementWorth(world, person, proposal, gain, againstLine ? loyaltyCost(world, person) : 0) };
}

/** What a statement is worth to a person: their stake by their standing, less the cost of crossing their party's line, more where their side decides now. */
const statementWorth = (world: World, person: Person, proposal: Proposal, gain: number, loyalty: number) =>
  Math.abs(gain) * standing(person) - model(world).persons.statementStake - loyalty
    + (decidesNow(world, proposal, person) ? model(world).persons.statementStake * 2 : 0);

/**
 * The voices a pending bill (or a draft) will draw in the coming month, as
 * the persons' rule raises them (`ruleChoices`): the month's options of every
 * person with the statements on this bill among them, each person taking
 * their strongest motive, the statements admitted under the month's cap (the
 * strongest first, one voice per party and side on a bill), with the weight
 * each statement carries.
 *
 * A preview's anticipation (December 22, 2026): persons speak (phase 6)
 * before the stages are decided (phase 8), so a preview without them judged a
 * bill before the voices its own introduction provokes, and the advisers
 * called a bill „heute mehrheitsfähig“ that the coalition committee rejected
 * a month later (quick start: „Gemeinnütziger Wohnungsbau“ in seven of twelve
 * seeds, a CSU member against it). A first version gave every party and side
 * its most motivated voice and left the cap out; it heard five voices on the
 * idea mode's wealth tax bargain where the month raised one. The month that
 * decides the bill's next stage is the horizon: voices of later months join
 * the bill's record and the next month's preview.
 */
export function anticipatedVoices(world: World, proposal: Proposal, round = world.meta.round + 1): NonNullable<Proposal['voices']> {
  // A bill that already carries the month's voices (a preview of a preview) draws no more: the cap is spent.
  if (!world.people || proposal.status !== 'pending' || (proposal.voices ?? []).some(voice => voice.round >= round)) return [];
  const impact = changeImpact(world, proposal.changes);
  const shared = sharedJudgement(world, proposal);
  const lines = new Map<string, 'for' | 'against' | null>();
  const lineOf = (party: string) => {
    if (!lines.has(party)) lines.set(party, partyLine(world, proposal, party, shared));
    return lines.get(party)!;
  };
  // The month's options without this bill's statements (a bill already in the world is judged as given here, e.g. with a talk the preview adds).
  const onBill = (option: PersonOption) => option.action.kind === 'statement' && option.action.proposal === proposal.id;
  const options: Record<PersonId, PersonOption[]> = {};
  for (const [id, list] of Object.entries(monthOptions(world, round))) {
    const rest = list.filter(option => !onBill(option));
    if (rest.length) options[id] = rest;
  }
  let offered = false;
  for (const person of allPersons(world)) {
    if (!world.actors[person.party]) continue;
    const gain = personGain(world, person, impact);
    if (Math.abs(gain) < model(world).persons.statementStake) continue;
    // Without the cost of crossing their line the statement is worth the most it can be: who has a stronger motive for
    // something else (or none at all) does not choose it, and their party's line need not be judged for them. Exact: a
    // statement nobody chooses changes neither the month's choices nor its cap.
    const ceiling = statementWorth(world, person, proposal, gain, 0);
    if (ceiling <= 0 || (options[person.id] ?? []).some(option => option.motive > ceiling)) continue;
    const statement = statementMotive(world, person, proposal, gain, () => lineOf(person.party), round);
    if (!statement) continue;
    const { stance, motive } = statement;
    options[person.id] = [...(options[person.id] ?? []), { ref: `statement:${proposal.id}:${stance}`, action: { kind: 'statement', proposal: proposal.id, stance }, label: '', motive }];
    offered = true;
  }
  if (!offered) return [];
  const stage = world.procedures?.[proposal.procedure]?.stages[proposal.stage];
  return ruleChoices(world, round, options)
    .flatMap(choice => {
      const person = findPerson(world, choice.person);
      return person && choice.action?.kind === 'statement' && choice.action.proposal === proposal.id ? [{ person, stance: choice.action.stance }] : [];
    })
    .sort((a, b) => a.person.id.localeCompare(b.person.id))
    .map(({ person, stance }) => ({
      person: person.id, actor: stage?.kind === 'party_conference' && person.wing && world.actors[person.wing] ? person.wing : person.party,
      stance, weight: voiceWeight(world, person), round,
    }));
}

/** A voice a bill draws this month: who speaks up, for or against it, and whether against their own party's line. */
export interface VoiceAhead { person: Person; stance: 'for' | 'against'; againstLine: boolean }

/**
 * The voices a bill draws this month, as the persons' own rule chooses them today, each with the line it crosses as the
 * month's log will say it („gegen die Linie der eigenen Partei“). A forecast: with a model the month's choices are its own
 * (persona quick check, December 23, 2026: „Wenn ich einen Antrag stelle, will ich direkt sehen, wie SPD, Union oder
 * Medien reagieren“).
 */
export function voicesAhead(world: World, proposal: Proposal): VoiceAhead[] {
  const voices = anticipatedVoices(world, proposal);
  if (!voices.length) return [];
  const shared = sharedJudgement(world, proposal);
  return voices.flatMap(voice => {
    const person = findPerson(world, voice.person);
    if (!person) return [];
    const line = partyLine(world, proposal, person.party, shared);
    return [{ person, stance: voice.stance, againstLine: line !== null && line !== voice.stance }];
  });
}

/**
 * The month's options of every person, kept per world and round: the
 * majority builder and the bargain search anticipate the voices of many
 * drafts in the same world, and only the drafted bill's statements differ.
 * A world is never changed in place (a mechanic works on its own copy), so
 * the same world object always yields the same options.
 */
const optionsMemo = new WeakMap<World, Map<number, Record<PersonId, PersonOption[]>>>();
function monthOptions(world: World, round: number): Record<PersonId, PersonOption[]> {
  let byRound = optionsMemo.get(world);
  if (!byRound) { byRound = new Map(); optionsMemo.set(world, byRound); }
  let options = byRound.get(round);
  if (!options) { options = personOptions(world, round); byRound.set(round, options); }
  return options;
}

/**
 * The actions each person has a motive for in the step that begins at
 * `round` (for the client: the world's round + 1). Persons without any are
 * left out. The motive is the rules' estimate; a model may weigh otherwise.
 */
const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Whether a party split within the last months (a founding's log entry names the party it left as its actor). */
const splitFromRecently = (world: World, party: string, round: number, months: number): boolean =>
  world.log.some(entry => entry.kind === 'decision' && entry.id.startsWith('found:') && entry.actor === party && round - entry.round < months);

export function personOptions(world: World, round: number): Record<PersonId, PersonOption[]> {
  const result: Record<PersonId, PersonOption[]> = {};
  const people = world.people;
  if (!people) return result;
  const p = model(world).persons;
  const pending = (world.proposals ?? []).filter(proposal => proposal.status === 'pending' && !isCourtCase(world, proposal));
  const impacts = new Map(pending.map(proposal => [proposal.id, changeImpact(world, proposal.changes)]));
  const player = world.meta.player;
  const members = world.variables[`members.${player}`];
  const leadershipThreshold = world.actors[player]?.traits.leadershipThreshold ?? 20;
  // A party's line on a bill is the same for each of its members: judged once per party and bill, not once per
  // person (this function only reads the world, so a line cannot change while it runs).
  const lines = new Map<string, 'for' | 'against' | null>();
  const shared = new Map<string, SharedJudgement>();
  const lineOf = (proposal: Proposal, party: string) => {
    const key = `${proposal.id}|${party}`;
    if (!shared.has(proposal.id)) shared.set(proposal.id, sharedJudgement(world, proposal));
    if (!lines.has(key)) lines.set(key, partyLine(world, proposal, party, shared.get(proposal.id)));
    return lines.get(key)!;
  };

  for (const person of allPersons(world)) {
    if (!world.actors[person.party]) continue;
    const options: PersonOption[] = [];
    const own = isOwn(world, person);
    const rested = person.lastAct === undefined || round - person.lastAct >= p.cooldown;

    for (const proposal of pending) {
      const gain = personGain(world, person, impacts.get(proposal.id)!);
      const statement = statementMotive(world, person, proposal, gain, () => lineOf(proposal, person.party), round);
      if (statement) {
        const { stance, motive } = statement;
        options.push({ ref: `statement:${proposal.id}:${stance}`, action: { kind: 'statement', proposal: proposal.id, stance }, label: `${stance === 'for' ? 'Für' : 'Gegen'} „${proposal.title}“ Stellung beziehen`, motive });
      }
      // Break ranks in a Bundestag vote due now, with their followers — not from a government or party office (cabinet and
      // group discipline), and in a governing party only when their wing is frustrated; a budget bill demands three times the discipline.
      const seats = Math.min(person.followers ?? (person.seat ? 1 : 0), world.variables[`seats.${person.party}`] ?? 0);
      const bound = person.leads || (own && !!officeOf(people, person.id));
      const mood = person.wing ? world.variables[`wing.${person.wing}`] : undefined;
      if (rested && !bound && seats > 0 && bundestagDue(world, proposal, round) && !(proposal.dissent ?? []).some(entry => entry.person === person.id)) {
        const governing = (world.meta.governingParties as string[]).includes(person.party);
        const line = governing && coalitionBill(world, proposal) ? 'for' : lineOf(proposal, person.party);
        const wants = gain > 0 ? 'for' : 'against';
        const budget = /budget/.test(proposal.procedure);
        // The party's firewall binds its members too: no one breaks ranks to pass another party's motion it refuses to work with.
        const firewall = wants === 'for' && refusesCooperation(world, person.party, proposal.author);
        if (line !== null && wants !== line && !firewall && (!governing || mood === undefined || mood < p.criticiseMood + 10)) {
          const motive = Math.abs(gain) - p.dissentStake - loyaltyCost(world, person) - (governing ? p.disciplineCost * (budget ? 3 : 1) : 0);
          if (motive > -p.dissentStake) options.push({ ref: `dissent:${proposal.id}`, action: { kind: 'dissent', proposal: proposal.id }, label: `Mit ${seats} Abgeordneten gegen die eigene Fraktion stimmen: „${proposal.title}“`, motive });
        }
      }
    }

    const office = own ? officeOf(people, person.id) : null;
    // The leadership: criticise when passed over (ambitious, unhappy, not loyal) or when the course has drifted far from one's
    // convictions; back it when it is under fire. Public criticism has its own cooldown.
    const pp = model(world).people;
    const cooled = person.lastCriticism === undefined || round - person.lastCriticism >= pp.criticismCooldown;
    if (own && cooled) {
      const passedOver = !office && person.satisfaction < pp.criticismThreshold && person.loyalty < pp.criticismLoyalty ? 0.1 + (pp.criticismThreshold - person.satisfaction) / 25 : 0;
      // A frustrated wing (or, without one, frustrated members) finds a voice in its most outspoken person.
      const wingMood = person.wing ? world.variables[`wing.${person.wing}`] : members;
      const frustrated = wingMood !== undefined && wingMood < p.criticiseMood
        ? (p.criticiseMood - wingMood) / 20 - 2 * loyaltyCost(world, person) - (office ? 0.3 : 0) : 0;
      // A rival in the chair (October 27): an old grudge finds its voice.
      const chairId = people.offices.party_chair?.holder;
      const grudge = chairId && chairId !== person.id ? Math.max(0, -relation(people, person.id, chairId) - 0.1) * pp.rivalryCriticism - loyaltyCost(world, person) : 0;
      const grievance = Math.max(passedOver, frustrated, grudge);
      if (grievance > 0) options.push({ ref: 'leadership:criticise', action: { kind: 'leadership', stance: 'criticise' }, label: 'Die Parteiführung öffentlich kritisieren', motive: grievance });
    }
    if (rested) {
      if (own && members !== undefined && members <= leadershipThreshold + p.challengeMargin + 5 && person.loyalty >= 15 && person.satisfaction >= 50) {
        options.push({ ref: 'leadership:support', action: { kind: 'leadership', stance: 'support' }, label: 'Der Parteiführung öffentlich den Rücken stärken', motive: (person.loyalty - 14) / 10 });
      } else if (!own && cooled && !person.leads && person.ambition >= 13 && pollDropped(world, person.party, p.pollDrop)) {
        options.push({ ref: 'leadership:criticise', action: { kind: 'leadership', stance: 'criticise' }, label: 'Die eigene Parteiführung öffentlich kritisieren', motive: (person.ambition - 12) / 10 - loyaltyCost(world, person) });
      }

      // Resign: from an office of the player's party, or a chair when the party has collapsed.
      if (office) {
        const law = (world.proposals ?? []).filter(proposal => proposal.status === 'enacted' && proposal.record.at(-1)?.round === round - 1)
          .map(proposal => personGain(world, person, changeImpact(world, proposal.changes)))
          .reduce((worst, gain) => Math.min(worst, gain), 0);
        // A scandal in the last two months (fictional talents only): the less popular one is left, the harder to stay.
        const scandal = person.lastScandal !== undefined && round - person.lastScandal <= 2 ? pp.scandalResign * (1 - person.popularity / 40) : 0;
        const motive = Math.max((p.resignSatisfaction - person.satisfaction) / 10, (-law - p.resignStake) / Math.max(1e-9, p.resignStake), scandal) - loyaltyCost(world, person);
        if (motive > -0.5) options.push({ ref: 'resign', action: { kind: 'resign' }, label: `${officesOf(people, person.id).length > 1 ? 'Von den Ämtern' : 'Vom Amt'} zurücktreten (${officesTitle(people, person.id)})`, motive });
      } else if (!own && person.leads && pollDropped(world, person.party, p.pollDrop * 1.5)) {
        options.push({ ref: 'resign', action: { kind: 'resign' }, label: `Als ${person.role ?? 'Vorsitz'} zurücktreten`, motive: 0.2 });
      }

      // Challenge the chair. In the player's party the chair is a squad position (owner: the player is the manager): an ambitious,
      // popular, not very loyal person challenges the chair when the members are unhappy or the chair is much less popular.
      if (person.ambition >= p.challengeAmbition && !person.leads) {
        const chairId = own ? people.offices.party_chair?.holder : null;
        const chair = chairId ? people.persons[chairId] : null;
        const unrest = members !== undefined && members <= leadershipThreshold + p.challengeMargin;
        const eclipse = !!chair && person.popularity >= chair.popularity + p.challengeLead;
        if (own && chair && chair.id !== person.id && !people.contest && person.popularity >= p.challengePopularity && person.loyalty < 14 && (unrest || eclipse)) {
          // A chair at the cabinet table carries the coalition's compromises: unhappy members turn on them more readily (owner, October 15).
          const exposed = unrest && chairInCabinet(people, chair.id) ? p.cabinetChairExposure : 0;
          const motive = (person.ambition - 12) / 8 + Math.max(0, (leadershipThreshold + p.challengeMargin - (members ?? 100)) / p.challengeMargin)
            + Math.max(0, (person.popularity - chair.popularity) / 40) - person.loyalty / 20 + exposed
            + model(world).people.rivalryChallenge * Math.max(0, -relation(people, person.id, chair.id));
          options.push({ ref: 'challenge', action: { kind: 'challenge' }, label: `Gegen ${chair.name} um den Parteivorsitz kandidieren`, motive });
        } else if (!own && pollDropped(world, person.party, p.pollDrop) && allPersons(world).some(other => other.party === person.party && other.leads)) {
          options.push({ ref: 'challenge', action: { kind: 'challenge' }, label: 'Den Vorsitz der eigenen Partei beanspruchen', motive: (person.ambition - 13) / 8 - person.loyalty / 40 });
        }
      }

      // Leave the party for the one closest to one's convictions. A governing party is measured half by what it stands for and
      // half by the course it delivers: a party that drifts in government loses its outliers.
      if (person.loyalty < p.defectLoyalty && person.satisfaction < p.defectSatisfaction) {
        const ownParty = world.actors[person.party];
        const carries = !!person.seat || (person.followers ?? 0) > 0;
        const closest = actorsOfKind(world, 'party')
          // A party that plays a role nationally (not a regional minority party), with seats if seats would go with the person.
          .filter(party => party.id !== person.party && (world.variables[`poll.${party.id}`] ?? 0) >= p.defectMinPoll
            && (!carries || (world.variables[`seats.${party.id}`] ?? 0) > 0))
          .map(party => ({ party, distance: distanceTo(world, person, party) }))
          .sort((a, b) => a.distance - b.distance)[0];
        const governing = (world.meta.governingParties as string[]).includes(person.party);
        const ownDistance = ownParty ? (governing ? (distanceTo(world, person, ownParty) + distanceToCourse(world, person)) / 2 : distanceTo(world, person, ownParty)) : 0;
        if (closest && ownParty && ownDistance - closest.distance > p.defectMargin) {
          options.push({ ref: `defect:${closest.party.id}`, action: { kind: 'defect', party: closest.party.id as Party }, label: `Die Partei verlassen und zu ${closest.party.displayName} wechseln`, motive: (p.defectLoyalty - person.loyalty) / 8 + (p.defectSatisfaction - person.satisfaction) / 40 });
        }
        // Found a party of one's own (vision L5): someone who wants to lead rather than join, with a wing in revolt behind them.
        const wingMood = person.wing ? world.variables[`wing.${person.wing}`] : undefined;
        if (ownParty && wingMood !== undefined && wingMood < p.splitMood && person.ambition >= p.foundAmbition && person.popularity >= p.foundPopularity
          && (person.followers ?? 0) >= p.foundFollowers && !splitFromRecently(world, person.party, round, p.foundCooldown)) {
          const founding = foundingFor(world, person);
          options.push({
            ref: 'found', action: { kind: 'found' },
            label: `Eine eigene Partei gründen („${founding.displayName}“, mit ${founding.seats} Abgeordneten)`,
            motive: (person.ambition - p.foundAmbition) / 6 + (person.popularity - p.foundPopularity) / 40 + (p.splitMood - wingMood) / p.splitMood - person.loyalty / 20 + (p.defectLoyalty - person.loyalty) / 8,
          });
        }
      }
    }
    if (options.length) result[person.id] = options;
  }
  return result;
}

/**
 * The rules' choice when no model chose: each person takes their strongest
 * motive above zero; statements and dramatic acts are capped per month (the
 * strongest first). Deterministic.
 */
export function ruleChoices(world: World, round: number, options = personOptions(world, round)): PersonChoice[] {
  const best = Object.entries(options)
    .map(([person, list]) => ({ person, option: [...list].sort((a, b) => b.motive - a.motive || a.ref.localeCompare(b.ref))[0] }))
    .filter(entry => entry.option && entry.option.motive > 0)
    .sort((a, b) => b.option.motive - a.option.motive || a.person.localeCompare(b.person));
  const caps = monthlyCaps(world, personsLimits(world, options, round));
  const choices: PersonChoice[] = [];
  for (const { person, option } of best) {
    if (!caps.admit(person, option.action)) continue;
    choices.push({ person, action: option.action, reason: '' });
  }
  return choices;
}

export interface PersonsLimits {
  statements: Situational;
  criticisms: Situational;
  dramatic: Situational;
}

/** A limit as a whole number of acts. */
export const limitOf = (value: Situational): number => Math.max(0, Math.round(value.value));

/**
 * How much public conflict the month carries (owner, October 14: "das sollte
 * vom Kontext und den Entwicklungen in der Welt abhängen"): a base number of
 * statements, public criticism and dramatic acts, scaled by what is going on —
 * contested bills, the coming election, a crisis, unrest among the members,
 * the polls, parties in turmoil. Disposition × situation, as everywhere; the
 * factors are shown in "Verhalten nach Lage".
 */
export function personsLimits(world: World, options: Record<PersonId, PersonOption[]> = personOptions(world, world.meta.round + 1), round = world.meta.round + 1): PersonsLimits {
  const p = model(world).persons;
  const get = (id: string) => world.variables[id] ?? 0;
  const closeness = electionCloseness(world, round);
  const election = { label: 'Wahl naht', value: 1 + p.attentionElection * closeness };
  const crisis = { label: 'Krise', value: recentCrisis(world, get, round) ? 1 + p.attentionCrisis : 1 };
  const contested = new Set(Object.values(options).flatMap(list => list.filter(option => option.action.kind === 'statement').map(option => (option.action as { proposal: string }).proposal))).size;
  const player = world.meta.player;
  const members = world.variables[`members.${player}`];
  const startMembers = world.meta.start?.targets.members ?? members ?? 50;
  const unrest = members === undefined ? 1 : Math.min(2.5, Math.max(0.5, 1 + (startMembers - members) / p.unrestScale));
  const pollShare = (party: string) => {
    const now = world.variables[`poll.${party}`];
    const start = world.variables[`reference.poll.${party}`];
    return now !== undefined && start ? (start - now) / start : 0;
  };
  const polls = Math.min(2, Math.max(0.5, 1 + 3 * pollShare(player)));
  const leadershipThreshold = world.actors[player]?.traits.leadershipThreshold ?? 20;
  const turmoil = members !== undefined && members <= leadershipThreshold + p.challengeMargin ? p.turmoilFactor : 1;
  const falling = actorsOfKind(world, 'party').filter(party => pollShare(party.id) > p.pollDrop).length;
  return {
    statements: combine(p.statementsPerMonth, [
      { label: contested === 1 ? 'ein strittiger Entwurf' : `${contested} strittige Entwürfe`, value: Math.min(2.5, Math.max(0.5, 0.5 + p.attentionPerBill * contested)) },
      election, crisis,
    ]),
    criticisms: combine(p.criticismsPerMonth, [
      { label: 'Stimmung der Mitglieder', value: unrest },
      { label: 'eigene Umfragen', value: polls },
      election,
    ]),
    dramatic: combine(p.dramaticPerMonth, [
      { label: 'Unruhe in der Partei', value: turmoil },
      { label: falling === 1 ? 'eine Partei im Umfragetief' : `${falling} Parteien im Umfragetief`, value: 1 + 0.5 * falling },
      election,
    ]),
  };
}

/**
 * The month's limits, the same for rules and model, from the situation:
 * statements (one per party and side on a bill), public criticism of a
 * leadership (at most one per wing or party), dramatic acts.
 */
function monthlyCaps(world: World, limits: PersonsLimits) {
  const caps = { statements: limitOf(limits.statements), criticisms: limitOf(limits.criticisms), dramatic: limitOf(limits.dramatic) };
  let statements = 0;
  let dramatic = 0;
  let criticism = 0;
  const voices = new Set<string>();
  const sides = new Set<string>();
  const rebels = new Set<string>();
  return {
    admit(personId: PersonId, action: PersonAction): boolean {
      const person = findPerson(world, personId);
      if (action.kind === 'statement') {
        // One voice per party and side on a bill in a month.
        const side = `${person?.party}:${action.proposal}:${action.stance}`;
        if (sides.has(side) || statements >= caps.statements) return false;
        sides.add(side);
        statements++;
        return true;
      }
      if (DRAMATIC.has(action.kind)) return dramatic++ < caps.dramatic;
      if (action.kind === 'dissent') {
        // One group per party breaks ranks on a bill in a month (the first, strongest): the others follow it.
        const group = `${person?.party}:${action.proposal}`;
        if (rebels.has(group)) return false;
        rebels.add(group);
        return true;
      }
      if (action.kind === 'leadership' && action.stance === 'criticise') {
        const group = person?.wing ?? person?.party ?? personId;
        if (voices.has(group) || criticism >= caps.criticisms) return false;
        voices.add(group);
        criticism++;
      }
      return true;
    },
  };
}

/**
 * A model's choices held to the offered actions and the monthly caps. The
 * model's order counts (its first choice for a person, its first choices
 * within a cap): it was told the limits.
 */
export function validChoices(world: World, round: number, choices: PersonChoice[], options = personOptions(world, round)): PersonChoice[] {
  const caps = monthlyCaps(world, personsLimits(world, options, round));
  const accepted: PersonChoice[] = [];
  const seen = new Set<string>();
  for (const choice of choices) {
    if (!choice.action || seen.has(choice.person)) continue;
    if (!(options[choice.person] ?? []).some(option => sameAction(option.action, choice.action!))) continue;
    seen.add(choice.person);
    if (caps.admit(choice.person, choice.action)) accepted.push(choice);
  }
  return accepted;
}

export const sameAction = (a: PersonAction, b: PersonAction): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The ref of an action, as offered to a model. */
export const actionRef = (action: PersonAction): string =>
  action.kind === 'statement' ? `statement:${action.proposal}:${action.stance}`
    : action.kind === 'leadership' ? `leadership:${action.stance}`
    : action.kind === 'dissent' ? `dissent:${action.proposal}`
    : action.kind === 'defect' ? `defect:${action.party}` : action.kind;

// ------------------------------------------------------------------
// Consequences
// ------------------------------------------------------------------

/** What persons' public voices add to one party's or wing's judgement of a bill. */
export function voicePressure(world: World, proposal: Pick<Proposal, 'voices'>, actor: ActorId): { value: number; reason: string } {
  const voices = (proposal.voices ?? []).filter(voice => voice.actor === actor);
  if (!voices.length) return { value: 0, reason: '' };
  const value = voices.reduce((sum, voice) => sum + (voice.stance === 'for' ? voice.weight : -voice.weight), 0);
  const names = (stance: 'for' | 'against') => voices.filter(voice => voice.stance === stance).map(voice => personName(world, voice.person));
  const parts = [names('for').length ? `dafür: ${names('for').join(', ')}` : '', names('against').length ? `dagegen: ${names('against').join(', ')}` : ''].filter(Boolean);
  return { value, reason: `Stimmen aus den eigenen Reihen (${parts.join('; ')})` };
}

/** Seats that break ranks at a bill's current Bundestag stage, by party. */
export function dissentAt(proposal: Proposal): Proposal['dissent'] {
  return (proposal.dissent ?? []).filter(entry => entry.round >= proposal.stageStartedRound);
}

function story(world: World, base: Omit<Narrative, 'tones'>): Narrative {
  return { ...base, tones: Object.fromEntries(actorsOfKind(world, 'media_outlet').map(outlet => [outlet.id, coverageTone(world, outlet, base)])) };
}

/** Moves a person between the player's party and the figures when they change party. */
function moveParty(people: PeopleState, person: Person, party: Party, player: string): void {
  delete people.persons[person.id];
  if (people.figures) delete people.figures[person.id];
  person.party = party;
  person.wing = undefined;
  person.leads = false;
  if (party === player) people.persons[person.id] = person;
  else people.figures = { ...(people.figures ?? {}), [person.id]: person };
}

// ------------------------------------------------------------------
// A challenge for the chair (owner, October 14: announced, decided a month later by the delegates)
// ------------------------------------------------------------------

export interface ContestForecast {
  /** The delegates' lean towards the holder (decision units; at or above 0 the holder keeps the chair). */
  support: number;
  holderWins: boolean;
  /** What moves the delegates, in words with their sign for the holder. */
  factors: { label: string; value: number }[];
  /** The challenger now holds an office they did not hold when announcing: they withdraw. */
  withdraws: boolean;
  /** The contest cannot take place any more (a person left the party or the chair). */
  void: boolean;
}

/**
 * How the party conference would decide the contest today: each wing by its
 * mood towards the leadership (the status quo), the wings of holder and
 * challenger leaning to their own, the two persons' popularity, and whom the
 * manager backs. Deterministic; the same function decides and forecasts.
 */
export function decideContest(world: World, contest: Contest): ContestForecast {
  const people = world.people!;
  const p = model(world).persons;
  const holder = people.persons[contest.holder];
  const challenger = people.persons[contest.challenger];
  const office = people.offices[contest.office];
  if (!holder || !challenger || office?.holder !== holder.id) return { support: 0, holderWins: true, factors: [], withdraws: false, void: true };
  const now = officeOf(people, challenger.id)?.id ?? null;
  const withdraws = now !== null && now !== contest.challengerOffice;
  const wings = wingsOf(world, world.meta.player as Party);
  const weight = wings.reduce((sum, wing) => sum + wing.weight, 0) || 1;
  const mood = wings.reduce((sum, wing) => sum + wing.weight * model(world).legislation.conferenceMoodWeight * ((world.variables[`wing.${wing.id}`] ?? 50) - 50) / 50, 0) / weight;
  const share = (id?: string) => (id ? (wings.find(wing => wing.id === id)?.weight ?? 0) / weight : 0);
  const camps = p.challengerWing * (share(holder.wing) - share(challenger.wing));
  const popularity = p.challengerPopularity * (holder.popularity - challenger.popularity) / 100;
  const backing = contest.backing === holder.id ? p.backingWeight : contest.backing === challenger.id ? -p.backingWeight : 0;
  const factors = [
    { label: 'Stimmung der Flügel zur Parteiführung', value: mood },
    { label: 'Die eigenen Flügel der beiden', value: camps },
    { label: 'Beliebtheit', value: popularity },
    ...(backing ? [{ label: 'Deine Unterstützung', value: backing }] : []),
  ].map(factor => ({ ...factor, value: Math.round(factor.value * 1000) / 1000 }));
  const support = mood + camps + popularity + backing;
  return { support, holderWins: support >= 0, factors, withdraws, void: false };
}

// ------------------------------------------------------------------
// Vacant party offices (December 22, 2026): the party fills them itself
// ------------------------------------------------------------------

/** How a resignation starts in a person's history; whoever resigned does not stand for an office for two years. */
const RESIGNED = 'Rücktritt: ';
const RESIGNED_MONTHS = 24;

/**
 * Who could take a vacant party office without opening another: a member of
 * the player's party who holds none (for the group: with a seat in the
 * Bundestag; a head of a Land government may chair the party but runs neither
 * its headquarters nor its group), and for the chair also a minister or the
 * group's leader where the party's statute lets them keep that office.
 */
export function vacancyCandidates(world: World, office: Office): Person[] {
  const people = world.people;
  if (!people) return [];
  const player = world.meta.player;
  const round = world.meta.round;
  const landHeads = new Set(actorsOfKind(world, 'land_government').map(land => land.head?.person).filter(Boolean));
  return Object.values(people.persons).filter(person => {
    if (person.party !== player || person.left) return false;
    if (office.kind === 'group_leader' && !person.seat) return false;
    if (office.kind !== 'party_chair' && landHeads.has(person.id)) return false;
    if (person.history.some(entry => entry.text.startsWith(RESIGNED) && round - entry.round < RESIGNED_MONTHS)) return false;
    const held = officesOf(people, person.id);
    if (!held.length) return true;
    return office.kind === 'party_chair' && held.length === 1 && SECOND_OFFICES.includes(held[0].kind) && !separationBars(world, player, held[0].kind);
  });
}

/** How the delegates (the group, the board) rate a candidate: the wing behind them, popularity, fitness; the board looks for the chair's wing. */
export function vacancyScore(world: World, person: Person, office: Office): number {
  const p = model(world).persons;
  const wings = wingsOf(world, world.meta.player as Party);
  const weight = wings.reduce((sum, wing) => sum + wing.weight, 0) || 1;
  const chairId = office.kind === 'general_secretary' ? world.people?.offices.party_chair?.holder : null;
  const chair = chairId ? world.people!.persons[chairId] : null;
  const camp = chair ? (person.wing && person.wing === chair.wing ? 1 : 0) : (wings.find(wing => wing.id === person.wing)?.weight ?? 0) / weight;
  return p.challengerWing * camp + p.challengerPopularity * person.popularity / 100 + p.vacancyFit * officeFit(person, office) / 20;
}

/** The candidates for a vacant party office, best first (ties by id: deterministic). */
export function vacancyRanking(world: World, office: Office): { person: Person; score: number }[] {
  return vacancyCandidates(world, office).map(person => ({ person, score: vacancyScore(world, person, office) }))
    .sort((a, b) => b.score - a.score || a.person.id.localeCompare(b.person.id));
}

/** When and whom the party would elect itself: „der Parteitag im März 2026 selbst, wohl Torsten Becker“; null when only the manager fills it. */
export function selfFillWords(world: World, office: Office): string | null {
  const due = selfFillRound(world, office);
  if (due === null) return null;
  const next = vacancyRanking(world, office)[0]?.person;
  return `${SELF_FILLED[office.kind]} ${due <= world.meta.round + 1 ? 'im nächsten Monat' : `im ${monthLabel(world, due)}`} selbst${next ? `, wohl ${next.name}` : ''}`;
}

/**
 * A party office the manager has left vacant for `vacancyMonths` is filled by
 * the party itself: the conference elects the chair, the group its leader,
 * the board the general secretary (the chair first, so the board knows whose
 * wing to look for). Nobody remembers it as the manager's concession; the
 * elected one is glad, and the press reports it.
 */
function fillVacancies(world: World, ctx: MechanicContext, narratives: Narrative[]): void {
  const people = world.people!;
  const round = world.meta.round;
  const player = world.meta.player;
  const name = world.actors[player]?.displayName ?? player;
  const order: Office['kind'][] = ['party_chair', 'group_leader', 'general_secretary'];
  for (const office of Object.values(people.offices).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))) {
    const due = selfFillRound(world, office);
    if (due === null || due > round || (office.kind === 'party_chair' && people.contest)) continue;
    const [first, second] = vacancyRanking(world, office);
    if (!first) continue;
    const elected = first.person;
    people.offices[office.id] = { ...office, holder: elected.id, since: round, appointed: true };
    elected.satisfaction = Math.min(100, elected.satisfaction + model(world).people.appointment);
    const wing = elected.wing ? world.actors[elected.wing]?.displayName : null;
    const neuter = withArticle(name, 'nominative').startsWith('das ');
    const texts = office.kind === 'party_chair'
      ? { title: `Sonderparteitag: ${subjectName(name)} ${verbFor(name, 'wählt', 'wählen')} ${elected.name} an ${neuter ? 'seine' : 'ihre'} Spitze`, history: 'Vom Parteitag an die Spitze gewählt', office: 'Der Parteivorsitz', who: 'Die Delegierten wählen' }
      : office.kind === 'group_leader'
        ? { title: `Fraktion: ${elected.name} führt ${withArticle(name, 'accusative')} im Bundestag`, history: 'Von der Fraktion an die Spitze gewählt', office: 'Der Fraktionsvorsitz', who: 'Die Abgeordneten wählen' }
        : { title: `Vorstand beruft ${elected.name} ins Generalsekretariat`, history: 'Vom Vorstand ins Generalsekretariat berufen', office: 'Das Generalsekretariat', who: 'Der Vorstand wählt' };
    elected.history.push({ round, text: texts.history, tone: 'positive' });
    const by = office.kind === 'general_secretary' ? 'nach dem Flügel des Vorsitzes, Beliebtheit und Eignung' : 'nach Flügeln, Beliebtheit und Eignung';
    ctx.appendLog({
      id: `personnel:${round}:elected:${office.id}`, round, kind: 'decision', actor: player, title: texts.title,
      description: `${texts.office} war seit ${monthLabel(world, office.since)} unbesetzt, und du hast niemanden eingesetzt. ${texts.who} ${by}: ${elected.name}${wing ? ` (${wing})` : ''}${second ? `, vor ${second.person.name}` : ''}.`,
      tone: 'neutral',
    });
    narratives.push(story(world, { id: `person:${round}:elected:${office.id}`, round, title: texts.title, issue: null, subject: player as Party, frame: 'unity', stance: null, channel: 'press', intensity: office.kind === 'party_chair' ? 0.2 : 0.1 }));
  }
}

/**
 * Applies the party conference's decision (or the challenger's withdrawal) to
 * the squad (the mechanic's working copy), with a story and a log entry. The
 * tone follows whom the manager backed: a defeat of their side is theirs too.
 */
function applyContest(world: World, contest: Contest, decided: ContestForecast, ctx: MechanicContext, narratives: Narrative[]): void {
  const people = world.people!;
  const round = world.meta.round;
  const player = world.meta.player;
  const p = model(world);
  const holder = people.persons[contest.holder];
  const challenger = people.persons[contest.challenger];
  const log = (id: string, title: string, description: string, tone: 'positive' | 'negative' | 'neutral') =>
    ctx.appendLog({ id: `person:${round}:contest:${id}`, round, kind: 'decision', actor: player, title, description, tone });
  if (decided.void || !holder || !challenger) {
    log('void', 'Die Kampfkandidatur um den Parteivorsitz fällt aus', 'Eine der beiden Seiten ist nicht mehr im Rennen.', 'neutral');
    return;
  }
  if (decided.withdraws) {
    const office = officeOf(people, challenger.id);
    challenger.history.push({ round, text: 'Kandidatur um den Parteivorsitz zurückgezogen', tone: 'neutral' });
    log('withdrawn', `${challenger.name} zieht die Kandidatur zurück`, `Mit dem neuen Amt${office ? ` (${officeTitle(office)})` : ''} ist die Kampfkandidatur vom Tisch; ${holder.name} behält den Parteivorsitz.`, 'positive');
    return;
  }
  const reasons = decided.factors.filter(factor => Math.abs(factor.value) >= 0.01)
    .map(factor => `${factor.label}: ${factor.value > 0 ? `für ${holder.name}` : `für ${challenger.name}`}`).join('; ');
  const winner = decided.holderWins ? holder : challenger;
  const tone = contest.backing === winner.id ? 'positive' : contest.backing ? 'negative' : 'neutral';
  // The loser remembers the winner (October 27).
  shiftRelation(decided.holderWins ? challenger : holder, winner.id, -p.people.grudgeContest / 2);
  if (decided.holderWins) {
    challenger.satisfaction = Math.max(0, challenger.satisfaction - p.persons.contestDefeat);
    challenger.history.push({ round, text: 'Kampfkandidatur um den Parteivorsitz verloren', tone: 'negative' });
    holder.history.push({ round, text: 'Parteivorsitz verteidigt', tone: 'positive' });
    const title = `Parteitag: ${holder.name} behält den Parteivorsitz, ${challenger.name} unterliegt`;
    narratives.push(story(world, { id: `person:${round}:contest`, round, title, issue: null, subject: player as Party, frame: 'conflict', stance: null, channel: 'press', intensity: 0.25 }));
    log('decided', title, `Die Delegierten bleiben beim bisherigen Vorsitz (${reasons}).`, tone);
  } else {
    // The new chair keeps a ministry or the group where the party's statute allows it (and has the statute's transition period where it does not).
    const held = officeOf(people, challenger.id);
    const keeps = !!held && SECOND_OFFICES.includes(held.kind) && (!separationBars(world, player, held.kind) || (separationStatute(world, player)?.parameters.transition ?? 0) > 0);
    const former = keeps ? null : held;
    if (former) people.offices[former.id] = { ...former, holder: null, since: round };
    people.offices[contest.office] = { ...people.offices[contest.office], holder: challenger.id, since: round, appointed: true };
    holder.satisfaction = Math.max(0, holder.satisfaction - p.people.dismissal);
    holder.history.push({ round, text: `Parteivorsitz an ${challenger.name} verloren`, tone: 'negative' });
    challenger.satisfaction = Math.min(100, challenger.satisfaction + p.people.appointment);
    challenger.history.push({ round, text: 'Zum Parteivorsitz gewählt', tone: 'positive' });
    const title = `Machtwechsel: ${challenger.name} übernimmt den Parteivorsitz von ${holder.name}`;
    narratives.push(story(world, { id: `person:${round}:contest`, round, title, issue: null, subject: player as Party, frame: 'conflict', stance: null, channel: 'press', intensity: 0.35 }));
    log('decided', title, `Die Delegierten folgen der Herausforderung (${reasons}).${former ? ` Das Amt ${officeTitle(former)} ist frei.` : held ? ` ${challenger.name} bleibt zugleich ${officeTitle(held)}.` : ''}`, tone);
  }
}

/**
 * The persons' month (phase 6, before the legislation decides): the choices
 * a model logged for this step, or the rules' choices, applied in a stable
 * order. Convictions a model set for new talents are applied first.
 */
export const personsMechanic: MechanicDefinition = {
  id: 'persons', label: 'Personen handeln', phase: 6,
  reads: ['policy.*', 'reference.*', 'seats.*', 'wing.*', 'members.*', 'poll.*', 'satisfaction.*'], writes: ['seats.*'], assumptions: [],
  capabilities: ['people', 'proposals', 'narratives', 'memory', 'log', 'actors'],
  run(ctx) {
    const world = ctx.world;
    if (!world.people) return;
    const round = world.meta.round;
    const p = model(world).persons;
    const logged = loggedPersons(world, round - 1);
    const people = structuredClone(world.people);
    // Talents who came up get their convictions: from the Game Master if it set them (owner: "Game Master entscheidet für
    // Nachwuchs", adjustable), else from the rules.
    const working: World = { ...world, people };
    for (const talent of talentsWithoutConvictions(working)) {
      const proposed = p.talentsByGm >= 0.5 ? logged?.convictions?.[talent.id] : undefined;
      const bounded = proposed ? boundedConvictions(world, proposed) : {};
      talent.convictions = Object.keys(bounded).length ? bounded : ruleConvictions(world, talent);
    }
    const proposals = [...(world.proposals ?? [])];
    const narratives: Narrative[] = [];
    const player = world.meta.player;
    // A challenge for the chair announced last month: the party conference decides first.
    if (people.contest && people.contest.decides <= round) {
      const contest = people.contest;
      const decided = decideContest(working, contest);
      delete people.contest;
      applyContest(working, contest, decided, ctx, narratives);
    }
    // A party-conference motion filed last month: the delegates decide before the bills' stages (December 2026).
    let proposalsChanged = false;
    if (people.motion && people.motion.decides <= round) {
      const motion = people.motion;
      delete people.motion;
      const decided = decideMotion(working, motion, proposals, narratives, (wing, kind, size, note) =>
        ctx.remember(wing, { id: `motion:${round}:${wing}`, round, from: player, kind, size, note }));
      proposalsChanged = true;
      if (decided) ctx.appendLog({ id: `conference:${round}:decided`, round, kind: 'decision', actor: player, ...decided });
    }
    // Party offices the manager left vacant long enough: the party fills them itself (December 22, 2026).
    fillVacancies(working, ctx, narratives);
    // A wing that wants a bill of the party and distrusts the leadership files a motion for next month's conference.
    const filed = motionToFile(working, people, proposals);
    if (filed) {
      people.motion = filed;
      people.lastMotion = round;
      const mover = filed.mover ? people.persons[filed.mover] : null;
      narratives.push(story(world, { id: filed.id, round, title: filed.title, issue: null, subject: player as Party, frame: 'conflict', stance: null, channel: 'party', intensity: 0.15 }));
      ctx.appendLog({ id: `conference:${round}:filed`, round, kind: 'decision', actor: player, title: filed.title,
        description: `${mover ? `${mover.name} bringt ihn ein. ` : ''}Der Parteitag stimmt im nächsten Monat ab. Du kannst selbst ans Pult gehen, einen Änderungsantrag einbringen lassen oder ihn an den Vorstand überweisen.`, tone: 'negative' });
    }
    const options = personOptions(working, round);
    const choices = logged ? validChoices(working, round, logged.choices, options) : ruleChoices(working, round, options);
    if (!choices.length) {
      ctx.setPeople(people);
      if (proposalsChanged) ctx.setProposals(proposals);
      if (narratives.length) ctx.setNarratives([...world.narratives, ...narratives]);
      return;
    }

    for (const choice of [...choices].sort((a, b) => a.person.localeCompare(b.person))) {
      const person = people.persons[choice.person] ?? people.figures?.[choice.person];
      const action = choice.action;
      if (!person || !action) continue;
      const party = world.actors[person.party];
      const partyName = party?.displayName ?? person.party;
      const why = choice.reason ? ` „${choice.reason}“` : '';
      const log = (title: string, description: string, tone: 'positive' | 'negative' | 'neutral') =>
        ctx.appendLog({ id: `person:${round}:${person.id}:${action.kind}`, round, kind: 'decision', actor: person.party, title, description, tone });
      const intensity = (scale: number) => scale * standing(person);

      if (action.kind === 'statement') {
        const index = proposals.findIndex(entry => entry.id === action.proposal);
        if (index < 0) continue;
        const proposal = proposals[index];
        const stage = world.procedures?.[proposal.procedure]?.stages[proposal.stage];
        const actor = stage?.kind === 'party_conference' && person.wing && world.actors[person.wing] ? person.wing : person.party;
        const weight = voiceWeight(world, person);
        proposals[index] = { ...proposal, voices: [...(proposal.voices ?? []), { person: person.id, actor, stance: action.stance, weight, round }] };
        const impact = changeImpact(world, proposal.changes);
        const issue = Object.entries(impact.course).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]?.[0] ?? null;
        // A voice for the bill argues for the course it would set, a voice against it for the course as it is: the papers
        // read the direction each argues for as well as where it ends (G55).
        const policy = issue ? world.variables[`policy.${issue}`] ?? 0.5 : null;
        const end = issue && policy !== null ? Math.min(1, Math.max(0, policy + impact.course[issue])) : null;
        const position = action.stance === 'for' ? end : policy;
        const from = action.stance === 'for' ? policy : end;
        const currentLine = partyLine(world, proposal, person.party);
        const againstLine = currentLine !== null && currentLine !== action.stance;
        const title = `${person.name} ${action.stance === 'for' ? 'wirbt für' : 'stellt sich gegen'} „${proposal.title}“`;
        narratives.push(story(world, { id: `person:${round}:${person.id}`, round, title, issue, subject: person.party as Party, frame: againstLine ? 'conflict' : 'mobilisation', stance: position, from, channel: 'press', intensity: intensity(p.statementIntensity) }));
        person.lastVoice = round;
        person.history.push({ round, text: title, tone: 'neutral' });
        log(title, `${partyName}${againstLine ? ': gegen die Linie der eigenen Partei' : ''}.${why}`, person.party === player && againstLine ? 'negative' : 'neutral');
      } else if (action.kind === 'dissent') {
        const index = proposals.findIndex(entry => entry.id === action.proposal);
        if (index < 0) continue;
        const proposal = proposals[index];
        const seats = Math.min(person.followers ?? (person.seat ? 1 : 0), world.variables[`seats.${person.party}`] ?? 0);
        const gain = personGain(world, person, changeImpact(world, proposal.changes));
        const vote = gain > 0 ? 'yes' : 'no';
        proposals[index] = { ...proposal, dissent: [...(proposal.dissent ?? []), { person: person.id, party: person.party as Party, seats, vote, round }] };
        const title = `${person.name} und ${seats > 1 ? `${seats - 1} weitere Abgeordnete` : 'Abgeordnete'} ${partyGenitive(world, person.party)} stimmen ${vote === 'no' ? 'gegen' : 'für'} „${proposal.title}“`;
        narratives.push(story(world, { id: `person:${round}:${person.id}`, round, title, issue: null, subject: person.party as Party, frame: 'conflict', stance: null, channel: 'press', intensity: intensity(0.2) }));
        person.lastAct = round;
        person.history.push({ round, text: `Abweichende Stimme: „${proposal.title}“`, tone: 'negative' });
        log(title, `${person.party === player ? 'Sie stimmen gegen deine Linie.' : 'Gegen die Linie der eigenen Fraktion.'}${why}`, person.party === player ? 'negative' : 'neutral');
      } else if (action.kind === 'leadership') {
        person.lastAct = round;
        const criticise = action.stance === 'criticise';
        if (criticise) person.lastCriticism = round;
        person.satisfaction = Math.min(100, person.satisfaction + (criticise ? 8 : 2));
        const title = criticise ? `${person.name} kritisiert die ${person.party === player ? 'Parteiführung' : `Führung ${partyGenitive(world, person.party)}`}` : `${person.name} stellt sich hinter die Parteiführung`;
        narratives.push(story(world, { id: `person:${round}:${person.id}`, round, title, issue: null, subject: person.party as Party, frame: criticise ? 'conflict' : 'unity', stance: null, channel: 'press', intensity: intensity(criticise ? 0.15 : 0.08) }));
        person.history.push({ round, text: criticise ? 'Kritik an der Parteiführung in der Öffentlichkeit' : 'Rückendeckung für die Parteiführung', tone: criticise ? 'negative' : 'positive' });
        // Both remember it: the critic and the chair drift apart, a supporter and the chair closer (October 27).
        const chairId = person.party === player ? people.offices.party_chair?.holder : null;
        if (chairId && chairId !== person.id) {
          const pp = model(world).people;
          shiftRelation(person, chairId, criticise ? -pp.grudgeCriticism : pp.bondSupport);
          shiftRelation(people.persons[chairId], person.id, (criticise ? -pp.grudgeCriticism : pp.bondSupport) / 2);
        }
        if (person.party === player && person.wing && world.actors[person.wing]) {
          const entry: MemoryEntry = { id: `person:${round}:${person.id}:${person.wing}`, round, from: player, kind: criticise ? 'unilateral' : 'cooperation', size: 1, note: title };
          ctx.remember(person.wing, entry);
        }
        log(title, `${criticise ? 'Öffentlich und mit Folgen für die Stimmung' : 'Ein Signal der Geschlossenheit'}.${why}`, person.party === player ? (criticise ? 'negative' : 'positive') : 'neutral');
      } else if (action.kind === 'resign') {
        person.lastAct = round;
        const office = person.party === player ? officeOf(people, person.id) : null;
        const what = office ? officesTitle(people, person.id) : person.role ?? 'Amt';
        if (office) {
          for (const held of officesOf(people, person.id)) people.offices[held.id] = { ...held, holder: null, since: round };
          person.satisfaction = Math.max(0, person.satisfaction - 10);
        }
        if (!office) { person.role = person.role ? `${person.role} (zurückgetreten)` : undefined; person.leads = false; }
        const title = `${person.name} tritt zurück (${what})`;
        narratives.push(story(world, { id: `person:${round}:${person.id}`, round, title, issue: null, subject: person.party as Party, frame: 'conflict', stance: null, channel: 'press', intensity: intensity(0.25) }));
        person.history.push({ round, text: `${RESIGNED}${what}`, tone: 'negative' });
        if (office && person.wing && world.actors[person.wing]) ctx.remember(person.wing, { id: `person:${round}:${person.id}:${person.wing}`, round, from: player, kind: 'unilateral', size: 1, note: title });
        log(title, `${office ? (what.includes(' und ') ? 'Die Ämter sind frei; sie müssen neu besetzt werden.' : 'Das Amt ist frei; es muss neu besetzt werden.') : `${capitalised(partyAccusative(world, person.party))} sucht neue Köpfe.`}${why}`, person.party === player ? 'negative' : 'neutral');
      } else if (action.kind === 'challenge') {
        person.lastAct = round;
        if (person.party === player) {
          // Announced: the party conference decides next month (owner: the manager gets a month to act).
          const chair = people.offices.party_chair?.holder ? people.persons[people.offices.party_chair.holder] : null;
          if (!chair || people.contest) continue;
          people.contest = { office: 'party_chair', challenger: person.id, challengerOffice: officeOf(people, person.id)?.id ?? null, holder: chair.id, announced: round, decides: round + 1 };
          const title = `${person.name} kandidiert gegen ${chair.name} um den Parteivorsitz`;
          narratives.push(story(world, { id: `person:${round}:${person.id}`, round, title, issue: null, subject: person.party as Party, frame: 'conflict', stance: null, channel: 'press', intensity: intensity(0.3) }));
          person.history.push({ round, text: `Kampfkandidatur gegen ${chair.name} angekündigt`, tone: 'neutral' });
          chair.history.push({ round, text: `Herausgefordert von ${person.name}`, tone: 'negative' });
          shiftRelation(person, chair.id, -model(world).people.grudgeContest / 2);
          shiftRelation(chair, person.id, -model(world).people.grudgeContest / 2);
          log(title, `Der Parteitag entscheidet im nächsten Monat. Du kannst dich hinter eine Seite stellen, neutral bleiben oder ${person.name} ein Amt anbieten.${why}`, 'negative');
        } else {
          const leader = Object.values(people.figures ?? {}).find(other => other.party === person.party && other.leads);
          const wins = !!leader && person.popularity > leader.popularity;
          if (leader && wins) { leader.leads = false; person.leads = true; }
          const title = wins ? `${person.name} übernimmt die Führung ${partyGenitive(world, person.party)}` : `${person.name} fordert die Führung ${partyGenitive(world, person.party)} heraus – vergeblich`;
          narratives.push(story(world, { id: `person:${round}:${person.id}`, round, title, issue: null, subject: person.party as Party, frame: 'conflict', stance: null, channel: 'press', intensity: intensity(0.25) }));
          person.history.push({ round, text: title, tone: wins ? 'positive' : 'negative' });
          log(title, `Machtkampf in ${partyDative(world, person.party)}.${why}`, 'neutral');
        }
      } else if (action.kind === 'found') {
        // A new party (vision L5): the wing's programme, the followers' seats, the voters the opinion mechanic brings.
        const founding = foundingFor(world, person);
        if (world.actors[founding.id]) continue;
        person.lastAct = round;
        const from = person.party as Party;
        if (from === player) for (const held of officesOf(people, person.id)) people.offices[held.id] = { ...held, holder: null, since: round };
        if (founding.seats > 0) ctx.set(`seats.${from}`, ctx.get(`seats.${from}`) - founding.seats);
        ctx.foundParty(founding);
        const wing = person.wing;
        person.left = { round, from };
        moveParty(people, person, founding.id as Party, player);
        person.leads = true;
        const title = `${person.name} verlässt ${partyAccusative(world, from)} und gründet eine eigene Partei: ${founding.displayName}${founding.seats > 1 ? ` – mit ${founding.seats} Abgeordneten` : ''}`;
        narratives.push(story(world, { id: `person:${round}:${person.id}`, round, title, issue: null, subject: from, frame: 'conflict', stance: null, channel: 'press', intensity: intensity(0.6) }));
        person.history.push({ round, text: `Gründet ${founding.displayName}`, tone: 'negative' });
        if (from === player && wing && world.actors[wing]) ctx.remember(wing, { id: `person:${round}:${person.id}:${wing}`, round, from: player, kind: 'unilateral', size: 3, note: title });
        ctx.appendLog({
          id: `found:${founding.id}`, round, kind: 'decision', actor: from, title,
          description: `Das Programm ist das des Flügels${wing && world.actors[wing] ? ` „${world.actors[wing].displayName}“` : ''}; ${founding.seats ? `${founding.seats} Abgeordnete wechseln mit.` : 'ohne Mandat im Bundestag.'} Wie viele Wählerinnen folgen, entscheiden sie selbst – nach dem, was die neue Partei will und wer sie führt.${why}`,
          tone: from === player ? 'negative' : 'neutral',
        });
      } else if (action.kind === 'defect') {
        const target = world.actors[action.party];
        if (!target) continue;
        person.lastAct = round;
        const from = person.party as Party;
        if (from === player) for (const held of officesOf(people, person.id)) people.offices[held.id] = { ...held, holder: null, since: round };
        // A wing in revolt follows with the followers' seats: a split.
        const wingMood = person.wing ? world.variables[`wing.${person.wing}`] : undefined;
        const seats = Math.min(world.variables[`seats.${from}`] ?? 0, wingMood !== undefined && wingMood < p.splitMood ? Math.max(1, person.followers ?? 0) : person.seat ? 1 : 0);
        if (seats > 0) {
          ctx.set(`seats.${from}`, ctx.get(`seats.${from}`) - seats);
          ctx.set(`seats.${action.party}`, ctx.get(`seats.${action.party}`) + seats);
        }
        const wing = person.wing;
        person.left = { round, from };
        moveParty(people, person, action.party, player);
        const title = `${person.name} verlässt ${partyAccusative(world, from)} und wechselt zu ${target.displayName}${seats > 1 ? ` – mit ${seats} Abgeordneten` : ''}`;
        narratives.push(story(world, { id: `person:${round}:${person.id}`, round, title, issue: null, subject: from, frame: 'conflict', stance: null, channel: 'press', intensity: intensity(0.4) }));
        person.history.push({ round, text: `Wechsel von ${partyName} zu ${target.displayName}`, tone: 'negative' });
        if (from === player && wing && world.actors[wing]) ctx.remember(wing, { id: `person:${round}:${person.id}:${wing}`, round, from: player, kind: 'unilateral', size: 2, note: title });
        log(title, `${seats ? `Die Sitze im Bundestag verschieben sich (${seats}).` : 'Ohne Mandat im Bundestag.'}${why}`, from === player ? 'negative' : 'neutral');
      }
    }
    ctx.setPeople(people);
    ctx.setProposals(proposals);
    if (narratives.length) ctx.setNarratives([...world.narratives, ...narratives]);
  },
};
