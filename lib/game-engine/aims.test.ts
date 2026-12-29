import { describe, expect, it } from 'vitest';
import { dilemmaFor } from '../game-data/campaign-events';
import { draftOf, monthAims, moveChance } from './aims';
import { billVerdict } from './bill-outlook';
import { previewBill } from './bills';
import { GameLoop } from './GameLoop';
import { previewPlay } from './play-preview';
import { createInitialState } from './GameState';
import { openingState } from './government';
import { governmentState } from './test-helpers';

const loop = new GameLoop();
const oppositionState = () => loop.formOpposition(openingState(createInitialState(), 'GRUNE', 7));

describe('the month\'s move as aims (gap G67)', () => {
  it('sorts a governing player\'s cards by what they are for, every playable card under some aim', () => {
    const aims = monthAims(governmentState(4));
    expect(aims.map(aim => aim.id)).toEqual(expect.arrayContaining(['bold', 'coalition', 'party', 'public']));
    for (const aim of aims) {
      expect(aim.standing).toMatch(/[.!?]$/);
      expect(aim.moves.some(move => !move.closed)).toBe(true);
      // Closed moves say why, after the open ones.
      const first = aim.moves.findIndex(move => move.closed);
      if (first >= 0) expect(aim.moves.slice(first).every(move => move.closed)).toBe(true);
    }
    expect(aims.find(aim => aim.id === 'law')?.moves.filter(move => !move.closed).every(move => move.preview?.passes) ?? true).toBe(true);
    expect(aims.find(aim => aim.id === 'bold')!.moves.every(move => move.closed || move.preview?.passes === false)).toBe(true);
  });

  it('gives an opposition party no coalition to hold together', () => {
    expect(monthAims(oppositionState()).map(aim => aim.id)).not.toContain('coalition');
  });

  // The card that offers the partner a compromise was announced as failing in the coalition committee and carried once
  // it was played: the preview left out the gesture the same card makes.
  it('says of a card what playing it then shows, over months of play', () => {
    let state = governmentState(4, 7);
    let compared = 0;
    let gestures = 0;
    for (let month = 0; month < 10; month++) {
      const pending = state.campaign.pendingDilemma;
      if (pending) state = loop.resolveDilemma(state, pending.instanceId, dilemmaFor(pending, state.world)!.choices[0].id);
      for (const { card, closed, preview } of monthAims(state).flatMap(aim => aim.moves)) {
        if (closed || !preview || card.execution.kind !== 'immediate') continue;
        const played = loop.resolveAction(state, card);
        const bill = played.world!.proposals!.at(-1)!;
        if (bill.status !== 'pending' || played.world!.proposals!.length === state.world!.proposals!.length) continue;
        expect(billVerdict(played.world!, bill).passes, `${card.name}, month ${month}`).toBe(preview.passes);
        compared++;
        if (card.execution.outcome.acts.some(act => act.kind === 'interact')) gestures++;
      }
      state = loop.advanceRound(state);
    }
    expect(compared).toBeGreaterThan(20);
    expect(gestures).toBeGreaterThan(0);
  });

  it('says where a bill would fall and why, and hands the workshop the card\'s own rules', () => {
    const state = governmentState(4);
    const move = monthAims(state).find(aim => aim.id === 'bold')!.moves.find(entry => !entry.closed)!;
    const chance = moveChance(move.preview!);
    expect(chance.passes).toBe(false);
    expect(chance.text).toMatch(/^Heute würde das Gesetz .* scheitern\. \S/);
    expect(chance.text).not.toMatch(/\d+ Ja, \d+ Nein/);
    const draft = draftOf(state.world!, move.card)!;
    expect(draft.changes.length).toBeGreaterThan(0);
    expect(previewBill(state.world!, draft).procedure).not.toBeNull();
  });

  it('previews nothing for a play without a bill', () => {
    expect(previewPlay(governmentState(4).world!, [])).toEqual([]);
  });
});
