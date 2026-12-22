"use client";

import { useMemo } from 'react';
import { ArrowRight, Flame } from 'lucide-react';
import { streakOf } from '@/lib/game-engine/daily';
import { OUTCOME_WORDS } from '@/lib/game-engine/wedge';
import { wedgeChallenge, wedgeNumber, WEDGE_NAMES, type WedgeChallenge } from '@/lib/game-engine/wedge-daily';
import { loadWedgeResults, todayParts } from '@/lib/daily-results';

/**
 * The opposition's daily on the start page (December 14, 2026), beside the
 * Mehrheit des Tages: the other side of the same game. Lead the Greens or the
 * Left, table one motion, and make the governing coalition show its colours.
 */
export function WedgeCard({ onStart }: { onStart: (challenge: WedgeChallenge) => void }) {
  const { challenge, played, streak } = useMemo(() => {
    const today = wedgeNumber(...todayParts());
    const results = loadWedgeResults();
    return { challenge: wedgeChallenge(today), played: results[today] ?? null, streak: streakOf(Object.keys(results).map(Number), today) };
  }, []);
  const party = WEDGE_NAMES[challenge.party] ?? challenge.party;
  return (
    <button type="button" onClick={() => onStart(challenge)}
      data-slot="door" className="group flex h-full w-full flex-col rounded-2xl border border-border bg-card p-4 text-left transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-safe:hover:-translate-y-0.5">
      <span className="flex items-center justify-between gap-3 text-[10.5px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
        <span>Keil des Tages · Nr. {challenge.number}</span>
        {streak > 0 ? <span className="inline-flex items-center gap-1 normal-case tracking-normal"><Flame className="h-3.5 w-3.5" aria-hidden="true" />Serie {streak}</span> : <span className="normal-case tracking-normal font-medium">Opposition</span>}
      </span>
      <span className="mt-2 block font-serif text-[1.35rem] leading-tight">{party} gegen Schwarz-Rot <span className="italic text-primary">spalten</span></span>
      <span className="mt-1.5 block flex-1 text-[13px] leading-snug text-muted-foreground">{played ? `Gespielt: ${played.score} Punkte – ${OUTCOME_WORDS[played.outcome]}. Morgen führst du die nächste Opposition.` : 'Du bist in der Opposition. Ein Antrag, eine Abstimmung: Stimmt die SPD mit dir – oder gegen den eigenen Wunsch?'}</span>
      <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
        {played ? 'Nochmal spielen' : 'Keil treiben'}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </button>
  );
}
