import { describe, it, expect, vi, afterEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithI18n } from '@/lib/test-utils';
import { PressReleaseModule } from './PressReleaseModule';

describe('PressReleaseModule Smoke Tests', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('renders without crashing', () => {
        const { container } = renderWithI18n(
            <PressReleaseModule onClose={() => { }} />
        );
        expect(container).toBeTruthy();
    });

    it('shows input textarea initially', () => {
        const { getByPlaceholderText } = renderWithI18n(
            <PressReleaseModule onClose={() => { }} />,
            { locale: 'en' }
        );
        // English placeholder mock/check
        // Note: The actual text depends on translations, but we check if element exists
        // Adjust regex to match what's in the actual component or translation file
        expect(getByPlaceholderText(/enter your press release/i)).toBeTruthy();
    });

    it('shows submit button', () => {
        const { getByText } = renderWithI18n(
            <PressReleaseModule onClose={() => { }} />
        );
        expect(getByText(/publish release/i)).toBeTruthy();
    });

    it('returns a validated simulation result to the game flow', async () => {
        const result = {
            bild: { headline: 'BILD', text: 'Reaktion', sentiment: 'neutral' as const },
            taz: { headline: 'TAZ', text: 'Reaktion', sentiment: 'positive' as const },
            faz: { headline: 'FAZ', text: 'Reaktion', sentiment: 'negative' as const },
            analyst: {
                summary: 'Solide Resonanz',
                strengths: 'Klar',
                weaknesses: 'Kurz',
                recommendation: 'Nachlegen',
            },
            impacts: {
                publicApproval: 2,
                factionImpacts: { jusos: 1 },
                pollImpacts: { SPD: 0.4 },
            },
        };
        const onComplete = vi.fn();
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
            ok: true,
            json: async () => result,
        }));

        renderWithI18n(<PressReleaseModule onClose={vi.fn()} onComplete={onComplete} />);
        fireEvent.change(screen.getByPlaceholderText(/enter your press release/i), {
            target: { value: 'Unsere Regierung investiert in Bildung.' },
        });
        fireEvent.click(screen.getByRole('button', { name: /publish release/i }));

        expect(await screen.findByText('Solide Resonanz')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: /close/i }));

        await waitFor(() => expect(onComplete).toHaveBeenCalledWith(result));
    });
});
