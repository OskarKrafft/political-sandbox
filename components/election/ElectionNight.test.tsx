import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { resetGameMasterAvailability } from '@/lib/game-master-client';
import { compatibleBy, electionNight, openingNight } from '@/lib/game-engine/election';
import { ElectionNight } from './ElectionNight';

const respond = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }));

describe('election night in scenes (owner: "best of both worlds")', () => {
  beforeEach(() => resetGameMasterAvailability());
  afterEach(() => vi.unstubAllGlobals());

  it('tells 2025 in scenes – result, seats, Länder, the call – and the Game Master may speak the chief of staff\'s line', async () => {
    const asked: { task: string; occasion: string; facts: string[] }[] = [];
    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === 'GET') return respond({ available: true });
      asked.push(JSON.parse(String(init?.body)));
      return respond({ ok: true, narration: { aside: 'Wir werden gebraucht. Das ist mehr, als 16,4 Prozent versprechen.', headlines: [], dropped: [] }, provenance: { model: 'gpt-test', hash: 'x' } });
    }));
    const onContinue = vi.fn();
    render(<ElectionNight night={openingNight()} kicker="Wahlabend" continueLabel="Weiter zur Einladung" onContinue={onContinue} note="Amtlich." opening />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Noch zehn Sekunden.');
    expect(screen.getByRole('list', { name: 'Die Lage am Wahlabend' })).toHaveTextContent('Wahlbeteiligung 82,5 Prozent – so hoch wie seit der Wiedervereinigung nicht.');

    fireEvent.click(screen.getByRole('button', { name: 'Zu den Zahlen' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('16,4 Prozent.');
    expect(screen.getByText(/^Das schlechteste Ergebnis der SPD bei einer Bundestagswahl, 9,3 Punkte weniger als 2021\./)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^Ergebnis: CDU\/CSU 28,6 %/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Sitze zeigen' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Ohne dich geht es nicht.');
    expect(screen.getByRole('img', { name: /^Sitzverteilung: Die Linke 64, SPD 120, Grüne 85, SSW 1, CDU\/CSU 208, AfD 152$/ })).toBeInTheDocument();
    const majorities = screen.getByRole('region', { name: 'Rechnerische Mehrheiten' });
    expect(within(majorities).getAllByRole('listitem').map(item => item.textContent)).toEqual(['Union + SPD328Mehrheit', 'Union + Grüne293zu wenig', 'Union + AfD360ausgeschlossen']);
    await waitFor(() => expect(screen.getByText('Wir werden gebraucht. Das ist mehr, als 16,4 Prozent versprechen.')).toBeInTheDocument());
    expect(screen.getByTitle('Geschrieben vom Game Master (gpt-test)')).toBeInTheDocument();
    expect(asked[0]).toMatchObject({ task: 'narrate', occasion: 'election', headlines: false });
    expect(asked[0].facts).toContain('Mehrheit: CDU/CSU + SPD mit 328 von 630 Sitzen');

    fireEvent.click(screen.getByRole('button', { name: 'Das Land zeigen' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Ein Land, vier Farben.');
    expect(within(screen.getByRole('group', { name: 'Stärkste Partei nach Zweitstimmen in den Ländern' })).getByRole('img', { name: 'Berlin: Die Linke vorn' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Zum Telefon' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Dein Telefon klingelt.');
    expect(screen.getByRole('img', { name: 'Eingehender Anruf von Konrad Berger, CDU, Kanzlerkandidat' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Nachrichten' })).toHaveTextContent('Opposition jetzt!');
    fireEvent.click(screen.getByRole('button', { name: 'Erst die Partei hören' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Drei Flügel, drei Meinungen.');
    expect(onContinue).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Weiter zur Einladung' }));
    expect(onContinue).toHaveBeenCalled();
  });

  it('holds each party’s evening in its own house, with its own years before (walk as CDU/CSU and Greens, December 23, 2026)', () => {
    vi.stubGlobal('fetch', vi.fn(() => respond({ available: false })));
    const { unmount } = render(<ElectionNight night={openingNight(undefined, 'CDU')} kicker="Wahlabend" continueLabel="Weiter" onContinue={vi.fn()} note="Amtlich." opening />);
    expect(screen.getByText('Konrad-Adenauer-Haus, Berlin')).toBeInTheDocument();
    expect(screen.getByText(/^Drei Jahre Opposition, und seit Monaten sehen die Umfragen die Union vorn\. Gleich zeigen ARD und ZDF die ersten Zahlen/)).toBeInTheDocument();
    expect(screen.queryByText(/Willy-Brandt-Haus/)).toBeNull();
    unmount();
    render(<ElectionNight night={openingNight(undefined, 'GRUNE')} kicker="Wahlabend" continueLabel="Weiter" onContinue={vi.fn()} note="Amtlich." opening />);
    expect(screen.getByText('Wahlparty der Grünen, Berlin')).toBeInTheDocument();
    expect(screen.getByText(/^Drei Jahre Ampel stehen zur Wahl\. Gleich zeigen ARD und ZDF/)).toBeInTheDocument();
  });

  it('closes a term in three scenes and can skip to the end', () => {
    vi.stubGlobal('fetch', vi.fn(() => respond({ available: false })));
    const night = electionNight({ title: 'Bundestagswahl 2029', date: 'September 2029', shares: { CDU: 30, SPD: 24, GRUNE: 14, AFD: 18, LINKE: 8, FDP: 4 }, previous: { CDU: 28.6, SPD: 16.4, GRUNE: 11.6, AFD: 20.8, LINKE: 8.8, FDP: 4.3 }, previousYear: 2025, names: { CDU: 'CDU/CSU', SPD: 'SPD', GRUNE: 'Grüne', AFD: 'AfD', LINKE: 'Die Linke', FDP: 'FDP' }, player: 'SPD', compatible: compatibleBy({}) });
    const onContinue = vi.fn();
    render(<ElectionNight night={night} kicker="Wahlabend · Ende der Legislatur" continueLabel="Zur Bilanz der Legislatur" onContinue={onContinue} note="Spielumfragen." />);
    fireEvent.click(screen.getByRole('button', { name: 'Zu den Zahlen' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('24,0 Prozent.');
    fireEvent.click(screen.getByRole('button', { name: 'Überspringen' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Mit dir – oder ohne dich.');
    expect(screen.queryByRole('button', { name: 'Das Land zeigen' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Zur Bilanz der Legislatur' }));
    expect(onContinue).toHaveBeenCalled();
  });
});
