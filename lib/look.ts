"use client";

import { useSyncExternalStore } from 'react';

/**
 * Prototype (playtest note #88, December 22, 2026): three directions for a look of the game's own, on the real screens.
 * `?look=plenum|plakat|akte` sets one (kept per browser), `?look=heute` goes back. Nothing here is the game's design
 * until the owner has picked one; then the chosen look replaces the tokens and this switch goes away.
 */
export const LOOKS = ['heute', 'plenum', 'plakat', 'akte'] as const;
export type Look = (typeof LOOKS)[number];
export const LOOK_NAMES: Record<Look, string> = { heute: 'Heute', plenum: 'Plenarsaal', plakat: 'Wahlplakat', akte: 'Umlaufmappe' };

const EVENT = 'mehrheiten-look';
const read = (): Look => (document.documentElement.dataset.look as Look | undefined) ?? 'heute';
const subscribe = (onChange: () => void) => { window.addEventListener(EVENT, onChange); return () => window.removeEventListener(EVENT, onChange); };

export function useLook(): Look { return useSyncExternalStore(subscribe, read, () => 'heute' as Look); }

export function setLook(look: Look) {
  if (look === 'heute') delete document.documentElement.dataset.look; else document.documentElement.dataset.look = look;
  try { localStorage.setItem(EVENT, look); } catch { /* private window: the look lasts for this page */ }
  window.dispatchEvent(new Event(EVENT));
}
