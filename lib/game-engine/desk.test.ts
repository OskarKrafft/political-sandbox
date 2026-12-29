import { describe, expect, it } from 'vitest';
import type { GameState } from '../types/game-state';
import { dilemmaFor } from '../game-data/campaign-events';
import { GameLoop } from './GameLoop';
import { refusal } from './desk-voices';
import { motionView, pendingMotions } from './motions';
import { deskItems, leadGoal, leadItem, settledMotions } from './desk';
import { goalSuggestions, setGoals } from './goals';
import { createInitialState } from './GameState';
import { openingState } from './government';
import { governmentState } from './test-helpers';

const loop = new GameLoop();
const oppositionState = () => loop.formOpposition(openingState(createInitialState(), 'GRUNE', 7));
/** Plays months on, answering what holds them with the first choice. */
function until(state: GameState, stop: (state: GameState) => boolean, months = 14): GameState {
  let next = state;
  for (let month = 0; month < months && !stop(next); month++) {
    const pending = next.campaign.pendingDilemma;
    if (pending) next = loop.resolveDilemma(next, pending.instanceId, dilemmaFor(pending, next.world)!.choices[0].id);
    next = loop.advanceRound(next);
  }
  return next;
}

describe('the desk (what is open this month, and where it comes from)', () => {
  it('leads with the move, and says of every matter who put it there', () => {
    const items = deskItems(governmentState(4));
    expect(leadItem(items)).toBe('move');
    expect(items[0]).toMatchObject({ kind: 'move', status: 'open', word: 'Du bist dran' });
    for (const item of items) { expect(item.from).toMatch(/\S/); expect(item.title).toMatch(/\S/); expect(item.line).toMatch(/\S/); }
  });

  it('puts a decision that holds the month first, with the reason it arose', () => {
    const state = until(governmentState(4, 8), current => !!current.campaign.pendingDilemma);
    const items = deskItems(state);
    expect(state.campaign.pendingDilemma).not.toBeNull();
    expect(items[0]).toMatchObject({ kind: 'dilemma', status: 'now' });
    expect(items[0].from).toMatch(/^(Aus|Von|Weil|Jedes Jahr|Steht)/);
    expect(leadItem(items)).toBe('dilemma');
    expect(items.find(item => item.kind === 'move')).toMatchObject({ word: 'Danach' });
  });

  it('holds every pending matter once over months of play: motions with a default, own bills, the rest in one line each', () => {
    let state = governmentState(4, 8);
    let motions = 0;
    let settled = 0;
    for (let month = 0; month < 12; month++) {
      const world = state.world!;
      const items = deskItems(state);
      expect(new Set(items.map(item => item.id)).size).toBe(items.length);
      const onDesk = items.filter(item => item.kind === 'motion');
      motions += onDesk.length;
      settled += settledMotions(world).length;
      expect(onDesk.length + settledMotions(world).length).toBe(pendingMotions(world).length);
      for (const item of onDesk) expect(item.line).toMatch(/Ohne dich|Deine Linie/);
      const own = (world.proposals ?? []).filter(entry => entry.status === 'pending' && entry.author === world.meta.player);
      expect(items.filter(item => item.kind === 'bill').map(item => item.proposal).sort()).toEqual(own.map(entry => entry.id).sort());
      const pending = state.campaign.pendingDilemma;
      if (pending) state = loop.resolveDilemma(state, pending.instanceId, dilemmaFor(pending, state.world)!.choices[0].id);
      state = loop.advanceRound(state);
    }
    expect(motions).toBeGreaterThan(0);
    expect(settled).toBeGreaterThan(0);
  });

  it('lets a person of the right party speak for each matter, and claims only what the world holds', () => {
    let spoken = 0;
    for (const start of [governmentState(4, 8), oppositionState()]) {
      let state = start;
      for (let month = 0; month < 14; month++) {
        const world = state.world!;
        for (const item of deskItems(state)) {
          if (!item.voice) continue;
          spoken++;
          const { person, says } = item.voice;
          expect(world.people!.persons[person.id] ?? world.people!.figures![person.id]).toMatchObject({ name: person.name });
          expect(says).not.toMatch(/undefined|\d|Index/);
          if (item.kind === 'motion') {
            const view = motionView(world, world.proposals!.find(entry => entry.id === item.proposal)!);
            expect(person.party).toBe(view.proposal.author);
            if (/kommt es (auf eure Länder )?an/.test(says)) expect(new Set(view.options.map(option => option.passes)).size).toBe(2);
          }
          if (item.kind === 'bill' && item.word === 'Mehrheit') expect(person.party).toBe(world.meta.player);
        }
        const pending = state.campaign.pendingDilemma;
        if (pending) state = loop.resolveDilemma(state, pending.instanceId, dilemmaFor(pending, state.world)!.choices[0].id);
        state = loop.advanceRound(state);
      }
    }
    expect(spoken).toBeGreaterThan(40);
    // An old save without the other parties' figures: no voice for them, and nobody made up.
    const state = governmentState(4, 8);
    const bare = { ...state, world: { ...state.world!, people: { ...state.world!.people!, figures: undefined } } };
    expect(deskItems(bare).every(item => item.kind !== 'motion' || !item.voice)).toBe(true);
  });

  it('puts a refusal into the refusing party\'s own mouth', () => {
    expect(refusal('Rote Linie: Keine Wiedereinführung der Vermögensteuer · greift in ihr Vertragsfeld ein')).toBe('Keine Wiedereinführung der Vermögensteuer: Davon rücken wir nicht ab.');
    expect(refusal('nicht gegenfinanziert (4 Mrd. € über der Schuldenbremse)')).toBe('Und wer soll das bezahlen?');
    expect(refusal('etwas ganz anderes')).toBe('So stimmen wir nicht zu.');
  });

  it('works for an opposition party too', () => {
    const items = deskItems(oppositionState());
    expect(items.some(item => item.kind === 'move')).toBe(true);
    expect(items.every(item => item.from && item.word)).toBe(true);
  });

  it('measures the way to an own poll goal from the last election, not from zero', () => {
    const state = governmentState(4);
    const goal = goalSuggestions(state.world!).find(entry => entry.conditions[0].measure.kind === 'variable' && entry.conditions[0].measure.variable === 'poll.SPD')!;
    const lead = leadGoal({ ...state, world: setGoals(state.world!, [goal], state.round.number) })!;
    expect(lead.met).toBe(false);
    expect(lead.standing).toMatch(/^Heute .* %, Ziel: /);
    expect(lead.share).toBeLessThan(0.6);
    expect(leadGoal(state)).toBeNull();
  });
});
