import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { CockpitTour } from './CockpitTour';

/*
 * The cockpit tour (October 28): a spotlight from element to element, each
 * step with two or three sentences; steps whose element is not on screen are
 * left out; skippable and closable from the keyboard.
 */

const targets = ['kpis', 'agenda', 'move', 'areas', 'end'];

beforeEach(() => {
  // jsdom lays nothing out: give every element a box so the tour finds its targets.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ top: 100, left: 100, bottom: 160, right: 400, width: 300, height: 60, x: 100, y: 100, toJSON: () => ({}) } as DOMRect);
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => { vi.restoreAllMocks(); });

const page = (onEnd = vi.fn()) => render(<div>{targets.map(target => target === 'end' ? <button key={target} data-tour={target} onClick={onEnd}>{target}</button> : <div key={target} data-tour={target}>{target}</div>)}</div>);

describe('the cockpit tour', () => {
  it('walks from the gauges to the end of the month and leaves out what is not on screen', async () => {
    page();
    const onClose = vi.fn();
    render(<CockpitTour open onClose={onClose} />);
    expect(await screen.findByRole('dialog', { name: 'Deine Anzeigen' })).toHaveTextContent('Rundgang · 1 von 5');
    for (const title of ['Was diesen Monat ansteht', 'Dein Zug', 'Die Bereiche', 'Monat beenden']) {
      fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
      expect(screen.getByRole('dialog', { name: title })).toBeInTheDocument();
    }
    // No situation column on this page: that step is left out.
    expect(screen.queryByText('Die Lage auf einen Blick')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(screen.getByRole('dialog', { name: 'Die Bereiche' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowRight' });
    fireEvent.click(screen.getByRole('button', { name: 'Los geht’s' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('takes two steps in opposition: the move with its pressure on the coalition, the end of the month (persona runs 8 and 12)', async () => {
    page();
    render(<CockpitTour open opposition onClose={vi.fn()} />);
    expect(await screen.findByRole('dialog', { name: 'Dein Zug' })).toHaveTextContent('Rundgang · 1 von 2');
    expect(screen.getByRole('dialog')).toHaveTextContent('wie du Opposition machst, entscheidest du');
    expect(screen.getByRole('dialog')).toHaveTextContent('Was möchtest du erreichen?');
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(screen.getByRole('dialog', { name: 'Monat beenden' })).toBeInTheDocument();
  });

  it('ends at a decision that already waits instead of the end of the month (persona run 9)', async () => {
    const onEnd = vi.fn();
    page(onEnd);
    const onClose = vi.fn();
    render(<CockpitTour open opposition decision="Die Linke beantragt: Vermögensteuer" onClose={onClose} />);
    await screen.findByRole('dialog', { name: 'Dein Zug' });
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(screen.getByRole('dialog', { name: 'Zur Entscheidung' })).toHaveTextContent('Eine Lage wartet schon auf dich: „Die Linke beantragt: Vermögensteuer“');
    // Quick check 17: the tour's button goes to the decision at once, instead of a second tap on the page's button.
    fireEvent.click(screen.getByRole('button', { name: 'Zur Entscheidung' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('can be skipped at once or closed with Escape', async () => {
    page();
    const onClose = vi.fn();
    render(<CockpitTour open onClose={onClose} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Überspringen' }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('ends when the player taps beside the card, instead of swallowing the tap (persona playtest, December 4)', async () => {
    page();
    const onClose = vi.fn();
    const { container } = render(<CockpitTour open onClose={onClose} />);
    await screen.findByRole('dialog', { name: 'Deine Anzeigen' });
    fireEvent.click(container.querySelector('.fixed.inset-0 > .absolute.inset-0')!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('starts by itself with three steps: the gauges, the move, the end of the month (persona run 8)', async () => {
    page();
    render(<CockpitTour open short onClose={vi.fn()} />);
    expect(await screen.findByRole('dialog', { name: 'Deine Anzeigen' })).toHaveTextContent('Rundgang · 1 von 3');
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(screen.getByRole('dialog', { name: 'Dein Zug' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(screen.getByRole('dialog', { name: 'Monat beenden' })).toBeInTheDocument();
  });

  it('passes a tap on the spotlit element through to it (quick check 17)', async () => {
    const onEnd = vi.fn();
    page(onEnd);
    const onClose = vi.fn();
    const { container } = render(<CockpitTour open opposition onClose={onClose} />);
    await screen.findByRole('dialog', { name: 'Dein Zug' });
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    // Let the spotlight measure its element (it follows it frame by frame).
    await act(() => new Promise(resolve => setTimeout(resolve, 60)));
    fireEvent.click(container.querySelector('.fixed.inset-0 > .absolute.inset-0')!, { clientX: 200, clientY: 130 });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});
