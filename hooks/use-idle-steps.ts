import { useEffect, useState } from 'react';

/** Milliseconds of work per slice: a phone keeps drawing frames and taking taps while a search runs. */
const SLICE_MS = 12;

/**
 * Runs a search written as a generator (one step per board) in small slices of
 * idle time and returns its result once it is done (December 23, 2026: the
 * builder's search for a package that carries takes some hundred boards, a
 * second on a phone). `make` starts the search: memoize it, a new one starts
 * the search again and drops the old one's result. Null: nothing to search.
 */
export function useIdleSteps<T>(make: (() => Generator<void, T, void>) | null): { done: boolean; value: T | undefined } {
  const [result, setResult] = useState<{ make: () => Generator<void, T, void>; value: T } | null>(null);
  useEffect(() => {
    if (!make) return;
    const steps = make();
    let timer: ReturnType<typeof setTimeout>;
    const slice = () => {
      const until = performance.now() + SLICE_MS;
      while (performance.now() < until) {
        const next = steps.next();
        if (next.done) {
          setResult({ make, value: next.value });
          return;
        }
      }
      timer = setTimeout(slice, 0);
    };
    timer = setTimeout(slice, 0);
    return () => clearTimeout(timer);
  }, [make]);
  const done = !!make && result?.make === make;
  return { done, value: done ? result!.value : undefined };
}

/**
 * Runs a task once the browser has a quiet moment after the screen appeared
 * (Safari has no requestIdleCallback: a short timeout stands in). For work
 * that only makes a later tap faster; `task` must keep its identity.
 */
export function useIdleTask(task: () => void): void {
  useEffect(() => {
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(task, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(task, 1200);
    return () => clearTimeout(timer);
  }, [task]);
}
