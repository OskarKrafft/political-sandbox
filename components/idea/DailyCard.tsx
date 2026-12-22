"use client";

import { useMemo } from 'react';
import { ArrowRight, Flame } from 'lucide-react';
import { dailyChallenge, dailyNumber, streakOf, type DailyChallenge } from '@/lib/game-engine/daily';
import { loadDailyResults, todayParts } from '@/lib/daily-results';

/**
 * The day's challenge on the start page (December 13, 2026): one idea, the
 * same world for everyone, a score and a streak — a reason to come back
 * tomorrow. One tap starts it; no model is asked, so it costs nothing and
 * starts at once.
 */
export function DailyCard({ onStart }: { onStart: (challenge: DailyChallenge) => void }) {
  const { challenge, played, streak } = useMemo(() => {
    const today = dailyNumber(...todayParts());
    const results = loadDailyResults();
    return { challenge: dailyChallenge(today), played: results[today] ?? null, streak: streakOf(Object.keys(results).map(Number), today) };
  }, []);
  return (
    <button data-slot="door" type="button" onClick={() => onStart(challenge)}
      className="group flex h-full w-full flex-col rounded-2xl bg-paper p-4 text-left text-paper-foreground transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-safe:hover:-translate-y-0.5">
      <span className="flex items-center justify-between gap-3 text-[10.5px] font-bold uppercase tracking-[0.16em] text-paper-accent">
        <span>Mehrheit des Tages · Nr. {challenge.number}</span>
        {streak > 0 && <span className="inline-flex items-center gap-1 normal-case tracking-normal text-paper-muted"><Flame className="h-3.5 w-3.5" aria-hidden="true" />Serie {streak}</span>}
      </span>
      <span className="mt-2 block font-serif text-[1.35rem] leading-tight">{challenge.idea.title}</span>
      <span className="mt-1.5 block flex-1 text-[13px] leading-snug text-paper-muted">{played ? `Gespielt: ${played.score} Punkte${played.enacted ? '' : ' (gescheitert)'}. Schau dir an, wie es gelaufen wäre – oder warte auf morgen.` : 'Finde eine Mehrheit – mit so wenig Zugeständnissen wie möglich. Dieselbe Welt für alle, in zwei Minuten gespielt.'}</span>
      <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-paper-accent">
        {played ? 'Nochmal ansehen' : 'Jetzt spielen'}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </button>
  );
}
