"use client";

import { useCallback, useSyncExternalStore } from 'react';
import { THEME_KEY } from './theme-script';

/**
 * Light ("Plenum") and dark ("Lagezentrum bei Nacht") themes (owner, October
 * 14: "dark mode and regular mode both"). The player's choice is kept in the
 * browser; "system" follows the operating system. The attribute `data-theme`
 * on <html> is set by a tiny script before the first paint (THEME_SCRIPT), so
 * the page never flashes the wrong theme; this hook keeps it in step.
 */

export type ThemeChoice = 'light' | 'dark' | 'system';
export type Theme = 'light' | 'dark';

export { THEME_KEY } from './theme-script';

const listeners = new Set<() => void>();
const notify = () => listeners.forEach(listener => listener());

function readChoice(): ThemeChoice {
  try {
    const value = window.localStorage.getItem(THEME_KEY);
    // Nothing stored: the calm dark base of palette v5 (December 15, 2026). "system" is an explicit choice.
    return value === 'light' || value === 'dark' || value === 'system' ? value : 'dark';
  } catch {
    return 'dark';
  }
}

const systemDark = (): boolean => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;

export const resolveTheme = (choice: ThemeChoice, prefersDark: boolean): Theme => (choice === 'system' ? (prefersDark ? 'dark' : 'light') : choice);

function apply(choice: ThemeChoice): void {
  document.documentElement.setAttribute('data-theme', resolveTheme(choice, systemDark()));
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const media = window.matchMedia?.('(prefers-color-scheme: dark)');
  const onSystem = () => { if (readChoice() === 'system') { apply('system'); notify(); } };
  const onStorage = (event: StorageEvent) => { if (event.key === THEME_KEY) { apply(readChoice()); notify(); } };
  media?.addEventListener?.('change', onSystem);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    media?.removeEventListener?.('change', onSystem);
    window.removeEventListener('storage', onStorage);
  };
}

/** The player's choice, the theme in effect, and a setter. */
export function useTheme(): { choice: ThemeChoice; theme: Theme; setChoice: (choice: ThemeChoice) => void } {
  const choice = useSyncExternalStore(subscribe, readChoice, () => 'dark' as ThemeChoice);
  const prefersDark = useSyncExternalStore(subscribe, systemDark, () => false);
  const setChoice = useCallback((next: ThemeChoice) => {
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      // Storage may be blocked; the theme still changes for this page.
    }
    apply(next);
    notify();
  }, []);
  return { choice, theme: resolveTheme(choice, prefersDark), setChoice };
}
