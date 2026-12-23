/**
 * Parties and their own voters (L10, T4; vision 7.1): the way a changed
 * society reaches a party that is no friend of those who changed it. A party
 * counts what its own voters would gain from a bill, by what they want and
 * how much the issue matters to them. What they thought at the start is part
 * of where the party stands; only what has changed since then counts
 * (`voterDemand`), so no judgement moves on day one. It changes when people
 * learn to want something else (`wantedShift`, experience.ts), when an issue
 * presses harder or a success takes it off their minds, when other people
 * vote for the party, and when those who organise for a side grow or shrink
 * (`voice`). How far parties follow at all is contested
 * (`voter_responsiveness`). Their programme stays as it is.
 *
 * `World.voters` keeps, per issue and party, the voters' attention and their
 * wish weighted with it: at the start and now, the latter moving slowly
 * (`voters.halfLife`), since no party turns with one month's news.
 *
 * Stepping stones (G60): a party looks at its voters, not at those it could
 * win; only tenants' and landlords' groups make a wish louder; a party
 * founded in play and an issue grown in play count from their first month.
 */

import type { Actor, ActorId, VoterView, VotersState, World } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import { wantedShift } from './experience';
import { softmax } from './math';
import { actorsOfKind, issueIds, partyIds, type Getter } from './model';
import { model } from './settings';

/** The model version (`WorldStart.model`) from which parties weigh what their voters have come to want. */
export const VOTERS_SINCE = 8;

/** Members of the groups that speak for tenants (`side` 1) or for landlords (-1) before all else, against the start (1). */
function organised(world: World, side: 1 | -1, get: Getter): number {
  let now = 0;
  let start = 0;
  for (const group of actorsOfKind(world, 'interest_group')) {
    const members = `organisation.members.${group.id}`;
    if ((group.interests?.rent ?? 0) * side < 1 || !group.organisation || world.variables[members] === undefined) continue;
    now += get(members);
    start += group.organisation.members;
  }
  return start > 0 ? now / start : 1;
}

/**
 * How much louder a voter group's wish on housing is than at the start: those
 * who want more hear the tenants' groups speak for their tenants, those who
 * want less the landlords' groups for their owners. An average group is half
 * tenants (exposure to rents 1).
 */
function loudness(world: World, segment: Actor, wantsMore: boolean, tenants: number, owners: number): number {
  const share = Math.min(1, (segment.household?.exposure.rent ?? 1) / 2);
  return Math.max(0, 1 + model(world).voters.voice * (wantsMore ? share * (tenants - 1) : (1 - share) * (owners - 1)));
}

/** What each party's own voters care about and want this month, per issue. */
function survey(world: World, get: Getter): VotersState['now'] {
  const opinion = world.termCache.opinion;
  const parties = partyIds(world).filter(party => opinion[`u:${party}`]);
  const issues = issueIds(world).filter(issue => opinion[`s:${issue}`]);
  const total: Record<string, number> = {};
  const [tenants, owners] = [organised(world, 1, get), organised(world, -1, get)];
  const views: VotersState['now'] = Object.fromEntries(issues.map(issue => [issue, Object.fromEntries(parties.map(party => [party, { attention: 0, wish: 0 }]))]));
  actorsOfKind(world, 'voter_segment').forEach((segment, k) => {
    const shares = softmax(parties.map(party => opinion[`u:${party}`][k]));
    const shift = wantedShift(world, get, segment);
    parties.forEach((party, index) => {
      const weight = segment.weight * shares[index];
      total[party] = (total[party] ?? 0) + weight;
      for (const issue of issues) {
        const wish = (segment.preferences.ideal[issue] ?? 0.5) + (shift[issue] ?? 0);
        const attention = weight * opinion[`s:${issue}`][k] * (issue === 'housing' ? loudness(world, segment, wish > get('policy.housing'), tenants, owners) : 1);
        views[issue][party].attention += attention;
        views[issue][party].wish += attention * wish;
      }
    });
  });
  for (const issue of issues) for (const party of parties) {
    views[issue][party].attention /= total[party];
    views[issue][party].wish /= total[party];
  }
  return views;
}

/** What voters with this view gain when the course moves by `by` from `course` (attention × squared distance, as a party's own `policyGain`). */
const gainFor = (view: VoterView, course: number, by: number) => 2 * by * (view.wish - course * view.attention) - by * by * view.attention;

/**
 * How much more (or less) a party's own voters want the course to move this
 * way than at the start, in decision units; 0 in games without it.
 */
export function voterDemand(world: World, party: ActorId, course: Record<string, number>, get: Getter = id => world.variables[id]): number {
  const voters = world.voters;
  if (!voters) return 0;
  let sum = 0;
  for (const [issue, by] of Object.entries(course)) {
    const start = voters.start[issue]?.[party];
    const now = voters.now[issue]?.[party];
    if (!start || !now || !by) continue;
    const today = get(`policy.${issue}`);
    const moved = Math.min(1, Math.max(0, today + by)) - today;
    sum += gainFor(now, today, moved) - gainFor(start, today, moved);
  }
  const level = model(world).voters.weight * sum;
  return voters.follow * Math.max(-model(world).voters.max, Math.min(model(world).voters.max, level));
}

/**
 * Where a party stands on an issue once it has got used to a course that went
 * beyond what it wanted (`reform_habituation`): part of the way to the course
 * people have lived with, never past it, and only for what was added since
 * the start. A party that wanted more keeps wanting it.
 */
export function habituated(world: World, actor: Actor, issue: string, ideal: number): number {
  const course = world.voters?.courses[issue];
  if (!course || (actor.kind !== 'party' && actor.kind !== 'wing')) return ideal;
  const beyond = Math.max(0, course.lived - Math.max(course.start, ideal)) - Math.max(0, Math.min(course.start, ideal) - course.lived);
  return ideal + world.voters!.habituation * beyond;
}

/** After the month's opinion (80): what each party has heard from its own voters by now. */
export const votersMechanic: MechanicDefinition = {
  id: 'voters', label: 'Parteien und ihre Wähler', phase: 80.5,
  reads: ['expectation.*', 'organisation.*', 'policy.*'], writes: [], assumptions: ['voter_responsiveness', 'reform_habituation'], capabilities: ['voters'],
  run(ctx) {
    const world = ctx.world;
    if (!world.voters || !world.termCache.opinion) return;
    const heard = survey(world, id => ctx.get(id));
    const pace = 1 - 0.5 ** (1 / model(world).voters.halfLife);
    const start = structuredClone(world.voters.start);
    const now = structuredClone(world.voters.now);
    for (const [issue, byParty] of Object.entries(heard)) for (const [party, view] of Object.entries(byParty)) {
      if (!start[issue]?.[party]) {
        (start[issue] ??= {})[party] = view;
        (now[issue] ??= {})[party] = { ...view };
        continue;
      }
      const before = now[issue][party];
      now[issue][party] = { attention: before.attention + pace * (view.attention - before.attention), wish: before.wish + pace * (view.wish - before.wish) };
    }
    const step = 1 - 0.5 ** (1 / model(world).voters.livedHalfLife);
    const courses = Object.fromEntries(issueIds(world).map(issue => {
      const course = ctx.get(`policy.${issue}`);
      const known = world.voters!.courses[issue] ?? { start: course, lived: course };
      return [issue, { start: known.start, lived: known.lived + step * (course - known.lived) }];
    }));
    ctx.setVoters({ follow: ctx.assumption('voter_responsiveness'), start, now, habituation: ctx.assumption('reform_habituation'), courses });
  },
};
