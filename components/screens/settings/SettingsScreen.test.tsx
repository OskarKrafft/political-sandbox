import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { assumptionViews, gmSettings, loopNodes } from '@/lib/game-engine/settings-screen';
import { setModelValue } from '@/lib/game-engine/world/settings';
import { SettingsScreen } from './SettingsScreen';

// Radix's slider measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

describe('the settings screen (concept art round 5, "Wie die Welt rechnet")', () => {
  it('reads every assumption verbatim with its theme and the nodes of the loop it acts on', () => {
    const world = governmentState(2, 4).world!;
    const views = assumptionViews(world);
    expect(views).toHaveLength(Object.keys(world.assumptions).length);
    const rent = views.find(view => view.assumption.id === 'rent_control_supply')!;
    expect(rent.theme).toBe('housing_labour');
    expect(rent.nodes).toEqual(['households']);
    expect(loopNodes({ usedBy: ['opinion', 'party', 'coalition'] })).toEqual(['opinion', 'parties']);
  });

  it('names what the Game Master may do as real, logged model values', () => {
    const world = governmentState(2, 4).world!;
    const gm = gmSettings(world);
    expect(gm.maxFactor?.value).toBe(2);
    expect(gm.judgeAll?.value).toBe(1);
    const changed = setModelValue(world, 'gm.judgeAll', 0);
    expect(gmSettings(changed).judgeAll?.value).toBe(0);
    expect(changed.log.at(-1)).toMatchObject({ kind: 'setting', setting: 'gm.judgeAll', value: 0 });
  });

  it('lets the player choose an option with its reason and source, and reach the Game Master and the loop', () => {
    const world = governmentState(2, 4).world!;
    const onAssumption = vi.fn();
    const onModelValue = vi.fn();
    renderWithI18n(<SettingsScreen world={world} actions={{ onAssumption, onModelValue }} />);
    expect(screen.getByRole('heading', { name: 'Wie die Welt rechnet' })).toBeInTheDocument();
    expect(screen.getByText(String(world.meta.seed))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Wohnen, Arbeit' }));
    fireEvent.click(screen.getByRole('button', { name: /Bremst strengere Mietregulierung den Wohnungsneubau/ }));
    const options = screen.getByRole('radiogroup', { name: 'Bremst strengere Mietregulierung den Wohnungsneubau?' });
    expect(options).toHaveTextContent('Mense, Michelsen & Kholodilin (2023)');
    fireEvent.click(within(options).getByRole('radio', { name: /Deutlich/ }));
    expect(onAssumption).toHaveBeenCalledWith('rent_control_supply', 'strong');
    expect(screen.getByRole('img', { name: /Hier wirkt: Haushalte/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('switch', { name: 'Bei jeder roten Linie urteilen' }));
    expect(onModelValue).toHaveBeenCalledWith('gm.judgeAll', 0);
  });
});
