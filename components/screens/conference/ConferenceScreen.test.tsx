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
});
