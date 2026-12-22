/**
 * A new government in a running world (several legislative terms, vision
 * Section 8; opposition as a full role, Section 4.2). Applies a logged
 * `formation` input: who governs and leads, who runs which ministry, the
 * coalition agreement's priorities, and how the agreement starts the coalition.
 *
 * The world stays continuous: memories, moods, rules and the economy carry
 * over. What starts anew is what is measured "since the government took
 * office": the course the coalition partner judges against, the polls the
 * parties measure themselves by, the partner's satisfaction and the
 * coalition's stability, calibrated so that they start where the agreement
 * puts them — a partner with old grudges starts lower from there. The
 * player's offices follow the new ministries: ministers who lose their
 * ministry leave office, new ministries are filled by the chosen team or the
 * best fit.
 */

import { subjectName, verbFor, withArticle } from './party-names';
import type { Party } from '@/lib/types/enums';
import type { LogEntry, PersonId, World } from '@/lib/types/world';
import { clamp, logit } from './math';
import { model } from './settings';
import { issueIds, partyIds, wingsOf } from './model';
import { officeTitle, officesFor, recommendedTeam, validTeam, withChancellor } from './people-core';

export type FormationEntry = Extract<LogEntry, { kind: 'formation' }>;

/** A fresh coalition with a fair deal, when the formation names no starting values (calibrated like the 2025 start). */
export const FAIR_PARTNER_SATISFACTION = 55;
export const FRESH_STABILITY = 60;

const define = (world: World, id: string, value: number) => { world.variables[id] = value; };

/**
 * The coalition the coalition mechanic watches (vision 4.2: opposition is a
 * full role): while the player governs, the player's partner and the player;
 * in opposition, the government's largest junior partner and the chancellor's
 * party — the coalition the opposition presses. Null for a government of one
 * party, or one that has broken.
 */
export function coalitionPair(world: Pick<World, 'meta' | 'variables'>): { partner: Party; counterpart: Party } | null {
  const meta = world.meta;
  if (meta.coalitionEndedBy) return null;
  const player = meta.player;
  const governing = meta.governingParties as Party[];
  if (governing.includes(player)) return meta.partner ? { partner: meta.partner, counterpart: player } : null;
  const chancellor = meta.chancellorParty ?? null;
  if (!chancellor || !governing.includes(chancellor)) return null;
  const junior = governing.filter(party => party !== chancellor)
    .sort((a, b) => (world.variables[`seats.${b}`] ?? 0) - (world.variables[`seats.${a}`] ?? 0) || a.localeCompare(b))[0];
  return junior ? { partner: junior, counterpart: chancellor } : null;
}

/** The player's coalition partner in a government: the largest other governing party. */
export function partnerIn(world: Pick<World, 'meta' | 'variables'>, partners: Party[]): Party | null {
  const player = world.meta.player;
  if (!partners.includes(player)) return null;
  return partners.filter(party => party !== player)
    .sort((a, b) => (world.variables[`seats.${b}`] ?? 0) - (world.variables[`seats.${a}`] ?? 0) || a.localeCompare(b))[0] ?? null;
}

/** Applies a logged formation (live and on replay). */
export function applyFormation(world: World, entry: FormationEntry): World {
  const next: World = { ...structuredClone({ ...world, log: [], trace: [], history: {} }), log: [...world.log, entry], trace: world.trace, history: world.history };
  const meta = next.meta;
  const player = meta.player;
  const partners = [...new Set(entry.government.partners)];
  const previous = new Set(world.meta.governingParties);
  const changed = partners.length !== previous.size || partners.some(party => !previous.has(party));
  const partner = partnerIn(next, partners);

  meta.governingParties = partners;
  meta.chancellorParty = entry.government.leadingParty;
  meta.partner = partner;
  meta.ministries = Object.fromEntries(Object.entries(entry.government.ministryAllocation).filter((pair): pair is [string, Party] => !!pair[1]));
  meta.agreement = entry.agreement?.policyPriorities ?? {};
  meta.coalitionEndedBy = null;
  delete meta.formationPending;
  // A new agreement settles the old accounts: what the governing parties remember up to now (each other's acts, the
  // offers from outside) no longer weighs on the coalition's mood; they still remember it (December 22, 2026: a
  // coalition re-formed after the election its quarrel caused used to inherit the quarrel in full and broke again within
  // months).
  for (const party of partners) for (const remembered of next.actors[party]?.memory ?? []) remembered.settled = true;
  // A government of other parties, or other partners, starts its time in office; the same coalition carries on.
  if (changed || meta.governmentSince === undefined) meta.governmentSince = meta.round;

  // What is measured "since the government took office" starts here.
  for (const issue of issueIds(next)) define(next, `reference.course.${issue}`, next.variables[`policy.${issue}`]);
  for (const party of partyIds(next)) define(next, `reference.poll.${party}`, Math.max(0.1, next.variables[`poll.${party}`] ?? 0));
  // The coalition the mechanic watches: the player's, or in opposition the government's (its junior partner and the chancellor's party).
  const pair = coalitionPair(next);
  const counterpart = pair?.counterpart ?? player;
  // How far the counterpart stands from an actor's ideal, by the actor's salience (as at the start of the world).
  const contrastWith = (ideal: Record<string, number>, salience: Record<string, number>) => {
    const issues = issueIds(next);
    const total = issues.reduce((sum, issue) => sum + (salience[issue] ?? 0), 0) || 1;
    return issues.reduce((sum, issue) => sum + (salience[issue] ?? 0) / total * Math.abs((next.variables[`stance.${counterpart}.${issue}`] ?? 0.5) - (ideal[issue] ?? 0.5)), 0);
  };
  for (const wing of wingsOf(next, player)) {
    const contrast = partner ? issueIds(next).reduce((sum, issue) => {
      const total = issueIds(next).reduce((all, id) => all + wing.preferences.salience[id], 0) || 1;
      return sum + wing.preferences.salience[issue] / total * Math.abs(next.variables[`stance.${player}.${issue}`] - next.variables[`stance.${partner}.${issue}`]);
    }, 0) : 0;
    define(next, `reference.contrast.${wing.id}`, contrast);
  }

  // The partner and the coalition's stability start where the agreement puts them; old grudges count from there.
  delete next.termCache.coalition;
  delete next.termCache.party;
  if (pair && next.actors[pair.partner]) {
    const watched = pair.partner;
    const actor = next.actors[watched];
    const satisfaction = clamp(entry.targets?.partnerSatisfaction ?? FAIR_PARTNER_SATISFACTION, 30, 85);
    define(next, 'reference.contrast.partner', contrastWith(actor.preferences.ideal, actor.preferences.salience));
    define(next, `satisfaction.${watched}`, satisfaction);
    if (next.variables[`trust.${watched}`] === undefined) define(next, `trust.${watched}`, 50);
    define(next, 'calibration.partner', logit(satisfaction / 100));
    const stability = clamp(entry.targets?.stability ?? FRESH_STABILITY, 5, 95);
    // The members count for the player's own coalition; the other parties' members are not modelled (neutral).
    const members = counterpart === player ? next.variables[`members.${player}`] ?? 50 : 50;
    define(next, 'coalition.stability', stability);
    define(next, 'reference.coalition.stability', stability);
    define(next, 'calibration.stability', logit(stability / 100) - model(next).stabilityPartnerWeight * (satisfaction - 50) / 50 - model(next).stabilityMembersWeight * (members - 50) / 50);
  }
  if (changed) define(next, 'months.inOffice', 0);

  reseat(next, entry.team);
  const names = partners.map(party => next.actors[party]?.displayName ?? party).join(', ').replace(/, ([^,]+)$/, ' und $1');
  const own = next.actors[player]?.displayName ?? player;
  next.log.push({
    id: `${entry.id}:news`, round: entry.round, kind: 'decision', actor: entry.government.leadingParty,
    title: partners.includes(player)
      ? `Neue Regierung: ${names}${entry.government.leadingParty === player ? ` – ${withArticle(own, 'nominative')} ${verbFor(own, 'stellt', 'stellen')} die Kanzlerschaft` : ''}`
      : `Neue Regierung ohne ${withArticle(own, 'accusative')}: ${names}`,
    description: partners.includes(player)
      ? 'Der Koalitionsvertrag ist unterschrieben, die Ministerien sind verteilt.'
      : `${subjectName(own)} ${verbFor(own, 'geht', 'gehen')} in die Opposition.${world.meta.governingParties.includes(player) ? ' Deine Ministerinnen und Minister räumen die Ämter.' : ''}`,
    tone: partners.includes(player) ? 'positive' : 'neutral',
  });
  return next;
}

/**
 * The player's offices after a formation: party offices stay with their
 * holders; a minister keeps a ministry the party still runs; new ministries go
 * to the chosen team or to the best fit among those without an office; a
 * ministry the party no longer runs is gone and its holder leaves office.
 */
function reseat(world: World, team?: Record<string, PersonId>) {
  const people = world.people;
  if (!people) return;
  const round = world.meta.round;
  const target = officesFor(world);
  const known = new Set(Object.keys(people.persons));
  const before = people.offices;
  const holders: Record<string, PersonId> = {};
  for (const office of target) {
    const held = before[office.id]?.holder;
    if (held && known.has(held)) holders[office.id] = held;
  }
  const valid = team && Object.values(team).every(id => known.has(id)) && validTeam(world, { ...holders, ...team }, target) ? team : {};
  const chosen = withChancellor(world, { ...holders, ...valid }, target, valid.party_chair ?? holders.party_chair);
  Object.assign(holders, chosen);
  const used = new Set(Object.values(holders));
  const open = target.filter(office => !holders[office.id]);
  const fill = recommendedTeam(Object.values(people.persons).filter(person => !used.has(person.id)), open);
  Object.assign(holders, fill);

  const offices = Object.fromEntries(target.map(office => {
    const holder = holders[office.id] ?? null;
    const kept = before[office.id] && before[office.id].holder === holder;
    return [office.id, kept ? { ...before[office.id] } : { ...office, holder, since: round }];
  }));
  for (const [id, office] of Object.entries(before)) {
    const holder = office.holder;
    if (!holder || offices[id]?.holder === holder) continue;
    const person = people.persons[holder];
    if (!person) continue;
    const still = Object.values(offices).some(entry => entry.holder === holder);
    person.history = [...person.history, { round, text: still ? `Wechselt das Amt: ${officeTitle(office)} endet` : `Verliert das Amt mit der Regierungsbildung: ${officeTitle(office)}`, tone: still ? 'neutral' : 'negative' }];
  }
  for (const office of Object.values(offices)) {
    if (!office.holder || before[office.id]?.holder === office.holder) continue;
    const person = people.persons[office.holder];
    if (person) person.history = [...person.history, { round, text: `Neues Amt mit der Regierungsbildung: ${officeTitle(office)}`, tone: 'positive' }];
  }
  people.offices = offices;
  people.assignments = people.assignments.filter(assignment => offices[assignment.office]);
}
