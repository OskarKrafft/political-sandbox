"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Award, Flag, PartyPopper, X } from 'lucide-react';
import type { GameState } from '@/lib/types/game-state';
import { GROUP_LABELS, legacyPoints, milestones, nextMilestones, rankFor, TIER_LABELS, TIER_POINTS, type MilestoneGroup, type MilestoneStatus } from '@/lib/game-engine/milestones';
import { forming } from '@/lib/game-engine/Campaign';
import { adoptGame, collectionSnapshot, markMilestones, parseCollection, subscribeCollection, unseenMilestones } from '@/lib/era-collection';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

const TIER_DOT: Record<MilestoneStatus['tier'], string> = { bronze: 'bg-[#b0703a]', silver: 'bg-[#8f9aa8]', gold: 'bg-[#d4a017]' };

/** The milestones of the game in play, computed once per state. */
export function useMilestones(state: GameState) {
  return useMemo(() => {
    const statuses = milestones(state);
    const points = legacyPoints(statuses);
    const { rank, next, toNext } = rankFor(points);
    return { statuses, points, rank, nextRank: next, toNext, upcoming: nextMilestones(state, statuses) };
  }, [state]);
}

/**
 * The legacy in the cockpit (December 14, 2026): the era's rank so far, the
 * points to the next one and the three closest milestones with what they
 * still need — direction for a long game. Everything opens in one dialog,
 * which also lets the player step down and draw the balance.
 */
export function MilestoneCard({ state, onResign }: { state: GameState; onResign: () => void }) {
  const { statuses, points, rank, nextRank, toNext, upcoming: next } = useMilestones(state);
  const [open, setOpen] = useState(false);
  if (!state.world || !statuses.length) return null;
  const done = statuses.filter(status => status.done).length;
  const span = nextRank ? nextRank.min - rank.min : 1;
  return (
    <section aria-label="Dein Vermächtnis" className="rounded-2xl border border-border bg-card p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Dein Vermächtnis</h3>
        <Button variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={() => setOpen(true)}><Award className="h-3.5 w-3.5" aria-hidden="true" />{done}/{statuses.length}</Button>
      </div>
      <p className="font-display text-lg font-bold leading-tight">{rank.title}</p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="img" aria-label={nextRank ? `${points} Punkte, ${toNext} bis „${nextRank.title}“` : `${points} Punkte, höchster Rang`}>
        <div className="h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${Math.round(Math.max(0.04, nextRank ? (points - rank.min) / span : 1) * 100)}%` }} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{points} Punkte{nextRank ? ` · noch ${toNext} bis „${nextRank.title}“` : ''}</p>
      {next.length > 0 && (
        <ul className="mt-3 space-y-2.5" aria-label="Nächste Meilensteine">
          {next.map(status => <NextLine key={status.id} status={status} />)}
        </ul>
      )}
      <Button variant="outline" size="sm" className="mt-3 w-full" onClick={() => setOpen(true)}>Alle Meilensteine</Button>
      <MilestonesDialog open={open} onOpenChange={setOpen} statuses={statuses} points={points} rankTitle={rank.title} onResign={forming(state) || state.campaign.result ? undefined : () => { setOpen(false); onResign(); }} />
    </section>
  );
}

function NextLine({ status }: { status: MilestoneStatus }) {
  return (
    <li>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="flex min-w-0 items-center gap-1.5 font-medium"><span className={cn('h-2 w-2 shrink-0 rounded-full', TIER_DOT[status.tier])} aria-hidden="true" /><span className="truncate">{status.title}</span></span>
        <span className="shrink-0 font-numeric text-xs text-muted-foreground">+{TIER_POINTS[status.tier]}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true"><div className="h-full rounded-full bg-primary/70" style={{ width: `${Math.round(Math.max(0.03, status.progress) * 100)}%` }} /></div>
      <p className="mt-0.5 text-xs text-muted-foreground">{status.hint}</p>
    </li>
  );
}

function MilestonesDialog({ open, onOpenChange, statuses, points, rankTitle, onResign }: {
  open: boolean; onOpenChange: (open: boolean) => void; statuses: MilestoneStatus[]; points: number; rankTitle: string; onResign?: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const groups = useMemo(() => {
    const by = new Map<MilestoneGroup, MilestoneStatus[]>();
    for (const status of statuses) by.set(status.group, [...(by.get(status.group) ?? []), status]);
    return [...by.entries()];
  }, [statuses]);
  return (
    <Dialog open={open} onOpenChange={next => { if (!next) setConfirm(false); onOpenChange(next); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Meilensteine</DialogTitle>
          <DialogDescription>{statuses.filter(status => status.done).length} von {statuses.length} erreicht · {points} Punkte · {rankTitle}. Bronze zählt {TIER_POINTS.bronze}, Silber {TIER_POINTS.silver}, Gold {TIER_POINTS.gold} Punkte. Sie belohnen das Handwerk, keine Richtung: Jedes Gesetz zählt, was immer es tut.</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          {groups.map(([group, list]) => (
            <section key={group} aria-label={GROUP_LABELS[group]}>
              <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{GROUP_LABELS[group]}</h3>
              <ul className="mt-2 space-y-2">
                {list.map(status => (
                  <li key={status.id} className={cn('rounded-xl border p-3', status.done ? 'border-primary/40 bg-primary/5' : 'border-border')}>
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-sm font-semibold"><span className={cn('h-2 w-2 shrink-0 rounded-full', TIER_DOT[status.tier])} aria-hidden="true" />{status.done ? '★ ' : ''}{status.title}</p>
                      <span className="shrink-0 text-xs text-muted-foreground">{TIER_LABELS[status.tier]} · {TIER_POINTS[status.tier]}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{status.description}</p>
                    {!status.done && <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true"><div className="h-full rounded-full bg-primary/60" style={{ width: `${Math.round(Math.max(0.03, status.progress) * 100)}%` }} /></div>}
                    <p className={cn('mt-1 text-xs', status.done ? 'text-primary' : 'text-foreground/80')}>{status.done ? `Erreicht: ${status.hint}` : status.hint}</p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {onResign && (
            <section aria-label="Abtreten" className="rounded-xl border border-dashed border-border p-3">
              <p className="text-sm font-semibold">Bilanz ziehen</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Du kannst jederzeit abtreten. Dann endet das Spiel, und du siehst deine Ära: was sich verändert hat, für wen und zu welchem Preis. Ziele, die bis zur Wahl laufen, gelten dann als nicht erreicht.</p>
              {confirm
                ? <div className="mt-2 flex flex-wrap gap-2"><Button variant="destructive" size="sm" onClick={onResign}><Flag className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />Ja, abtreten</Button><Button variant="ghost" size="sm" onClick={() => setConfirm(false)}>Weiterspielen</Button></div>
                : <Button variant="outline" size="sm" className="mt-2" onClick={() => setConfirm(true)}>Abtreten und Bilanz ziehen</Button>}
            </section>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * A milestone reached since the player last looked: a banner at the top of
 * the month (vision 9.1: achievements deserve proportionate feedback grounded
 * in actual events). Each one is celebrated once per game.
 */
export function MilestoneCelebration({ state }: { state: GameState }) {
  const { statuses, points, rank } = useMilestones(state);
  const gameId = state.gameId;
  const party = state.world?.meta.player ?? '';
  const reached = useMemo(() => statuses.filter(status => status.done).map(status => status.id), [statuses]);
  const raw = useSyncExternalStore(subscribeCollection, collectionSnapshot, () => null);
  // A game the collection does not know yet is adopted silently (writes to the browser's storage, no state of React).
  useEffect(() => { if (gameId) adoptGame(gameId, reached); }, [gameId, reached]);
  const fresh = useMemo(() => {
    if (!gameId) return [];
    const ids = unseenMilestones(parseCollection(raw), gameId, reached);
    return statuses.filter(status => ids.includes(status.id));
  }, [raw, gameId, reached, statuses]);
  if (!fresh.length || !gameId) return null;
  const gained = fresh.reduce((sum, status) => sum + TIER_POINTS[status.tier], 0);
  const dismiss = () => { markMilestones(gameId, fresh.map(status => status.id), party); };
  return (
    <section role="status" aria-label="Meilenstein erreicht" className="animate-fade-in overflow-hidden rounded-2xl border-2 border-primary/40 bg-gradient-to-br from-primary/15 via-card to-card p-4">
      <div className="flex items-start gap-3">
        <PartyPopper className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">{fresh.length === 1 ? 'Meilenstein erreicht' : `${fresh.length} Meilensteine erreicht`} · +{gained} Punkte</p>
          <ul className="mt-1 space-y-1">
            {fresh.map(status => (
              <li key={status.id}>
                <p className="font-display text-lg font-bold leading-tight"><span className={cn('mr-1.5 inline-block h-2.5 w-2.5 rounded-full align-middle', TIER_DOT[status.tier])} aria-hidden="true" />{status.title}</p>
                <p className="text-sm text-muted-foreground">{status.description}</p>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">Dein Vermächtnis: {points} Punkte · {rank.title}</p>
        </div>
        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={dismiss} aria-label="Schließen"><X className="h-4 w-4" /></Button>
      </div>
    </section>
  );
}
