"use client";

/** A reshuffle being tried: where the person could go, and, once a seat is chosen on the board, what would follow. */

import { ArrowRight, X } from 'lucide-react';
import type { Person, World } from '@/lib/types/world';
import { Portrait } from '@/components/people/Portrait';
import { Button } from '@/components/ui/button';
import { officeFit, officeTitle } from '@/lib/game-engine/world/people-core';
import { GlossaryText } from '@/components/game/GlossaryText';
import { appointmentBlockReason, appointmentPreview } from '@/lib/game-engine/world/people';
import { fitVerdict } from '@/lib/game-engine/team';
import { cn } from '@/lib/utils';
import { fitWord } from './TeamBoard';

const TONE = { good: 'text-primary', neutral: 'text-muted-foreground', weak: 'text-warning' } as const;

export function TrialPanel({ world, person, target, blocked, onSeat, onTake, onClose }: {
  world: World;
  person: Person;
  target: string | null;
  /** Why nothing can be changed this moment, or null. */
  blocked: string | null;
  onSeat: (office: string | null) => void;
  onTake: () => void;
  onClose: () => void;
}) {
  const people = world.people!;
  const office = target ? people.offices[target] : null;
  const holder = office?.holder ? people.persons[office.holder] : null;
  const barred = target ? appointmentBlockReason(world, target, person.id) : null;
  const best = Object.values(people.offices).filter(entry => !appointmentBlockReason(world, entry.id, person.id))
    .sort((a, b) => officeFit(person, b) - officeFit(person, a)).slice(0, 3);
  return (
    <section aria-label={`Umbesetzung ausprobieren: ${person.name}`} className="rounded-2xl border border-foreground/40 bg-card p-4 shadow-[0_-12px_30px_-12px_rgb(0_0_0/0.6)] xl:p-5 xl:shadow-none">
      <div className="flex items-center gap-3">
        <Portrait person={person} size="md" />
        <h2 className="min-w-0 flex-1 font-sans text-sm font-semibold leading-snug">
          {office ? <>{person.name} <ArrowRight className="inline h-3.5 w-3.5 text-muted-foreground" aria-label="wird" /> {officeTitle(office)}</> : `Wohin mit ${person.name}?`}
          {office && !barred && <span className="block text-xs font-normal"><span className={TONE[fitVerdict(person, office).tone]}>{fitVerdict(person, office).text}</span>{holder && <span className="text-muted-foreground"> (heute {holder.name}: {fitVerdict(holder, office).text})</span>}</span>}
        </h2>
        <button type="button" onClick={onClose} aria-label="Ausprobieren beenden" className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"><X className="h-4 w-4" aria-hidden="true" /></button>
      </div>
      {!office && (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Passt am besten">
          {best.map(entry => {
            const fit = fitWord(person, entry);
            return <li key={entry.id}><button type="button" onClick={() => onSeat(entry.id)} className="min-h-9 rounded-full border border-border px-3 text-xs font-semibold hover:border-foreground/60 focus-visible:outline-2 focus-visible:outline-primary">{officeTitle(entry).replace(/^Ministerium /, '')} <span className={cn('font-medium', TONE[fit.tone])}>{fit.word}</span></button></li>;
          })}
        </ul>
      )}
      {office && !barred && <ul className="mt-3 max-h-[20vh] space-y-1 overflow-y-auto text-xs leading-relaxed text-muted-foreground xl:max-h-none" aria-label="Folgen">{appointmentPreview(world, office.id, person.id).consequences.map(line => <li key={line}><GlossaryText text={line} /></li>)}</ul>}
      {office && (barred ?? blocked) && <p className="mt-2 text-xs text-warning">{barred ?? blocked}</p>}
      {office && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={() => onSeat(null)}>Zurück</Button>
          <Button disabled={!!(barred ?? blocked)} onClick={onTake}>{holder ? 'Umbesetzen' : 'Besetzen'}</Button>
        </div>
      )}
    </section>
  );
}
