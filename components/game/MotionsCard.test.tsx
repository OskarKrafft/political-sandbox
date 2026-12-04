import { describe, expect, it, vi } from 'vitest';
import { screen, within, fireEvent } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import type { World } from '@/lib/types/world';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { stepWorld } from '@/lib/game-engine/world/engine';
import { recordPersons } from '@/lib/game-engine/world/gm-records';
import { partyOptions } from '@/lib/game-engine/world/parties';
import { motionView } from '@/lib/game-engine/motions';
import { MotionsCard } from './MotionsCard';

/** A world in which a party tabled a motion (by a logged choice) that now waits for the Bundestag. */
function withMotion(party = 'GRUNE'): World {
  const world = governmentState(2, 4).world!;
  const action = partyOptions(world, world.meta.round + 1)[party].find(option => option.action.kind === 'bill')!.action;
  return stepWorld(recordPersons(world, [], undefined, { model: 'stub', hash: '1' }, [{ party, action, reason: 'Farbe bekennen.' }]));
}

describe('the opposition\'s motions on screen (M3, third slice)', () => {
  it('shows each motion with the three lines, how the vote would go today and who would remember it, and sets the line', () => {
    const world = withMotion();
    const motion = world.proposals!.find(proposal => proposal.author === 'GRUNE')!;
    const onLine = vi.fn();
    renderWithI18n(<MotionsCard world={world} onLine={onLine} blocked={null} />);
    const card = screen.getByRole('region', { name: 'Anträge der Opposition' });
    expect(card).toHaveTextContent('Ohne deine Entscheidung lehnt die SPD mit der Koalition ab.');
    const article = within(card).getByRole('article', { name: motion.title });
    expect(article).toHaveTextContent(/Abstimmung (im \w+ \d{4}|Ende dieses Monats)/);
    const options = within(article).getByRole('list', { name: `Linie der SPD zu ${motion.title}` });
    // Without a decision the coalition line holds and is shown as chosen.
    expect(within(options).getByRole('button', { name: 'Mit der Koalition ablehnen' })).toHaveAttribute('aria-pressed', 'true');
    const view = motionView(world, motion);
    expect(options).toHaveTextContent(`Heute: ${view.options[0].outcome}`);
    expect(options).toHaveTextContent(view.options[1].consequence);
    fireEvent.click(within(options).getByRole('button', { name: 'Zustimmen (wechselnde Mehrheit)' }));
    expect(onLine).toHaveBeenCalledWith(motion.id, 'yes');
    fireEvent.click(within(options).getByRole('button', { name: 'Abstimmung freigeben' }));
    expect(onLine).toHaveBeenLastCalledWith(motion.id, 'free');
  });

  it('puts a motion of a party the SPD does not cooperate with in one line, not on a ballot, and says why', () => {
    const world = withMotion('AFD');
    const motion = world.proposals!.find(proposal => proposal.author === 'AFD')!;
    renderWithI18n(<MotionsCard world={world} onLine={vi.fn()} blocked={null} />);
    // No choice, so no voting cards and no "Jetzt entscheiden" (vision 9.1: decisions, not noise).
    expect(screen.queryByRole('article', { name: motion.title })).toBeNull();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryByText(/Jetzt entscheiden/)).toBeNull();
    const line = within(screen.getByRole('list', { name: 'Anträge ohne Wahl' })).getByRole('listitem');
    expect(line).toHaveTextContent(motion.title);
    expect(line).toHaveTextContent('Die SPD stimmt keinem Antrag der AfD zu – auch nicht in freier Abstimmung');
  });

  it('shows a line already set as set, not asked again, and reopens it on request (persona run 10)', () => {
    const base = withMotion();
    const motion = base.proposals!.find(proposal => proposal.author === 'GRUNE')!;
    const world: World = { ...base, proposals: base.proposals!.map(proposal => proposal.id === motion.id ? { ...proposal, lines: { ...(proposal.lines ?? {}), SPD: 'yes' } } : proposal) };
    const onLine = vi.fn();
    renderWithI18n(<MotionsCard world={world} onLine={onLine} blocked={null} />);
    expect(screen.queryByRole('article', { name: motion.title })).toBeNull();
    expect(screen.queryByText(/Jetzt entscheiden/)).toBeNull();
    expect(screen.queryByText(/Ohne deine Entscheidung/)).toBeNull();
    const set = within(screen.getByRole('list', { name: 'Linien der SPD, schon entschieden' })).getByRole('listitem');
    const view = motionView(world, world.proposals!.find(proposal => proposal.id === motion.id)!);
    expect(set).toHaveTextContent(`Deine Linie: Zustimmen (wechselnde Mehrheit). Abstimmung ${view.decides}, heute ${view.options[1].outcome}.`);
    fireEvent.click(within(set).getByRole('button', { name: 'Linie ändern' }));
    const options = within(screen.getByRole('article', { name: motion.title })).getByRole('list', { name: `Linie der SPD zu ${motion.title}` });
    expect(within(options).getByRole('button', { name: 'Zustimmen (wechselnde Mehrheit)' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(within(options).getByRole('button', { name: 'Mit der Koalition ablehnen' }));
    expect(onLine).toHaveBeenCalledWith(motion.id, 'no');
  });

  it('shows nothing without motions, and no choices while blocked', () => {
    const { container, unmount } = renderWithI18n(<MotionsCard world={governmentState(2, 4).world!} onLine={vi.fn()} blocked={null} />);
    expect(container).toBeEmptyDOMElement();
    unmount();
    renderWithI18n(<MotionsCard world={withMotion()} onLine={vi.fn()} blocked="Die Kampagne ist beendet." />);
    expect(screen.getByRole('button', { name: 'Abstimmung freigeben' })).toBeDisabled();
    expect(screen.getByText('Die Kampagne ist beendet.')).toBeInTheDocument();
  });
});
