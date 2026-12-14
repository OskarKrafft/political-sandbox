"use client";

import { useMemo } from 'react';
import { ArrowRight, Flame } from 'lucide-react';
import { streakOf } from '@/lib/game-engine/daily';
import { OUTCOME_WORDS } from '@/lib/game-engine/wedge';
import { wedgeChallenge, wedgeNumber, WEDGE_ICONS, WEDGE_NAMES, type WedgeChallenge } from '@/lib/game-engine/wedge-daily';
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
      className="group relative mt-3 block w-full max-w-2xl overflow-hidden rounded-[24px] bg-[#2a1033] p-5 text-left text-white shadow-[0_18px_40px_-18px_rgb(30_8_28/0.7)] transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-safe:hover:-translate-y-0.5 dark:bg-[#3a1746]">
      <span aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-[radial-gradient(circle,rgba(255,92,170,0.4),transparent_65%)]" />
      <span aria-hidden="true" className="pointer-events-none absolute -bottom-20 right-20 h-40 w-40 rounded-full bg-[radial-gradient(circle,rgba(120,220,120,0.22),transparent_65%)]" />
      <span className="relative flex items-center justify-between gap-3 text-[11px] font-bold uppercase tracking-[0.2em] text-[#ffb3d9]">
        <span>Keil des Tages · Nr. {challenge.number}</span>
        {streak > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 normal-case tracking-normal text-[#ffd36b]"><Flame className="h-3.5 w-3.5" aria-hidden="true" />{streak}</span>}
      </span>
      <span className="relative mt-2 flex items-start gap-3">
        <span aria-hidden="true" className="text-4xl leading-none">{WEDGE_ICONS[challenge.party] ?? '🗳️'}</span>
        <span className="min-w-0">
          <span className="block font-display text-2xl font-black leading-tight">{party} gegen Schwarz-Rot</span>
          <span className="mt-1 block text-sm text-white/75">{played ? `Gespielt: ${played.score} Punkte – ${OUTCOME_WORDS[played.outcome]}. Morgen führst du die nächste Opposition.` : 'Du bist in der Opposition. Ein Antrag, eine Abstimmung: Stimmt die SPD mit dir – oder gegen den eigenen Wunsch?'}</span>
        </span>
      </span>
      <span className="relative mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#2a1033] transition-colors group-hover:bg-[#f6e3ef]">
        {played ? 'Nochmal spielen' : 'Keil treiben'}<ArrowRight className="h-4 w-4" aria-hidden="true" />
      </span>
    </button>
  );
}
