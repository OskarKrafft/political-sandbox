import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import type { WorldChange } from '@/lib/types/world';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { describeBargain, findBargains } from '@/lib/game-engine/bargains';
import { BargainFinder } from './BargainFinder';

const WEALTH_TAX: WorldChange[] = [{ kind: 'set_parameter', institution: 'wealth_tax', parameter: 'ratePct', value: 1 }];

describe('the grand bargain on screen', () => {
  it('searches on demand, shows each package with its prices and what it costs the SPD, and adopts one as a draft', async () => {
    vi.useFakeTimers();
    try {
      const world = governmentState(2, 4).world!;
      const onAdopt = vi.fn();
      renderWithI18n(<BargainFinder world={world} changes={WEALTH_TAX} onAdopt={onAdopt} adoptLabel="In den Entwurf übernehmen" />);
      expect(screen.getByLabelText('Tauschgeschäft')).toHaveTextContent('Was würde es kosten, das durchzubringen?');
      fireEvent.click(screen.getByRole('button', { name: 'Tauschgeschäft suchen' }));
      expect(screen.getByRole('status')).toHaveTextContent('Das Weltmodell prüft Pakete');
      await act(async () => { vi.advanceTimersByTime(50); });

      const expected = findBargains(world, WEALTH_TAX);
      const region = screen.getByRole('region', { name: 'Tauschgeschäft' });
      expect(region).toHaveTextContent('heute mit Puffer, das günstigste für deine Partei zuerst');
      const first = within(region).getByRole('listitem', { name: 'Paket 1' });
      const text = describeBargain(world, expected.bargains[0]);
      expect(first).toHaveTextContent(text.idea);
      expect(first).toHaveTextContent('Der Preis für die Zustimmung der CDU/CSU im Koalitionsausschuss');
      expect(first).toHaveTextContent(text.price);
      expect(first).toHaveTextContent(text.capacity);
      expect(region).toHaveTextContent('keine Zusage');
      fireEvent.click(within(first).getByRole('button', { name: 'In den Entwurf übernehmen' }));
      expect(onAdopt).toHaveBeenCalledWith(expected.bargains[0].draft);
    } finally {
      vi.useRealTimers();
    }
  });
});
