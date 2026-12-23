"use client";

import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { Person, PersonId, World } from '@/lib/types/world';
import { mediaStrength, TV_SHOW, tvSlot } from '@/lib/game-engine/press-screen';
import { Portrait } from '@/components/people/Portrait';
import { Panel } from '../parts';

/** The month's seat in the studio: the chair stands empty, and whoever is tapped takes it (the live interview opens). */
export function TvRequest({ world, onStart, onOwnMove, blocked }: { world: World; onStart: (person: PersonId) => void; onOwnMove: (text: string) => void; blocked: string | null }) {
  const slot = tvSlot(world);
  const [declined, setDeclined] = useState(false);
  const open = !slot.usedBy && !declined;
  const guest = (person: Person, reason: string | null) => (
    <button key={person.id} type="button" disabled={!!reason || !!blocked} onClick={() => onStart(person.id)} aria-label={`${person.name} ins Studio, ${mediaStrength(world, person)} vor der Kamera`}
      className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-border bg-card/90 p-2 text-left hover:border-primary/60 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60">
      <Portrait person={{ ...person, party: world.meta.player }} size="lg" />
      <span className="min-w-0"><span className="block truncate text-sm font-semibold">{person.name.split(' ').at(-1)}</span><span className="line-clamp-3 text-xs leading-tight text-muted-foreground">{reason ?? `${mediaStrength(world, person)} vor der Kamera`}</span></span>
    </button>
  );
  return (
    <Panel label="Anfragen" className="overflow-hidden p-0 sm:p-0">
      <div className="relative h-28">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/events/tv-studio.jpg" alt="" className="absolute inset-0 h-full w-full object-cover object-[50%_70%]" />
        <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
        <div className="absolute inset-x-4 bottom-2.5 flex items-end justify-between gap-3 text-white">
          <h2 className="font-serif text-2xl leading-none">{TV_SHOW.name} {TV_SHOW.accent}</h2>
          <span className="text-xs text-white/85">{TV_SHOW.time}, live</span>
        </div>
      </div>
      <div className="space-y-2.5 p-4">
        {open ? (
          <>
            <p className="text-sm">{TV_SHOW.host} lädt ein. Wer geht?</p>
            <div className="flex gap-2">{slot.chair && guest(slot.chair, slot.chairBlocked)}{slot.best && guest(slot.best, null)}</div>
            {blocked && <p className="text-xs text-warning">{blocked}</p>}
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setDeclined(true)} className="min-h-11 rounded-lg px-2 text-sm font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">Absagen</button>
              <button type="button" onClick={() => onOwnMove(`Zur Einladung in „${TV_SHOW.name} ${TV_SHOW.accent}“: `)} className="ml-auto flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"><Sparkles className="h-4 w-4" aria-hidden="true" />Eigener Zug</button>
            </div>
          </>
        ) : <p className="text-sm text-muted-foreground">{slot.usedBy ? `${slot.usedBy} war diesen Monat im Studio.` : 'Abgesagt. Die Sendung läuft ohne deine Partei.'}</p>}
      </div>
    </Panel>
  );
}
