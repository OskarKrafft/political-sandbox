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
    const panel = screen.getByRole('complementary', { name: 'Nordrhein-Westfalen' });
    expect(within(panel).getByText(/6 Stimmen · gemischt/)).toBeDefined();
    expect(within(panel).getByText('Regierung')).toBeDefined();
    fireEvent.click(within(panel).getByRole('button', { name: 'Nächstes' }));
    expect(screen.queryByRole('complementary', { name: 'Nordrhein-Westfalen' })).toBeNull();
    fireEvent.click(within(screen.getByRole('complementary')).getByRole('button', { name: 'Schließen' }));
    expect(screen.getByRole('complementary', { name: 'Überblick' })).toHaveTextContent(/von 35|Stimmen/);
  }, 20_000);

  it('switches levels and themes: Europe by its governments, the world with the ECB', async () => {
    const { container } = renderWithI18n(<AtlasScreen world={governmentState(2, 42).world!} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Europa' }));
    await waitFor(() => expect(container.querySelector('path[data-region="FR"]')).not.toBeNull(), { timeout: 10_000 });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'euro' } });
    expect(screen.getByRole('complementary', { name: 'Überblick' })).toHaveTextContent('Wer zahlt mit dem Euro?');
    fireEvent.click(screen.getByRole('tab', { name: 'Welt' }));
    await waitFor(() => expect(container.querySelector('path[data-region="RU"]')).not.toBeNull(), { timeout: 10_000 });
    expect(screen.getByRole('complementary', { name: 'Überblick' })).toHaveTextContent('Zinsen der EZB');
    fireEvent.click(screen.getByRole('button', { name: 'Satellit' }));
    expect(container.querySelector('image')?.getAttribute('href')).toBe('/atlas/globe-day.jpg');
  }, 20_000);

  it('goes down from a Land to its capital and on to a neighbouring Kreis', async () => {
    const { container } = renderWithI18n(<AtlasScreen world={governmentState(2, 42).world!} />);
    await waitFor(() => expect(container.querySelector('path[data-region="by"]')).not.toBeNull(), { timeout: 10_000 });
    tap(container.querySelector('path[data-region="by"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'Kreise und Städte ansehen ›' }));
    await waitFor(() => expect(screen.getByRole('complementary', { name: 'München (Stadt)' })).toBeDefined(), { timeout: 10_000 });
    expect(screen.getByRole('complementary', { name: 'München (Stadt)' })).toHaveTextContent(/Kreisfreie Stadt · Bayern/);
    // The Landkreis München (09184) surrounds the city.
    await waitFor(() => expect(container.querySelector('path[data-region="09184"]')).not.toBeNull());
    tap(container.querySelector('path[data-region="09184"]')!);
    await waitFor(() => expect(screen.getByRole('complementary', { name: 'München (Landkreis)' })).toHaveTextContent(/Landkreis · Bayern/));
  }, 20_000);
});
