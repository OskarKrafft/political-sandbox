
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Home from './page';

// Mock fetch globally
// We use a spy on global.fetch so we can clear/mock implementations
const fetchSpy = vi.spyOn(global, 'fetch');

describe('Home Page', () => {
    beforeEach(() => {
        fetchSpy.mockClear();
    });

    afterEach(() => {
        // cleanup is automated by vitest.setup.ts
    });

    it('should render title and input', () => {
        render(<Home />);

        expect(screen.getByText('Progressive Politics Sandbox')).toBeInTheDocument();
        expect(screen.getByPlaceholderText(/paste your press release/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /run simulation/i })).toBeInTheDocument();
    });

    it('should disable button when input is empty', () => {
        render(<Home />);

        const button = screen.getByRole('button', { name: /run simulation/i });
        expect(button).toBeDisabled();
    });

    it('should enable button when input has text', () => {
        render(<Home />);

        const textarea = screen.getByPlaceholderText(/paste your press release/i);
        const button = screen.getByRole('button', { name: /run simulation/i });

        fireEvent.change(textarea, { target: { value: 'Test press release' } });

        expect(button).not.toBeDisabled();
    });

    it('should show loading state during simulation', async () => {
        // Mock fetch to delay
        fetchSpy.mockImplementationOnce(() =>
            new Promise(resolve => setTimeout(() => resolve({
                ok: true,
                json: async () => ({})
            } as Response), 100))
        );

        render(<Home />);

        const textarea = screen.getByPlaceholderText(/paste your press release/i);
        const button = screen.getByRole('button', { name: /run simulation/i });

        fireEvent.change(textarea, { target: { value: 'Test' } });
        fireEvent.click(button);

        await waitFor(() => {
            expect(screen.getByText(/simulating media echo/i)).toBeInTheDocument();
        });
    });

    it('should display results after successful simulation', async () => {
        const mockResult = {
            bild: '# BILD Article',
            taz: '# TAZ Article',
            faz: '# FAZ Article',
            analyst: {
                summary: 'Test summary',
                strengths: 'Test strengths',
                weaknesses: 'Test weaknesses',
                recommendation: 'Test recommendation'
            },
            gameState: {
                publicSentiment: 5,
                partyCohesion: 3,
                budgetImpact: 100
            }
        };

        fetchSpy.mockResolvedValueOnce({
            ok: true,
            json: async () => mockResult
        } as Response);

        render(<Home />);

        const textarea = screen.getByPlaceholderText(/paste your press release/i);
        const button = screen.getByRole('button', { name: /run simulation/i });

        fireEvent.change(textarea, { target: { value: 'Test' } });
        fireEvent.click(button);

        await waitFor(() => {
            // Check Badge existence
            expect(screen.getByText('BILD')).toBeInTheDocument();
            expect(screen.getByText('TAZ')).toBeInTheDocument();
            expect(screen.getByText('FAZ')).toBeInTheDocument();

            // Check Game State
            expect(screen.getByText('+5')).toBeInTheDocument(); // Public sentiment
            expect(screen.getByText('+3')).toBeInTheDocument(); // Cohesion

            // Check Analyst
            expect(screen.getByText('Test summary')).toBeInTheDocument();
        });
    });

    it('should handle API errors', async () => {
        // Mock window.alert is needed because component uses it
        const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => { });

        fetchSpy.mockResolvedValueOnce({
            ok: false,
            json: async () => ({ error: 'API Error' })
        } as Response);

        render(<Home />);

        const textarea = screen.getByPlaceholderText(/paste your press release/i);
        const button = screen.getByRole('button', { name: /run simulation/i });

        fireEvent.change(textarea, { target: { value: 'Test' } });
        fireEvent.click(button);

        await waitFor(() => {
            expect(alertSpy).toHaveBeenCalledWith('API Error');
        });
    });

    it('should allow model selection', () => {
        render(<Home />);
        const select = screen.getByRole('combobox');
        fireEvent.change(select, { target: { value: 'gpt-4o' } });
        expect((select as HTMLSelectElement).value).toBe('gpt-4o');
    });

    it('should display negative values correctly', async () => {
        const mockResult = {
            bild: 'BILD', taz: 'TAZ', faz: 'FAZ',
            analyst: { summary: 'Sum', strengths: 'S', weaknesses: 'W', recommendation: 'R' },
            gameState: { publicSentiment: -5, partyCohesion: -2, budgetImpact: -10 }
        };
        fetchSpy.mockResolvedValueOnce({
            ok: true,
            json: async () => mockResult
        } as Response);

        render(<Home />);
        const textarea = screen.getByPlaceholderText(/paste your press release/i);
        const button = screen.getByRole('button', { name: /run simulation/i });

        fireEvent.change(textarea, { target: { value: 'Test' } });
        fireEvent.click(button);

        await waitFor(() => {
            expect(screen.getByText('-5')).toBeInTheDocument();
            expect(screen.queryByText('+')).not.toBeInTheDocument(); // Basic check
        });
    });
});
