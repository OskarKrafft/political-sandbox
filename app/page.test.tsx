
import { render, screen, fireEvent } from '@testing-library/react';
import Home from './page';
import { useGameStore } from '@/lib/store/gameStore';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock Zustand
vi.mock('@/lib/store/gameStore', () => ({
    useGameStore: vi.fn(),
}));

describe('Debug UI', () => {
    const mockAdvanceRound = vi.fn();
    const mockResetGame = vi.fn();
    const mockState = {
        round: { number: 1, month: 2, year: 2025 },
        resources: { actions: 3, budget: 50 }
    };

    beforeEach(() => {
        (useGameStore as any).mockReturnValue({
            state: mockState,
            advanceRound: mockAdvanceRound,
            resetGame: mockResetGame
        });
    });

    it('renders debug controls', () => {
        render(<Home />);
        expect(screen.getByText('Political Sandbox v1.0 (Engine Debug)')).toBeDefined();
        expect(screen.getByText('Advance Round (+1 Month)')).toBeDefined();
    });

    it('calls advanceRound when button clicked', () => {
        render(<Home />);
        fireEvent.click(screen.getByText('Advance Round (+1 Month)'));
        expect(mockAdvanceRound).toHaveBeenCalled();
    });
});
