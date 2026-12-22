// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../types/game-state';
import type { Proposal } from '../../types/world';
import { GameLoop } from '../GameLoop';
import { quickGovernment } from '../quick-start';
import { goalSuggestions, setGoals } from '../goals';
import { recommendations } from '../briefing';
import { ACTION_DECKS } from '../../game-data/action-cards';
import { coalitionChance, inComingMonth, previewProcedure, withReactions } from './legislation';
import { choose, introducePackage, startIdea, stepMonth } from '../idea';
import { IDEA_EXAMPLES } from '../../game-data/idea-examples';
import { anticipatedVoices, findPerson } from './persons';
import { talkPreview } from './people';
import { suggestedTalk } from '../team';

/**
 * Previews anticipate the reactions a bill draws (December 22, 2026): persons
 * speak (phase 6) and interest groups campaign (phase 7) before a stage is
 * decided (phase 8). The advisers called the housing card „heute
 * mehrheitsfähig“ in every quick start, and in seven of twelve the coalition
 * committee rejected it a month later, after a CSU member spoke against it.
 */

const loop = new GameLoop();
const HOUSING = 'reform-housing';
const majorityToday = (reasons: string[]) => reasons.some(reason => /heute mehrheitsfähig/.test(reason));

function start(seed: number): GameState {
  const base = quickGovernment(seed);
  return { ...base, world: setGoals(base.world!, goalSuggestions(base.world!).slice(0, 2), base.round.number), campaign: { ...base.campaign, pendingDilemma: null } };
}

const cardById = (id: string) => Object.values(ACTION_DECKS).flat().find(card => card.id === id)!;

/** Plays a card and returns the state with the bills it introduced. */
function play(state: GameState, cardId: string): { state: GameState; bills: Proposal[] } {
  const before = new Set((state.world!.proposals ?? []).map(proposal => proposal.id));
  const played = loop.resolveAction(state, cardById(cardId))!;
  return { state: played, bills: (played.world!.proposals ?? []).filter(proposal => !before.has(proposal.id) && proposal.author === played.world!.meta.player) };
}

function advance(state: GameState): GameState {
  const next = loop.advanceRound(state);
  return { ...next, campaign: { ...next.campaign, pendingDilemma: null } };
}

describe('previews anticipate the reactions a bill draws', () => {
  it('the housing card: the preview names the CSU member who will speak against it, and the committee says no as foretold', () => {
    const state = start(2);
    const advice = recommendations(state, 6);
    expect(advice.some(entry => entry.id === HOUSING && majorityToday(entry.reasons))).toBe(false);
    const { state: played, bills } = play(state, HOUSING);
    expect(bills).toHaveLength(1);
    const world = played.world!;
    const bill = bills[0];
    const voices = anticipatedVoices(world, bill);
    const huber = voices.find(voice => findPerson(world, voice.person)?.name === 'Maximilian Huber');
    expect(huber).toMatchObject({ actor: 'CDU', stance: 'against', round: world.meta.round + 1 });
    const [first] = previewProcedure(world, bill);
    expect(first).toMatchObject({ kind: 'coalition', passed: false });
    expect(first.note).toContain('Maximilian Huber');
    // A coin toss at best: the form on the day may still save it.
    expect(coalitionChance(world, bill)).toBeLessThan(0.5);
    const after = advance(played).world!.proposals!.find(proposal => proposal.id === bill.id)!;
    expect(after.status).toBe('failed');
    expect(after.record.at(-1)?.note).toContain('Maximilian Huber');
  });

  it('the advisers send the negotiator to the partner the reactions will turn, and the talk says so before and after', () => {
    const { state: played, bills } = play(start(2), HOUSING);
    const world = played.world!;
    const talk = suggestedTalk(world)!;
    expect(talk.proposal.id).toBe(bills[0].id);
    // The coalition committee decides first, and there the Union would say no once Huber has spoken.
    expect(talk.actor).toBe('CDU');
    const preview = talkPreview(world, bills[0], talk.actor, talk.person);
    expect(preview.before?.vote).toBe('no');
    expect(preview.before?.reason).toContain('Maximilian Huber');
  });

  it('one voice per party and side, the most motivated, with the weight their statement carries; nobody twice, nobody too soon', () => {
    const { state: played, bills } = play(start(2), HOUSING);
    const world = played.world!;
    const bill = bills[0];
    const voices = anticipatedVoices(world, bill);
    expect(voices.length).toBeGreaterThan(1);
    const sides = voices.map(voice => `${findPerson(world, voice.person)!.party}:${voice.stance}`);
    expect(new Set(sides).size).toBe(sides.length);
    expect(voices.every(voice => voice.weight > 0)).toBe(true);
    const huber = voices.find(voice => findPerson(world, voice.person)?.name === 'Maximilian Huber')!;
    // Once a CDU/CSU member has spoken against it, no second one is expected on that side.
    const spoken = anticipatedVoices(world, { ...bill, voices: [huber] });
    expect(spoken.some(voice => findPerson(world, voice.person)!.party === 'CDU' && voice.stance === 'against')).toBe(false);
    // Whoever spoke last month waits (the persons' cooldown): another member may take the side, never the same.
    // (He is a leading figure of another party, so he lives among the figures, not the player's persons.)
    const person = findPerson(world, huber.person)!;
    expect(world.people!.figures?.[person.id]).toBeDefined();
    const rested = { ...world, people: { ...world.people!, figures: { ...world.people!.figures, [person.id]: { ...person, lastVoice: world.meta.round } } } };
    expect(anticipatedVoices(rested, bill).some(voice => voice.person === huber.person)).toBe(false);
    // Only a pending bill draws voices.
    expect(anticipatedVoices(world, { ...bill, status: 'enacted' })).toEqual([]);
  });

  it('adds the campaigns not yet under way and the voices to come, once', () => {
    const { state: played, bills } = play(start(2), HOUSING);
    const world = played.world!;
    const bill = { ...bills[0], campaigns: undefined };
    const reacted = withReactions(world, bill);
    expect(reacted.campaigns?.length).toBeGreaterThan(0);
    expect(reacted.campaigns!.every(campaign => campaign.round === world.meta.round + 1)).toBe(true);
    expect(reacted.voices?.length).toBeGreaterThan(0);
    // Anticipating twice changes nothing: groups already campaigning and persons who spoke are not counted again.
    const twice = withReactions(world, reacted);
    expect(twice.campaigns).toHaveLength(reacted.campaigns!.length);
    expect(twice.voices).toHaveLength(reacted.voices!.length);
    expect(withReactions(world, { ...bill, status: 'failed' })).toEqual({ ...bill, status: 'failed' });
  });

  it('over four months, a card the advisers call majority-ready is rejected at its next stage only by the form on the day (multi-round)', () => {
    let checked = 0;
    for (const seed of [2, 3]) {
      let state = start(seed);
      for (let month = 0; month < 4; month++) {
        const advice = recommendations(state, 6).find(entry => entry.kind === 'card' && majorityToday(entry.reasons));
        if (!advice) { state = advance(state); continue; }
        const { state: played, bills } = play(state, advice.id);
        const foretold = new Map(bills.map(bill => [bill.id, previewProcedure(played.world!, bill)[0]]));
        state = advance(played);
        for (const bill of bills) {
          const after = state.world!.proposals!.find(proposal => proposal.id === bill.id)!;
          const decided = after.record.find(record => record.stage === bill.stage);
          if (!decided) continue;
          checked++;
          expect(foretold.get(bill.id)?.passed).toBe(true);
          if (!decided.passed) expect(Object.values(decided.votes?.byActor ?? {}).some(vote => vote.reason.includes('am Tag der Entscheidung knapp dagegen'))).toBe(true);
        }
      }
    }
    expect(checked).toBeGreaterThan(3);
  }, 60_000);
});

/**
 * Previews judge as the coming month will (December 22, 2026): a stage due
 * next is decided a month from now, when remembered acts have faded by a month
 * and the election is a month closer. After a defeat on the start page's
 * wealth tax, the idea mode offered a bargain and the preview called it
 * „scheitert“ against the partner's fresh grudge; the committee carried it a
 * month later.
 */
describe('previews judge as the coming month will', () => {
  it('is the world a month on: one view per world, the variables as they stand, the world itself untouched', () => {
    const world = quickGovernment(2).world!;
    const round = world.meta.round;
    const view = inComingMonth(world);
    expect(view.meta.round).toBe(round + 1);
    expect(inComingMonth(world)).toBe(view);
    expect(view.variables).toBe(world.variables);
    expect(view.actors).toBe(world.actors);
    expect(world.meta.round).toBe(round);
  });

  it('a second attempt after a defeat: the bargain on the wealth tax is foretold as the committee decides it a month later (multi-round)', () => {
    const idea = IDEA_EXAMPLES.find(entry => entry.label === 'Eine Vermögensteuer einführen')!;
    for (const seed of [2, 3]) {
      const tabled = introducePackage(startIdea(quickGovernment(seed), idea.text, idea.changes), idea.changes, `Gesetz: ${idea.label}`, 'Paket');
      const defeated = stepMonth(tabled);
      expect(defeated.fork?.kind).toBe('failed');
      const retry = choose(defeated, 'bargain:0');
      const world = retry.state.world!;
      const bill = world.proposals!.find(proposal => proposal.id === retry.proposals.at(-1))!;
      const [first] = previewProcedure(world, bill);
      expect(first).toMatchObject({ kind: 'coalition', passed: true });
      expect(coalitionChance(world, bill)).toBeGreaterThanOrEqual(0.5);
      const decided = stepMonth(retry).state.world!.proposals!.find(proposal => proposal.id === bill.id)!.record.find(entry => entry.stage === bill.stage);
      expect(decided?.passed).toBe(true);
    }
  }, 60_000);
});
