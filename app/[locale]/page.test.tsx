
import { screen, fireEvent } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import Home from './page';
import { useGameStore } from '@/lib/store/gameStore';
import type { GameStore } from '@/lib/store/gameStore';
import { createInitialState } from '@/lib/game-engine/GameState';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock Zustand
vi.mock('@/lib/store/gameStore', () => ({
    useGameStore: vi.fn(),
}));

describe('Landing Page UI', () => {
    const mockStartGame = vi.fn();
    const mockResetGame = vi.fn();
    const mockFormGovernment = vi.fn();
    const mockAdvanceRound = vi.fn();

    const mockState = {
        ...createInitialState(),
        gameStarted: false,
    };

    beforeEach(() => {
        const store: GameStore = {
            state: mockState,
            startGame: mockStartGame,
            resetGame: mockResetGame,
            formGovernment: mockFormGovernment,
            advanceRound: mockAdvanceRound,
            setHand: vi.fn(),
            drawCard: vi.fn(),
            resolveDilemma: vi.fn(),
            playAction: vi.fn(),
            introduceBill: vi.fn(),
            devSkipToDashboard: vi.fn(),
            setAssumption: vi.fn(),
            setModelValue: vi.fn(),
            setGoals: vi.fn(),
        };
        vi.mocked(useGameStore).mockReturnValue(store);

        // Mock scrollIntoView since jsdom doesn't support it
        window.HTMLElement.prototype.scrollIntoView = vi.fn();
    });

    it('renders landing page title', () => {
        renderWithI18n(<Home />);
        // Title is split into multiple spans
        expect(screen.getByText('PROGRESSIVE')).toBeDefined();
        expect(screen.getByText('POLITICS')).toBeDefined();
        expect(screen.getByText('SANDBOX')).toBeDefined();
    });

    it('renders start game button', () => {
        renderWithI18n(<Home />);
        expect(screen.getByRole('button', { name: /START SIMULATION/i })).toBeDefined();
    });

    it('calls startGame when start button clicked', () => {
        renderWithI18n(<Home />);
        const startButton = screen.getByRole('button', { name: /START SIMULATION/i });
        fireEvent.click(startButton);
        expect(mockStartGame).toHaveBeenCalled();
    });
});
