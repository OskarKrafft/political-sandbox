import { describe, it, expect } from 'vitest';
import { renderWithI18n } from '@/lib/test-utils';
import { PressReleaseModule } from './PressReleaseModule';

describe('PressReleaseModule Smoke Tests', () => {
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
});
