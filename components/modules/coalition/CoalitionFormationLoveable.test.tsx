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

    it('displays election results step', () => {
        const { getAllByText } = renderWithI18n(
            <CoalitionFormationLoveable
                election={mockElection}
                onCoalitionFormed={() => { }}
            />
        );

        // Advance timers to trigger isLoaded state
        act(() => {
            vi.advanceTimersByTime(200);
        });

        // Initial step shows "Das Wahlergebnis liegt vor."
        expect(getAllByText(/Wahlergebnis/i).length).toBeGreaterThan(0);
        // Shows the "Koalitionsoptionen prüfen" button
        expect(getAllByText(/Koalitionsoptionen/i).length).toBeGreaterThan(0);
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
        fireEvent.click(screen.getByRole('button', { name: 'Koalitionsoptionen prüfen' }));
        fireEvent.click(screen.getByRole('button', { name: /CDU \+ SPD/ }));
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
});
