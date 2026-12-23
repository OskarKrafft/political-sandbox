"use client";

/**
 * The running stories as front pages beside each other, the loudest first: whichever paper is chosen on the tone line
 * prints its own headline. The points below are as large as the attention a story gets.
 */

import { useHand } from '@/components/common/useHand';
import type { PressItem, PressReading } from '@/lib/game-engine/press-screen';
import { cn } from '@/lib/utils';

/** Each outlet's name in the game's own typefaces, never its real logo. */
export const MASTHEAD: Record<string, string> = {
  bild: 'font-black uppercase tracking-tight', taz: 'font-black lowercase tracking-tight', faz: 'font-serif font-semibold', oer: 'font-semibold tracking-tight', social: 'font-semibold',
};

export interface FrontPageOf { item: PressItem; reading: PressReading; headline: string; /** A statement tried, not made: tomorrow's paper. */ draft?: string }

export function FrontPages({ pages, selected, onSelect, months }: {
  pages: FrontPageOf[];
  selected: string;
  onSelect: (id: string) => void;
  /** How old a story is, in words. */
  months: (item: PressItem) => string;
}) {
  const trying = pages.some(page => page.draft);
  const { row, onScroll } = useHand<HTMLOListElement>(selected, onSelect);
  return (
    <div>
      <ol ref={row} onScroll={onScroll} aria-label="Titelseiten" tabIndex={0}
        className="decision-hand -mx-4 flex snap-x snap-mandatory items-stretch gap-3 overflow-x-auto px-4 pb-2 pt-1 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:-mx-5 sm:px-5">
        {pages.map(({ item, reading, headline, draft }) => {
          const front = item.id === selected;
          return (
            <li key={item.id} data-card={item.id} aria-current={front || undefined} onClick={() => onSelect(item.id)}
              className={cn('flex w-[88%] shrink-0 snap-center flex-col rounded-[4px] bg-paper p-4 text-paper-foreground transition-[opacity,transform] duration-300 sm:w-[400px]', front ? 'shadow-[0_10px_24px_-12px_rgb(0_0_0/0.8)]' : 'scale-[0.97] opacity-75', (pages.length === 1 || (trying && front)) && 'w-full', trying && !front && 'hidden sm:flex')}>
              <div className="flex items-end justify-between gap-3 border-b-2 border-paper-foreground pb-1.5">
                <span className={cn('text-2xl leading-none', MASTHEAD[reading.id])}>{reading.name}</span>
                <span className={cn('text-xs', front && 'text-paper-muted')}>{draft ?? reading.voice}</span>
              </div>
              <p key={`${reading.id}:${headline}`} className={cn('tab-in mt-3 line-clamp-5 min-h-[3.4rem] font-serif text-[1.4rem] font-semibold leading-[1.15] [overflow-wrap:anywhere] hyphens-auto', reading.id === 'bild' && 'font-sans text-[1.2rem] font-extrabold')}>{headline}</p>
              {!draft && item.sides && <p className="mt-2 line-clamp-3 text-sm leading-snug">{item.sides}</p>}
              <p className={cn('mt-auto truncate pt-3 text-xs', front && 'text-paper-muted')}>{draft ? `${item.issueLabel} · noch nicht gesagt` : `${item.issueLabel} · ${months(item)} · über ${item.subjectName}`}</p>
            </li>
          );
        })}
      </ol>
      {pages.length > 1 && (
        <div className={cn('items-center justify-center', trying ? 'hidden sm:flex' : 'flex')} role="group" aria-label="Meldungen, nach Aufmerksamkeit">
          {pages.map(({ item, headline }) => {
            const size = 6 + Math.round(12 * Math.sqrt(Math.min(1, item.intensity)));
            return (
              <button key={item.id} type="button" onClick={() => onSelect(item.id)} aria-pressed={item.id === selected} aria-label={headline} title={headline}
                className="grid h-11 w-9 place-items-center rounded-lg focus-visible:outline-2 focus-visible:outline-primary">
                <span aria-hidden="true" className={cn('block rounded-full transition-colors', item.id === selected ? 'bg-foreground' : 'bg-foreground/25')} style={{ width: size, height: size }} />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
