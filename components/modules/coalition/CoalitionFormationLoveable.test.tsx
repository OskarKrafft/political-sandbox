import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { CoalitionFormationLoveable } from './CoalitionFormationLoveable';
import type { ElectionResult } from '@/lib/types/static-data';
import { ELECTION_2025 } from '@/lib/game-data/election-2025';

const mockElection: ElectionResult = {
    totalSeats: 630,
    majorityThreshold: 316,
    results: {
        'CDU/CSU': { seats: 208, percentage: 28.5 },
        'SPD': { seats: 120, percentage: 15.2 },
        'GRUNE': { seats: 85, percentage: 11.6 },
        'AFD': { seats: 152, percentage: 20.1 },
        'FDP': { seats: 0, percentage: 3.5 },
        'LINKE': { seats: 65, percentage: 8.8 },
        'BSW': { seats: 0, percentage: 4.9 },
        'SSW': { seats: 1, percentage: 0.2 }
    }
};

describe('CoalitionFormationLoveable Smoke Tests', () => {
    beforeEach(() => {
        window.sessionStorage.clear();
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('renders without crashing', () => {
        const { container } = renderWithI18n(
            <CoalitionFormationLoveable
                election={mockElection}
                onCoalitionFormed={() => { }}
            />
        );
        expect(container).toBeTruthy();
    });

    it('opens with election night: the official result, the changes since 2021 and the majorities', () => {
        renderWithI18n(<CoalitionFormationLoveable election={ELECTION_2025} onCoalitionFormed={() => { }} />);
        act(() => { vi.advanceTimersByTime(200); });
        // Election night in scenes: the countdown, the result, the seats, the Länder, the call.
        expect(screen.getByRole('heading', { level: 1, name: 'Noch zehn Sekunden.' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Zu den Zahlen' }));
        expect(screen.getByRole('heading', { level: 1, name: '16,4 Prozent.' })).toBeInTheDocument();
        expect(screen.getByRole('img', { name: /^Ergebnis: CDU\/CSU 28,6 % \(\+4,5\), 208 Sitze; AfD 20,8 % \(\+10,5\), 152 Sitze; SPD 16,4 % \(−9,3\), 120 Sitze/ })).toBeInTheDocument();
        const lines = screen.getByRole('list', { name: 'Die Lage am Wahlabend' });
        expect(lines).toHaveTextContent('BSW scheitert denkbar knapp an der Fünf-Prozent-Hürde: 4,97 %.');
        expect(lines).toHaveTextContent('Mehrheit zu zweit: CDU/CSU + SPD (328).');
        fireEvent.click(screen.getByRole('button', { name: 'Sitze zeigen' }));
        expect(screen.getByRole('region', { name: 'Rechnerische Mehrheiten' })).toHaveTextContent('Union + SPD328Mehrheit');
        expect(screen.getByText(/führt an uns kein Weg vorbei/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Überspringen' }));
        fireEvent.click(screen.getByRole('button', { name: 'Rangehen' }));
        expect(screen.getByRole('heading', { level: 1, name: 'Er will schnell sondieren.' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Weiter zur Einladung' }));
        // The morning after: one scene, the Union's invitation, with the chamber to try other majorities.
        expect(screen.getByRole('heading', { level: 1, name: 'Die Union lädt ein' })).toBeInTheDocument();
        expect(screen.getByRole('list', { name: 'Regierungsbildung' })).toHaveTextContent('WahlabendEinladungMandatVerhandlungVertragTeam');
        const chamber = screen.getByRole('region', { name: 'Mehrheiten im Bundestag' });
        expect(within(chamber).getByText(/CDU\/CSU \+ AfD \(360\)/)).toBeInTheDocument();
        expect(screen.getByRole('region', { name: 'Was die CDU/CSU mitbringt' })).toHaveTextContent('Dein Verhandlungsgewicht37 %');
    });

    it('handles interactions without crashing', () => {
        const onFormed = vi.fn();
        const { container } = renderWithI18n(
            <CoalitionFormationLoveable
                election={mockElection}
                onCoalitionFormed={onFormed}
            />
        );

        act(() => {
            vi.advanceTimersByTime(200);
        });

        expect(container).toBeTruthy();
    });

    it('runs the quick negotiation through the delegation and shows the computed start', () => {
        const onFormed = vi.fn();
        renderWithI18n(<CoalitionFormationLoveable election={ELECTION_2025} onCoalitionFormed={onFormed} />);
        act(() => { vi.advanceTimersByTime(200); });
        fireEvent.click(screen.getByRole('button', { name: 'Zu den Zahlen' }));
        fireEvent.click(screen.getByRole('button', { name: 'Überspringen' }));
        fireEvent.click(screen.getByRole('button', { name: 'Rangehen' }));
        fireEvent.click(screen.getByRole('button', { name: 'Weiter zur Einladung' }));
        fireEvent.click(screen.getByRole('button', { name: 'Einladung annehmen' }));
        expect(screen.getByRole('region', { name: 'Verhandlungslage' })).toHaveTextContent('Verhandlungsgewicht der SPD: 37 %');
        fireEvent.click(screen.getByRole('button', { name: 'Verhandlungen starten' }));
        fireEvent.click(screen.getByRole('button', { name: /Simulation \(Schnell\)/ }));
        expect(screen.getByText(/Eröffnungsangebot der SPD-Delegation/)).toBeInTheDocument();
        act(() => { vi.advanceTimersByTime(6000); });
        expect(screen.getByRole('heading', { name: 'Koalitionsvertrag unterzeichnet' })).toBeInTheDocument();
        const start = screen.getByRole('region', { name: 'Startbedingungen' });
        expect(within(start).getByRole('group', { name: 'Mitgliedervotum' })).toHaveTextContent('% Ja');
        expect(screen.getByRole('list', { name: 'Verhandlungsverlauf' }).children.length).toBeGreaterThan(2);
    });

    it('keeps the way to the government across a reload (a phone that drops the page)', () => {
        const first = renderWithI18n(<CoalitionFormationLoveable election={ELECTION_2025} onCoalitionFormed={() => {}} />);
        act(() => { vi.advanceTimersByTime(200); });
        fireEvent.click(screen.getByRole('button', { name: 'Zu den Zahlen' }));
        fireEvent.click(screen.getByRole('button', { name: 'Überspringen' }));
        fireEvent.click(screen.getByRole('button', { name: 'Rangehen' }));
        fireEvent.click(screen.getByRole('button', { name: 'Weiter zur Einladung' }));
        fireEvent.click(screen.getByRole('button', { name: 'Einladung annehmen' }));
        expect(screen.getByRole('region', { name: 'Verhandlungslage' })).toBeInTheDocument();
        first.unmount();

        // The reload: a fresh component opens at the mandate, not on election night.
        renderWithI18n(<CoalitionFormationLoveable election={ELECTION_2025} onCoalitionFormed={() => {}} />);
        act(() => { vi.advanceTimersByTime(200); });
        expect(screen.getByRole('region', { name: 'Verhandlungslage' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Zu den Zahlen' })).not.toBeInTheDocument();
    });
});
