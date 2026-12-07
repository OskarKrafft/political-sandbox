import { cn } from '@/lib/utils';
import { FORECAST_ROUNDS } from '@/lib/game-engine/world/forecast';

/**
 * Adviser forecast from the world model: the difference between acting and
 * doing nothing over the next months, under the current assumptions.
 * It is an estimate, never a promise; the label says so.
 */
export function ForecastChips({ items, className, tradeoff = false, empty = 'Kaum messbare Wirkung erwartet.' }: {
  items: string[];
  className?: string;
  /** Only the trade-off: the largest expected gain and the largest expected cost (the simple level). */
  tradeoff?: boolean;
  /** What to say when nothing measurable is expected (default: „Kaum messbare Wirkung erwartet.“). */
  empty?: string;
}) {
  // "SPD-Umfrage +0,6" → +0.6; budget figures are facts, not gains or costs.
  const value = (item: string) => {
    const match = item.match(/([+−])(\d+(?:,\d+)?)(?!.*Mrd\. €)/);
    return match ? (match[1] === '−' ? -1 : 1) * Number(match[2].replace(',', '.')) : 0;
  };
  const strongest = (sign: 1 | -1) => items.filter(item => Math.sign(value(item)) === sign).sort((a, b) => Math.abs(value(b)) - Math.abs(value(a)))[0];
  const shown = tradeoff ? [strongest(1), strongest(-1)].filter((item): item is string => !!item) : items;
  return (
    <div className={cn('space-y-1.5', className)}>
      <p className="text-[11px] text-muted-foreground">{tradeoff ? 'Gewinn und Preis' : 'Beraterprognose'} für {FORECAST_ROUNDS} Monate (Schätzung)</p>
      {shown.length === 0
        ? <p className="text-xs text-muted-foreground">{empty}</p>
        : <div className="flex flex-wrap gap-1.5">{shown.map(item => (
          <span key={item} className={cn('rounded-full px-2 py-1 text-xs', item.endsWith('Mrd. €') ? 'bg-muted text-muted-foreground' : item.includes('−') ? 'bg-destructive/10 text-destructive' : 'bg-success/10 text-success')}>{item}</span>
        ))}</div>}
    </div>
  );
}
