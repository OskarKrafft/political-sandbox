import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
// Registers jest-dom matchers and their TypeScript types for Vitest.
import '@testing-library/jest-dom/vitest';

afterEach(() => {
    cleanup();
});

vi.mock('next/navigation', () => ({
    useRouter: () => ({
        push: vi.fn(),
        replace: vi.fn(),
        prefetch: vi.fn(),
        back: vi.fn(),
        forward: vi.fn(),
        refresh: vi.fn(),
    }),
    usePathname: () => '/en',
    useSearchParams: () => new URLSearchParams(),
    useParams: () => ({ locale: 'en' }),
}));

// jsdom does not lay out pages; the game screen scrolls to its top on mount.
if (typeof window !== 'undefined') window.scrollTo = (() => {}) as typeof window.scrollTo;
