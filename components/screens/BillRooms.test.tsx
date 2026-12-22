import { describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';
import { previewEveryStage, previewProcedure } from '@/lib/game-engine/world/legislation';
import type { GameState } from '@/lib/types/game-state';
import { BillRooms } from './BillRooms';

const loop = new GameLoop();
const month = (state: GameState): GameState => { const next = loop.advanceRound(state); return { ...next, campaign: { ...next.campaign, pendingDilemma: null } }; };
const introduced = () => loop.resolveAction(governmentState(4), ACTION_DECKS.government.find(entry => entry.id === 'gov-minimum-wage')!);

describe('a bill\'s rooms', () => {
  it('opens where the bill stands, with each partner\'s vote and reason', () => {
    const world = introduced().world!, proposal = world.proposals!.at(-1)!;
    renderWithI18n(<BillRooms world={world} proposal={proposal} preview={previewProcedure(world, proposal)} />);
    const room = screen.getByRole('region', { name: 'Koalitionsausschuss' });
    expect(room).toHaveTextContent('Würde heute abgestimmt');
    const today = previewEveryStage(world, proposal)[0];
    expect(room).toHaveTextContent(/CDU\/CSU: (Ja|Nein|Enthaltung)/);
    expect(within(room).getAllByRole('listitem')).toHaveLength(Object.keys(today.votes!.byActor).length);
  });

  it('shows the chamber and the Länder as they would vote today, in the world\'s own numbers', () => {
    const world = introduced().world!, proposal = world.proposals!.at(-1)!;
    const stages = previewEveryStage(world, proposal);
    renderWithI18n(<BillRooms world={world} proposal={proposal} preview={previewProcedure(world, proposal)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Bundestag ansehen' }));
    const votes = stages.find(record => record.kind === 'bundestag')!.votes!;
    const chamber = screen.getByRole('region', { name: 'Bundestag' });
    expect(chamber).toHaveTextContent(votes.yes >= votes.required ? `Reicht: ${votes.yes} Ja, nötig sind ${votes.required}.` : `Es fehlen ${votes.required - votes.yes} Stimmen.`);
    expect(chamber).toHaveTextContent('SPD 120');
    fireEvent.click(screen.getByRole('button', { name: /^Bundesrat .*ansehen$/ }));
    expect(within(screen.getByRole('region', { name: /^Bundesrat/ })).getByRole('group', { name: /^Bundesrat: / })).toBeInTheDocument();
  });

  it('keeps how a stage went once the bill has passed it', () => {
    let state = introduced();
    const id = state.world!.proposals!.at(-1)!.id;
    const bill = () => state.world!.proposals!.find(entry => entry.id === id)!;
    for (let step = 0; step < 6 && !(bill().status === 'pending' && bill().record.length); step++) state = month(state);
    expect(bill().record.length).toBeGreaterThan(0);
    renderWithI18n(<BillRooms world={state.world!} proposal={bill()} preview={previewProcedure(state.world!, bill())} />);
    fireEvent.click(screen.getByRole('button', { name: 'Koalitionsausschuss ansehen' }));
    expect(screen.getByRole('region', { name: 'Koalitionsausschuss' })).toHaveTextContent('So ging es aus');
  });
});
