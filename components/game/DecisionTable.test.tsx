import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DecisionTable, type DecisionChoice } from './DecisionTable';

const choice = (id: string, coalition: number, base: number, extra = 0): DecisionChoice => ({
  id, title: id, description: '', details: null, estimate: [`Stabilität ${coalition}`], onTake: vi.fn(),
  forecast: [
    { metric: 'coalition.stability', label: 'Stabilität', delta: coalition },
    { metric: 'members.SPD', label: 'Parteibasis', delta: base },
    { metric: 'poll.SPD', label: 'SPD-Umfrage', delta: 0.02 },
    { metric: 'budget.borrowing', label: 'Neuverschuldung', delta: extra, unit: 'Mrd. €', threshold: 0.5 },
  ],
});
const row = (container: HTMLElement, metric: string) => container.querySelector(`[data-metric="${metric}"]`);

describe('a decision to try before taking it', () => {
  it('shows how far each figure moves for the choice in front, and nobody whom no choice moves', () => {
    const { container } = render(<DecisionTable choices={[choice('Zustimmen', 6.6, -1.2), choice('Blockieren', -4, 0.1, 2.4)]} colorOf={() => 'red'} empty="Kaum." />);
    expect(row(container, 'coalition.stability')).toHaveTextContent('+6,6');
    expect(row(container, 'members.SPD')).toHaveTextContent('−1,2');
    expect(row(container, 'poll.SPD')).toBeNull();
    // Another choice comes to the front: the same figures take other places; money is said as a fact.
    fireEvent.click(screen.getByRole('button', { name: 'Ansehen: Blockieren' }));
    expect(row(container, 'coalition.stability')).toHaveTextContent('−4,0');
    expect(container).toHaveTextContent('Neuverschuldung +2,4 Mrd. €');
  });

  it('looks at a choice without taking it, and takes it with one tap', () => {
    const choices = [choice('Zustimmen', 6.6, -1.2), choice('Blockieren', -4, 0.1)];
    render(<DecisionTable choices={choices} colorOf={() => 'red'} empty="Kaum." />);
    fireEvent.focus(screen.getByRole('article', { name: 'Blockieren' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ansehen: Blockieren' }));
    expect(choices[1].onTake).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Wählen: Blockieren' }));
    expect(choices[1].onTake).toHaveBeenCalledOnce();
    expect(choices[0].onTake).not.toHaveBeenCalled();
  });

  // Review of December 29, 2026, finding 12: the options comparable without opening one after the other.
  it('says on every choice who it brings closer, who it costs and whether its bill carries', () => {
    render(<DecisionTable choices={[{ ...choice('Zustimmen', 6.6, -1.2), verdict: { text: 'Kommt durch', tone: 'good' } }, choice('Blockieren', -4, 0.02)]} colorOf={() => 'red'} empty="Kaum." />);
    const agree = screen.getByRole('article', { name: 'Zustimmen' });
    expect(agree).toHaveTextContent('Näher: Stabilität');
    expect(agree).toHaveTextContent('Rückt ab: Parteibasis');
    expect(agree).toHaveTextContent('Kommt durch');
    // What is too small to matter is not named.
    const block = screen.getByRole('article', { name: 'Blockieren' });
    expect(block).toHaveTextContent('Rückt ab: Stabilität');
    expect(block).not.toHaveTextContent('Näher:');
  });

  it('says so when nothing measurable moves', () => {
    render(<DecisionTable choices={[choice('Ja', 0, 0), choice('Nein', 0.05, 0)]} colorOf={() => 'red'} empty="Kaum messbar." />);
    expect(screen.getByText('Kaum messbar.')).toBeInTheDocument();
  });

  // Owner's playtest, December 27, 2026: at „Einfach“ who reacts and how much, in words.
  it('says who reacts and how much in words where it is told how', () => {
    const { container } = render(<DecisionTable choices={[choice('Ja', 6.6, -1.2), choice('Nein', 0, 0)]} colorOf={() => 'red'} empty="Kaum."
      plain={{ who: metric => (metric === 'members.SPD' ? null : 'Dein Koalitionspartner'), howMuch: (_, delta) => (delta ? 'deutlich' : null) }} />);
    expect(row(container, 'coalition.stability')).toHaveTextContent('Dein Koalitionspartner');
    expect(row(container, 'coalition.stability')).toHaveTextContent('deutlich');
    expect(row(container, 'coalition.stability')!.textContent).not.toMatch(/\d/);
    expect(row(container, 'members.SPD')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ansehen: Nein' }));
    expect(row(container, 'coalition.stability')).toHaveTextContent('kaum');
  });
});
