"use client";

import { useCallback, useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { dailyChallenge, dailyNumber, streakOf, type DailyChallenge } from '@/lib/game-engine/daily';
import { loadDailyResults, todayParts } from '@/lib/daily-results';
import { CalendarHead } from './CalendarHead';
import { prepareDaily } from '@/lib/idea-prepare';
import { useIdleTask } from '@/hooks/use-idle-steps';

/**
 * The day's challenge on the start page (December 13, 2026): one idea, the
 * same world for everyone, a score and a streak — a reason to come back
 * tomorrow. One tap starts it; no model is asked, so it costs nothing and
 * starts at once. A sheet of a tear-off calendar (December 22): today's, and tomorrow there is another one.
 */
export function DailyCard({ onStart }: { onStart: (challenge: DailyChallenge) => void }) {
  const { challenge, played, streak } = useMemo(() => {
    const today = dailyNumber(...todayParts());
    const results = loadDailyResults();
    return { challenge: dailyChallenge(today), played: results[today] ?? null, streak: streakOf(Object.keys(results).map(Number), today) };
  }, []);
  // While the visitor reads, the engine worker prepares the day's world, after the start page's example: the tap
  // opens the builder at once (December 23, 2026: it froze a slow phone for about two seconds).
  useIdleTask(useCallback(() => prepareDaily(challenge.number), [challenge.number]));
  return (
    <button type="button" onClick={() => onStart(challenge)}
      className="start-sheet start-paper flex h-full w-full flex-col bg-card text-left text-card-foreground focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-foreground">
      <CalendarHead className="bg-[#C81E17] text-white" title={`Mehrheit des Tages · Nr. ${challenge.number}`} streak={streak} />
      <span className="flex flex-1 flex-col px-5 pb-5 pt-4">
        <span className="start-title block text-[1.75rem] sm:text-3xl">{challenge.idea.title}</span>
        <span className="mt-3 block flex-1 text-sm leading-snug text-muted-foreground">{played ? `Gespielt: ${played.score} Punkte${played.enacted ? '' : ' (gescheitert)'}. Schau dir an, wie es gelaufen wäre – oder warte auf morgen.` : 'Finde eine Mehrheit – mit so wenig Zugeständnissen wie möglich. Dieselbe Welt für alle, in zwei Minuten gespielt.'}</span>
        <span className="mt-5 inline-flex items-center gap-2 text-base font-extrabold">
          {played ? 'Nochmal ansehen' : 'Jetzt spielen'}<ArrowRight className="h-5 w-5" strokeWidth={2.6} aria-hidden="true" />
        </span>
      </span>
    </button>
  );
}
