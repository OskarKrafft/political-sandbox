import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';
import { FocusBill, focusBill } from './FocusBill';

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

  it('shows nothing without a bill of the player\'s own', () => {
    const world = governmentState(4).world!;
    expect(focusBill({ ...world, proposals: [] })).toBeNull();
  });
});
