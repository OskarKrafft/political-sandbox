/**
 * Broken promises (owner, October 27: "a world that reacts visibly"; the
 * backtest found the world's opinion too inert). A party's red lines are its
 * public commitments — drawn from the 2025 manifestos. A law that crosses one
 * of them and is enacted by the party's own hand or with its votes is a broken
 * promise: stamped on the bill once, written to the log, told by the media,
 * and kept in the party's record (`promises.<party>`), which fades with
 * voters' memory. Voters weigh the record themselves (opinion, under the
 * contested `promise_punishment` assumption), the party's own voters most
 * (Matthieß 2020: retrospective pledge voting).
 */

import type { Actor, Narrative, Proposal, RedLine, World, WorldChange } from '@/lib/types/world';
import type { MechanicDefinition } from './context';
import type { Getter } from './model';
import { actorsOfKind, partyIds } from './model';
import { coverageTone } from './media-norm';
import { changeImpact, crossedRedLines, type ChangeImpact } from './legislation';
import { enactedParameters } from './power';
import { model } from './settings';

/** What an enacted bill changed, as the red lines judge it: its parameters and the course they moved. */
function enactedImpact(world: World, proposal: Proposal): ChangeImpact {
  const parameters = enactedParameters(world, proposal);
  const course: Record<string, number> = {};
  for (const change of parameters) {
    for (const effect of world.institutions[change.institution]?.positionEffects ?? []) {
      if (effect.parameter === change.parameter) course[effect.issue] = (course[effect.issue] ?? 0) + effect.perUnit * (change.to - change.from);
    }
  }
  return { course, parameters };
}

/** A party answers for a law it authored or voted for at any stage. */
const responsible = (proposal: Proposal, party: string): boolean =>
  proposal.author === party || proposal.record.some(record => record.votes?.byActor[party]?.vote === 'yes');

/** The promises an enacted bill breaks: each party's red lines it crossed, where the party answers for it. */
export function brokenBy(world: World, proposal: Proposal, get: Getter): { party: string; label: string; line: RedLine }[] {
  if (proposal.status !== 'enacted') return [];
  const impact = enactedImpact(world, proposal);
  const parties = partyIds(world).map(party => world.actors[party]).filter((actor): actor is Actor => !!actor?.redLines?.length);
  return parties.flatMap(actor => responsible(proposal, actor.id)
    ? crossedRedLines(world, actor, impact, get).map(line => ({ party: actor.id, label: line.label, line }))
    : []);
}

/** The promises a party would break by enacting these changes (for the preview: stakes before commitment). */
export function promisesAt(world: World, party: string, changes: WorldChange[]): string[] {
  const actor = world.actors[party];
  if (!actor?.redLines?.length || !changes.length) return [];
  return crossedRedLines(world, actor, changeImpact(world, changes)).map(line => line.label);
}

/** The media's story of a broken promise: the promise frame, each outlet as sceptical as it is, critical of the party. */
function brokenPromiseStory(world: World, party: string, label: string, issue: string | null, round: number, id: string): Narrative {
  const name = world.actors[party]?.displayName ?? party;
  const base = { issue, stance: null, frame: 'promise' as const, subject: party };
  return {
    id, round, title: `${name} bricht ein Versprechen: ${label}`, issue, subject: party, frame: 'promise', stance: null, channel: 'press', intensity: 0.3, sourceLogId: id,
    // A broken promise is never good news for the party: as sceptical as the outlet, never warmer than neutral.
    tones: Object.fromEntries(actorsOfKind(world, 'media_outlet').map(outlet => [outlet.id, Math.min(0, coverageTone(world, outlet, base)) - 0.3])),
  };
}

/**
 * Promises (phase 9.5, after the votes and the norms): bills enacted this or
 * last month are stamped once with the promises they break; each party's
 * record fades by `promises.halfLife` and grows by one for each new break.
 */
export const promisesMechanic: MechanicDefinition = {
  id: 'promises', label: 'Wahlversprechen', phase: 9.5,
  reads: ['policy.*', 'promises.*'], writes: ['promises.*'], assumptions: [],
  capabilities: ['proposals', 'log', 'narratives'],
  run(ctx) {
    const world = ctx.world;
    const parties = partyIds(world).filter(party => world.variables[`promises.${party}`] !== undefined);
    if (!parties.length) return;
    const get: Getter = id => ctx.get(id);
    const round = world.meta.round;
    const fresh: Record<string, number> = {};
    const stories: Narrative[] = [];
    let stamped = false;
    const proposals = (world.proposals ?? []).map(proposal => {
      if (proposal.brokenPromises !== undefined || proposal.status !== 'enacted') return proposal;
      // Only laws decided now: older enactments (a save from before promises) are not judged in hindsight.
      if ((proposal.record.at(-1)?.round ?? -Infinity) < round - 1) return proposal;
      stamped = true;
      const breaks = brokenBy(world, proposal, get);
      for (const entry of breaks) {
        fresh[entry.party] = (fresh[entry.party] ?? 0) + 1;
        const id = `promise:${proposal.id}:${entry.party}:${entry.label}`;
        const name = world.actors[entry.party]?.displayName ?? entry.party;
        ctx.appendLog({
          id, round, kind: 'decision', actor: entry.party, title: `${name} bricht ein Versprechen: ${entry.label}`,
          description: `${proposal.title} ist beschlossen – mit den Stimmen ${name === 'CDU/CSU' ? 'der Union' : `von ${name}`}, gegen das eigene Wort. Die eigenen Wählerinnen und Wähler merken es sich; mit der Zeit verblasst es.`,
          tone: 'negative',
        });
        const issue = entry.line.issue ?? (entry.line.institution ? world.institutions[entry.line.institution]?.issue ?? null : null);
        stories.push(brokenPromiseStory(world, entry.party, entry.label, issue, round, id));
      }
      return { ...proposal, brokenPromises: breaks.map(entry => ({ party: entry.party, label: entry.label })) };
    });
    if (stamped) ctx.setProposals(proposals);
    if (stories.length) ctx.setNarratives([...ctx.world.narratives, ...stories]);
    const fade = Math.pow(0.5, 1 / model(world).promises.halfLife);
    for (const party of parties) ctx.set(`promises.${party}`, get(`promises.${party}`) * fade + (fresh[party] ?? 0));
  },
};
