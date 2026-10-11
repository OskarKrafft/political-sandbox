
import { screen, fireEvent, within } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { GameDashboard } from './GameDashboard';
import { useGameStore } from '@/lib/store/gameStore';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Mock } from 'vitest';
import type { ReactNode } from 'react';
import type { GameState } from '@/lib/types/game-state';
import { createInitialState } from '@/lib/game-engine/GameState';
import { ACTION_DECKS } from '@/lib/game-data/action-cards';
import { governmentState } from '@/lib/game-engine/test-helpers';
import { GameLoop } from '@/lib/game-engine/GameLoop';

// Mock Zustand
vi.mock('@/lib/store/gameStore', () => ({
    useGameStore: vi.fn(),
}));

// Mock Recharts (usually problematic in JSDOM)
vi.mock('recharts', async (importOriginal) => {
    const Actual = await importOriginal<typeof import('recharts')>();
    return {
        ...Actual,
        ResponsiveContainer: ({ children }: { children: ReactNode }) => <div className="recharts-responsive-container">{children}</div>,
    };
});

describe('GameDashboard Integration', () => {
    const mockState: GameState = {
        ...createInitialState(),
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
        coalition: {
            isActive: true,
            partners: ['SPD', 'CDU'],
            leadingParty: 'CDU',
            playerRole: 'vice-chancellor',
            ministryAllocation: {},
            stability: 65,
        },
        events: [],
        hand: [ACTION_DECKS.party[0]],
    };
    const playAction = vi.fn();
    const drawCard = vi.fn();
    const mockUseGameStore = useGameStore as unknown as Mock;

    beforeEach(() => {
        playAction.mockReset();
        drawCard.mockReset();
        mockUseGameStore.mockReturnValue({
            state: mockState,
            resetGame: vi.fn(),
            drawCard,
            resolveDilemma: vi.fn(),
            playAction,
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
        const metrics = within(screen.getByRole('complementary'));
        // Public Approval (Zustimmung): 61
        expect(metrics.getByText('61')).toBeDefined();
        expect(metrics.getByText('Zustimmung', { exact: true })).toBeDefined();

        // Member Approval (Mitglieder): 77
        expect(metrics.getByText('77')).toBeDefined();
        expect(metrics.getByText('Mitglieder', { exact: true })).toBeDefined();

        // Coalition Stability (Stabilität): 65
        expect(metrics.getByText('65')).toBeDefined();
        expect(metrics.getByText('Stabilität', { exact: true })).toBeDefined();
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

    it('shows the world: adviser forecasts on cards, the situation and why things changed', () => {
        const loop = new GameLoop();
        const state = { ...loop.advanceRound(loop.advanceRound(governmentState(2))), hand: [ACTION_DECKS.party[0]] };
        const setAssumption = vi.fn();
        mockUseGameStore.mockReturnValue({ state, resetGame: vi.fn(), drawCard, resolveDilemma: vi.fn(), playAction, advanceRound: vi.fn(), setAssumption });
        renderWithI18n(<GameDashboard />);
        const card = screen.getByRole('button', { name: /Grundsatzrede auf dem Parteitag/i });
        expect(within(card).getByText(/Beraterprognose/)).toBeDefined();
        expect(screen.getByRole('region', { name: 'Lagebild' })).toBeDefined();
        const why = screen.getByRole('region', { name: 'Warum hat sich das verändert?' });
        expect(within(why).getByText(/Runde 4/)).toBeDefined();
        fireEvent.click(within(why).getByRole('tab', { name: 'Stabilität' }));
        expect(within(why).getByRole('tab', { name: 'Stabilität' }).getAttribute('aria-selected')).toBe('true');
        fireEvent.change(screen.getByLabelText('Bremst strengere Mietregulierung den Wohnungsneubau?'), { target: { value: 'strong' } });
        expect(setAssumption).toHaveBeenCalledWith('rent_control_supply', 'strong');
    });

    it('opens the bill workshop and hands a draft to the engine', () => {
        const introduceBill = vi.fn();
        const state = governmentState(4);
        mockUseGameStore.mockReturnValue({ state, resetGame: vi.fn(), drawCard, resolveDilemma: vi.fn(), playAction, introduceBill, advanceRound: vi.fn(), setAssumption: vi.fn() });
        renderWithI18n(<GameDashboard />);
        fireEvent.click(within(screen.getByRole('region', { name: 'Gesetzeswerkstatt' })).getByRole('button', { name: 'Gesetzentwurf schreiben' }));
        const workshop = screen.getByRole('dialog', { name: 'Gesetzeswerkstatt' });
        fireEvent.change(within(workshop).getByLabelText('Regel hinzufügen'), { target: { value: 'rail_investment' } });
        fireEvent.click(within(workshop).getByRole('button', { name: 'Hinzufügen' }));
        fireEvent.change(within(workshop).getByLabelText('Schieneninvestitionen: Zusätzliche Mittel'), { target: { value: '3' } });
        fireEvent.click(within(workshop).getByRole('button', { name: 'Gesetzentwurf einbringen' }));
        expect(introduceBill).toHaveBeenCalledWith({ title: '', changes: [{ institution: 'rail_investment', parameter: 'bnPerYear', value: 3 }] });
    });

    it('renders hand cards', () => {
        renderWithI18n(<GameDashboard />);
        expect(screen.getByText(/Grundsatzrede auf dem Parteitag/i)).toBeDefined();
    });

    it('plays a card when clicked', () => {
        renderWithI18n(<GameDashboard />);
        fireEvent.click(screen.getByRole('button', { name: /Grundsatzrede auf dem Parteitag/i }));

        expect(playAction).toHaveBeenCalledWith(ACTION_DECKS.party[0]);
    });

    it('asks the engine to draw from the selected deck', () => {
        mockUseGameStore.mockReturnValue({
            state: {
                ...mockState,
                hand: [],
                discardedActionIds: [ACTION_DECKS.media[0].id],
            },
            resetGame: vi.fn(),
            drawCard,
            resolveDilemma: vi.fn(),
            playAction,
            advanceRound: vi.fn(),
        });
        renderWithI18n(<GameDashboard />);

        fireEvent.click(screen.getByRole('button', { name: /Media & Public/i }));

        expect(drawCard).toHaveBeenCalledWith('media');
    });

    describe('GameDashboard Action Cards', () => {
        it('renders main dashboard sections', () => {
            const { getAllByText } = renderWithI18n(<GameDashboard />);
            // mockState has coalition active, so "Die ersten 100 Tage" is rendered.
            expect(getAllByText(/Die ersten 100 Tage/i).length).toBeGreaterThan(0);
        });
    });
});
