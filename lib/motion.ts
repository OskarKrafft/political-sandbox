"use client";

import { useEffect, useRef, useState } from 'react';

/**
 * Motion for the screens (October 28: the polish round). Motion is decoration,
 * never information: every helper here shows the end state at once when the
 * player's system asks for reduced motion, and nothing in the game waits for it.
 */

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * A number that counts to its new value (instantly with reduced motion), rounded to `digits`. With `start`
 * it counts from there when it first appears (a report counting from last month's value to this month's).
 */
export function useCountUp(target: number, duration = 520, digits = 0, start?: number): number {
  const [shown, setShown] = useState(start ?? target);
  const from = useRef(start ?? target);
  useEffect(() => {
    if (prefersReducedMotion() || from.current === target) {
      from.current = target;
      const frame = requestAnimationFrame(() => setShown(target));
      return () => cancelAnimationFrame(frame);
    }
    const begun = performance.now();
    const origin = from.current;
    const scale = 10 ** digits;
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - begun) / duration);
      const eased = 1 - (1 - progress) ** 3;
      const value = progress < 1 ? Math.round((origin + (target - origin) * eased) * scale) / scale : target;
      setShown(value);
      from.current = value;
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, digits]);
  return shown;
}

/**
 * Which way a value just moved, for a short highlight ('up', 'down'), cleared
 * after `ms`. Null on the first render and with reduced motion.
 */
export function useChangeFlash(value: number, ms = 1600): 'up' | 'down' | null {
  const [flash, setFlash] = useState<'up' | 'down' | null>(null);
  const previous = useRef(value);
  useEffect(() => {
    const before = previous.current;
    previous.current = value;
    if (before === value || prefersReducedMotion()) return;
    const start = requestAnimationFrame(() => setFlash(value > before ? 'up' : 'down'));
    const timer = setTimeout(() => setFlash(null), ms);
    return () => { cancelAnimationFrame(start); clearTimeout(timer); };
  }, [value, ms]);
  return flash;
}
