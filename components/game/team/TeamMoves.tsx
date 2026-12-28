"use client";

import { useState } from 'react';
import { Handshake } from 'lucide-react';
import type { World } from '@/lib/types/world';
import { Button } from '@/components/ui/button';
import { assignmentTitle, freeAssignments, teamOffices } from '@/lib/game-engine/team';
import { ToneIcon } from '../ReportList';
import { GlossaryText } from '../GlossaryText';
import { partWords } from '@/lib/game-engine/reason-words';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { cn } from '@/lib/utils';

/**
 * "Between the cards" (owner, October 2026: your people are your budget):
 * who in the team still has assignments this month, and what this month's
 * assignments achieved. A talk's price can be paid here as well.
 */
export function TeamMoves({ world, onOpen, onAmend, blocked, compact = false, freeClassName }: {
  world: World;
  onOpen: (person?: string) => void;
  onAmend: (proposal: string, actor: string, person: string, scale: number) => void;
  blocked: string | null;
  /** At the simple level the team waits behind one line (the team on duty is beside the month anyway); results always show. */
  compact?: boolean;
  /**
   * Classes for the list of who is free (audit, December 15): where "Dein Team im Dienst" stands beside the month
   * (wide screens), the same people would be listed twice, so the dashboard hides this list there. Results always show.
   */
  freeClassName?: string;
}) {
  const simple = useDetailLevel() === 'simple';
  const [open, setOpen] = useState(false);
  if (!world.people) return null;
  const free = teamOffices(world).filter(entry => entry.person && entry.free > 0);
  const total = freeAssignments(world);
  const done = world.people.assignments.filter(entry => entry.round === world.meta.round);
  const folded = compact && !open && !blocked && free.length > 0;
  return (
    <section aria-label="Aufträge an dein Team" className="space-y-3">
      <div className={cn('space-y-3', freeClassName)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-base font-semibold flex items-center gap-2"><Handshake className="w-4 h-4" aria-hidden="true" />Aufträge an dein Team</h3>
        <span className="text-xs text-muted-foreground tabular-nums">{total} {total === 1 ? 'Auftrag' : 'Aufträge'} frei in diesem Monat</span>
      </div>
      {folded ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-muted-foreground">Gespräche über Entwürfe, Auftritte, Basisarbeit: Sie kosten keinen Monat.</p>
          <Button variant="outline" size="sm" aria-expanded={false} onClick={() => setOpen(true)}>Aufträge vergeben</Button>
        </div>
      ) : blocked ? <p className="text-sm text-muted-foreground">{blocked}</p> : free.length > 0 ? (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))]">
          {free.map(entry => (
            <li key={entry.office.id}>
              <Button variant="outline" size="sm" className="h-auto w-full justify-start whitespace-normal py-1.5 text-left" onClick={() => onOpen(entry.person!.id)} aria-label={`Auftrag an ${entry.person!.name}`}>
                <span className="flex min-w-0 flex-col items-start">
                  <span className="font-medium">{entry.person!.name}</span>
                  <span className="text-[11px] font-normal text-muted-foreground">{entry.office.label} · <span className="whitespace-nowrap">{entry.free} frei</span></span>
                </span>
              </Button>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted-foreground">Dein Team hat alle Aufträge dieses Monats vergeben.</p>}
      </div>
      {done.length > 0 && (
        <ul className="space-y-2" aria-label="Aufträge dieses Monats">
          {done.map(entry => {
            const proposal = entry.task.kind === 'talk' ? world.proposals?.find(candidate => candidate.id === (entry.task as { proposal: string }).proposal) : undefined;
            const amended = proposal?.amendments?.some(amendment => amendment.round === entry.round && amendment.person === entry.person);
            const price = entry.task.kind === 'talk' && entry.price !== undefined && entry.price < 1 && proposal?.status === 'pending' && !amended ? entry.price : null;
            return (
              <li key={entry.id} className="flex gap-2.5 rounded-lg border border-border bg-muted/20 p-3">
                <ToneIcon tone={entry.tone} className="mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{assignmentTitle(world, entry.person, entry.task)}</p>
                  <p className="text-xs text-muted-foreground mt-0.5"><GlossaryText text={entry.outcome} /></p>
                  {price !== null && entry.task.kind === 'talk' && (
                    <Button size="sm" variant="outline" className="mt-2" disabled={!!blocked} onClick={() => onAmend(proposal!.id, (entry.task as { actor: string }).actor, entry.person, price)}>
                      Entwurf auf {simple ? partWords(price) : `${Math.round(price * 100)} %`} abschwächen
                    </Button>
                  )}
                  {amended && <p className="text-xs text-success mt-1">Entwurf geändert.</p>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
