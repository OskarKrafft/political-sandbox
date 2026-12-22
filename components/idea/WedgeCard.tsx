"use client";

import { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { streakOf } from '@/lib/game-engine/daily';
import { OUTCOME_WORDS } from '@/lib/game-engine/wedge';
import { wedgeChallenge, wedgeNumber, WEDGE_NAMES, type WedgeChallenge } from '@/lib/game-engine/wedge-daily';
import { loadWedgeResults, todayParts } from '@/lib/daily-results';
import { CalendarHead } from './CalendarHead';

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
      className="start-sheet start-paper flex h-full w-full flex-col bg-card text-left text-card-foreground focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-foreground">
      <CalendarHead className="bg-[#16120A] text-[#FFF6DF]" title={`Keil des Tages · Nr. ${challenge.number}`} streak={streak} />
      <span className="flex flex-1 flex-col px-5 pb-5 pt-4">
        <span className="start-title block text-[1.75rem] sm:text-3xl">{party} gegen Schwarz-Rot</span>
        <span className="mt-3 block flex-1 text-sm leading-snug text-muted-foreground">{played ? `Gespielt: ${played.score} Punkte – ${OUTCOME_WORDS[played.outcome]}. Morgen führst du die nächste Opposition.` : 'Du bist in der Opposition. Ein Antrag, eine Abstimmung: Stimmt die SPD mit dir – oder gegen den eigenen Wunsch?'}</span>
        <span className="mt-5 inline-flex items-center gap-2 text-base font-extrabold">
          {played ? 'Nochmal spielen' : 'Keil treiben'}<ArrowRight className="h-5 w-5" strokeWidth={2.6} aria-hidden="true" />
        </span>
      </span>
    </button>
  );
}
