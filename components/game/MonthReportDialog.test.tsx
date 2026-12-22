import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import type { Insight } from '@/lib/game-engine/insights';
import { renderWithI18n } from '@/lib/test-utils';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { useUiPreferences } from '@/lib/store/uiPreferences';
import { MonthReportDialog } from './MonthReportDialog';

const finding = (id: string, title: string): Insight => ({ id, area: 'month', tone: 'warning', rank: 30, title, detail: 'Warum.', actions: [] });

describe('the month report', () => {
  it('is shorter at the simple level: no numbers section that repeats the tiles, one finding ahead (screen audit 2)', () => {
    const loop = new GameLoop();
    const state = loop.advanceRound(loop.advanceRound(governmentState(2, 42)));
    const ready = { ...state, campaign: { ...state.campaign, pendingDilemma: null } };
    const ahead = [finding('a', 'Erster Befund.'), finding('b', 'Zweiter Befund.')];
    const { unmount } = renderWithI18n(<MonthReportDialog state={ready} open onOpenChange={() => {}} next={ahead} onAction={vi.fn()} />);
    expect(screen.getByRole('region', { name: 'Warum sich die Zahlen bewegt haben' })).toBeInTheDocument();
    expect(screen.getByText('Zweiter Befund.')).toBeInTheDocument();
    unmount();
    useUiPreferences.setState({ detailLevel: 'simple' });
    renderWithI18n(<MonthReportDialog state={ready} open onOpenChange={() => {}} next={ahead} onAction={vi.fn()} />);
    expect(screen.queryByRole('region', { name: 'Warum sich die Zahlen bewegt haben' })).toBeNull();
    expect(screen.getByRole('list', { name: 'Der Monat in Zahlen' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Gesetzgebung' })).toBeInTheDocument();
    expect(screen.getByText('Erster Befund.')).toBeInTheDocument();
    expect(screen.queryByText('Zweiter Befund.')).toBeNull();
  });

  it('leads with what changed the month at the simple level; the rest waits behind one tap, below it (screen audit 2)', () => {
    const loop = new GameLoop();
    const state = loop.advanceRound(loop.advanceRound(governmentState(2, 42)));
    const world = state.world!;
    const round = world.meta.round;
    const group = Object.values(world.actors).find(actor => actor.kind === 'interest_group')!;
    const campaign = `${group.displayName}: Kampagne gegen „Ein anderes Gesetz“`;
    const log = [
      ...world.log,
      { id: 'test:shock', round, kind: 'shock' as const, issue: 'economy', title: 'Ein Schock', description: 'Er trifft alle.', magnitude: 0.5 },
      { id: 'test:campaign', round, kind: 'decision' as const, actor: group.id, title: campaign, description: 'Sie werben.', tone: 'neutral' as const },
    ];
    const ready = { ...state, world: { ...world, log }, campaign: { ...state.campaign, pendingDilemma: null } };
    // At the advanced level everything stands in place, without a tap.
    const { unmount } = renderWithI18n(<MonthReportDialog state={ready} open onOpenChange={() => {}} />);
    expect(screen.getByRole('region', { name: 'Ereignisse' })).toHaveTextContent(campaign);
    expect(screen.queryByRole('button', { name: /^Alles aus dem Monat/ })).toBeNull();
    unmount();
    useUiPreferences.setState({ detailLevel: 'simple' });
    renderWithI18n(<MonthReportDialog state={ready} open onOpenChange={() => {}} />);
    const events = screen.getByRole('region', { name: 'Ereignisse' });
    expect(events).toHaveTextContent('Ein Schock');
    expect(events).not.toHaveTextContent(campaign);
    const more = screen.getByRole('button', { name: /^Alles aus dem Monat · \d+ weitere[r]? Punkte?$/ });
    expect(more).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(more);
    expect(more).toHaveAttribute('aria-expanded', 'true');
    const rest = screen.getByRole('region', { name: 'Alles aus dem Monat' });
    expect(within(rest).getByRole('region', { name: 'Ereignisse' })).toHaveTextContent(campaign);
    expect(within(rest).queryByText('Ein Schock')).toBeNull();
    fireEvent.click(more);
    expect(screen.queryByRole('region', { name: 'Alles aus dem Monat' })).toBeNull();
  });
});
