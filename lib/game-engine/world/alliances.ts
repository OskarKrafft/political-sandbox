/**
 * Alliances between parties and interest groups (vision 7.1; L10, T3).
 *
 * A party promises to bring a law by a deadline. The group puts part of its
 * campaign fund into organising until then. That is all an alliance does: it
 * creates no members and no votes. The members come from the group's outreach
 * (`organisations.ts`), at the price of weaker campaigns meanwhile, and the
 * law still needs its majority.
 *
 * The group answers by its own interest (`allianceAnswer`), the same for the
 * player, the coalition and the opposition: it accepts, names the value from
 * which it would, or declines — because the law harms its members or is worth
 * too little, because it has no tie to the party, holds a broken word against
 * it, is bound already, or needs its fund for a fight of its own. The same
 * function answers the preview and the offer.
 *
 * A party without the player seeks an alliance after a defeat of its own bill
 * (`allianceOptions`) and brings the law again before the deadline.
 *
 * Stepping stone (G60): one kind of deal, one rule per deal, with one group.
 */

import type { Actor, AssignmentTask, Alliance, AllianceDemand, Narrative, Proposal, World, WorldChange } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import { candidateValues, parameterChangeWords, snap, stepOf } from './changes';
import { groupInterest } from './distribution';
import { changeImpact, commitments, policyGain } from './legislation';
import { coverageTone } from './media-norm';
import { actorsOfKind } from './model';
import { organisationState } from './organisations';
import { groupAccusative, groupDative, subjectName, verbFor, withArticle } from './party-names';
import { model } from './settings';

/** The model version (`WorldStart.model`) from which parties and groups sign alliances. */
export const ALLIANCES_SINCE = 6;

/** Rules a party can promise a bill on: what a law or the government's own regulation changes. */
const PROMISABLE = new Set(['federal_law', 'consent_law', 'constitutional_amendment', 'executive']);

export const demandChange = ({ institution, parameter, value }: AllianceDemand): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });

const nameOf = (world: World, actor: string) => world.actors[actor]?.displayName ?? actor;

/** "Mietpreisregulierung: Regulierungsstärke deutlich höher (0,4 → 0,8)" */
export function demandWords(world: World, demand: AllianceDemand & { from?: number }): string {
  const institution = world.institutions[demand.institution];
  const definition = institution?.parameterDefinitions[demand.parameter];
  if (!institution || !definition) return `${demand.institution}.${demand.parameter}`;
  return `${institution.label}: ${parameterChangeWords(definition.label, definition.unit, demand.from ?? institution.parameters[demand.parameter], demand.value, definition.min, definition.max)}`;
}

/** Whether a value goes at least as far as the demand, seen from where the rule stood. */
const reaches = (value: number, demand: AllianceDemand, from: number) => (demand.value >= from ? value >= demand.value - 1e-9 : value <= demand.value + 1e-9);

/** Whether a bill brings the demand. */
function brings(proposal: Proposal, demand: AllianceDemand, from: number): boolean {
  return proposal.changes.some(change => change.kind === 'set_parameter' && change.institution === demand.institution && change.parameter === demand.parameter && reaches(change.value, demand, from));
}

/** The alliance a group is bound by now, or null. */
export const allianceOf = (world: World, group: string): Alliance | null =>
  (world.alliances ?? []).find(alliance => alliance.group === group && alliance.until > world.meta.round && (alliance.status === 'running' || alliance.status === 'kept')) ?? null;

export interface AllianceAnswer {
  answer: 'accept' | 'bargain' | 'decline';
  /** The group's answer in its own words (German). */
  reason: string;
  /** What it asks for instead (`bargain`). */
  demand?: AllianceDemand;
  /** Mio. € a month it would put into organising (`accept`). */
  effort?: number;
}

/** What a law is worth to a group: its own interest in it, in the units of the campaign threshold. */
function interestIn(world: World, group: Actor, demand: AllianceDemand): number {
  const { money, ground } = groupInterest(world, group, changeImpact(world, [demandChange(demand)]).parameters);
  return money + ground;
}

/** How much a party's word counts with a group: its tie, whether it governs, whether it kept its last word. */
function wordOf(world: World, party: string, group: Actor): number {
  const a = model(world).alliances;
  const tie = Math.max(0, group.affinity?.[party as keyof NonNullable<Actor['affinity']>] ?? 0);
  if (tie <= 0) return 0;
  const last = (world.alliances ?? []).filter(alliance => alliance.party === party && alliance.group === group.id).at(-1);
  return (0.5 + 0.5 * tie) * ((world.meta.governingParties as string[]).includes(party) ? 1 : a.opposition) * (last?.status === 'kept' ? a.kept : 1);
}

/** Why a group signs nothing with this party now, whatever the law, or null with what it could put in. */
function groupMeans(world: World, party: string, group: Actor): { refusal: string } | { effort: number } {
  const a = model(world).alliances;
  const state = organisationState(world, group);
  if (!state || !world.alliances) return { refusal: 'Wir binden uns an keine Partei.' };
  const name = nameOf(world, party);
  if (wordOf(world, party, group) <= 0) return { refusal: `Mit ${withArticle(name, 'dative')} arbeiten wir nicht zusammen.` };
  const bound = allianceOf(world, group.id);
  if (bound) return { refusal: `Wir sind schon im Bündnis mit ${withArticle(nameOf(world, bound.party), 'dative')}.` };
  if (world.alliances.some(alliance => alliance.party === party && alliance.group === group.id && alliance.status === 'broken' && world.meta.round - alliance.until < a.grudge)) {
    return { refusal: `${subjectName(name)} ${verbFor(name, 'hat', 'haben')} uns gegenüber das Wort gebrochen.` };
  }
  const { campaignCost } = state.organisation;
  // What pending bills will draw on the fund comes first, then a reserve.
  const spare = (state.funds - (commitments(world)[group.id] ?? 0)) / campaignCost - a.reserve;
  if (spare < a.campaigns / 2 - 1e-9) return { refusal: 'Unsere Kasse brauchen wir gerade für eigene Kampagnen.' };
  return { effort: Math.min(a.campaigns, spare) * campaignCost / a.term };
}

/** The values of a rule from `from` on in the direction of `to`, up to the end of its range. */
function valuesTowards(world: World, demand: AllianceDemand, current: number): number[] {
  const definition = world.institutions[demand.institution].parameterDefinitions[demand.parameter];
  if (definition.unit === '0/1') return [demand.value];
  const end = demand.value >= current ? definition.max : definition.min;
  const step = stepOf(definition);
  const values = Array.from({ length: 10 }, (_, i) => Math.min(definition.max, Math.max(definition.min, snap(demand.value + (end - demand.value) * (i + 1) / 10, step))));
  return [...new Set([demand.value, ...values])].filter(value => reaches(value, demand, current));
}

/** How a group answers a party that offers to bring a law. */
export function allianceAnswer(world: World, party: string, groupId: string, demand: AllianceDemand): AllianceAnswer {
  const decline = (reason: string): AllianceAnswer => ({ answer: 'decline', reason });
  const group = world.actors[groupId];
  const current = world.institutions[demand.institution]?.parameters[demand.parameter];
  if (!group || current === undefined) return decline('Darüber lässt sich nichts vereinbaren.');
  const means = groupMeans(world, party, group);
  if ('refusal' in means) return decline(means.refusal);
  if ((world.proposals ?? []).some(proposal => proposal.status === 'pending' && proposal.author === party && brings(proposal, demand, current))) {
    return decline('Das bringt ihr schon ein; dafür braucht es kein Bündnis.');
  }
  const interest = interestIn(world, group, demand);
  if (interest < -1e-9) return decline('Das schadet unseren Mitgliedern.');
  if (interest <= 1e-9) return decline('Das ändert für unsere Mitglieder nichts.');
  const needed = model(world).alliances.worth / wordOf(world, party, group);
  if (interest >= needed) return { answer: 'accept', reason: 'Das hilft unseren Mitgliedern. Wir sind dabei.', effort: means.effort };
  const better = valuesTowards(world, demand, current).find(value => interestIn(world, group, { ...demand, value }) >= needed);
  if (better === undefined) return decline('Das bringt unseren Mitgliedern zu wenig.');
  const asked = { ...demand, value: better };
  return { answer: 'bargain', reason: `Das reicht uns nicht. Dabei wären wir für: ${demandWords(world, asked)}.`, demand: asked };
}

export interface AllianceWish {
  demand: AllianceDemand;
  label: string;
  /** The party brought it before and lost. */
  retry: boolean;
  /** It runs against the party's own programme. */
  against: boolean;
}

/**
 * The laws a group would sign for with this party: per rule and direction the
 * smallest step it accepts. The party's own defeats come first, then what
 * fits its programme best. Derived from the group's interests over the whole
 * vocabulary of rules, never from an authored wish list.
 */
export function allianceDemands(world: World, party: string, groupId: string, limit = 6, preferred?: AllianceDemand): AllianceWish[] {
  const group = world.actors[groupId];
  if (!group || 'refusal' in groupMeans(world, party, group)) return [];
  const actor = world.actors[party];
  const lost = (world.proposals ?? []).filter(proposal => proposal.author === party && proposal.status === 'failed');
  const found: (Omit<AllianceWish, 'against'> & { gain: number })[] = [];
  for (const institution of Object.values(world.institutions)) {
    if (!institution.amendment || !PROMISABLE.has(institution.amendment)) continue;
    for (const parameter of Object.keys(institution.parameterDefinitions)) {
      const current = institution.parameters[parameter];
      const values = candidateValues(institution, parameter);
      for (const side of [values.filter(value => value > current), values.filter(value => value < current)]) {
        if (!side.length) continue;
        const nearest = side.reduce((a, b) => (Math.abs(a - current) <= Math.abs(b - current) ? a : b));
        const offer = { institution: institution.id, parameter, value: nearest };
        const answer = allianceAnswer(world, party, groupId, offer);
        const demand = answer.answer === 'accept' ? offer : answer.demand;
        if (!demand) continue;
        found.push({
          demand, label: demandWords(world, demand), retry: lost.some(proposal => brings(proposal, demand, current)),
          gain: policyGain(world, actor, changeImpact(world, [demandChange(demand)])),
        });
      }
    }
  }
  found.sort((a, b) => Number(b.retry) - Number(a.retry) || b.gain - a.gain || a.label.localeCompare(b.label));
  // The dialog also opens from a specific bill. Its exact promise may be stronger than the first acceptable step.
  if (preferred && allianceAnswer(world, party, groupId, preferred).answer === 'accept') {
    const current = world.institutions[preferred.institution].parameters[preferred.parameter];
    const label = demandWords(world, preferred);
    const duplicate = found.findIndex(wish => wish.label === label);
    if (duplicate >= 0) found.splice(duplicate, 1);
    found.unshift({ demand: preferred, label, retry: lost.some(proposal => brings(proposal, preferred, current)),
      gain: policyGain(world, actor, changeImpact(world, [demandChange(preferred)])) });
  }
  return found.slice(0, limit).map(({ demand, label, retry, gain }) => ({ demand, label, retry, against: gain < -1e-9 }));
}

/** The groups an alliance is possible with at all: those with members and a fund. */
export const alliablePartners = (world: World): Actor[] => (world.alliances ? actorsOfKind(world, 'interest_group').filter(group => organisationState(world, group)) : []);

export type AllianceTask = Extract<AssignmentTask, { kind: 'alliance' }>;

/** From a player's defeat, one promise at a time. A counteroffer must be shown as a different demand. */
export function retryAlliances(world: World, proposal: Proposal) {
  if (!world.people || !world.alliances || proposal.status !== 'failed' || proposal.author !== world.meta.player) return [];
  const offers: { task: AllianceTask; label: string; counter: boolean }[] = [];
  for (const change of proposal.changes) {
    const rule = world.institutions[change.institution];
    if (change.kind !== 'set_parameter' || !rule?.amendment || !PROMISABLE.has(rule.amendment)) continue;
    const demand = { institution: change.institution, parameter: change.parameter, value: change.value };
    for (const group of alliablePartners(world)) {
      const answer = allianceAnswer(world, proposal.author, group.id, demand);
      const agreed = answer.answer === 'accept' ? demand : answer.demand;
      if (!agreed) continue;
      offers.push({ task: { kind: 'alliance', group: group.id, demand: agreed }, label: demandWords(world, agreed), counter: answer.answer === 'bargain' });
    }
  }
  return offers.sort((a, b) => Number(a.counter) - Number(b.counter));
}

/** The alliance as signed in the month `round`, or null when the group does not accept. */
export function signedAlliance(world: World, party: string, group: string, demand: AllianceDemand, round: number): Alliance | null {
  const { answer, effort } = allianceAnswer(world, party, group, demand);
  if (answer !== 'accept' || !effort) return null;
  return {
    id: `alliance:${round}:${party}:${group}`, party, group, round, until: round + model(world).alliances.term, effort, status: 'running',
    demand: { institution: demand.institution, parameter: demand.parameter, value: demand.value, from: world.institutions[demand.institution].parameters[demand.parameter] },
  };
}

/** What a signed alliance means, for the log and the preview. */
export function allianceTerms(world: World, { group, demand, effort }: Pick<Alliance, 'group' | 'demand' | 'effort'>): string {
  const { term } = model(world).alliances;
  const cost = organisationState(world, world.actors[group])?.organisation.campaignCost ?? 0;
  const campaigns = cost > 0 ? Math.round(effort * term / cost) : 0;
  return `${term} Monate lang steckt der Verband Geld für ${campaigns === 1 ? 'eine Kampagne' : `${campaigns} Kampagnen`} in Werbung um Mitglieder. Dafür kommt bis dahin ein Gesetz: ${demandWords(world, demand)}.`;
}

/** What an offer of the player's party leads to, in words: the same in the preview and when it is made. */
export function allianceOutcome(world: World, party: string, group: string, demand: AllianceDemand): { text: string; tone: 'positive' | 'negative' | 'neutral' } {
  const { answer, reason, effort } = allianceAnswer(world, party, group, demand);
  const says = `${nameOf(world, group)}: „${reason}“`;
  if (answer !== 'accept') return { text: says, tone: answer === 'bargain' ? 'neutral' : 'negative' };
  const from = world.institutions[demand.institution].parameters[demand.parameter];
  return { text: `${says} ${allianceTerms(world, { group, demand: { ...demand, from }, effort: effort! })}`, tone: 'positive' };
}

/** An offer another party could make, or the bill it owes. */
export interface AllianceMove { group: string; demand: AllianceDemand; motive: number; label: string }

/**
 * After a defeat: the groups that gain by the party's lost bill and would
 * sign. What it is worth to the party is what the law is worth to it.
 */
export function allianceMoves(world: World, round: number, party: Actor): AllianceMove[] {
  if (!world.alliances || world.alliances.some(alliance => alliance.party === party.id && alliance.until >= round - 1 && alliance.status !== 'broken' && alliance.status !== 'left')) return [];
  const p = model(world).parties;
  const lost = (world.proposals ?? []).filter(proposal => proposal.author === party.id && proposal.status === 'failed' && round - proposal.createdRound < p.retryCooldown);
  const moves: AllianceMove[] = [];
  for (const proposal of lost) {
    const change = proposal.changes[0];
    if (proposal.changes.length !== 1 || change.kind !== 'set_parameter') continue;
    const offer = { institution: change.institution, parameter: change.parameter, value: change.value };
    for (const group of alliablePartners(world)) {
      const answer = allianceAnswer(world, party.id, group.id, offer);
      const demand = answer.answer === 'accept' ? offer : answer.demand;
      if (!demand) continue;
      const motive = model(world).legislation.policyWeight * policyGain(world, party, changeImpact(world, [demandChange(demand)])) - p.billStake;
      if (motive > 0) moves.push({ group: group.id, demand, motive, label: `Bündnis mit ${groupDative(group.displayName)} nach der Niederlage: ${demandWords(world, demand)}` });
    }
  }
  return moves.sort((a, b) => b.motive - a.motive || a.group.localeCompare(b.group)).slice(0, 1);
}

/** The law a party owes an ally, once its deadline comes near and no bill on the rule is on its way. */
export function owedDemand(world: World, round: number, party: string): Alliance | null {
  const { delivery } = model(world).alliances;
  return (world.alliances ?? []).find(alliance => alliance.party === party && alliance.status === 'running' && round >= alliance.until - delivery
    && !(world.proposals ?? []).some(proposal => proposal.status === 'pending' && proposal.changes.some(change => change.institution === alliance.demand.institution && 'parameter' in change && change.parameter === alliance.demand.parameter))) ?? null;
}

function brokenWordStory(world: World, party: string, group: string, issue: string | null, round: number, id: string): Narrative {
  const base = { issue, stance: null, frame: 'promise' as const, subject: party };
  return {
    id, round, title: `${nameOf(world, party)} bricht das Wort an ${groupAccusative(nameOf(world, group))}`, issue, subject: party, frame: 'promise', stance: null, channel: 'press', intensity: 0.2, sourceLogId: id,
    tones: Object.fromEntries(actorsOfKind(world, 'media_outlet').map(outlet => [outlet.id, Math.min(0, coverageTone(world, outlet, base)) - 0.2])),
  };
}

/**
 * Whether the party kept its word (phase 75.5, after the month's decisions
 * and before the groups' books): a bill of its own that goes as far as
 * promised, or the rule in force. A deadline missed ends the alliance, and so
 * does a law of the party's that the group fought against.
 */
export const alliancesMechanic: MechanicDefinition = {
  id: 'alliances', label: 'Bündnisse', phase: 75.5,
  reads: [], writes: [], assumptions: [], capabilities: ['alliances', 'log', 'narratives'],
  run(ctx) {
    const world = ctx.world;
    if (!world.alliances?.some(alliance => alliance.status === 'running' || alliance.status === 'kept')) return;
    const round = world.meta.round;
    const stories: Narrative[] = [];
    const next = world.alliances.map((alliance): Alliance => {
      if ((alliance.status !== 'running' && alliance.status !== 'kept') || alliance.until < round) return alliance;
      const { party, group, demand } = alliance;
      const name = nameOf(world, party);
      const ally = nameOf(world, group);
      const crossed = (world.proposals ?? []).find(proposal => proposal.author === party && proposal.status === 'enacted' && proposal.record.at(-1)?.round === round
        && proposal.campaigns?.some(campaign => campaign.actor === group && campaign.stance === 'against'));
      if (crossed) {
        ctx.appendLog({ id: `${alliance.id}:left`, round, kind: 'decision', actor: group, tone: 'negative', title: `${ally} kündigt das Bündnis mit ${withArticle(name, 'dative')}`,
          description: `„${crossed.title}“ ist Gesetz, gegen den Widerstand des Verbands. Er organisiert nicht mehr für gemeinsame Ziele.` });
        return { ...alliance, status: 'left' };
      }
      if (alliance.status === 'kept') return alliance;
      const inForce = world.institutions[demand.institution]?.parameters[demand.parameter];
      if ((inForce !== undefined && reaches(inForce, demand, demand.from)) || (world.proposals ?? []).some(proposal => proposal.author === party && proposal.createdRound >= alliance.round && brings(proposal, demand, demand.from))) {
        ctx.appendLog({ id: `${alliance.id}:kept`, round, kind: 'decision', actor: group, tone: 'positive', title: `${ally}: ${subjectName(name)} ${verbFor(name, 'hält', 'halten')} Wort`,
          description: `Der versprochene Entwurf ist eingebracht: ${demandWords(world, demand)}. Ob er eine Mehrheit findet, entscheidet das Verfahren. Der Verband organisiert weiter bis zum Ende des Bündnisses.` });
        return { ...alliance, status: 'kept' };
      }
      if (alliance.until > round) return alliance;
      const id = `${alliance.id}:broken`;
      ctx.appendLog({ id, round, kind: 'decision', actor: group, tone: 'negative', title: `${ally}: ${subjectName(name)} ${verbFor(name, 'hat', 'haben')} das Wort gebrochen`,
        description: `Versprochen war: ${demandWords(world, demand)}. Eingebracht wurde es nicht. Das Bündnis ist vorbei, und der Verband merkt es sich.` });
      stories.push(brokenWordStory(world, party, group, world.institutions[demand.institution]?.issue ?? null, round, id));
      return { ...alliance, status: 'broken' };
    });
    ctx.setAlliances(next);
    if (stories.length) ctx.setNarratives([...world.narratives, ...stories]);
  },
};
