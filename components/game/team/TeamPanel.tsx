"use client";

import { useMemo, useState } from 'react';
import { Users } from 'lucide-react';
import type { Person, World } from '@/lib/types/world';
import { Button } from '@/components/ui/button';
import { appointmentBlockReason, appointmentPreview } from '@/lib/game-engine/world/people';
import { fieldMatch, officeFit, officeTitle } from '@/lib/game-engine/world/people-core';
import { bench, teamOffices, teamWarnings, type TeamOffice } from '@/lib/game-engine/team';
import { ministersFactor } from '@/lib/game-engine/world/people-core';
import { PersonCard } from './PersonCard';
import { ToneIcon } from '../ReportList';
import { monthLabel } from '@/lib/game-engine/bills';

const selectClass = 'w-full rounded-md border border-input bg-background px-2.5 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function History({ world, person }: { world: World; person: Person }) {
  if (!person.history.length) return null;
  return (
    <details className="mt-3 text-xs">
      <summary className="cursor-pointer text-muted-foreground">Verlauf</summary>
      <ol className="mt-2 space-y-1.5">
        {[...person.history].reverse().slice(0, 8).map((event, index) => (
          <li key={`${event.round}-${index}`} className="flex gap-2">
            <ToneIcon tone={event.tone} className="h-3.5 w-3.5 mt-px" />
            <span><span className="text-muted-foreground">{monthLabel(world, event.round)}:</span> {event.text}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}

/** Choose someone else for an office and see what follows before deciding. */
function Reshuffle({ world, officeId, onAppoint, blocked }: { world: World; officeId: string; onAppoint: (office: string, person: string) => void; blocked: string | null }) {
  const people = world.people!;
  const office = people.offices[officeId];
  const candidates = useMemo(() => Object.values(people.persons)
    .filter(person => person.id !== office.holder)
    .map(person => ({ person, fit: officeFit(person, office), match: fieldMatch(person, office) }))
    .sort((a, b) => b.fit - a.fit), [people, office]);
  const [choice, setChoice] = useState('');
  const preview = choice ? appointmentPreview(world, officeId, choice) : null;
  const reason = blocked ?? (choice ? appointmentBlockReason(world, officeId, choice) : null);
  return (
    <details className="mt-3">
      <summary className="cursor-pointer text-xs font-medium text-primary">Umbesetzen …</summary>
      <div className="mt-2 space-y-2">
        <select className={selectClass} value={choice} onChange={event => setChoice(event.target.value)} aria-label={`Neu besetzen: ${officeTitle(office)}`}>
          <option value="">Person wählen</option>
          {candidates.map(({ person, match }) => (
            <option key={person.id} value={person.id}>{person.name}{office.kind === 'minister' ? (match ? ' – kennt das Fachgebiet' : ' – fachfremd') : ''}</option>
          ))}
        </select>
        {preview && (
          <ul className="space-y-1 text-xs" aria-label="Folgen der Umbesetzung">
            {preview.consequences.map(line => <li key={line} className="flex gap-1.5"><ToneIcon tone="neutral" className="h-3.5 w-3.5 mt-px" />{line}</li>)}
          </ul>
        )}
        {reason && choice && <p className="text-xs text-warning">{reason}</p>}
        <Button size="sm" disabled={!choice || !!reason} onClick={() => { onAppoint(officeId, choice); setChoice(''); }}>Umbesetzen</Button>
      </div>
    </details>
  );
}

function OfficeTile({ world, entry, onAppoint, blocked }: { world: World; entry: TeamOffice; onAppoint: (office: string, person: string) => void; blocked: string | null }) {
  const { office, person, free } = entry;
  const title = officeTitle(office);
  return (
    <li aria-label={`Amt: ${title}`} className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-baseline justify-between gap-2 mb-2">
        <h4 className="font-display font-semibold">{title}</h4>
        {person && <span className="text-xs text-muted-foreground tabular-nums">{free} von {office.slots} {office.slots === 1 ? 'Auftrag' : 'Aufträgen'} frei</span>}
      </div>
      {person ? (
        <PersonCard person={person} role={office.kind === 'minister' && !fieldMatch(person, office) ? 'fachfremd im Ressort' : undefined}>
          <History world={world} person={person} />
        </PersonCard>
      ) : <p className="text-sm text-warning">Unbesetzt: Das Ressort führen nur die Beamten.</p>}
      <Reshuffle world={world} officeId={office.id} onAppoint={onAppoint} blocked={blocked} />
    </li>
  );
}

/**
 * The team (vision pillar 5; data model 2.10): who holds which office, how
 * each develops, who is restless without one. Reshuffles show their
 * consequences before the player decides.
 */
export function TeamPanel({ world, onAppoint, blocked }: { world: World; onAppoint: (office: string, person: string) => void; blocked: string | null }) {
  const offices = teamOffices(world);
  const others = bench(world);
  const warnings = teamWarnings(world);
  const ministers = ministersFactor(world);
  if (!world.people) return null;
  return (
    <section aria-label="Ihr Team" className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold flex items-center gap-2"><Users className="w-5 h-5" aria-hidden="true" />Ihr Team</h2>
        <p className="text-sm text-muted-foreground mt-1 max-w-3xl">
          Wer welches Amt hat, entscheidet, wie viel Ihre Regierung tragen kann, wie Gespräche über Ihre Entwürfe laufen und wie vertreten sich die Flügel fühlen. Menschen wachsen im Amt und an ihren Aufträgen; wer ehrgeizig ist und übergangen wird, wird unruhig.
          {' '}Die Fähigkeiten sind Schätzungen des Spiels, keine Urteile über reale Personen.
        </p>
        {ministers && <p className="text-xs text-muted-foreground mt-2">Gestaltungskraft: {ministers.label} ×{ministers.value.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>}
      </div>
      {warnings.length > 0 && (
        <ul className="space-y-2" aria-label="Unruhe im Team">
          {warnings.map(warning => (
            <li key={warning.text} className="flex gap-2.5 rounded-lg border border-warning/40 bg-warning/5 p-3">
              <ToneIcon tone="warning" className="mt-0.5" />
              <div><p className="text-sm font-medium">{warning.text}</p><p className="text-xs text-muted-foreground mt-0.5">{warning.detail}</p></div>
            </li>
          ))}
        </ul>
      )}
      <div>
        <h3 className="font-display text-base font-semibold mb-3">Ämter</h3>
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {offices.map(entry => <OfficeTile key={entry.office.id} world={world} entry={entry} onAppoint={onAppoint} blocked={blocked} />)}
        </ul>
      </div>
      <div>
        <h3 className="font-display text-base font-semibold mb-1">Ohne Amt</h3>
        <p className="text-xs text-muted-foreground mb-3">Eine Berufung geben Sie oben über „Umbesetzen“ im jeweiligen Amt.</p>
        <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {others.map(person => (
            <li key={person.id}><PersonCard person={person} role="ohne Amt" compact><History world={world} person={person} /></PersonCard></li>
          ))}
        </ul>
      </div>
    </section>
  );
}
