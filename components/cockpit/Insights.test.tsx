import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import type { Insight } from '@/lib/game-engine/insights';
import { InsightList } from './Insights';
import { numbers } from '@/lib/text/model-numbers';

const finding = (overrides: Partial<Insight> = {}): Insight => ({
  id: 'laender:bundesrat', area: 'laender', tone: 'warning', rank: 40,
  title: 'Im Bundesrat fehlen dir 13 sichere Stimmen für Zustimmungsgesetze.',
  detail: '22 von 35 nötigen Stimmen kommen aus Ländern, die nur deine Koalition regiert.',
  visual: { kind: 'votes', yes: 22, required: 35, total: 69, body: 'Bundesrat' },
  actions: [{ kind: 'workshop', label: 'Gesetzentwurf schreiben' }, { kind: 'area', view: 'laender', label: 'Wie die Länder heute stimmen würden' }],
  ...overrides,
});

describe('the situation assessment on screen', () => {
  it('says each finding with tone in words, draws it, and hands its moves to the game', () => {
    const onAction = vi.fn();
    renderWithI18n(<InsightList items={[finding()]} onAction={onAction} />);
    const item = screen.getByRole('listitem', { name: 'Handlungsbedarf: Im Bundesrat fehlen dir 13 sichere Stimmen für Zustimmungsgesetze.' });
    expect(within(item).getByRole('img', { name: 'Bundesrat: 22 Stimmen dafür, 35 nötig, von 69' })).toBeInTheDocument();
    expect(item).toHaveTextContent('es fehlen 13');
    fireEvent.click(within(item).getByRole('button', { name: 'Gesetzentwurf schreiben' }));
    expect(onAction).toHaveBeenCalledWith({ kind: 'workshop', label: 'Gesetzentwurf schreiben' });
  });

  it('leaves out a link to the screen the list stands on, and points to the rest beyond the limit', () => {
    renderWithI18n(<InsightList items={[finding(), finding({ id: 'b', title: 'Zweiter Befund.' }), finding({ id: 'c', title: 'Dritter Befund.' })]} onAction={vi.fn()} here="laender" limit={2} />);
    expect(screen.queryByRole('button', { name: /Wie die Länder heute stimmen würden/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Ein weiterer Befund steht in den anderen Bereichen.')).toBeInTheDocument();
  });

  it('keeps a model value behind a tap in a finding: words first, numbers when asked (owner\'s ballot, December 3)', () => {
    renderWithI18n(<InsightList onAction={vi.fn()} items={[finding({
      id: 'goal:h', area: 'month', title: `„Wohnen“: Druck heute hoch ${numbers('65 von 100')}.`, detail: `Ziel: Druck deutlich geringer ${numbers('höchstens 50 von 100')}.`, visual: undefined, actions: [],
    })]} />);
    expect(screen.queryByText(/65 von 100/)).toBeNull();
    expect(screen.getByRole('heading', { name: /Druck heute hoch/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Zahlen zeigen: 65 von 100' }));
    expect(screen.getByText(/65 von 100/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Zahlen zeigen: höchstens 50 von 100' })).toBeInTheDocument();
  });

  it('draws a goal as a track with the pace needed against the pace so far', () => {
    renderWithI18n(<InsightList onAction={vi.fn()} items={[finding({
      id: 'goal:g', area: 'month', tone: 'warning', title: 'Ziel.', visual: { kind: 'track', start: 16.4, value: 17.6, target: 21, unit: ' %', digits: 1, needed: 0.07, recent: 0.02 }, actions: [],
    })]} />);
    expect(screen.getByRole('img', { name: 'Start 16,4 %, heute 17,6 %, Ziel 21,0 %' })).toBeInTheDocument();
    expect(screen.getByText(/zuletzt \+0,02 pro Monat – zu langsam/)).toBeInTheDocument();
  });
});
