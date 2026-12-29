"use client";

/**
 * A decision as something to try before taking it (owner, December 22, 2026: "kreativere und interaktivere
 * Darstellungen"): the choices lie below, and above them stand those who
 * react. Whichever choice is in front, each figure steps towards the player or away, as far as the advisers' forecast
 * says; open outlines keep the places the other choices would put them. Taking the choice is one tap on its button.
 *
 * On a phone every choice is in view at once (review of December 29, 2026, finding 12: comparing three took swiping
 * through three): a row says the choice, who it brings closer, who it costs and whether its bill carries; the row in
 * front unfolds. On a wide screen the same cards lie side by side, all unfolded.
 *
 * A projection of `forecastAlternatives`: one scale for all rows (points), so a small effect looks small.
 */

import { Fragment, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, ChevronDown, Landmark } from 'lucide-react';
import type { ForecastItem } from '@/lib/game-engine/world/forecast';
import { aboutRival, FORECAST_ROUNDS } from '@/lib/game-engine/world/forecast';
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
  /** What a bill in this choice faces today, in two or three words. */
  verdict?: { text: string; tone: 'good' | 'warn' | 'bad' };
  onTake: () => void;
}

const VERDICT = { good: 'border-success/50 text-success', warn: 'border-warning/50 text-warning', bad: 'border-destructive/50 text-destructive' } as const;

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
  const active = Math.min(front, choices.length - 1);
  // A row for everyone some choice moves; money is a fact and is said as one.
  const rows = (choices[0]?.forecast ?? []).filter(item => !item.unit && choices.some(choice => choice.forecast.some(entry => entry.metric === item.metric && seen(entry))) && (!plain || plain.who(item.metric) !== null));
  const delta = (choice: DecisionChoice, metric: string) => choice.forecast.find(item => item.metric === metric)?.delta ?? 0;
  const scale = Math.max(SMALLEST_SCALE, ...rows.flatMap(row => choices.map(choice => Math.abs(delta(choice, row.metric)))));
  const place = (value: number) => `${50 + (value / scale) * 44}%`;
  const money = choices[active].forecast.filter(item => item.unit && seen(item));

  const grid = plain ? 'grid-cols-[6.4rem_minmax(0,1fr)_3.4rem] sm:grid-cols-[11rem_minmax(0,1fr)_4rem]' : 'grid-cols-[6.4rem_minmax(0,1fr)_2.6rem] sm:grid-cols-[9rem_minmax(0,1fr)_3rem]';

  const nameOf = (row: ForecastItem) => plain?.who(row.metric) ?? row.label;
  // Who a choice brings closer and who it costs, the largest move first; what is too small for a word is left out.
  const sides = (choice: DecisionChoice) => {
    const moved = rows.map(row => ({ metric: row.metric, name: nameOf(row), value: delta(choice, row.metric), felt: plain ? !!plain.howMuch(row.metric, delta(choice, row.metric)) : Math.abs(delta(choice, row.metric)) >= (row.threshold ?? 0.1) }))
      .filter(entry => entry.felt).sort((x, y) => Math.abs(y.value) - Math.abs(x.value));
    const own = moved.filter(entry => !aboutRival(entry.metric));
    return {
      closer: own.filter(entry => entry.value > 0), away: own.filter(entry => entry.value < 0),
      rival: moved.filter(entry => aboutRival(entry.metric)).map(entry => `${entry.value > 0 ? 'mehr' : 'weniger'} ${entry.name}`),
    };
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
            {/* In opposition the government's rows stand apart: more or less trouble there is no gain or cost by itself. */}
            {[{ of: rows.filter(row => !aboutRival(row.metric)), less: 'rückt ab', more: 'rückt näher' }, { of: rows.filter(row => aboutRival(row.metric)), less: 'weniger', more: 'mehr' }].filter(group => group.of.length > 0).map(group => <Fragment key={group.more}>
            <div className={cn('mt-2 grid items-end gap-x-2 text-[11px] text-muted-foreground', grid)}>
              <span /><span className="flex justify-between"><span>{group.less}</span><span>{group.more}</span></span><span />
            </div>
            {group.of.map(row => {
              const rival = aboutRival(row.metric);
              const value = delta(choices[active], row.metric);
              const shown = Math.abs(value) >= 0.05;
              return (
                <div key={row.metric} data-metric={row.metric} className={cn('grid items-end gap-x-2', grid)}>
                  <span className="pb-1 text-[13px] font-semibold leading-tight">{nameOf(row)}</span>
                  <span className="relative block h-11 border-b border-input">
                    <span className="absolute bottom-0 left-1/2 h-3 w-px bg-input" />
                    <span className={cn('absolute bottom-0 h-[3px] transition-[left,width] duration-500 ease-out', rival ? 'bg-muted-foreground' : value < 0 ? 'bg-destructive' : 'bg-success')}
                      style={{ left: value < 0 ? place(value) : '50%', width: `${(Math.abs(value) / scale) * 44}%` }} />
                    {choices.map((choice, index) => index !== active && (
                      <span key={choice.id} className="absolute bottom-[3px] -translate-x-1/2 text-muted-foreground opacity-40" style={{ left: place(delta(choice, row.metric)) }}><Figure open className="h-7" /></span>
                    ))}
                    <span className="absolute bottom-[3px] transition-[left] duration-500 [transition-timing-function:cubic-bezier(0.3,1.4,0.5,1)]" style={{ left: place(value) }}>
                      <span key={active} className="figure-hop -ml-[11px] block"><Figure color={colorOf(row.metric)} className="h-9" /></span>
                    </span>
                  </span>
                  <span className={cn('pb-1 text-right font-semibold', plain ? 'text-xs' : 'font-numeric text-sm', !shown || (plain && !plain.howMuch(row.metric, value)) ? 'text-muted-foreground' : rival ? 'text-foreground' : value < 0 ? 'text-destructive' : 'text-success')}>{plain ? plain.howMuch(row.metric, value) ?? 'kaum' : shown ? number(value) : '0'}</span>
                </div>
              );
            })}
            </Fragment>)}
          </>
        )}
      </div>

      <div className="mt-3 grid gap-2.5 lg:gap-3 lg:[grid-template-columns:var(--choices)]"
        style={{ '--choices': `repeat(${choices.length > 3 ? 2 : choices.length}, minmax(0, 1fr))` } as CSSProperties}>
        {choices.map((choice, index) => {
          const { closer, away, rival } = sides(choice);
          const inFront = index === active;
          return (
            <article key={choice.id} aria-label={choice.title} onPointerEnter={event => { if (event.pointerType === 'mouse') setFront(index); }} onFocus={() => setFront(index)}
              className={cn('relative flex flex-col items-start rounded-xl border bg-card-elevated p-4 transition-[box-shadow,border-color] duration-300',
                inFront ? 'border-foreground/60 shadow-[0_16px_30px_-18px_rgb(0_0_0/0.6)]' : 'border-border')}>
              <h3 className="w-full text-base font-semibold leading-snug lg:text-lg">
                {/* The whole folded row is the way to look at a choice; taking it is its own button. */}
                <button type="button" onClick={() => setFront(index)} aria-label={`Ansehen: ${choice.title}`} aria-current={inFront}
                  className={cn('flex w-full items-start justify-between gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary', !inFront && 'after:absolute after:inset-0 lg:after:hidden')}>
                  {choice.title}<ChevronDown className={cn('mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform lg:hidden', inFront && 'rotate-180')} aria-hidden="true" />
                </button>
              </h3>
              <div className="mt-2 w-full space-y-1 text-[13px] leading-snug" aria-hidden="true">
                {closer.length > 0 && <p className="flex gap-2"><ArrowUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" /><span><span className="text-muted-foreground">Näher: </span>{closer.map(entry => entry.name).join(', ')}</span></p>}
                {away.length > 0 && <p className="flex gap-2"><ArrowDown className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" /><span><span className="text-muted-foreground">Rückt ab: </span>{away.map(entry => entry.name).join(', ')}</span></p>}
                {rival.length > 0 && <p className="flex gap-2"><Landmark className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" /><span><span className="text-muted-foreground">Regierung: </span>{rival.join(', ')}</span></p>}
                {!closer.length && !away.length && !rival.length && <p className="text-muted-foreground">Bewegt kaum jemanden.</p>}
              </div>
              {choice.verdict && <p className={cn('mt-2 rounded-md border px-2 py-0.5 text-xs font-semibold', VERDICT[choice.verdict.tone])}>{choice.verdict.text}</p>}
              <div className={cn('w-full flex-1 flex-col items-start', inFront ? 'flex animate-fade-in' : 'hidden lg:flex')}>
                <p className="mt-2.5 text-sm text-muted-foreground">{choice.description}</p>
                {choice.details}
                <p className="sr-only">Beraterprognose für {FORECAST_ROUNDS} Monate (Schätzung): {choice.estimate.length ? choice.estimate.join(plain ? ' ' : ', ') : empty}</p>
                <button type="button" onClick={choice.onTake} aria-label={`Wählen: ${choice.title}`}
                  className={cn('mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border px-4 text-sm font-semibold transition-[background-color,color,transform] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:mt-auto',
                    inFront ? 'border-primary bg-primary text-primary-foreground' : 'border-input')}>
                  So entscheiden<ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
