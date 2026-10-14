import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { resetGameMasterAvailability } from '@/lib/game-master-client';
import { openingNight } from '@/lib/game-engine/election';
import { ElectionNight } from './ElectionNight';

const respond = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }));

describe('election night on screen', () => {
  beforeEach(() => resetGameMasterAvailability());
  afterEach(() => vi.unstubAllGlobals());

  it('counts, then tells the evening; the Game Master may speak the chief of staff\'s line', async () => {
    const asked: { task: string; occasion: string; facts: string[] }[] = [];
    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === 'GET') return respond({ available: true });
      asked.push(JSON.parse(String(init?.body)));
      return respond({ ok: true, narration: { aside: 'Wir werden gebraucht. Das ist mehr, als 16,4 Prozent versprechen.', headlines: [], dropped: [] }, provenance: { model: 'gpt-test', hash: 'x' } });
    }));
    const onContinue = vi.fn();
    render(<ElectionNight night={openingNight()} kicker="Wahlabend" continueLabel="Weiter" onContinue={onContinue} note="Amtlich." />);
    expect(screen.getByRole('status')).toHaveTextContent(/^Auszählung: \d+ von 299 Wahlkreisen$/);
    fireEvent.click(screen.getByRole('button', { name: 'Überspringen' }));
    expect(screen.getByRole('status')).toHaveTextContent('Ergebnis');
    expect(screen.getByRole('img', { name: /^Sitzverteilung: Die Linke 64, SPD 120, Grüne 85, SSW 1, CDU\/CSU 208, AfD 152$/ })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Wir werden gebraucht. Das ist mehr, als 16,4 Prozent versprechen.')).toBeInTheDocument());
    expect(screen.getByTitle('Geschrieben vom Game Master (gpt-test)')).toBeInTheDocument();
    expect(asked[0]).toMatchObject({ task: 'narrate', occasion: 'election', headlines: false });
    expect(asked[0].facts).toContain('Mehrheit: CDU/CSU + SPD mit 328 von 630 Sitzen');
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(onContinue).toHaveBeenCalled();
  });
});
