import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';
import { FocusBill, focusBill } from './FocusBill';
import { openingState } from '@/lib/game-engine/government';
import { createInitialState } from '@/lib/game-engine/GameState';
import { findCard } from '@/lib/game-engine/action-availability';

describe('„Dein Gesetz“ on the Lage tab (concept art round 5)', () => {
  it('shows the player\'s pending bill with its gates and today\'s outlook, and leads to the plans', () => {
    const card = ACTION_DECKS.government.find(entry => entry.id === 'gov-minimum-wage')!;
    const world = new GameLoop().resolveAction(governmentState(4), card).world!;
    const focus = focusBill(world);
    expect(focus?.proposal.author).toBe(world.meta.player);
    const onOpen = vi.fn();
    renderWithI18n(<FocusBill world={world} onOpen={onOpen} onGm={vi.fn()} />);
    expect(screen.getByRole('heading', { name: focus!.proposal.title })).toBeDefined();
    expect(screen.getByRole('list', { name: 'Verfahrensstufen' })).toBeDefined();
    expect(screen.getByText(/^Nach heutigem Stand/)).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Im Detail' }));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('reads a motion in opposition as the wedge it is: what its vote does to the coalition (December 23)', () => {
    const loop = new GameLoop();
    const base = loop.formOpposition(openingState(createInitialState(), 'GRUNE', 42));
    const world = loop.resolveAction({ ...base, campaign: { ...base.campaign, pendingDilemma: null } }, findCard('opposition-wedge', base.world)!).world!;
    renderWithI18n(<FocusBill world={world} onOpen={vi.fn()} onGm={vi.fn()} />);
    expect(screen.getByText('Dein Antrag')).toBeDefined();
    const word = screen.getByText('Die SPD stimmt gegen den eigenen Wunsch');
    expect(word.className).toContain('text-primary');
    expect(screen.getByText(/^Nach heutigem Stand stimmt die SPD gegen den eigenen Wunsch/)).toBeDefined();
    expect(screen.queryByText('keine Mehrheit')).toBeNull();
    // Its picture is the coalition it presses, as the builder drew it, with the SPD's edge, in place of the issue's photo.
    expect(screen.getByRole('img', { name: 'CDU/CSU und SPD: Die SPD stimmt gegen den eigenen Wunsch' })).toBeDefined();
    expect(screen.getByRole('meter', { name: 'SPD: 52 % der Bruchkante' })).toBeDefined();
    expect(document.querySelector('section img')).toBeNull();
    // Where it comes from and what it would change stand under its name (owner's playtest, December 27, 2026).
    expect(screen.getByText(/^Dein Monatszug im Februar 2025: ein Antrag, der die Regierung zur Abstimmung zwingt\./)).toBeDefined();
    expect(screen.getByText(/^Das würde sich ändern: /)).toBeDefined();
    // The votes a motion lacks are a fact in its room, not a warning.
    expect(screen.getByText(/^Es fehlen \d+ Stimmen\.$/).className).not.toContain('text-warning');
  });

  it('shows nothing without a bill of the player\'s own', () => {
    const world = governmentState(4).world!;
    expect(focusBill({ ...world, proposals: [] })).toBeNull();
  });
});
