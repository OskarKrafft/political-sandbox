import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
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

const page = () => render(<div>{targets.map(target => <div key={target} data-tour={target}>{target}</div>)}</div>);

describe('the cockpit tour', () => {
  it('walks from the gauges to the end of the month and leaves out what is not on screen', async () => {
    page();
    const onClose = vi.fn();
    render(<CockpitTour open onClose={onClose} />);
    expect(await screen.findByRole('dialog', { name: 'Deine Anzeigen' })).toHaveTextContent('Rundgang · 1 von 5');
    for (const title of ['Was diesen Monat ansteht', 'Dein Zug', 'Die Dossiers', 'Monat beenden']) {
      fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
      expect(screen.getByRole('dialog', { name: title })).toBeInTheDocument();
    }
    // No situation column on this page: that step is left out.
    expect(screen.queryByText('Die Lage auf einen Blick')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(screen.getByRole('dialog', { name: 'Die Dossiers' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowRight' });
    fireEvent.click(screen.getByRole('button', { name: 'Los geht’s' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('takes three steps in opposition: the gauges, the move, the end of the month (persona run 8)', async () => {
    page();
    render(<CockpitTour open opposition onClose={vi.fn()} />);
    expect(await screen.findByRole('dialog', { name: 'Deine Anzeigen' })).toHaveTextContent('Rundgang · 1 von 3');
    expect(screen.getByRole('dialog')).toHaveTextContent('wie fest die Regierung hält');
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(screen.getByRole('dialog', { name: 'Dein Zug' })).toHaveTextContent('du suchst die Risse');
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(screen.getByRole('dialog', { name: 'Monat beenden' })).toBeInTheDocument();
  });

  it('ends at a decision that already waits instead of the end of the month (persona run 9)', async () => {
    page();
    const onClose = vi.fn();
    render(<CockpitTour open opposition decision="Die Linke beantragt: Vermögensteuer" onClose={onClose} />);
    await screen.findByRole('dialog', { name: 'Deine Anzeigen' });
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(screen.getByRole('dialog', { name: 'Zur Entscheidung' })).toHaveTextContent('Eine Lage wartet schon auf dich: „Die Linke beantragt: Vermögensteuer“');
    fireEvent.click(screen.getByRole('button', { name: 'Los geht’s' }));
    expect(onClose).toHaveBeenCalledTimes(1);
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
});
