"use client";

import { useState } from 'react';
import type { GameEvent } from '@/lib/types/game-state';
import { cn } from '@/lib/utils';
import { AlertTriangle, Sparkles, Info, Zap } from 'lucide-react';
import { useTranslations } from 'next-intl';

interface EventFeedProps {
  events: GameEvent[];
  className?: string;
  /** The month a round stands for ("März 2025"); without it, the round's number. */
  when?: (round: number) => string;
  /**
   * The Chronik (screen audit 2): events under a heading per month, the latest months open and the rest behind one
   * button, instead of one list that ran to 8,000 pixels by month 9. Needs `when`.
   */
  byMonth?: boolean;
}

const eventConfig: Record<string, { icon: React.ElementType; color: string; bgColor: string }> = {
  crisis: { icon: AlertTriangle, color: 'text-destructive', bgColor: 'bg-destructive/10' },
  opportunity: { icon: Sparkles, color: 'text-success', bgColor: 'bg-success/10' },
  neutral: { icon: Info, color: 'text-info', bgColor: 'bg-info/10' },
  wildcard: { icon: Zap, color: 'text-warning', bgColor: 'bg-warning/10' },
};

/** Months the Chronik shows before "Frühere Monate". */
const OPEN_MONTHS = 3;

function EventCard({ event, index, when }: { event: GameEvent; index: number; when?: (round: number) => string }) {
  const config = eventConfig[event.type];
  const Icon = config.icon;
  return (
    <div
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
            <h4 className="font-semibold text-sm">{event.title}</h4>
            {when && <span className="text-xs text-muted-foreground shrink-0">{when(event.round)}</span>}
          </div>
          <p className="text-xs text-muted-foreground line-clamp-2">{event.description}</p>
          {event.facts && event.facts.length > 0 && <p className="line-clamp-2 text-xs text-muted-foreground" title={event.facts.join(' · ')}>{event.facts.join(' · ')}</p>}
        </div>
      </div>
    </div>
  );
}

/** The events grouped by month, latest first as given. */
function ByMonth({ events, when }: { events: GameEvent[]; when: (round: number) => string }) {
  const [all, setAll] = useState(false);
  const months: { label: string; events: GameEvent[] }[] = [];
  for (const event of events) {
    const label = when(event.round);
    if (months.at(-1)?.label === label) months.at(-1)!.events.push(event);
    else months.push({ label, events: [event] });
  }
  const shown = all ? months : months.slice(0, OPEN_MONTHS);
  if (!months.length) return <p className="text-sm text-muted-foreground">Noch ist nichts passiert. Hier sammelt sich, was jeden Monat geschieht.</p>;
  return (
    <div className="space-y-6">
      {shown.map(month => (
        <section key={month.label} aria-label={month.label}>
          <h3 className="mb-2 font-display text-base font-semibold">{month.label}</h3>
          <div className="space-y-3">{month.events.map((event, index) => <EventCard key={event.id} event={event} index={index} />)}</div>
        </section>
      ))}
      {months.length > shown.length && (
        <button type="button" onClick={() => setAll(true)} className="rounded-lg border border-border px-3 py-2 text-sm font-semibold hover:border-primary/50">
          Frühere Monate zeigen ({months.length - shown.length})
        </button>
      )}
    </div>
  );
}



export const EventFeed = ({ events, className, when, byMonth }: EventFeedProps) => {
  const t = useTranslations('GameDashboard');
  if (byMonth && when) return <div className={className}><ByMonth events={events} when={when} /></div>;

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
        {events.map((event, index) => <EventCard key={event.id} event={event} index={index} when={when} />)}
      </div>
    </div>
  );
};
