import { ArrowDown, ArrowUp, Landmark, Minus } from 'lucide-react';
import type { World } from '@/lib/types/world';
import { cn } from '@/lib/utils';
import { FORECAST_ROUNDS, formatForecast, rivalLine, type ForecastItem } from '@/lib/game-engine/world/forecast';
import { forecastWords } from '@/lib/game-engine/plain-words';
import { useDetailLevel } from '@/lib/store/uiPreferences';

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
  // What a move does to the government is neither gain nor cost in opposition: the player judges it.
  const strongest = (fits: (item: string) => boolean) => items.filter(fits).sort((a, b) => Math.abs(value(b)) - Math.abs(value(a)))[0];
  const own = (sign: 1 | -1) => strongest(item => !rivalLine(item) && Math.sign(value(item)) === sign);
  const shown = tradeoff ? [own(1), own(-1), strongest(rivalLine)].filter((item): item is string => !!item) : items;
  return (
    <div className={cn('space-y-1.5', className)}>
      <p className="text-[11px] text-muted-foreground">{tradeoff ? 'Gewinn und Preis' : 'Beraterprognose'} für {FORECAST_ROUNDS} Monate (Schätzung)</p>
      {shown.length === 0
        ? <p className="text-xs text-muted-foreground">{empty}</p>
        : <div className="flex flex-wrap gap-1.5">{shown.map(item => (
          <span key={item} className={cn('rounded-full px-2 py-1 text-xs', item.endsWith('Mrd. €') || rivalLine(item) ? 'bg-muted text-muted-foreground' : item.includes('−') ? 'bg-destructive/10 text-destructive' : 'bg-success/10 text-success')}>{item}</span>
        ))}</div>}
    </div>
  );
}

const TONE = {
  positive: { Icon: ArrowUp, tone: 'text-success', word: 'Gewinn' },
  negative: { Icon: ArrowDown, tone: 'text-destructive', word: 'Preis' },
  neutral: { Icon: Minus, tone: 'text-muted-foreground', word: 'Geld' },
  rival: { Icon: Landmark, tone: 'text-muted-foreground', word: 'Regierung' },
} as const;

/**
 * The same forecast at the player's detail level: sentences at „Einfach“ („Die Spannungen in der Regierung dürften
 * spürbar zunehmen.“), the model's numbers as chips from „Fortgeschritten“ on (owner's playtest, December 27, 2026:
 * „+3,2 Druck Koalition“ told him nothing about what would happen).
 */
export function ForecastView({ items, world, tradeoff = false, className, empty }: {
  items: ForecastItem[];
  world: World;
  tradeoff?: boolean;
  className?: string;
  empty?: string;
}) {
  const level = useDetailLevel();
  if (level !== 'simple') return <ForecastChips items={formatForecast(items)} tradeoff={tradeoff} className={className} empty={empty} />;
  const lines = forecastWords(world, items, tradeoff);
  return (
    <div className={cn('space-y-1.5', className)}>
      <p className="text-xs font-semibold text-muted-foreground">Was deine Berater für das nächste halbe Jahr erwarten</p>
      {lines.length === 0
        ? <p className="text-sm text-muted-foreground">{empty ?? 'Für sich genommen wenig. Wirkung entsteht hier erst, wenn mehrere Züge zusammenkommen.'}</p>
        : <ul className="space-y-1 text-sm">{lines.map(line => {
          const { Icon, tone, word } = TONE[line.tone];
          return <li key={line.metric} className="flex items-start gap-1.5"><Icon className={cn('mt-0.5 h-4 w-4 shrink-0', tone)} role="img" aria-label={word} /><span>{line.text}</span></li>;
        })}</ul>}
    </div>
  );
}
