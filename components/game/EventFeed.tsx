import { GameEvent, LocalizedString } from '@/types/game';
import { cn } from '@/lib/utils';
import { AlertTriangle, Sparkles, Info, Zap } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

interface EventFeedProps {
  events: GameEvent[];
  className?: string;
}

const getLocalizedText = (text: LocalizedString, locale: string): string => {
  if (typeof text === 'string') return text;
  return (text as any)[locale] || text.en;
};

const eventConfig: Record<string, { icon: React.ElementType; color: string; bgColor: string }> = {
  crisis: { icon: AlertTriangle, color: 'text-destructive', bgColor: 'bg-destructive/10' },
  opportunity: { icon: Sparkles, color: 'text-success', bgColor: 'bg-success/10' },
  neutral: { icon: Info, color: 'text-info', bgColor: 'bg-info/10' },
  wildcard: { icon: Zap, color: 'text-warning', bgColor: 'bg-warning/10' },
};

export const EventFeed = ({ events, className }: EventFeedProps) => {
  const t = useTranslations('GameDashboard');
  const locale = useLocale();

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
                "p-4 rounded-lg border border-border bg-card hover:bg-card-elevated transition-colors cursor-pointer",
                "animate-slide-in-up opacity-0"
              )}
              style={{ animationDelay: `${index * 150}ms` }}
            >
              <div className="flex gap-3">
                <div className={cn("p-2 rounded-lg shrink-0", config.bgColor)}>
                  <Icon className={cn("w-4 h-4", config.color)} />
                </div>
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-semibold text-sm truncate">{getLocalizedText(event.title, locale)}</h4>
                    <span className="text-xs text-muted-foreground shrink-0">{event.date}</span>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2">{getLocalizedText(event.description, locale)}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
