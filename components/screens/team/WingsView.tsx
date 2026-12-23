"use client";

/**
 * "Flügel": the members as figures, one for a tenth of the party, in their wing's colour, standing as near to the
 * leadership as the wing's mood puts them (the month report's grammar). A tap opens what the wing cares about, who
 * carries it, and the talk as the move.
 */

import { useState } from 'react';
import { ChevronDown, MessageSquare } from 'lucide-react';
import type { World } from '@/lib/types/world';
import { Figure } from '@/components/common/Figure';
import { Portrait } from '@/components/people/Portrait';
import { Button } from '@/components/ui/button';
import { officeOf } from '@/lib/game-engine/world/people-core';
import { wingWeights, type WingWeight } from '@/lib/game-engine/team-screen';
import { cn } from '@/lib/utils';
import { Panel, ShareBar } from '../parts';
import type { TeamActions } from './AemterView';
import { wingParts, wingText } from './wing-colors';

const moodWord = (mood: number) => (mood >= 65 ? 'zufrieden' : mood >= 50 ? 'abwartend' : mood >= 35 ? 'unruhig' : 'aufgebracht');
const share = (value: number) => `${Math.round(value * 100)} %`;

export function WingsView({ world, actions }: { world: World; actions: TeamActions }) {
  const wings = wingWeights(world);
  // The wing that stands furthest away is the one to look at first.
  const [open, setOpen] = useState<string | null>(() => [...wings].sort((a, b) => a.mood - b.mood)[0]?.id ?? null);
  if (!wings.length) return <Panel><p className="text-sm text-muted-foreground">Deine Partei hat im Spiel keine Flügel als eigene Akteure.</p></Panel>;
  return (
    <Panel label="Flügel">
      <div aria-hidden="true" className="grid grid-cols-[7.2rem_minmax(0,1fr)_1rem] gap-x-2 text-[11px] text-muted-foreground sm:grid-cols-[13rem_minmax(0,1fr)_1rem] sm:gap-x-4">
        <span /><span className="flex justify-between"><span>gegen dich</span><span>hinter dir</span></span><span />
      </div>
      <div className="divide-y divide-border">{wings.map(wing => <Wing key={wing.id} world={world} wing={wing} actions={actions} open={open === wing.id} onToggle={() => setOpen(current => (current === wing.id ? null : wing.id))} />)}</div>
      <div className="mt-3 border-t border-border pt-3">
        <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
          Mitglieder<ShareBar height="h-2.5" parts={wingParts(wings, wing => wing.share)} />
          Ämter<ShareBar height="h-2.5" parts={wingParts(wings, wing => wing.officeShare)} />
        </div>
      </div>
    </Panel>
  );
}

function Wing({ world, wing, actions, open, onToggle }: { world: World; wing: WingWeight; actions: TeamActions; open: boolean; onToggle: () => void }) {
  const people = world.people;
  const close = people ? Object.values(people.persons).filter(person => person.wing === wing.id && !person.left && !officeOf(people, person.id)) : [];
  const crowd = Math.max(1, Math.round(wing.share * 10));
  return (
    <section aria-label={wing.name}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="grid w-full grid-cols-[7.2rem_minmax(0,1fr)_1rem] items-end gap-x-2 pb-2.5 pt-3 text-left focus-visible:outline-2 focus-visible:outline-primary sm:grid-cols-[13rem_minmax(0,1fr)_1rem] sm:gap-x-4">
        <span className="min-w-0">
          <span className="block text-sm font-semibold leading-tight">{wing.name}</span>
          <span className="block text-xs text-muted-foreground"><span className={cn('font-medium', wing.mood < 45 ? 'text-warning' : 'text-primary')}>{moodWord(wing.mood)}</span> · {share(wing.share)}</span>
        </span>
        {/* The crowd keeps clear of both ends: its middle stands where the mood is. */}
        <span aria-hidden="true" className="relative block h-12 border-b border-input px-8">
          <span className="relative block h-full">
            <span className={cn('absolute bottom-px flex -translate-x-1/2 transition-[left] duration-700', wingText(wing.id))} style={{ left: `${Math.min(100, Math.max(0, wing.mood))}%` }}>
              {Array.from({ length: crowd }, (_, index) => <span key={index} className={cn('block', index > 0 && '-ml-1.5', index % 2 === 1 && 'mb-1')}><Figure className="h-9" /></span>)}
            </span>
          </span>
        </span>
        <ChevronDown aria-hidden="true" className={cn('mb-1 size-4 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="tab-in space-y-3 pb-4 text-sm">
          <p className="text-muted-foreground">{wing.identity}</p>
          <p className="text-xs">Wichtig: {wing.cares.join(' · ')}</p>
          {wing.inOffice.length ? <ul aria-label="In Ämtern" className="flex flex-wrap gap-x-4 gap-y-2">{wing.inOffice.map(person => <li key={person.id} className="flex items-center gap-2 text-xs"><Portrait person={person} size="sm" />{person.name}</li>)}</ul>
            : <p className="text-xs text-warning">Niemand im Amt. Ein Flügel ohne Amt fühlt sich schnell übergangen.</p>}
          {close.length > 0 && <p className="text-xs text-muted-foreground">Ohne Amt: {close.map(person => person.name).join(', ')}</p>}
          {actions.onAssignment && (
            <Button variant="outline" size="sm" className="min-h-10 gap-2" disabled={!!actions.blocked} title={actions.blocked ?? undefined} onClick={() => actions.onAssignment!({ task: { kind: 'base', target: wing.id } })}>
              <MessageSquare className="h-4 w-4" aria-hidden="true" />Gespräch mit dem Flügel
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
