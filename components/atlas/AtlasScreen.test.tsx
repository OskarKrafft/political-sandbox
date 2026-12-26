import { describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { AtlasScreen } from './AtlasScreen';

const tap = (element: Element) => {
  fireEvent.pointerDown(element, { pointerId: 1, clientX: 10, clientY: 10 });
  fireEvent.pointerUp(element, { pointerId: 1, clientX: 10, clientY: 10 });
};

describe('Analyse › Atlas', () => {
  it('draws the Länder, opens a Land on a tap and pages through the ones that matter', async () => {
    const { container } = renderWithI18n(<AtlasScreen world={governmentState(2, 42).world!} />);
    await waitFor(() => expect(container.querySelectorAll('path[data-region]')).toHaveLength(16), { timeout: 10_000 });
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Wer trägt den Bundesrat?');
    tap(container.querySelector('path[data-region="nw"]')!);
    const panel = screen.getByRole('region', { name: 'Nordrhein-Westfalen' });
    expect(within(panel).getByText(/6 Stimmen · gemischt/)).toBeDefined();
    expect(within(panel).getByText('Regierung')).toBeDefined();
    fireEvent.click(within(panel).getByRole('button', { name: 'Nächstes' }));
    expect(screen.queryByRole('region', { name: 'Nordrhein-Westfalen' })).toBeNull();
    fireEvent.click(within(screen.getByTestId('atlas-panel')).getByRole('button', { name: 'Schließen' }));
    expect(screen.getByRole('region', { name: 'Überblick' })).toHaveTextContent(/von 35|Stimmen/);
  }, 20_000);

  it('switches levels and themes: Europe by its governments, the world by its powers', async () => {
    const { container } = renderWithI18n(<AtlasScreen world={governmentState(2, 42).world!} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Europa' }));
    await waitFor(() => expect(container.querySelector('path[data-region="FR"]')).not.toBeNull(), { timeout: 10_000 });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'euro' } });
    expect(screen.getByRole('region', { name: 'Überblick' })).toHaveTextContent('Wer zahlt mit dem Euro?');
    fireEvent.click(screen.getByRole('tab', { name: 'Welt' }));
    await waitFor(() => expect(container.querySelector('path[data-region="RU"]')).not.toBeNull(), { timeout: 10_000 });
    expect(screen.getByRole('region', { name: 'Überblick' })).toHaveTextContent('US-Zoll auf EU-Waren');
    const path = () => container.querySelector('path[data-region="RU"]')?.getAttribute('d');
    const before = path();
    fireEvent.click(screen.getByRole('button', { name: 'Nach Osten drehen' }));
    expect(path()).not.toBe(before);
    fireEvent.click(screen.getByRole('button', { name: 'Zentrieren' }));
    expect(path()).toBe(before);
    fireEvent.click(screen.getByRole('button', { name: 'Satellit' }));
    expect(container.querySelector('image')?.getAttribute('href')).toBe('/atlas/globe-day.jpg');
  }, 20_000);

  it('offers an editable diplomatic position and an open compute rule on the map', async () => {
    const drafts: unknown[] = [];
    const { container } = renderWithI18n(<AtlasScreen initialLevel="welt" world={governmentState(2, 4).world!} onWorkshop={d => drafts.push(d)} />);
    await waitFor(() => expect(container.querySelector('path[data-region="RU"]')).not.toBeNull(), { timeout: 10_000 });
    const theme = screen.getByRole('combobox');
    fireEvent.change(theme, { target: { value: 'konflikte' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gaza' }));
    expect(screen.getByTestId('atlas-panel')).toHaveTextContent('kein Veto');
    fireEvent.click(screen.getByRole('button', { name: /Getrennte Forderungen prüfen/ }));
    fireEvent.change(theme, { target: { value: 'technik' } });
    fireEvent.click(screen.getByRole('button', { name: 'Isar Compute' }));
    fireEvent.click(screen.getByRole('button', { name: /Offenen Zugang prüfen/ }));
    expect(drafts).toEqual([
      { changes: [{ institution: 'gaza_mediation', parameter: 'linked', value: 0 }] },
      { changes: [{ institution: 'compute_access', parameter: 'openPct', value: 100 }] },
    ]);
  });

  it('carries one federal draft between the Ruhr and Leipzig, then into the workshop', async () => {
    const drafts: unknown[] = [];
    const world = governmentState(2, 42).world!;
    renderWithI18n(<AtlasScreen world={world} onWorkshop={draft => drafts.push(draft)} />);
    fireEvent.click(screen.getByRole('button', { name: /Duisburg/ }));
    const ruhr = await screen.findByRole('region', { name: 'Duisburg' }, { timeout: 10_000 });
    expect(ruhr).toHaveTextContent('Nordrhein-Westfalen');
    expect(ruhr).toHaveTextContent('Federal amounts');
    fireEvent.change(within(ruhr).getByRole('slider'), { target: { value: '12' } });
    expect(within(ruhr).getByRole('slider')).toHaveValue('12');
    fireEvent.click(screen.getByRole('button', { name: 'Leipzig' }));
    const saxony = await screen.findByRole('region', { name: 'Leipzig (Stadt)' });
    expect(saxony).toHaveTextContent('Sachsen');
    expect(within(saxony).getByRole('slider')).toHaveValue('12');
    expect(drafts).toEqual([]);
    fireEvent.click(within(saxony).getByRole('button', { name: 'Edit proposal' }));
    expect(drafts).toEqual([{ changes: [{ institution: 'infrastructure_fund', parameter: 'bnPerYear', value: 12 }] }]);
    expect(world.institutions.infrastructure_fund.parameters.bnPerYear).toBe(0);
  }, 20_000);

  it('goes down from a Land to its capital and on to a neighbouring Kreis', async () => {
    const { container } = renderWithI18n(<AtlasScreen world={governmentState(2, 42).world!} />);
    await waitFor(() => expect(container.querySelector('path[data-region="by"]')).not.toBeNull(), { timeout: 10_000 });
    tap(container.querySelector('path[data-region="by"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'Kreise und Städte ansehen ›' }));
    await waitFor(() => expect(screen.getByRole('region', { name: 'München (Stadt)' })).toBeDefined(), { timeout: 10_000 });
    expect(screen.getByRole('region', { name: 'München (Stadt)' })).toHaveTextContent(/Kreisfreie Stadt · Bayern/);
    // The Landkreis München (09184) surrounds the city.
    await waitFor(() => expect(container.querySelector('path[data-region="09184"]')).not.toBeNull());
    tap(container.querySelector('path[data-region="09184"]')!);
    await waitFor(() => expect(screen.getByRole('region', { name: 'München (Landkreis)' })).toHaveTextContent(/Landkreis · Bayern/));
  }, 20_000);
});
