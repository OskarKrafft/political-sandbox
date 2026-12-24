import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { applyActs, stepWorld } from '@/lib/game-engine/world/engine';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';
import type { Proposal } from '@/lib/types/world';
import { PlansScreen } from './PlansScreen';

/** The SPD's minimum wage in the procedure, and twelve drafts decided before it (late in a term). */
function lateTerm() {
  const card = ACTION_DECKS.government.find(entry => entry.id === 'gov-minimum-wage')!;
  const state = new GameLoop().resolveAction(governmentState(4), card);
  const world = state.world!;
  const bill = world.proposals!.find(proposal => proposal.status === 'pending' && proposal.author === world.meta.player)!;
  const decided: Proposal[] = Array.from({ length: 12 }, (_, index) => ({
    ...bill, id: `old-${index}`, title: `Alter Entwurf ${index + 1}`, status: index % 3 ? 'failed' : 'enacted', createdRound: 1,
    record: [{ stage: 2, kind: 'bundestag', round: 2 + (index % 3), passed: index % 3 === 0, note: '' }],
  }));
  return { ...state, world: { ...world, proposals: [...world.proposals!, ...decided] } };
}

describe('Vorhaben late in a term (month-40 pass, December 22)', () => {
  it('lists what is in the procedure and the latest eight decisions, the older ones on request', () => {
    renderWithI18n(<PlansScreen state={lateTerm()} onGameMaster={vi.fn()} onWorkshop={vi.fn()} />);
    const list = screen.getByRole('region', { name: 'Gesetzgebung' });
    const rows = () => within(list).getAllByRole('button', { expanded: false }).length + within(list).queryAllByRole('button', { expanded: true }).length;
    expect(rows()).toBe(1 + 8);
    fireEvent.click(within(list).getByRole('button', { name: '4 ältere Entwürfe zeigen' }));
    expect(rows()).toBe(1 + 12);
    expect(within(list).queryByRole('button', { name: /ältere/ })).toBeNull();
  });

  it('puts a stage\'s rule under its body, so four stages fit a phone', () => {
    renderWithI18n(<PlansScreen state={lateTerm()} onGameMaster={vi.fn()} onWorkshop={vi.fn()} />);
    const stages = screen.getAllByRole('list', { name: 'Verfahrensstufen' })[0];
    const bundesrat = within(stages).getByRole('listitem', { name: /^Bundesrat \((Einspruch|Zustimmung)\): / });
    expect(within(bundesrat).getByText('Bundesrat')).toBeDefined();
    expect(within(bundesrat).getByText(/^(Einspruch|Zustimmung)$/)).toBeDefined();
  });
});

describe('a bill that failed, tried again (L10, T4)', () => {
  beforeAll(() => { Element.prototype.scrollIntoView = vi.fn(); });
  const failed = () => {
    const act = { kind: 'propose' as const, title: 'Mietpreisregulierung', changes: [{ kind: 'set_parameter' as const, institution: 'rent_regulation', parameter: 'strictness', value: 1 }] };
    const state = governmentState(2, 4);
    let world = applyActs(state.world!, 'SPD', [act], { id: 'rent', title: act.title }).world;
    for (let i = 0; i < 9; i++) world = stepWorld(world);
    return { ...state, world };
  };

  it('says what weighs differently for the party that blocked it, and takes the bill up as it was', () => {
    const onWorkshop = vi.fn();
    const state = failed();
    renderWithI18n(<PlansScreen state={state} start={state.world.proposals!.find(bill => bill.title === 'Mietpreisregulierung')!.id} onGameMaster={vi.fn()} onWorkshop={onWorkshop} />);
    const panel = screen.getByRole('region', { name: 'Seit damals' });
    expect(panel).toHaveTextContent('Nach heutigem Stand scheitert der Entwurf wieder im Koalitionsausschuss. Die CDU/CSU ist weiter von einem Ja entfernt als damals.');
    expect(within(panel).getByRole('img', { name: /CDU\/CSU: damals Nein, heute Nein/ })).toBeDefined();
    expect(within(panel).getByRole('list', { name: 'Was heute anders wiegt' })).toHaveTextContent('Offene Rechnungen sind dazugekommen.');
    fireEvent.click(within(panel).getByRole('button', { name: 'Noch einmal versuchen' }));
    expect(onWorkshop).toHaveBeenCalledWith({ title: 'Mietpreisregulierung', changes: [{ institution: 'rent_regulation', parameter: 'strictness', value: 1 }] });
  });

  it('offers the defeated demand from the bill without promising any votes', () => {
    const state = failed();
    const onAlliance = vi.fn();
    const start = state.world.proposals!.find(bill => bill.title === 'Mietpreisregulierung')!.id;
    renderWithI18n(<PlansScreen state={state} start={start} onGameMaster={vi.fn()} onWorkshop={vi.fn()} onAlliance={onAlliance} />);
    fireEvent.click(screen.getByRole('button', { name: /Bündnis.*Mieterbund/ }));
    expect(onAlliance).toHaveBeenCalledWith({ kind: 'alliance', group: 'mieterbund', demand: { institution: 'rent_regulation', parameter: 'strictness', value: 1 } });
  });

  it('asks on a tap how the vote would stand without a law passed since', async () => {
    const act = (title: string, institution: string, parameter: string, value: number) => ({ kind: 'propose' as const, title, changes: [{ kind: 'set_parameter' as const, institution, parameter, value }] });
    const state = governmentState(2, 4);
    let world = state.world!;
    for (const [id, bill] of [['say', act('Mieterräte', 'tenant_councils', 'say', 1)], ['rent', act('Mietpreisregulierung', 'rent_regulation', 'strictness', 1)]] as const) world = applyActs(world, 'SPD', [bill], { id, title: bill.title }).world;
    for (let i = 0; i < 9; i++) world = stepWorld(world);
    renderWithI18n(<PlansScreen state={{ ...state, world }} start={world.proposals!.find(bill => bill.title === 'Mietpreisregulierung')!.id} onGameMaster={vi.fn()} onWorkshop={vi.fn()} />);
    const laws = screen.getByRole('list', { name: 'Gesetze seit damals' });
    fireEvent.click(within(laws).getByRole('button', { name: 'Mieterräte' }));
    expect(await within(laws).findByText(/^Ohne „Mieterräte“ (wäre|wären) die CDU\/CSU heute /, {}, { timeout: 10_000 })).toBeDefined();
  }, 20_000);

  it('offers no second attempt where the rule is what the bill wanted', () => {
    const state = failed();
    state.world.institutions.rent_regulation.parameters.strictness = 1;
    renderWithI18n(<PlansScreen state={state} start={state.world.proposals!.find(bill => bill.title === 'Mietpreisregulierung')!.id} onGameMaster={vi.fn()} onWorkshop={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Noch einmal versuchen' })).toBeNull();
  });
});

describe('the board of the bills (December 22)', () => {
  const sheet = (container: HTMLElement, id: string) => container.querySelector<HTMLElement>(`[data-bill="${id}"]`)!;

  it('opens a sheet\'s row, also one the list had put away', () => {
    const { container } = renderWithI18n(<PlansScreen state={lateTerm()} onGameMaster={vi.fn()} onWorkshop={vi.fn()} />);
    expect(container.querySelectorAll('[data-bill]')).toHaveLength(13);
    const list = screen.getByRole('region', { name: 'Gesetzgebung' });
    expect(within(list).queryByText('Alter Entwurf 10')).toBeNull();
    fireEvent.click(sheet(container, 'old-9'));
    expect(within(list).getByRole('button', { name: /Alter Entwurf 10/, expanded: true })).toBeDefined();
  });

  it('takes the bills back through the months by hand, and forward again', () => {
    const state = lateTerm();
    const later = { ...state, world: { ...state.world, meta: { ...state.world.meta, startRound: 1, round: 6 } } };
    const { container } = renderWithI18n(<PlansScreen state={later} onGameMaster={vi.fn()} onWorkshop={vi.fn()} />);
    const lawful = () => sheet(container, 'old-0').style.left;
    const today = lawful();
    const handle = screen.getByRole('slider', { name: 'Gesetze zurück durch die Monate' });
    fireEvent.change(handle, { target: { value: handle.getAttribute('min') } });
    expect(lawful()).not.toBe(today);
    fireEvent.click(screen.getByRole('button', { name: 'Heute' }));
    expect(lawful()).toBe(today);
  });

  it('lets the bills outside the filter step back', () => {
    const { container } = renderWithI18n(<PlansScreen state={lateTerm()} onGameMaster={vi.fn()} onWorkshop={vi.fn()} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Gefährdet' }));
    expect(sheet(container, 'old-0').className).toContain('opacity-25');
  });
});
