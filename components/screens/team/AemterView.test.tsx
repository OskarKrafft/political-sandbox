import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { teamWarnings } from '@/lib/game-engine/team';
import { AemterView } from './AemterView';

describe('the Ämter board (screen audit 2: every warning and every empty seat leads to a move)', () => {
  it('fills a vacant office from its tile, with the best fits first and the consequences before deciding', () => {
    const world = structuredClone(governmentState(2, 4).world!);
    world.people!.offices.party_chair.holder = null;
    const onAppoint = vi.fn();
    render(<AemterView world={world} actions={{ blocked: null, onAppoint, onAssign: vi.fn() }} />);

    // The warning names the office and offers the same move as the tile.
    expect(teamWarnings(world).find(warning => warning.office === 'party_chair')?.text).toBe('Unbesetzt: Parteivorsitz');
    const warnings = screen.getByRole('list', { name: 'Unruhe im Team' });
    expect(within(warnings).getByRole('button', { name: 'Besetzen' })).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Parteivorsitz besetzen' }));
    const dialog = screen.getByRole('dialog', { name: 'Parteivorsitz besetzen' });
    const candidates = within(within(dialog).getByRole('list', { name: 'Kandidatinnen und Kandidaten' })).getAllByRole('button');
    expect(candidates.length).toBeGreaterThan(1);
    fireEvent.click(candidates[0]);
    expect(within(dialog).getByRole('list', { name: 'Folgen' })).toBeDefined();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Besetzen' }));
    expect(onAppoint).toHaveBeenCalledWith('party_chair', expect.any(String));
  });

  it('puts a vacant party chair before the other vacancies, since only two warnings show (month-40 save)', () => {
    const world = structuredClone(governmentState(2, 4).world!);
    for (const id of ['party_chair', 'general_secretary']) world.people!.offices[id].holder = null;
    const ministry = Object.values(world.people!.offices).find(office => office.kind === 'minister')!;
    world.people!.offices[ministry.id].holder = null;
    const vacancies = teamWarnings(world).filter(warning => warning.office).map(warning => warning.office);
    expect(vacancies).toEqual(['party_chair', ministry.id, 'general_secretary']);
  });

  it('keeps the person on a warning about them, so the board can lead there', () => {
    const world = structuredClone(governmentState(2, 4).world!);
    const person = Object.values(world.people!.persons).find(entry => !Object.values(world.people!.offices).some(office => office.holder === entry.id))!;
    Object.assign(person, { ambition: 90, satisfaction: 5, loyalty: 5 });
    const warning = teamWarnings(world).find(entry => entry.text.startsWith(person.name));
    expect(warning?.person).toBe(person.id);
  });
});

describe('a reshuffle tried on the board (December 23)', () => {
  const view = () => {
    const world = governmentState(2, 4).world!;
    const onAppoint = vi.fn();
    const { container } = render(<AemterView world={world} actions={{ blocked: null, onAppoint, onAssign: vi.fn() }} />);
    const face = (id: string) => container.querySelector<HTMLElement>(`[data-person-id="${id}"]`)!;
    return { world, onAppoint, face };
  };

  it('moves the faces first, and back again, before anything is decided', () => {
    const { world, onAppoint, face } = view();
    const chair = world.people!.offices.group_leader.holder!, secretary = world.people!.offices.general_secretary.holder!;
    const places = () => [face(chair).style.left, face(secretary).style.left];
    const today = places();
    fireEvent.click(face(chair));
    fireEvent.click(screen.getByRole('button', { name: /Rolle wählen/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Generalsekretariat: / }));
    expect(places()).toEqual([...today].reverse());
    expect(screen.getByRole('list', { name: 'Folgen' })).toHaveTextContent('wechselt in den Fraktionsvorsitz');
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(places()).toEqual(today);
    expect(onAppoint).not.toHaveBeenCalled();
  });

  it('says why a seat is barred instead of trying it', () => {
    const { world, face } = view();
    fireEvent.click(face(world.people!.offices.group_leader.holder!));
    fireEvent.click(screen.getByRole('button', { name: /Rolle wählen/ }));
    fireEvent.click(face(world.people!.offices.party_chair.holder!));
    expect(screen.getByText(/Den Parteivorsitz wählt der Parteitag/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Umbesetzen' })).toBeDisabled();
  });
});
