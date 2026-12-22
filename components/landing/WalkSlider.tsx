"use client";

import { useCallback, useRef, useState, type RefObject } from 'react';
import { cn } from '@/lib/utils';
import type { Walk } from './VoteCrowd';

const STEPS = 1000;

/**
 * The members' way between their seats and the vote, for a screen with a `VoteCrowd` and a `WalkSlider`. `there` is
 * true once everyone stands on their side. The handle walks along without a render per frame.
 */
export function useWalk() {
  const [walk, setWalk] = useState<Walk>({ to: 0, byHand: false });
  const [there, setThere] = useState(false);
  const handle = useRef<HTMLInputElement>(null);
  const byHand = useRef(false);
  /** They walk by themselves, to the vote (1) or back to their seats (0). */
  const send = useCallback((to: number) => { byHand.current = false; setWalk({ to, byHand: false }); }, []);
  /** They follow the hand. */
  const push = useCallback((to: number) => { byHand.current = true; setWalk({ to, byHand: true }); }, []);
  /** They are there at once, the handle with them (a second tap while they walk: no one waits for the walk). */
  const arrive = useCallback((to: number) => { byHand.current = false; setWalk({ to, byHand: true }); }, []);
  const onProgress = useCallback((progress: number) => {
    setThere(progress === 1);
    // A handle under the finger is never pulled back by a frame that is on its way.
    if (handle.current && !byHand.current) handle.current.value = String(Math.round(progress * STEPS));
  }, []);
  return { walk, there, send, push, arrive, onProgress, handle };
}

/**
 * The handle for the crowd: push the 630 members from their seats to the vote and back again, at any pace (playtest,
 * December 22: "ändert sich zu schnell und … lässt sich auch nicht mehr umdrehen"). A tap on an end lets them walk there.
 */
export function WalkSlider({ handle, onPush, onSend, label, seats, vote, className }: {
  handle: RefObject<HTMLInputElement | null>;
  onPush: (to: number) => void;
  onSend: (to: number) => void;
  label: string;
  seats: string;
  vote: string;
  className?: string;
}) {
  const end = (to: number, text: string) => <button type="button" onClick={() => onSend(to)} className="min-h-11 text-sm font-bold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-current">{text}</button>;
  return (
    <div className={cn('flex items-center gap-3', className)}>
      {end(0, seats)}
      <input ref={handle} type="range" min={0} max={STEPS} step={1} defaultValue={0} aria-label={label} onChange={event => onPush(Number(event.target.value) / STEPS)} className="walk-slider min-w-0 flex-1" />
      {end(1, vote)}
    </div>
  );
}
