
import { screen, fireEvent, within } from '@testing-library/react';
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

// The autosave subscribes to the real store, which this test replaces.
vi.mock('@/lib/saves/session', async importOriginal => ({
    ...(await importOriginal<typeof import('@/lib/saves/session')>()),
    useAutosave: vi.fn(),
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
            ensureGameId: vi.fn(),
            loadState: vi.fn(),
            resetGame: mockResetGame,
            formGovernment: mockFormGovernment,
            advanceRound: mockAdvanceRound,
            tableWedge: vi.fn(),
            setHand: vi.fn(),
            drawCard: vi.fn(),
            resolveDilemma: vi.fn(),
            playAction: vi.fn(),
            introduceBill: vi.fn(),
            recordIntent: vi.fn(),
            recordJudgements: vi.fn(),
            growWorld: vi.fn(),
            recordPersons: vi.fn(),
            devSkipToDashboard: vi.fn(),
            setAssumption: vi.fn(),
            setModelValue: vi.fn(),
            assignTask: vi.fn(),
            appoint: vi.fn(),
            backContest: vi.fn(), setLine: vi.fn(),
            amendBill: vi.fn(),
            setGoals: vi.fn(),
            adoptState: vi.fn(),
            formOpposition: vi.fn(), formGovernmentAfterElection: vi.fn(), endGame: vi.fn(), resign: vi.fn(),
        };
        vi.mocked(useGameStore).mockReturnValue(store);

        // Mock scrollIntoView since jsdom doesn't support it
        window.HTMLElement.prototype.scrollIntoView = vi.fn();
    });

    it('opens with the player\'s idea and the doors: the full term, the dailies (concept art board 1)', async () => {
        renderWithI18n(<Home />);
        // The idea is the main entrance (owner, December 3, 2026).
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Every idea needs a majority.');
        // Before the first game the full term is a door of its own, and the header reaches it from anywhere.
        expect(await screen.findByRole('link', { name: /Choose a party/ })).toHaveAttribute('href', '#partei');
        expect(screen.getByRole('link', { name: 'Play a full term' })).toHaveAttribute('href', '#partei');
        expect(screen.getByRole('heading', { name: 'Lead a party to the next election' })).toBeDefined();
        // Nothing explains how to play: no "how a month plays" section (owner, December 16).
        expect(screen.queryByRole('heading', { name: 'How a month plays' })).toBeNull();
    });

    it('starts the game as the chosen party (Level 5): the situation and the start follow the choice', () => {
        renderWithI18n(<Home />);
        const choice = screen.getByRole('radiogroup', { name: 'Your party' });
        expect(within(choice).getByRole('radio', { name: /SPD/ })).toHaveAttribute('aria-checked', 'true');
        fireEvent.click(screen.getByRole('button', { name: 'Start as the SPD' }));
        expect(mockStartGame).toHaveBeenLastCalledWith('SPD');
        fireEvent.click(within(choice).getByRole('radio', { name: /Greens/ }));
        expect(screen.getByText(/no longer needed: drive a wedge into the coalition/)).toBeDefined();
        fireEvent.click(screen.getByRole('button', { name: 'Start as the Greens' }));
        expect(mockStartGame).toHaveBeenLastCalledWith('GRUNE');
    });

    it('lets a visitor put a coalition together and counts the seats against the majority of 316', () => {
        renderWithI18n(<Home />);
        const parties = screen.getByRole('group', { name: 'Parties in the 2025 Bundestag' });
        // Reduced motion is not set in jsdom: the chamber starts without a coalition.
        fireEvent.click(within(parties).getByRole('button', { name: /CDU\/CSU/ }));
        expect(screen.getByText('108 seats short of a majority.')).toBeDefined();
        fireEvent.click(within(parties).getByRole('button', { name: /^SPD/ }));
        expect(within(parties).getByRole('button', { name: /^SPD/ })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByText('328 seats – a majority on paper.')).toBeDefined();
        expect(screen.getByRole('img', { name: /Selected: SPD \+ CDU\/CSU with 328 seats/ })).toBeDefined();
        fireEvent.click(within(parties).getByRole('button', { name: /CDU\/CSU/ }));
        expect(screen.getByText('196 seats short of a majority.')).toBeDefined();
    });
});
