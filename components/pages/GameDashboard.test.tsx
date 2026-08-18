
import { screen, fireEvent } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { GameDashboard } from './GameDashboard';
import { useGameStore } from '@/lib/store/gameStore';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock Zustand
vi.mock('@/lib/store/gameStore', () => ({
    useGameStore: vi.fn(),
}));

// Mock Recharts (usually problematic in JSDOM)
vi.mock('recharts', async (importOriginal) => {
    const Actual = await importOriginal() as any;
    return {
        ...Actual,
        ResponsiveContainer: ({ children }: any) => <div className="recharts-responsive-container">{children}</div>,
    };
});

describe('GameDashboard Integration', () => {
    const mockState = {
        gameStarted: true,
        round: { number: 4, month: 5, year: 2025 },
        actionPlayed: false,
        publicApproval: 61,
        polls: {
            SPD: 15.2,
            CDU: 28.5,
            GRUNE: 13.8,
            AFD: 20.1,
            FDP: 5.2,
            LINKE: 4.1,
            BSW: 3.0,
            SSW: 0.2,
        },
        pollHistory: [],
        mediaNarratives: [],
        factionApproval: {
            jusos: 60,
            seeheimer: 65,
            parlamentarische_linke: 55,
        },
        memberApproval: 77,
        partyRelationships: {},
        partyStates: {},
        election: { totalSeats: 630, majorityThreshold: 316, results: {} },
        coalition: {
            isActive: true,
            partners: ['SPD', 'CDU'],
            leadingParty: 'CDU',
            playerRole: 'vice-chancellor',
            ministryAllocation: {},
            stability: 65,
        },
        cabinet: [],
        agreement: null,
        budget: { totalBudget: 476, schuldenbremseActive: true, sondervermoegen: 100 },
        negotiation: null,
        events: [],
        hand: [
            {
                id: 'card-1',
                name: 'Propose Coalition Agreement',
                description: 'Negotiate types.',
                category: 'coalition',
                effects: ['Test effect']
            }
        ],
        campaignPromises: [],
    };

    beforeEach(() => {
        (useGameStore as any).mockReturnValue({
            state: mockState,
            resetGame: vi.fn(),
            setHand: vi.fn(),
            advanceRound: vi.fn(),
        });
    });

    it('renders current round and date from state', () => {
        renderWithI18n(<GameDashboard />);
        // Check for year
        expect(screen.getAllByText(/2025/).length).toBeGreaterThan(0);
        // Round 4
        expect(screen.getAllByText('4').length).toBeGreaterThan(0);
    });

    it('renders metrics from state', () => {
        renderWithI18n(<GameDashboard />);
        // Public Approval (Zustimmung): 61
        expect(screen.getByText('61')).toBeDefined();
        expect(screen.getByText(/Zustimmung/i)).toBeDefined();

        // Member Approval (Mitglieder): 77
        expect(screen.getByText('77')).toBeDefined();
        expect(screen.getByText(/Mitglieder/i)).toBeDefined();

        // Coalition Stability (Stabilität): 65
        expect(screen.getByText('65')).toBeDefined();
        expect(screen.getByText(/Stabilität/i)).toBeDefined();
    });

    it('displays correct phase based on coalition state', () => {
        renderWithI18n(<GameDashboard />);
        // mockState has coalition active -> "governance" phase
        expect(screen.getByText(/governance/i)).toBeDefined();
    });

    it('opens polls modal when clicked', () => {
        renderWithI18n(<GameDashboard />);
        const detailsButtons = screen.getAllByText(/Details/i);
        fireEvent.click(detailsButtons[0]);

        // Modal title
        expect(screen.getByText(/Polling Trends/i)).toBeDefined();
    });

    it('renders hand cards', () => {
        renderWithI18n(<GameDashboard />);
        expect(screen.getByText(/Propose Coalition Agreement/i)).toBeDefined();
    });

    it('plays a card when clicked', () => {
        renderWithI18n(<GameDashboard />);
        const cardTitle = /Propose Coalition Agreement/i;
        expect(screen.getByText(cardTitle)).toBeDefined();

        const playButtons = screen.getAllByText(/Play/i);
        if (playButtons.length > 0) {
            fireEvent.click(playButtons[0]);
        }
    });

    describe('GameDashboard Action Cards', () => {
        it('renders main dashboard sections', () => {
            const { getAllByText } = renderWithI18n(<GameDashboard />);
            // mockState has coalition active, so "Die ersten 100 Tage" is rendered.
            expect(getAllByText(/Die ersten 100 Tage/i).length).toBeGreaterThan(0);
        });
    });
});
