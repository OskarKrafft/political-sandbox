import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import type { Insight } from '@/lib/game-engine/insights';
import { renderWithI18n } from '@/lib/test-utils';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { useUiPreferences } from '@/lib/store/uiPreferences';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';
import { monthReport } from '@/lib/game-engine/briefing';
import type { GameState } from '@/lib/types/game-state';
import { MonthReportDialog } from './MonthReportDialog';

const finding = (id: string, title: string): Insight => ({ id, area: 'month', tone: 'warning', rank: 30, title, detail: 'Warum.', actions: [] });

describe('the month report', () => {
  it('puts the reason behind each number\'s figure: all open at the advanced level, the biggest mover at the simple one', () => {
    const loop = new GameLoop();
    const state = loop.advanceRound(loop.advanceRound(governmentState(2, 42)));
    const ready = { ...state, campaign: { ...state.campaign, pendingDilemma: null } };
    const ahead = [finding('a', 'Erster Befund.'), finding('b', 'Zweiter Befund.')];
    const { unmount } = renderWithI18n(<MonthReportDialog state={ready} open onOpenChange={() => {}} next={ahead} onAction={vi.fn()} />);
    const open = () => within(screen.getByRole('list', { name: 'Der Monat in Zahlen' })).getAllByRole('button').filter(row => row.getAttribute('aria-expanded') === 'true');
    const explained = open().length;
    expect(explained).toBeGreaterThan(0);
    expect(screen.getByText('Zweiter Befund.')).toBeInTheDocument();
    unmount();
    useUiPreferences.setState({ detailLevel: 'simple' });
    renderWithI18n(<MonthReportDialog state={ready} open onOpenChange={() => {}} next={ahead} onAction={vi.fn()} />);
    expect(open().length).toBeLessThanOrEqual(1);
    const base = screen.getByRole('button', { name: /^Parteibasis: / });
    if (base.getAttribute('aria-expanded') === 'false') fireEvent.click(base);
    expect(base).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/verlangt die Basis eine neue Führung/)).toBeInTheDocument();
    // The model's indices are words here; only the poll is counted (owner's playtest, December 27, 2026).
    for (const row of within(screen.getByRole('list', { name: 'Der Monat in Zahlen' })).getAllByRole('button').slice(1)) expect(row.textContent).not.toMatch(/\d/);
    expect(screen.getByRole('region', { name: 'Gesetzgebung' })).toBeInTheDocument();
    expect(screen.getByText('Erster Befund.')).toBeInTheDocument();
    expect(screen.queryByText('Zweiter Befund.')).toBeNull();
  });

  it('names the player\'s law while it takes effect, with what it does, at the simple level too (December 23, 2026)', () => {
    const loop = new GameLoop();
    const month = (state: GameState): GameState => { const next = loop.advanceRound(state); return { ...next, campaign: { ...next.campaign, pendingDilemma: null } }; };
    const card = ACTION_DECKS.government.find(entry => entry.id === 'gov-minimum-wage')!;
    let state = loop.resolveAction({ ...governmentState(1, 42), hand: [card] }, card);
    for (let i = 0; i < 14 && !(monthReport(state)?.taking ?? []).length; i++) state = month(state);
    const line = monthReport(state)!.taking![0];
    expect(line.bill).toBe('Gesetz zur Erhöhung des Mindestlohns');
    useUiPreferences.setState({ detailLevel: 'simple' });
    renderWithI18n(<MonthReportDialog state={state} open onOpenChange={() => {}} />);
    const section = screen.getByRole('region', { name: 'Dein Gesetz wirkt' });
    expect(section).toHaveTextContent(line.text);
    expect(section).toHaveTextContent(line.detail!);
  });

  it('takes the figures back through the months and forward again', () => {
    const loop = new GameLoop();
    let state = governmentState(2, 42);
    for (let month = 0; month < 3; month++) state = loop.advanceRound({ ...state, campaign: { ...state.campaign, pendingDilemma: null } });
    const history = state.world!.history['members.SPD'];
    renderWithI18n(<MonthReportDialog state={{ ...state, campaign: { ...state.campaign, pendingDilemma: null } }} open onOpenChange={() => {}} />);
    const handle = screen.getByRole('slider', { name: 'Zurück durch die Monate' });
    const base = () => screen.getByRole('button', { name: /^Parteibasis: / }).getAttribute('aria-label')!;
    const today = base();
    expect(today).toContain(`Parteibasis: ${Math.round(history.at(-1)!)}`);
    fireEvent.change(handle, { target: { value: handle.getAttribute('min')! } });
    expect(base()).toContain(`Parteibasis: ${Math.round(history[0])}`);
    expect(screen.getByText('Zum Start')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Heute' }));
    expect(base()).toBe(today);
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
