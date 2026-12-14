"use client";

import { useMemo, useSyncExternalStore } from 'react';
import { Award } from 'lucide-react';
import { collectionSnapshot, parseCollection, subscribeCollection } from '@/lib/era-collection';
import { MILESTONE_COUNT, milestoneById, RANKS } from '@/lib/game-engine/milestones';
import { cn } from '@/lib/utils';

const TIER_DOT = { bronze: 'bg-[#b0703a]', silver: 'bg-[#8f9aa8]', gold: 'bg-[#d4a017]' } as const;

/**
 * The player's collection on the start page (December 14, 2026): milestones
 * reached across every game and the best eras behind them — a reason to start
 * another game, with another party or another plan. Before the first game it
 * names what there is to reach.
 */
export function CollectionCard() {
  // Undefined on the server: the card appears once the browser's storage is read.
  const raw = useSyncExternalStore(subscribeCollection, collectionSnapshot, () => undefined);
  const collection = useMemo(() => (raw === undefined ? null : parseCollection(raw)), [raw]);
  if (!collection) return null;
  const ids = Object.keys(collection.milestones).filter(id => milestoneById(id));
  const best = collection.eras[0];
  return (
    <section aria-label="Deine Sammlung" className="mt-6 max-w-xl rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-semibold"><Award className="h-4 w-4 text-primary" aria-hidden="true" />{ids.length ? 'Deine Sammlung' : 'Was es zu erreichen gibt'}</p>
        <span className="font-numeric text-sm text-muted-foreground">{ids.length}/{MILESTONE_COUNT} Meilensteine</span>
      </div>
      {ids.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-1" aria-label="Erreichte Meilensteine">
          {ids.map(id => {
            const definition = milestoneById(id)!;
            return <li key={id} title={definition.title} className={cn('h-3 w-3 rounded-full', TIER_DOT[definition.tier])}><span className="sr-only">{definition.title}</span></li>;
          })}
          {Array.from({ length: Math.max(0, MILESTONE_COUNT - ids.length) }, (_, at) => <li key={`open-${at}`} aria-hidden="true" className="h-3 w-3 rounded-full bg-muted" />)}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-muted-foreground">{MILESTONE_COUNT} Meilensteine vom ersten Gesetz bis zur geänderten Verfassung – und am Ende ein Urteil über deine Ära: von „{RANKS[0].title}“ bis „{RANKS.at(-1)!.title}“.</p>
      )}
      {best && (
        <p className="mt-3 text-sm">
          <span className="text-muted-foreground">Beste Ära: </span>
          <span className="font-semibold">„{best.title}“</span> · {best.partyName} {best.from}–{best.to} · {best.rank} ({best.points})
        </p>
      )}
      {collection.eras.length > 1 && <p className="mt-1 text-xs text-muted-foreground">{collection.eras.length} Ären gespielt.</p>}
    </section>
  );
}
