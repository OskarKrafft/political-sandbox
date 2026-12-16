import { afterEach, beforeEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
// Registers jest-dom matchers and their TypeScript types for Vitest.
import '@testing-library/jest-dom/vitest';
// IndexedDB for the library of saves (jsdom has none).
import 'fake-indexeddb/auto';

afterEach(() => {
    cleanup();
});

// A new player starts at the simple level (December 16); the component tests are written against the advanced level,
// which shows every factor. A test about the levels sets its own.
if (typeof window !== 'undefined') {
    const { useUiPreferences } = await import('@/lib/store/uiPreferences');
    beforeEach(() => { useUiPreferences.setState({ detailLevel: 'advanced' }); });
}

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
// jsdom has no ResizeObserver; Radix sliders and the team screen's lines measure with it.
if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
}

// React's development warnings that point at real bugs fail the test that triggers them (the browser shows them as errors
// in the dev overlay; production builds stay silent, so the end-to-end tests cannot catch them).
const REACT_BUGS = [/Encountered two children with the same key/, /Each child in a list should have a unique "key" prop/];
const consoleError = console.error.bind(console);
console.error = (...args: unknown[]) => {
    const message = args.map(String).join(' ');
    if (REACT_BUGS.some(pattern => pattern.test(message))) throw new Error(`React warning: ${message.slice(0, 300)}`);
    consoleError(...args);
};
