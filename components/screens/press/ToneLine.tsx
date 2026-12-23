"use client";

/**
 * Where every outlet stands, from critical to favourable: each has its own row and walks along it when the story
 * changes, or when a statement is tried (its outline stays where it stands today). A tap opens that outlet's paper.
 */

import type { OutletClimate, PressReading } from '@/lib/game-engine/press-screen';
import { cn } from '@/lib/utils';

const SHORT: Record<string, string> = { social: 'Netz' };
const at = (tone: number) => (Math.max(-1, Math.min(1, tone)) + 1) * 50;

export interface Stand { id: string; name: string; tone: number | null; voice: string; spread?: OutletClimate['spread']; headline?: string }

export function ToneLine({ stands, before, chosen, onChoose, label }: {
  stands: Stand[];
  /** Where they stand today, while a statement is tried. */
  before?: PressReading[] | null;
  chosen: string | null;
  /** None where there is no single paper to open (all stories together). */
  onChoose?: (id: string) => void;
  label: string;
}) {
  return (
    <div>
      <ul aria-label={label} className="relative">
        <li aria-hidden="true" role="presentation" className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-muted-foreground/60" />
        {stands.map(stand => {
          const x = stand.tone === null ? 50 : at(stand.tone);
          const old = before?.find(entry => entry.id === stand.id);
          const inside = (
            <>
              <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-px bg-border" />
              {stand.spread && stand.spread[1] - stand.spread[0] > 0.3 && <span aria-hidden="true" className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-foreground/20" style={{ left: `${at(stand.spread[0])}%`, width: `${at(stand.spread[1]) - at(stand.spread[0])}%` }} />}
              {old && <span aria-hidden="true" className="absolute top-1/2 h-6 rounded-md border border-dashed border-foreground/50 px-2 text-xs text-transparent" style={{ left: `${at(old.tone)}%`, transform: `translate(-${at(old.tone)}%, -50%)` }}>{SHORT[stand.id] ?? stand.name}</span>}
              <span className={cn('absolute top-1/2 flex h-7 items-center whitespace-nowrap rounded-md px-2 text-xs font-bold transition-[left,transform,background-color] duration-700 ease-in-out motion-reduce:transition-none',
                stand.tone === null ? 'bg-muted text-muted-foreground' : stand.tone <= -0.2 ? 'bg-destructive text-background' : stand.tone >= 0.2 ? 'bg-primary text-primary-foreground' : 'bg-foreground/75 text-background',
                stand.id === chosen && 'ring-2 ring-foreground ring-offset-2 ring-offset-card')}
                style={{ left: `${x}%`, transform: `translate(-${x}%, -50%)` }}>
                {SHORT[stand.id] ?? stand.name}
                <span className={cn('absolute font-normal text-muted-foreground', x > 50 ? 'right-full mr-2.5' : 'left-full ml-2.5')}><span className="rounded bg-card px-1">{stand.voice}</span></span>
              </span>
            </>
          );
          return (
            <li key={stand.id} className="relative">
              {onChoose
                ? <button type="button" onClick={() => onChoose(stand.id)} aria-pressed={stand.id === chosen} aria-label={`${stand.name}, ${stand.voice}${stand.headline ? `: ${stand.headline}` : ''}`}
                    className={cn('relative block w-full rounded-lg focus-visible:outline-2 focus-visible:outline-primary sm:h-10', before ? 'h-9' : 'h-11')}>{inside}</button>
                : <div className="relative h-11 sm:h-10">{inside}</div>}
            </li>
          );
        })}
      </ul>
      <div className="mt-1 flex justify-between text-xs text-muted-foreground" aria-hidden="true"><span>kritisch</span><span>wohlwollend</span></div>
    </div>
  );
}
