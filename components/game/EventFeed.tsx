import type { GameEvent } from '@/lib/types/game-state';
import { cn } from '@/lib/utils';
import { AlertTriangle, Sparkles, Info, Zap } from 'lucide-react';
import { useTranslations } from 'next-intl';

interface EventFeedProps {
  events: GameEvent[];
  className?: string;
  /** The month a round stands for ("März 2025"); without it, the round's number. */
  when?: (round: number) => string;
}

const eventConfig: Record<string, { icon: React.ElementType; color: string; bgColor: string }> = {
  crisis: { icon: AlertTriangle, color: 'text-destructive', bgColor: 'bg-destructive/10' },
  opportunity: { icon: Sparkles, color: 'text-success', bgColor: 'bg-success/10' },
  neutral: { icon: Info, color: 'text-info', bgColor: 'bg-info/10' },
  wildcard: { icon: Zap, color: 'text-warning', bgColor: 'bg-warning/10' },
};

export const EventFeed = ({ events, className, when }: EventFeedProps) => {
  const t = useTranslations('GameDashboard');

  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg tracking-wide">{t('event_feed') || 'EVENT FEED'}</h3>
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
        </span>
      </div>

      <div className="space-y-3">
        {events.map((event, index) => {
          const config = eventConfig[event.type];
          const Icon = config.icon;

          return (
            <div
              key={event.id}
              className={cn(
                // Plain classes: a motion-safe: variant on this custom animation generated nothing and left the entries at opacity 0
                // (the Chronik showed an empty page). Reduced motion is handled once in globals.css.
                "p-4 rounded-lg border border-border bg-card",
                "animate-slide-in-up opacity-0"
              )}
              style={{ animationDelay: `${Math.min(index, 8) * 80}ms` }}
            >
              <div className="flex gap-3">
                <div className={cn("p-2 rounded-lg shrink-0", config.bgColor)}>
                  <Icon className={cn("w-4 h-4", config.color)} />
                </div>
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-semibold text-sm truncate">{event.title}</h4>
                    <span className="text-xs text-muted-foreground shrink-0">{when ? when(event.round) : `Runde ${event.round}`}</span>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2">{event.description}</p>
                  {event.facts && event.facts.length > 0 && <p className="text-xs text-muted-foreground">{event.facts.join(' · ')}</p>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
