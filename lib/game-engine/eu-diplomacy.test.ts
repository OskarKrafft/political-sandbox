// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { GameState } from '../types/game-state';
import type { WorldChange } from '../types/world';
import { quickGovernment } from './quick-start';
import { choose, introducePackage, nextFork, startIdea, stepMonth, type IdeaRun } from './idea';
import { buildBoard, talksFor } from './majority';
import { changeImpact, councilVotes, draftProposal, euHoldouts } from './world/legislation';

const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const ESCAPE = [set('eu_defence_escape', 'exemptPct', 1.5)];

/** A Council in which France, Italy and Spain govern as the Linke would judge: the defence escape clause misses the 65 %. */
function tightCouncil(seed = 42): GameState {
  const state = structuredClone(quickGovernment(seed));
  for (const id of ['ms_fr', 'ms_it', 'ms_es']) state.world!.actors[id] = { ...state.world!.actors[id], analogue: { LINKE: 1 } };
  return state;
}

function playOut(run: IdeaRun, months = 20): IdeaRun {
  let current = run;
  for (let guard = 0; guard < months * 3 && current.outcome === 'running'; guard++) {
    if (current.fork) { current = choose(current, current.fork.options.find(option => option.id === 'proceed')?.id ?? current.fork.options[0].id); continue; }
    const fork = nextFork(current);
    if (fork) { current = { ...current, fork }; continue; }
    current = stepMonth(current);
  }
  return current;
}

describe('diplomacy: talks with member states in the Council (December 14)', () => {
  it('offers no diplomacy where the Council carries a proposal with room to spare', () => {
    const world = quickGovernment(42).world!;
    const draft = draftProposal(world, world.meta.player, ESCAPE, 'Ausweichklausel')!;
    expect(euHoldouts(world, draft, 'council')).toEqual([]);
    expect(talksFor(world, ESCAPE).some(talk => world.actors[talk.actor]?.kind === 'member_state')).toBe(false);
  });

  it('a tight Council names the holdouts, the builder offers talks with them, and a talk weighs in the government\'s vote', () => {
    const world = tightCouncil().world!;
    const draft = draftProposal(world, world.meta.player, ESCAPE, 'Ausweichklausel')!;
    expect(euHoldouts(world, draft, 'council')).toEqual(['ms_fr', 'ms_it', 'ms_es']);
    const cards = talksFor(world, ESCAPE).filter(talk => world.actors[talk.actor]?.kind === 'member_state');
    expect(cards.map(card => card.actor)).toEqual(['ms_fr', 'ms_it', 'ms_es']);
    expect(cards[0].why).toMatch(/Rat der EU/);
    const impact = changeImpact(world, ESCAPE);
    const without = councilVotes(world, draft, impact);
    expect(without.ms_fr.vote).toBe('no');
    const persuaded = councilVotes(world, { ...draft, talks: [{ actor: 'ms_fr', person: cards[0].person, round: world.meta.round, value: 0.5 }] }, impact);
    expect(persuaded.ms_fr.vote).toBe('yes');
    expect(persuaded.ms_fr.reason).toContain('nach dem Gespräch mit');
    // On the board the talk moves France at the Council gate.
    const board = buildBoard(world, ESCAPE, 1, [], [], cards, [cards[0].id])!;
    expect(board.gates.at(-1)!.seats.find(seat => seat.name === 'Frankreich')!.reason).toContain('Gespräch');
  });

  it('multi-round: talks planned in the builder are held with the governments and named in the Council\'s record; replay is identical', () => {
    const play = () => {
      const state = tightCouncil(7);
      const world = state.world!;
      const cards = talksFor(world, ESCAPE).filter(talk => world.actors[talk.actor]?.kind === 'member_state').slice(0, 2);
      const run = introducePackage(startIdea(state, 'Ausweichklausel', ESCAPE), ESCAPE, 'Ausweichklausel', 'Paket', cards.map(card => ({ actor: card.actor, person: card.person, label: `${card.personName} reist nach ${card.actorName}` })));
      const done = playOut(run);
      const bill = done.state.world!.proposals!.find(proposal => proposal.id === done.proposals[0])!;
      return { talks: bill.talks?.map(talk => talk.actor), council: bill.record.find(record => record.kind === 'council') };
    };
    const first = play();
    expect(first.talks).toEqual(['ms_fr', 'ms_it']);
    expect(first.council).toBeDefined();
    expect(first.council!.votes!.byActor.ms_fr.reason).toContain('Gespräch');
    expect(play()).toEqual(first);
  }, 60000);
});
