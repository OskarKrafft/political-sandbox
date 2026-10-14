"use client";

import { useMemo } from 'react';
import type { GameState } from '@/lib/types/game-state';
import { chiefOfStaffLine, monthReport } from '@/lib/game-engine/briefing';
import { narrationKey, useNarrationStore } from '@/lib/store/narrationStore';
import { Narrator, PressReview } from '@/components/press/PressReview';

/**
 * The month in voices: the papers' headlines on the month just past and the
 * chief of staff's line — from the Game Master when one answered, otherwise
 * the game's own line. Text only; nothing in the world reads it.
 */
export function MonthVoice({ state }: { state: GameState }) {
  const world = state.world;
  const key = world ? narrationKey(world) : '';
  const written = useNarrationStore(store => (key ? store.entries[key] : undefined));
  const writing = useNarrationStore(store => store.pending === key && !!key);
  const own = useMemo(() => chiefOfStaffLine(world && world.meta.round > world.meta.startRound ? monthReport(state) : null), [state, world]);
  return (
    <div className="space-y-3">
      {written && written.headlines.length > 0 && <PressReview headlines={written.headlines} by={written.by} />}
      <Narrator text={written?.aside ?? own} by={written?.aside ? written.by : undefined} writing={writing && !written} />
    </div>
  );
}
