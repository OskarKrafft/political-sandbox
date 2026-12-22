"use client";

import { LOOKS, LOOK_NAMES, setLook, useLook } from '@/lib/look';
import { cn } from '@/lib/utils';

/** Prototype: flips the look on the real screens, on the right edge at the thumb (only after a `?look=` link). */
export function LookSwitch() {
  const look = useLook();
  const asked = typeof window !== 'undefined' && (() => { try { return !!localStorage.getItem('mehrheiten-look'); } catch { return false; } })();
  if (!asked) return null;
  return (
    <div data-slot="look-switch" role="radiogroup" aria-label="Look" className="fixed right-0 top-[38%] z-[60] flex flex-col overflow-hidden rounded-l-lg bg-[#111] text-white shadow-lg">
      {LOOKS.map((entry, index) => (
        <button key={entry} type="button" role="radio" aria-checked={look === entry} aria-label={LOOK_NAMES[entry]} title={LOOK_NAMES[entry]}
          onClick={() => { setLook(entry); document.documentElement.dataset.theme = entry === 'plenum' || entry === 'heute' ? 'dark' : 'light'; }}
          className={cn('grid h-9 w-8 place-items-center text-[13px] font-bold', look === entry ? 'bg-white text-black' : 'text-white/70')}>{index || '·'}</button>
      ))}
    </div>
  );
}
