"use client";

import { useState } from 'react';
import type { World } from '@/lib/types/world';
import { Portrait } from '@/components/people/Portrait';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { governedLaender, levelName, nextGeneration, partyStructure, wingWeights, type Column, type Level, type StructureCell } from '@/lib/game-engine/team-screen';
import { GmMove, Panel, PanelTitle, Segmented, ShareBar } from '../parts';
import { wingBg } from './wing-colors';

const COLUMNS: { id: Column; label: string; sub: string }[] = [
  { id: 'government', label: 'Regierung', sub: 'wenn ihr regiert' },
  { id: 'group', label: 'Fraktion', sub: 'im Parlament' },
  { id: 'party', label: 'Partei', sub: 'Vorstände und Basis' },
  { id: 'youth', label: 'Jugend', sub: 'die Nächsten' },
];
const LEVELS: Level[] = ['bund', 'laender', 'kommunen'];

function Cell({ cell, active, showWings, onSelect }: { cell: StructureCell; active: boolean; showWings: boolean; onSelect: () => void }) {
  return (
    <button type="button" onClick={onSelect} aria-pressed={active}
      className={cn('flex h-full min-h-[132px] w-full flex-col rounded-xl border p-3 text-left transition-colors',
        active ? 'border-primary/70 bg-primary/10' : 'border-border bg-background/40 hover:border-primary/40', cell.unmodelled && !cell.people.length && 'border-dashed')}>
      <span className="text-sm font-semibold leading-snug">{cell.title}</span>
      {cell.lines.map(line => <span key={line} className="mt-0.5 text-xs text-muted-foreground">{line}</span>)}
      <span className="mt-auto flex items-center gap-1 pt-3">
        {cell.people.slice(0, 3).map(person => <Portrait key={person.id} person={person} size="xs" />)}
        {cell.people.length > 3 && <span className="text-xs text-muted-foreground">+{cell.people.length - 3}</span>}
        {cell.unmodelled && !cell.people.length && <span className="text-[11px] text-muted-foreground/80">noch nicht im Modell</span>}
      </span>
      {showWings && <ShareBar className="mt-2" height="h-[3px]" parts={cell.wings.map(wing => ({ share: wing.share, className: cn(wingBg(wing.id), cell.fromParty && 'opacity-40') }))} />}
    </button>
  );
}

/** The Länder where the party governs: who leads, the Bundesrat votes, and how each would vote on the party's bill. */
function LaenderDetail({ world, onOwnMove }: { world: World; onOwnMove?: (text: string) => void }) {
  const { lands, leads, proposal } = governedLaender(world);
  const party = world.actors[world.meta.player]?.displayName ?? world.meta.player;
  const opposed = lands.filter(land => land.vote && land.vote !== 'yes').length;
  // An objection law needs no yes, only no objection (screen audit 2: "sagen heute nicht Ja" read as a threat to a bill that passes).
  const objection = !!proposal && !!world.procedures?.[proposal.procedure]?.stages.some(stage => stage.kind === 'bundesrat' && stage.rule === 'objection');
  const objecting = lands.filter(land => land.vote === 'no').length;
  return (
    <Panel label="Länder: Regierung" className="space-y-3">
      <PanelTitle>Länder · Regierung</PanelTitle>
      <h2 className="font-serif text-2xl leading-tight">In {lands.length} Ländern regiert {party === 'SPD' ? 'die SPD' : party} mit</h2>
      <p className="text-sm text-muted-foreground">
        {leads} {leads === 1 ? 'stellt' : 'stellen'} den Regierungschef.
        {!proposal ? ' Gerade liegt kein Entwurf deiner Partei im Bundesrat.'
          : objection ? (objecting ? ` ${objecting} davon würden gegen „${proposal.title}“ heute Einspruch erheben.` : ` Gegen „${proposal.title}“ (Einspruchsgesetz) erhebt heute keines davon Einspruch.`)
          : opposed ? ` Trotzdem sagen ${opposed} davon zu „${proposal.title}“ im Bundesrat heute nicht Ja.` : ` Zu „${proposal.title}“ sagen heute alle Ja.`}
      </p>
      <table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1 font-normal">Land</th><th className="py-1 font-normal">Regierung</th>{proposal && <th className="py-1 font-normal">Bundesrat</th>}<th className="py-1 text-right font-normal">Stimmen</th></tr></thead>
        <tbody>
          {lands.map(land => (
            <tr key={land.id} className="border-t border-border">
              <td className="py-1.5 font-semibold uppercase">{land.id}</td>
              <td className="py-1.5">{land.landNames.join(', ')}{land.lead === world.meta.player && <span className="ml-1 text-primary" title={`${party} führt`}>●</span>}</td>
              {proposal && <td className="py-1.5"><span className={cn('rounded px-1.5 py-0.5 text-xs', land.vote === 'yes' ? 'bg-primary/15 text-primary' : 'bg-warning/15 text-warning')} title={land.reason}>{land.vote === 'yes' ? 'Ja' : land.vote === 'no' ? 'Nein' : 'offen'}</span></td>}
              <td className="py-1.5 text-right tabular-nums">{land.votes}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {onOwnMove && <GmMove hint="Zum Beispiel: die Länder deiner Partei vor dem Bundesrat an einen Tisch holen." suggestion={`Ich hole die Regierungschefs der ${party}-Länder an einen Tisch: `} onSubmit={onOwnMove} />}
    </Panel>
  );
}

/** Any other cell: what it is and who sits there. */
function CellDetail({ world, cell }: { world: World; cell: StructureCell }) {
  return (
    <Panel label={cell.title} className="space-y-3">
      <PanelTitle>{levelName(cell.level)} · {COLUMNS.find(column => column.id === cell.column)!.label}</PanelTitle>
      <h2 className="font-serif text-2xl leading-tight">{cell.title}</h2>
      {cell.lines.map(line => <p key={line} className="text-sm text-muted-foreground">{line}</p>)}
      {cell.people.length > 0 && (
        <ul className="space-y-2">
          {cell.people.map(person => (
            <li key={person.id} className="flex items-center gap-2.5 text-sm">
              <Portrait person={person} size="sm" />
              <span className="min-w-0"><span className="block font-medium">{person.name}</span><span className="block truncate text-xs text-muted-foreground">{person.role ?? person.background}</span></span>
            </li>
          ))}
        </ul>
      )}
      {cell.unmodelled && <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">Diese Ebene hat im Spiel noch keine eigene Mechanik. Sie wirkt bisher nur über die Mitglieder und die Personen, die hier herkommen (Lücke G57).</p>}
      {cell.fromParty && <p className="text-xs text-muted-foreground">Der Flügel-Balken zeigt hier den Durchschnitt der Partei, weil niemand aus dem Team hier sitzt.</p>}
      {!world.people && null}
    </Panel>
  );
}

/** "Struktur": the party from the Bund down to the Kommunen, with a detail for the selected cell and the Nachwuchs strip. */
export function StructureView({ world, onOwnMove, onNextGen }: { world: World; onOwnMove?: (text: string) => void; onNextGen: () => void }) {
  const cells = partyStructure(world);
  const [showWings, setShowWings] = useState(true);
  const [selected, setSelected] = useState<string>('laender:government');
  const [level, setLevel] = useState<Level>('laender');
  const current = cells.find(cell => `${cell.level}:${cell.column}` === selected) ?? cells[0];
  const wings = wingWeights(world);
  const talents = nextGeneration(world).slice(0, 4);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-end gap-4 text-xs text-muted-foreground">
        {wings.map(wing => <span key={wing.id} className="flex items-center gap-1.5"><span aria-hidden="true" className={cn('h-2 w-2 rounded-sm', wingBg(wing.id))} />{wing.name}</span>)}
        <label className="flex items-center gap-2"><Switch checked={showWings} onCheckedChange={setShowWings} aria-label="Flügel zeigen" />Flügel zeigen</label>
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-5">
          <Panel label="Struktur" className="hidden md:block">
            <div className="grid grid-cols-[72px_repeat(4,minmax(0,1fr))] gap-3">
              <span />
              {COLUMNS.map(column => <div key={column.id}><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{column.label}</p><p className="text-xs text-muted-foreground/80">{column.sub}</p></div>)}
              {LEVELS.map(row => (
                <div key={row} className="contents">
                  <p className="pt-3 text-sm font-medium">{levelName(row)}</p>
                  {COLUMNS.map(column => {
                    const cell = cells.find(entry => entry.level === row && entry.column === column.id)!;
                    return <Cell key={column.id} cell={cell} active={current === cell} showWings={showWings} onSelect={() => setSelected(`${row}:${column.id}`)} />;
                  })}
                </div>
              ))}
            </div>
          </Panel>
          {/* On a phone: one level at a time as a list. */}
          <div className="space-y-3 md:hidden">
            <Segmented label="Ebene" value={level} onChange={setLevel} items={LEVELS.map(value => ({ value, label: levelName(value) }))} />
            <ul className="space-y-2">
              {cells.filter(cell => cell.level === level).map(cell => (
                <li key={cell.column}><Cell cell={cell} active={current === cell} showWings={showWings} onSelect={() => setSelected(`${cell.level}:${cell.column}`)} /></li>
              ))}
            </ul>
          </div>
          <Panel label="Nachwuchs">
            <PanelTitle right={<button type="button" className="text-primary" onClick={onNextGen}>Alle {nextGeneration(world).length} ›</button>}>Nachwuchs <span className="ml-2 normal-case tracking-normal">Wer als Nächstes kommt. Wer nicht gefördert wird, sucht sich einen anderen Weg.</span></PanelTitle>
            <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
              {talents.map(talent => (
                <li key={talent.person.id} className="flex gap-3 rounded-xl border border-border bg-background/40 p-3">
                  <Portrait person={talent.person} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{talent.person.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{talent.person.background}</p>
                    {talent.ready && <p className="mt-1 text-xs">bereit für: <span className="font-semibold">{talent.ready.title}</span></p>}
                    <span className="mt-1.5 block h-1 rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${talent.growth * 100}%` }} /></span>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
        {current.detail === 'laender' ? <LaenderDetail world={world} onOwnMove={onOwnMove} /> : <CellDetail world={world} cell={current} />}
      </div>
    </div>
  );
}
