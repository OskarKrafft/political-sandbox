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
    <button type="button" onClick={() => onStart(challenge)}
      className="group relative mt-6 block w-full max-w-2xl overflow-hidden rounded-[24px] bg-[#0d1b33] p-5 text-left text-white shadow-[0_18px_40px_-18px_rgb(8_15_28/0.7)] transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-safe:hover:-translate-y-0.5 dark:bg-[#13284d]">
      <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-[radial-gradient(circle,rgba(92,155,255,0.45),transparent_65%)]" />
      <span aria-hidden="true" className="pointer-events-none absolute -bottom-20 right-16 h-40 w-40 rounded-full bg-[radial-gradient(circle,rgba(255,206,0,0.22),transparent_65%)]" />
      <span className="relative flex items-center justify-between gap-3 text-[11px] font-bold uppercase tracking-[0.2em] text-[#9cc0ff]">
        <span>Mehrheit des Tages · Nr. {challenge.number}</span>
        {streak > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 normal-case tracking-normal text-[#ffd36b]"><Flame className="h-3.5 w-3.5" aria-hidden="true" />{streak}</span>}
      </span>
      <span className="relative mt-2 flex items-start gap-3">
        <span aria-hidden="true" className="text-4xl leading-none">{challenge.idea.icon}</span>
        <span className="min-w-0">
          <span className="block font-display text-2xl font-black leading-tight">{challenge.idea.title}</span>
          <span className="mt-1 block text-sm text-white/75">{played ? `Gespielt: ${played.score} Punkte${played.enacted ? '' : ' (gescheitert)'}. Schau dir an, wie es gelaufen wäre – oder warte auf morgen.` : 'Finde eine Mehrheit – mit so wenig Zugeständnissen wie möglich. Dieselbe Welt für alle, in zwei Minuten gespielt.'}</span>
        </span>
      </span>
      <span className="relative mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#0d1b33] transition-colors group-hover:bg-[#e3ecfa]">
        {played ? 'Nochmal ansehen' : 'Jetzt spielen'}<ArrowRight className="h-4 w-4" aria-hidden="true" />
      </span>
    </button>
  );
}
