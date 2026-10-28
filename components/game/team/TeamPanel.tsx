"use client";

import { useMemo, useState } from 'react';
import { Landmark, Users } from 'lucide-react';
import type { Person, World } from '@/lib/types/world';
import { Button } from '@/components/ui/button';
import { appointmentBlockReason, appointmentPreview } from '@/lib/game-engine/world/people';
import { fieldMatch, officeFit, officeTitle } from '@/lib/game-engine/world/people-core';
import { beliefs, beliefSource, bench, figureGroups, fitVerdict, teamOffices, teamWarnings, type TeamOffice } from '@/lib/game-engine/team';
import { DragHandle, DropZone, OfficeBoard, type BoardPerson } from '@/components/people/OfficeBoard';
import { ministersFactor } from '@/lib/game-engine/world/people-core';
import { Monogram, PersonCard } from './PersonCard';
import { ContestCard } from './ContestCard';
import { ToneIcon } from '../ReportList';
import { monthLabel } from '@/lib/game-engine/bills';
import { relationsOf } from '@/lib/game-engine/world/relations';

const selectClass = 'w-full rounded-md border border-input bg-background px-2.5 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** Relations (rivalries first) and, on demand, the person's career and what happened to them (October 27: people with history). */
function History({ world, person }: { world: World; person: Person }) {
  const relations = relationsOf(world, person.id);
  const career = person.career ?? [];
  if (!person.history.length && !relations.length) return null;
  return (
    <>
      {relations.length > 0 && (
        <p className="mt-2 text-xs" aria-label={`Beziehungen: ${person.name}`}>
          {relations.slice(0, 3).map((entry, index) => (
            <span key={entry.id} className={entry.label === 'Rivalität' ? 'text-warning' : entry.label === 'Spannungen' ? 'text-muted-foreground' : 'text-success'}>
              {index > 0 && <span className="text-muted-foreground"> · </span>}{entry.label} mit {entry.name}
            </span>
          ))}
        </p>
      )}
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer text-muted-foreground">Verlauf{career.length ? ' und Laufbahn' : ''}</summary>
        {career.length > 0 && (
          <p className="mt-2 text-muted-foreground">Laufbahn: {career.map(entry => `${entry.label} (${monthLabel(world, entry.from)}${entry.to !== undefined ? `–${monthLabel(world, entry.to)}` : ' bis heute'})`).join(' · ')}</p>
        )}
        <ol className="mt-2 space-y-1.5">
          {[...person.history].reverse().slice(0, 8).map((event, index) => (
            <li key={`${event.round}-${index}`} className="flex gap-2">
              <ToneIcon tone={event.tone} className="h-3.5 w-3.5 mt-px" />
              <span><span className="text-muted-foreground">{monthLabel(world, event.round)}:</span> {event.text}</span>
            </li>
          ))}
        </ol>
      </details>
    </>
  );
}

/** Choose someone else for an office and see what follows before deciding. */
function Reshuffle({ world, officeId, onAppoint, blocked, preset, onDone }: {
  world: World; officeId: string; onAppoint: (office: string, person: string) => void; blocked: string | null;
  /** The person dropped on this office: the choice opens with them and their consequences. */
  preset?: string;
  onDone?: () => void;
}) {
  const people = world.people!;
  const office = people.offices[officeId];
  const candidates = useMemo(() => Object.values(people.persons)
    .filter(person => person.id !== office.holder)
    .map(person => ({ person, fit: officeFit(person, office), match: fieldMatch(person, office) }))
    .sort((a, b) => b.fit - a.fit), [people, office]);
  const [choice, setChoice] = useState(preset ?? '');
  const preview = choice ? appointmentPreview(world, officeId, choice) : null;
  const reason = blocked ?? (choice ? appointmentBlockReason(world, officeId, choice) : null);
  return (
    <details className="mt-3" open={preset ? true : undefined}>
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
        <div className="flex gap-2">
          <Button size="sm" disabled={!choice || !!reason} onClick={() => { onAppoint(officeId, choice); setChoice(''); onDone?.(); }}>Umbesetzen</Button>
          {preset && <Button size="sm" variant="ghost" onClick={() => { setChoice(''); onDone?.(); }}>Verwerfen</Button>}
        </div>
      </div>
    </details>
  );
}

/** A person's convictions for their card (G29). */
const beliefsOf = (world: World, person: Person) => ({ lines: beliefs(world, person).map(belief => belief.text), source: beliefSource(world, person) });

/** One of the other parties' leading figures: role, standing, convictions and what they did lately. */
function FigureCard({ world, person }: { world: World; person: Person }) {
  const own = beliefs(world, person);
  const last = person.history.at(-1);
  return (
    <li aria-label={`Person: ${person.name}`} className="rounded-xl border border-border bg-background p-3">
      <div className="flex items-start gap-2.5">
        <Monogram person={person} size="sm" />
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-tight">{person.name}{person.leads && <span className="ml-1.5 rounded bg-muted px-1 py-0.5 text-[10px] font-normal text-muted-foreground align-middle">führt die Partei</span>}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{person.role ?? person.background}{person.left ? ` · bis ${monthLabel(world, person.left.round)} ${world.actors[person.left.from]?.displayName ?? person.left.from}` : ''}</p>
          <p className="text-xs text-muted-foreground mt-0.5">Beliebtheit <span className="tabular-nums text-foreground">{Math.round(person.popularity)}</span> · Ehrgeiz {person.ambition >= 15 ? 'hoch' : person.ambition >= 12 ? 'mittel' : 'gering'}</p>
          {own.length > 0 && <p className="text-xs text-muted-foreground mt-1">{own.map(belief => belief.text).join('; ')}</p>}
          {last && <p className="text-xs mt-1 flex gap-1.5"><ToneIcon tone={last.tone} className="h-3.5 w-3.5 mt-px" /><span><span className="text-muted-foreground">{monthLabel(world, last.round)}:</span> {last.text}</span></p>}
        </div>
      </div>
    </li>
  );
}

function OfficeTile({ world, entry, onAppoint, blocked, dragging, dropped, onDone }: {
  world: World; entry: TeamOffice; onAppoint: (office: string, person: string) => void; blocked: string | null;
  dragging: BoardPerson | null;
  /** Someone dropped here, waiting for the player to confirm. */
  dropped?: string;
  onDone: () => void;
}) {
  const { office, person, free, slots, also } = entry;
  const title = officeTitle(office);
  const candidate = dragging && dragging.id !== person?.id ? world.people!.persons[dragging.id] : undefined;
  const hint = candidate ? fitVerdict(candidate, office) : null;
  return (
    <li aria-label={`Amt: ${title}`} className="list-none">
      <DropZone id={office.id} hint={hint?.text} tone={hint?.tone} className="h-full rounded-2xl">
        <div className="h-full rounded-2xl border border-border bg-card p-4">
          <div className="flex items-baseline justify-between gap-2 mb-2">
            <h4 className="font-display font-semibold">{title}</h4>
            <span className="flex items-center gap-1">
              {person && <span className="text-xs text-muted-foreground tabular-nums">{free} von {slots} {slots === 1 ? 'Auftrag' : 'Aufträgen'} frei</span>}
              {person && <DragHandle person={{ id: person.id, name: person.name, party: person.party, real: person.real }} />}
            </span>
          </div>
          {person ? (
            <PersonCard person={person} role={[also ? `zugleich ${also}` : '', office.kind === 'minister' && !fieldMatch(person, office) ? 'fachfremd im Ressort' : ''].filter(Boolean).join(' · ') || undefined} beliefs={beliefsOf(world, person)}>
              <History world={world} person={person} />
            </PersonCard>
          ) : <p className="text-sm text-warning">{office.kind === 'minister' ? 'Unbesetzt: Das Ressort führen nur die Beamten.' : 'Unbesetzt.'}</p>}
          <Reshuffle key={dropped ?? 'none'} world={world} officeId={office.id} onAppoint={onAppoint} blocked={blocked} preset={dropped} onDone={onDone} />
        </div>
      </DropZone>
    </li>
  );
}

/**
 * The team (vision pillar 5; data model 2.10): who holds which office, how
 * each develops, who is restless without one. Reshuffles show their
 * consequences before the player decides.
 */
export function TeamPanel({ world, onAppoint, onBack, blocked }: {
  world: World;
  onAppoint: (office: string, person: string) => void;
  /** Back a side in a challenge for the chair, or stay neutral (null). */
  onBack?: (person: string | null) => void;
  blocked: string | null;
}) {
  const offices = teamOffices(world);
  const others = bench(world);
  const warnings = teamWarnings(world);
  const ministers = ministersFactor(world);
  const groups = figureGroups(world);
  const [dropped, setDropped] = useState<{ office: string; person: string } | null>(null);
  const boardPeople = useMemo(() => new Map(Object.values(world.people?.persons ?? {}).map(person => [person.id, { id: person.id, name: person.name, party: person.party, real: person.real }])), [world.people]);
  if (!world.people) return null;
  const officeTitles = new Map(offices.map(entry => [entry.office.id, officeTitle(entry.office)]));
  return (
    <section aria-label="Ihr Team" className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold flex items-center gap-2"><Users className="w-5 h-5" aria-hidden="true" />Ihr Team</h2>
        <p className="text-sm text-muted-foreground mt-1 max-w-3xl">
          Sie managen die Partei; Ihre Leute haben ein Eigenleben. Wer welches Amt hat, entscheidet, wie viel Ihre Regierung tragen kann, wie Gespräche über Ihre Entwürfe laufen und wie vertreten sich die Flügel fühlen. Menschen wachsen im Amt und an ihren Aufträgen; wer ehrgeizig ist und übergangen wird, wird unruhig.
          {' '}Die Fähigkeiten sind Schätzungen des Spiels, keine Urteile über reale Personen.
        </p>
        {ministers && <p className="text-xs text-muted-foreground mt-2">Gestaltungskraft: {ministers.label} ×{ministers.value.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>}
      </div>
      {onBack && <ContestCard world={world} onBack={onBack} blocked={blocked} />}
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
      <OfficeBoard
        people={boardPeople}
        placeName={id => officeTitles.get(id) ?? id}
        onDrop={(person, place) => { if (officeTitles.has(place) && world.people!.offices[place]?.holder !== person) setDropped({ office: place, person }); }}
      >
        {dragging => (
          <>
            <div>
              <h3 className="font-display text-base font-semibold mb-1">Ämter</h3>
              <p className="text-xs text-muted-foreground mb-3">Ziehen Sie jemanden am Griff auf ein Amt: Sie sehen die Folgen, bevor Sie umbesetzen. Oder wählen Sie unter „Umbesetzen …“.</p>
              <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
                {offices.map(entry => <OfficeTile key={entry.office.id} world={world} entry={entry} onAppoint={onAppoint} blocked={blocked} dragging={dragging} dropped={dropped?.office === entry.office.id ? dropped.person : undefined} onDone={() => setDropped(null)} />)}
              </ul>
            </div>
            <div>
              <h3 className="font-display text-base font-semibold mb-1">Ohne Amt</h3>
              <p className="text-xs text-muted-foreground mb-3">Am Griff in ein Amt ziehen – oder oben über „Umbesetzen“ im jeweiligen Amt.</p>
              <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
                {others.map(person => (
                  <li key={person.id} className="relative">
                    <DragHandle person={boardPeople.get(person.id)!} className="absolute right-2 top-2 z-10" />
                    <PersonCard person={person} role="ohne Amt" compact beliefs={beliefsOf(world, person)}><History world={world} person={person} /></PersonCard>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </OfficeBoard>
      {groups.length > 0 && (
        <div aria-label="Köpfe der anderen Parteien">
          <h3 className="font-display text-base font-semibold mb-1 flex items-center gap-2"><Landmark className="w-4 h-4" aria-hidden="true" />Köpfe der anderen Parteien</h3>
          <p className="text-xs text-muted-foreground mb-3 max-w-3xl">
            Sie handeln auch: beziehen Stellung zu Entwürfen, stimmen abweichend, fordern ihre Führung heraus. Ihre Rollen sind der Stand zu Spielbeginn; was sie im Spiel tun, ist Fiktion. Ehrgeiz und Überzeugungen sind Schätzungen des Spiels.
          </p>
          <div className="space-y-4">
            {groups.map(group => (
              <div key={group.party}>
                <h4 className="text-sm font-medium mb-2">{group.name}</h4>
                <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
                  {group.figures.map(person => <FigureCard key={person.id} world={world} person={person} />)}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
