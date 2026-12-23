"use client";

import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '@/lib/motion';

/**
 * Cards beside each other to swipe (`data-card` names each): the chosen one comes to the middle, and a swipe chooses the
 * one that comes to rest there. A wide screen shows them side by side and only a tap chooses.
 */
export function useHand<T extends HTMLElement>(selected: string | null, onSelect: (key: string) => void) {
  const row = useRef<T>(null);
  const settle = useRef(0);
  useEffect(() => {
    const box = row.current;
    const card = selected && [...(box?.querySelectorAll<HTMLElement>('[data-card]') ?? [])].find(entry => entry.dataset.card === selected);
    if (!box || !card || typeof box.scrollTo !== 'function') return;
    box.scrollTo({ left: card.offsetLeft - box.offsetLeft - (box.clientWidth - card.offsetWidth) / 2, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [selected]);
  useEffect(() => () => window.clearTimeout(settle.current), []);
  const onScroll = () => {
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      const box = row.current;
      if (!box || box.clientWidth >= 640) return;
      const middle = box.scrollLeft + box.clientWidth / 2;
      const nearest = [...box.querySelectorAll<HTMLElement>('[data-card]')]
        .map(card => ({ key: card.dataset.card!, away: Math.abs(card.offsetLeft - box.offsetLeft + card.offsetWidth / 2 - middle) }))
        .sort((a, b) => a.away - b.away)[0];
      if (nearest && nearest.key !== selected) onSelect(nearest.key);
    }, 140);
  };
  return { row, onScroll };
}
