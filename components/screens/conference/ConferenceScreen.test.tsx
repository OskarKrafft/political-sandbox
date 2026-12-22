import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { applyActs, stepWorld } from '@/lib/game-engine/world/engine';
import { ConferenceScreen, MotionCard } from './ConferenceScreen';

function withMotion() {
  const base = structuredClone(governmentState(2, 4).world!);
  const { world } = applyActs(base, 'SPD', [{ kind: 'propose', changes: [{ kind: 'set_parameter', institution: 'public_housing', parameter: 'bnPerYear', value: 5 }] }], { id: 'bill', title: 'Sozialwohnungen' });
  world.variables['wing.jusos'] = 40;
  return stepWorld(world);
}

describe('the party conference (concept art round 5, "Parteitag")', () => {
  it('shows the motion, 600 delegates wing by wing, the speakers and the leadership\'s moves with their forecast', () => {
    const world = withMotion();
    const onAssign = vi.fn();
    const onOwnMove = vi.fn();
    const onOpen = vi.fn();
    renderWithI18n(<MotionCard world={world} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button', { name: /Zum Parteitag/ }));
    expect(onOpen).toHaveBeenCalled();
    renderWithI18n(<ConferenceScreen world={world} onClose={vi.fn()} onAssign={onAssign} onOwnMove={onOwnMove} />);
    const dialog = screen.getByRole('dialog', { name: /Parteitag: Antrag der Jusos/ });
    expect(within(dialog).getByRole('img', { name: /für die Mehrheit/ })).toHaveAccessibleName(/301 für die Mehrheit/);
    expect(within(within(dialog).getByRole('list', { name: 'Die Flügel' })).getAllByRole('listitem')).toHaveLength(3);
    expect(within(dialog).getByRole('region', { name: 'Redeliste' })).toHaveTextContent('am Pult');
    const speech = within(dialog).getByRole('button', { name: /Selbst ans Pult/ });
    expect(speech).toHaveTextContent(/Danach: am Ende \d+ statt \d+ von 600 dafür/);
    fireEvent.click(speech);
    expect(onAssign).toHaveBeenCalledWith(world.people!.offices.party_chair.holder, { kind: 'conference', move: 'speech' });
    fireEvent.click(within(dialog).getByRole('button', { name: /Eigener Zug/ }));
    fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'Ich biete den Jusos einen Sitz im Vorstand an.' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /An den Game Master/ }));
    expect(onOwnMove).toHaveBeenCalledWith(expect.stringContaining('Sitz im Vorstand'));
  });

  // Persona run, December 22: players waited in front of the speakers list, tapped a teasing "Änderungsantrag?" and the
  // tabs behind the event; none of it answered.
  it('puts the move before the speakers on a phone, keeps the page behind it out of reach and lists the player\'s move', () => {
    const world = withMotion();
    const behind = document.createElement('div');
    behind.innerHTML = '<button type="button">Lage</button>';
    document.body.appendChild(behind);
    const { unmount } = renderWithI18n(<ConferenceScreen world={world} onClose={vi.fn()} onAssign={vi.fn()} onOwnMove={vi.fn()} />);
    const dialog = screen.getByRole('dialog', { name: /Parteitag/ });
    expect(behind).toHaveAttribute('inert');
    expect(dialog.closest('[inert]')).toBeNull();
    const vote = within(dialog).getByRole('region', { name: 'Abstimmung' });
    const speakers = within(dialog).getByRole('region', { name: 'Redeliste' });
    expect(vote.compareDocumentPosition(speakers) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(vote).toHaveTextContent('abgestimmt wird am Monatsende');
    expect(speakers).not.toHaveTextContent('?');
    unmount();
    expect(behind).not.toHaveAttribute('inert');
    behind.remove();

    const answered = structuredClone(world);
    const chair = answered.people!.offices.party_chair.holder!;
    answered.people!.motion!.response = { move: 'speech', person: chair };
    renderWithI18n(<ConferenceScreen world={answered} onClose={vi.fn()} onAssign={vi.fn()} onOwnMove={vi.fn()} />);
    const list = within(screen.getByRole('region', { name: 'Redeliste' })).getAllByRole('listitem');
    expect(list[1]).toHaveTextContent(answered.people!.persons[chair].name);
    expect(list[1]).toHaveTextContent('deine Rede');
    expect(screen.getByRole('region', { name: 'Abstimmung' })).toHaveTextContent(`Selbst ans Pult: entschieden. ${answered.people!.persons[chair].name} steht auf der Redeliste.`);
  });

  it('says why the moves wait while a decision of the month is open, and leads there', () => {
    const world = withMotion();
    const onAssign = vi.fn();
    const onDecision = vi.fn();
    renderWithI18n(<ConferenceScreen world={world} onClose={vi.fn()} onAssign={onAssign} onOwnMove={vi.fn()} blocked="Erst entscheidest du: „Streit um die Rente“ – die Karte steht oben im Monat." onDecision={onDecision} />);
    const vote = screen.getByRole('region', { name: 'Abstimmung' });
    const speech = within(vote).getByRole('button', { name: /Selbst ans Pult/ });
    expect(speech).toBeDisabled();
    fireEvent.click(speech);
    expect(onAssign).not.toHaveBeenCalled();
    expect(vote).toHaveTextContent('Erst entscheidest du');
    fireEvent.click(within(vote).getByRole('button', { name: 'Zur Entscheidung' }));
    expect(onDecision).toHaveBeenCalled();
  });
});
