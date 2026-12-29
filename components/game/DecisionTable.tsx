"use client";

/**
 * A decision as something to try before taking it (owner, December 22, 2026: "kreativere und interaktivere
 * Darstellungen"): the choices lie side by side (on a phone as a hand to swipe through), and above them stand those who
 * react. Whichever choice is in front, each figure steps towards the player or away, as far as the advisers' forecast
 * says; open outlines keep the places the other choices would put them. Taking the choice is one tap on its button.
 *
 * A projection of `forecastAlternatives`: one scale for all rows (points), so a small effect looks small.
 */

import { useRef, useState, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import type { ForecastItem } from '@/lib/game-engine/world/forecast';
import { FORECAST_ROUNDS } from '@/lib/game-engine/world/forecast';
import { Figure } from '@/components/common/Figure';
import { cn } from '@/lib/utils';

export interface DecisionChoice {
  id: string;
  title: string;
  description: string;
  /** What the choice does and what it starts, as the panel words it. */
  details: ReactNode;
  forecast: ForecastItem[];
  /** The forecast in words, for assistive technology. */
  estimate: string[];
  onTake: () => void;
}

/** Below this many points the scale stays, so that a tenth of a point never crosses the table. */
const SMALLEST_SCALE = 2.5;
const seen = (item: ForecastItem) => Math.abs(item.delta) >= (item.threshold ?? 0.1);
const number = (value: number) => `${value > 0 ? '+' : '−'}${Math.abs(value).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;

export function DecisionTable({ choices, colorOf, empty, plain }: {
  choices: DecisionChoice[];
  /**
   * The simple level: who stands behind a row (null leaves it out) and how far they move in a word, instead of the
   * metric's name and its number (owner's playtest, December 27, 2026).
   */
  plain?: { who: (metric: string) => string | null; howMuch: (metric: string, delta: number) => string | null };
  /** The colour of the figure behind a forecast metric. */
  colorOf: (metric: string) => string;
  empty: string;
}) {
  const [front, setFront] = useState(0);
  const hand = useRef<HTMLDivElement>(null);
  const active = Math.min(front, choices.length - 1);
  // A row for everyone some choice moves; money is a fact and is said as one.
  const rows = (choices[0]?.forecast ?? []).filter(item => !item.unit && choices.some(choice => choice.forecast.some(entry => entry.metric === item.metric && seen(entry))) && (!plain || plain.who(item.metric) !== null));
  const delta = (choice: DecisionChoice, metric: string) => choice.forecast.find(item => item.metric === metric)?.delta ?? 0;
  const scale = Math.max(SMALLEST_SCALE, ...rows.flatMap(row => choices.map(choice => Math.abs(delta(choice, row.metric)))));
  const place = (value: number) => `${50 + (value / scale) * 44}%`;
  const money = choices[active].forecast.filter(item => item.unit && seen(item));

  const grid = plain ? 'grid-cols-[6.4rem_minmax(0,1fr)_3.4rem] sm:grid-cols-[11rem_minmax(0,1fr)_4rem]' : 'grid-cols-[6.4rem_minmax(0,1fr)_2.6rem] sm:grid-cols-[9rem_minmax(0,1fr)_3rem]';

  // On a phone the hand scrolls sideways: the card nearest the middle is in front.
  const follow = () => {
    const box = hand.current;
    if (!box || box.scrollWidth <= box.clientWidth + 1) return;
    const middle = box.scrollLeft + box.clientWidth / 2;
    const cards = Array.from(box.children) as HTMLElement[];
    const nearest = cards.reduce((best, card, index) => {
      const far = Math.abs(card.offsetLeft - box.offsetLeft + card.offsetWidth / 2 - middle);
      return far < best.far ? { index, far } : best;
    }, { index: 0, far: Infinity }).index;
    setFront(nearest);
  };
  const show = (index: number) => {
    setFront(index);
    const box = hand.current, card = box?.children[index] as HTMLElement | undefined;
    if (box && card && box.scrollWidth > box.clientWidth + 1) box.scrollTo?.({ left: card.offsetLeft - box.offsetLeft - (box.clientWidth - card.offsetWidth) / 2, behavior: 'smooth' });
  };

  return (
    <div className="mt-5">
      <div className="rounded-xl bg-background/60 px-4 pb-3 pt-3" aria-hidden="true">
        <div className="flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
          <span>Beraterprognose für {FORECAST_ROUNDS} Monate (Schätzung)</span>
          {money.map(item => <span key={item.metric} className="shrink-0 font-semibold text-foreground">{item.label} {number(item.delta)} {item.unit}</span>)}
        </div>
        {rows.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">{empty}</p> : (
          <>
            <div className={cn('mt-2 grid items-end gap-x-2 text-[11px] text-muted-foreground', grid)}>
              <span /><span className="flex justify-between"><span>rückt ab</span><span>rückt näher</span></span><span />
            </div>
            {rows.map(row => {
              const value = delta(choices[active], row.metric);
              const shown = Math.abs(value) >= 0.05;
              return (
                <div key={row.metric} data-metric={row.metric} className={cn('grid items-end gap-x-2', grid)}>
                  <span className="pb-1 text-[13px] font-semibold leading-tight">{plain?.who(row.metric) ?? row.label}</span>
                  <span className="relative block h-11 border-b border-input">
                    <span className="absolute bottom-0 left-1/2 h-3 w-px bg-input" />
                    <span className={cn('absolute bottom-0 h-[3px] transition-[left,width] duration-500 ease-out', value < 0 ? 'bg-destructive' : 'bg-success')}
                      style={{ left: value < 0 ? place(value) : '50%', width: `${(Math.abs(value) / scale) * 44}%` }} />
                    {choices.map((choice, index) => index !== active && (
                      <span key={choice.id} className="absolute bottom-[3px] -translate-x-1/2 text-muted-foreground opacity-40" style={{ left: place(delta(choice, row.metric)) }}><Figure open className="h-7" /></span>
                    ))}
                    <span className="absolute bottom-[3px] transition-[left] duration-500 [transition-timing-function:cubic-bezier(0.3,1.4,0.5,1)]" style={{ left: place(value) }}>
                      <span key={active} className="figure-hop -ml-[11px] block"><Figure color={colorOf(row.metric)} className="h-9" /></span>
                    </span>
                  </span>
                  <span className={cn('pb-1 text-right font-semibold', plain ? 'text-xs' : 'font-numeric text-sm', !shown || (plain && !plain.howMuch(row.metric, value)) ? 'text-muted-foreground' : value < 0 ? 'text-destructive' : 'text-success')}>{plain ? plain.howMuch(row.metric, value) ?? 'kaum' : shown ? number(value) : '0'}</span>
                </div>
              );
            })}
          </>
        )}
      </div>

      <div ref={hand} onScroll={follow}
        className="decision-hand relative -mx-5 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-1 pt-2 sm:-mx-7 sm:px-7 lg:mx-0 lg:grid lg:snap-none lg:overflow-visible lg:px-0"
        style={{ gridTemplateColumns: `repeat(${choices.length > 3 ? 2 : choices.length}, minmax(0, 1fr))` }}>
        {choices.map((choice, index) => (
          <article key={choice.id} aria-label={choice.title} onPointerEnter={event => { if (event.pointerType === 'mouse') setFront(index); }} onFocus={() => show(index)}
            className={cn('flex w-[84%] shrink-0 snap-center flex-col items-start rounded-xl border bg-card-elevated p-4 transition-[transform,box-shadow,border-color,opacity] duration-300 sm:w-[60%] lg:w-auto',
              index === active ? 'border-foreground/60 shadow-[0_16px_30px_-18px_rgb(0_0_0/0.6)] motion-safe:-translate-y-1.5' : 'border-border opacity-75')}>
            <h3 className="text-lg font-semibold leading-snug">{choice.title}</h3>
            <p className="mt-1.5 text-sm text-muted-foreground">{choice.description}</p>
            {choice.details}
            <p className="sr-only">Beraterprognose für {FORECAST_ROUNDS} Monate (Schätzung): {choice.estimate.length ? choice.estimate.join(plain ? ' ' : ', ') : empty}</p>
            <button type="button" onClick={choice.onTake} aria-label={`Wählen: ${choice.title}`}
              className={cn('mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border px-4 text-sm font-semibold transition-[background-color,color,transform] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:mt-auto',
                index === active ? 'border-primary bg-primary text-primary-foreground' : 'border-input')}>
              So entscheiden<ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </article>
        ))}
      </div>
      {/* Where the hand stands, and a way through it by tap (phones only). */}
      <div className="mt-2 flex justify-center gap-1 lg:hidden">
        {choices.map((choice, index) => (
          <button key={choice.id} type="button" onClick={() => show(index)} aria-label={`Ansehen: ${choice.title}`} aria-current={index === active}
            className="grid h-8 w-8 place-items-center focus-visible:outline-2 focus-visible:outline-primary"><Figure open={index !== active} className={cn('h-5', index === active ? 'text-foreground' : 'text-muted-foreground')} /></button>
        ))}
      </div>
    </div>
  );
}
