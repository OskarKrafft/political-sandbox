
import { screen, fireEvent } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import Home from './page';
import { useGameStore } from '@/lib/store/gameStore';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock Zustand
vi.mock('@/lib/store/gameStore', () => ({
    useGameStore: vi.fn(),
}));

describe('Landing Page UI', () => {
    const mockStartGame = vi.fn();
    const mockResetGame = vi.fn();
    const mockSetCoalition = vi.fn();
    const mockAdvanceRound = vi.fn();

    const mockState = {
        gameStarted: false,
        round: { number: 1, month: 2, year: 2025 },
        resources: { actions: 3, budget: 50 },
        coalition: null,
        election: { results: {} }
    };

    beforeEach(() => {
        (useGameStore as any).mockReturnValue({
            state: mockState,
            startGame: mockStartGame,
            resetGame: mockResetGame,
            setCoalition: mockSetCoalition,
            advanceRound: mockAdvanceRound
        });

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
