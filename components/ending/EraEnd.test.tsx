import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { GameLoop } from '@/lib/game-engine/GameLoop';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { applyActs, stepWorld } from '@/lib/game-engine/world/engine';
import { EraEnd } from './EraEnd';

/** An era with tenants' councils won and taken back again, and a rent bill that failed. */
function era() {
  const state = governmentState(2, 4);
  const set = (institution: string, parameter: string, value: number) => ({ kind: 'set_parameter' as const, institution, parameter, value });
  const propose = (world: NonNullable<typeof state.world>, title: string, change: ReturnType<typeof set>) => applyActs(world, 'SPD', [{ kind: 'propose', title, changes: [change] }], { id: title, title }).world;
  const months = (world: NonNullable<typeof state.world>, count: number) => { let next = world; for (let i = 0; i < count; i++) next = stepWorld(next); return next; };
  let world = months(propose(state.world!, 'Mieterräte', set('tenant_councils', 'say', 1)), 14);
  world = months(propose(world, 'Zurück', set('tenant_councils', 'say', 0)), 8);
  return new GameLoop().resign({ ...state, world });
}

describe('what outlasts an era (L10, T6)', () => {
  it('says which laws stand, what became of the others, and asks for the game without one', async () => {
    renderWithI18n(<EraEnd state={era()} onDetails={vi.fn()} onRestart={vi.fn()} />);
    for (const next of ['Was sich verändert hat', 'Für wen', 'Zu welchem Preis', 'Was davon bleibt']) fireEvent.click(screen.getByRole('button', { name: next }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('1 von 2 Gesetzen steht noch.');
    const laws = screen.getByRole('list', { name: 'Deine Gesetze' });
    const fallen = within(laws).getAllByRole('listitem').find(item => item.textContent?.startsWith('Mieterräte'))!;
    expect(fallen.textContent).toContain('Zurückgenommen durch dich');
    // Members won are still there; the comparison says so on request, and that it is none of a proof.
    expect(within(screen.getByRole('region', { name: 'Die Verhältnisse seit 2025' })).getByText('Deutscher Mieterbund')).toBeDefined();
    fireEvent.click(within(fallen).getByRole('button', { name: 'Und ohne dieses Gesetz?' }));
    expect(await within(fallen).findByText(/kein Beweis/, {}, { timeout: 20_000 })).toBeDefined();
    expect(fallen.textContent).toMatch(/Deutscher Mieterbund: [\d.]+ Tsd\. Mitglieder \(ohne das Gesetz: [\d.]+ Tsd\.\)/);
    expect(document.body.textContent).not.toMatch(/Punktzahl|Transformationsindex/);
  }, 60_000);
});
