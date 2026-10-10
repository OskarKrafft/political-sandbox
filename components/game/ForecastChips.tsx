import { cn } from '@/lib/utils';
import { FORECAST_ROUNDS } from '@/lib/game-engine/world/forecast';

/**
 * Adviser forecast from the world model: the difference between acting and
 * doing nothing over the next months, under the current assumptions.
 * It is an estimate, never a promise; the label says so.
 */
export function ForecastChips({ items, className }: { items: string[]; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Beraterprognose · {FORECAST_ROUNDS} Monate</p>
      {items.length === 0
        ? <p className="text-xs text-muted-foreground">Kaum messbare Wirkung erwartet.</p>
        : <div className="flex flex-wrap gap-1.5">{items.map(item => (
          <span key={item} className={cn('rounded-full px-2 py-1 text-xs', item.endsWith('Mrd. €') ? 'bg-muted text-muted-foreground' : item.includes('−') ? 'bg-destructive/10 text-destructive' : 'bg-success/10 text-success')}>{item}</span>
        ))}</div>}
    </div>
  );
}
