"use client";

import { useEffect, type RefObject } from 'react';

/**
 * A full-screen event over the game (the party conference, the TV interview):
 * the page behind it neither scrolls nor takes taps or focus, and Escape
 * leaves. The page is marked `inert`, so screen readers and the keyboard stay
 * in the event too. Persona run, December 22: the tabs behind the conference
 * were still reachable, and a tap on one "ran into nothing".
 *
 * Call it in the component that renders the event's dialog element, so the
 * ref is set when the effect runs.
 */
export function useEventScreen(dialog: RefObject<HTMLElement | null>, onClose: () => void) {
  useEffect(() => {
    const own = dialog.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Only what this event quiets is woken again: something already inert stays so.
    const quieted = own ? [...document.body.children].filter(element => element !== own && !element.contains(own) && !element.hasAttribute('inert')) : [];
    quieted.forEach(element => element.setAttribute('inert', ''));
    return () => {
      document.body.style.overflow = overflow;
      quieted.forEach(element => element.removeAttribute('inert'));
    };
  }, [dialog]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
}
