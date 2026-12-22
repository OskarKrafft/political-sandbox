"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, MessageSquare, Sparkles, UserPlus } from 'lucide-react';
import type { AssignmentTask, Person, World } from '@/lib/types/world';
import { Portrait } from '@/components/people/Portrait';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { SKILL_LABELS, SKILLS, officeFit, officeOf, officeTitle } from '@/lib/game-engine/world/people-core';
import { appointmentBlockReason, appointmentPreview } from '@/lib/game-engine/world/people';
import { beliefs, beliefSource, fitVerdict, teamWarnings } from '@/lib/game-engine/team';
import { dativeWing } from '@/lib/game-engine/world/conference';
import { personLinks, personWants, reconcileHost, teamTiers, wingWeights, type PersonLink, type TeamTile } from '@/lib/game-engine/team-screen';
import { monthLabel } from '@/lib/game-engine/bills';
import { Panel, PanelTitle, ShareBar } from '../parts';
import { wingBg } from './wing-colors';

export interface TeamActions {
  blocked: string | null;
  onAppoint: (office: string, person: string) => void;
  onAssign: (person: string, task: AssignmentTask) => void;
  /** Opens the assignment dialog, for a person or with a task preset. */
  onAssignment?: (initial: { person?: string; task?: AssignmentTask }) => void;
  /** Hands the player's own words to the Game Master. */
  onOwnMove?: (text: string) => void;
}

const LINK_STYLE: Record<PersonLink['kind'], { stroke: string; dash?: string; pill: string }> = {
  trust: { stroke: 'var(--color-primary)', pill: 'border-primary/50 text-primary' },
  affinity: { stroke: 'color-mix(in srgb, var(--color-primary) 45%, transparent)', pill: 'border-primary/30 text-primary/80' },
  tension: { stroke: 'var(--color-warning)', dash: '5 5', pill: 'border-warning/60 text-warning' },
  rivalry: { stroke: 'var(--color-destructive)', dash: '5 4', pill: 'border-destructive/60 text-destructive' },
};

export const wingName = (world: World, id?: string) => (id ? world.actors[id]?.displayName ?? id : null);

/** A person as a tile on the board: portrait, name, office. */
function Tile({ tile, selected, linked, onSelect, onFill }: { tile: TeamTile; selected: boolean; linked: boolean; onSelect: (id: string) => void; onFill?: (office: string) => void }) {
  const person = tile.person;
  if (!person) {
    // A vacant office is filled from here (screen audit 2: the empty tile was a dead end).
    const office = tile.office;
    const body = (
      <>
        <span className="block text-sm text-warning">unbesetzt</span>
        <span className="mt-1 block text-xs text-muted-foreground">{tile.title}</span>
        {tile.selfFill && <span className="mt-1 block text-xs text-muted-foreground">Sonst wählt {tile.selfFill}.</span>}
        {office && onFill && <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-primary/50 px-2.5 py-0.5 text-xs font-semibold text-primary"><UserPlus className="h-3.5 w-3.5" aria-hidden="true" />Besetzen</span>}
      </>
    );
    return office && onFill ? (
      <button type="button" onClick={() => onFill(office.id)} aria-label={`${tile.title} besetzen`}
        className="flex h-full min-h-[120px] w-full flex-col items-center justify-center rounded-xl border border-dashed border-warning/60 p-3 text-center hover:border-primary/60 md:min-h-[150px]">
        {body}
      </button>
    ) : (
      <div className="flex h-full min-h-[120px] flex-col items-center justify-center rounded-xl border border-dashed border-border p-3 text-center md:min-h-[150px]">{body}</div>
    );
  }
  return (
    <button type="button" data-person-id={person.id} onClick={() => onSelect(person.id)} aria-pressed={selected}
      className={cn('group relative z-10 flex h-full w-full items-center rounded-xl border bg-card p-2.5 text-left transition-[border-color,box-shadow] md:min-h-[150px] md:flex-col md:p-3 md:text-center',
        selected ? 'border-primary shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-primary)_25%,transparent)]' : 'border-border hover:border-primary/40')}>
      {selected && <span aria-hidden="true" className="absolute inset-0 rounded-xl bg-primary/10" />}
      <span className="relative flex items-center gap-3 md:flex-col md:gap-0">
        {/* Only the face dims for people outside the selection: text keeps its contrast. */}
        <span className={cn('transition-opacity', !selected && !linked && 'opacity-50 group-hover:opacity-100')}><Portrait person={person} size="lg" /></span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold leading-tight md:mt-2">{person.name}</span>
          <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{tile.title}</span>
        </span>
      </span>
      {person.wing && <span aria-hidden="true" className={cn('absolute inset-x-3 bottom-1.5 h-[3px] rounded-full opacity-70', wingBg(person.wing))} />}
    </button>
  );
}

function Row({ label, tiles, selected, linked, onSelect, onFill, aside }: {
  label: string; tiles: TeamTile[]; selected: string; linked: Set<string>; onSelect: (id: string) => void; onFill?: (office: string) => void; aside?: React.ReactNode;
}) {
  if (!tiles.length) return null;
  return (
    <div>
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <div className={cn('grid gap-3', aside ? 'lg:grid-cols-[minmax(0,1fr)_260px]' : '')}>
        <ul className={cn('grid gap-2 sm:grid-cols-2 md:grid-cols-3 md:gap-3', !aside && 'lg:grid-cols-4 2xl:grid-cols-5')}>
          {tiles.map(tile => <li key={tile.office?.id ?? tile.person!.id}><Tile tile={tile} selected={tile.person?.id === selected} linked={!!tile.person && linked.has(tile.person.id)} onSelect={onSelect} onFill={onFill} /></li>)}
        </ul>
        {aside}
      </div>
    </div>
  );
}

/** The wings' weight in the party, as in the concept art's top row. */
function WingWeightBox({ world }: { world: World }) {
  const wings = wingWeights(world);
  if (!wings.length) return null;
  return (
    <div className="rounded-xl border border-border bg-background/40 p-3 text-sm" aria-label="Gewicht der Flügel">
      <p className="mb-2 text-xs text-muted-foreground">Gewicht in der Partei</p>
      <ShareBar parts={wings.map(wing => ({ share: wing.share, className: wingBg(wing.id), label: wing.name }))} />
      <ul className="mt-2.5 space-y-1">
        {wings.map(wing => (
          <li key={wing.id} className="flex justify-between gap-2">
            <span className="flex items-center gap-1.5"><span aria-hidden="true" className={cn('h-2 w-2 rounded-full', wingBg(wing.id))} />{wing.name}</span>
            <span className="tabular-nums text-muted-foreground">{Math.round(wing.share * 100)} %</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">Wer ein Amt bekommt, bringt seinen Flügel mit.</p>
    </div>
  );
}

interface Geometry { width: number; height: number; from: { x: number; y: number }; to: { id: string; x: number; y: number }[] }

/** The actions on a line between two people (concept art: Aussprache, Versetzen, Eigener Zug). */
function LinkMenu({ world, person, link, actions, onClose, onRole }: {
  world: World; person: Person; link: PersonLink; actions: TeamActions; onClose: () => void; onRole: (id: string) => void;
}) {
  const { host, reason } = reconcileHost(world, person.id, link.other.id);
  const blocked = actions.blocked ?? reason;
  return (
    <div role="menu" aria-label={`${person.name} und ${link.other.name}`} className="w-72 rounded-xl border border-border bg-popover p-2 text-sm shadow-xl">
      <p className="px-2 pb-1.5 pt-1 text-xs text-muted-foreground">{person.name} und {link.other.name}</p>
      <p className="px-2 pb-2 text-xs">{link.detail}</p>
      <button type="button" role="menuitem" disabled={!!blocked || !host}
        onClick={() => { if (host) actions.onAssign(host.id, { kind: 'reconcile', a: person.id, b: link.other.id }); onClose(); }}
        className="flex w-full items-start gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50">
        <MessageSquare className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1"><span className="block font-medium">Aussprache</span>
          <span className="block text-xs text-muted-foreground">{blocked ?? `${host!.id === person.id || host!.id === link.other.id ? `${host!.name} sucht das Gespräch` : `${host!.name} lädt ein`} · 1 Auftrag`}</span></span>
      </button>
      <button type="button" role="menuitem" onClick={() => { onRole(link.other.id); onClose(); }} className="flex w-full items-start gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-muted">
        <ArrowLeftRight className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span><span className="block font-medium">Versetzen</span><span className="block text-xs text-muted-foreground">{link.other.name} eine andere Rolle geben</span></span>
      </button>
      {actions.onOwnMove && (
        <>
          <div className="my-1 border-t border-border" />
          <button type="button" role="menuitem" onClick={() => { actions.onOwnMove!(`${person.name} und ${link.other.name}: `); onClose(); }} className="flex w-full items-start gap-2.5 rounded-lg px-2 py-2 text-left text-primary hover:bg-primary/10">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span><span className="block font-medium">Eigener Zug</span><span className="block text-xs text-muted-foreground">in deinen Worten, an den Game Master</span></span>
          </button>
        </>
      )}
    </div>
  );
}

/**
 * Fill a vacant office (screen audit 2): who of the party could take it, best
 * fit first, and what follows before deciding: the same rules as "Umbesetzen".
 */
export function FillDialog({ world, officeId, actions, onClose }: { world: World; officeId: string; actions: TeamActions; onClose: () => void }) {
  const people = world.people;
  const office = people?.offices[officeId];
  const [choice, setChoice] = useState('');
  const candidates = useMemo(() => {
    if (!people || !office) return [];
    return Object.values(people.persons)
      .filter(person => person.party === world.meta.player && !appointmentBlockReason(world, officeId, person.id))
      .map(person => ({ person, verdict: fitVerdict(person, office), fit: officeFit(person, office), current: officeOf(people, person.id) }))
      .sort((a, b) => b.fit - a.fit || b.person.popularity - a.person.popularity)
      .slice(0, 8);
  }, [world, people, office, officeId]);
  if (!people || !office) return null;
  const preview = choice ? appointmentPreview(world, officeId, choice) : null;
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{officeTitle(office)} besetzen</DialogTitle>
          <DialogDescription>Wer aus deiner Partei das Amt übernehmen könnte, wer am besten passt zuerst. Du siehst die Folgen, bevor du entscheidest.</DialogDescription>
        </DialogHeader>
        {candidates.length ? (
          <ul className="max-h-[45vh] space-y-1.5 overflow-y-auto" aria-label="Kandidatinnen und Kandidaten">
            {candidates.map(({ person, verdict, current }) => (
              <li key={person.id}>
                <button type="button" onClick={() => setChoice(person.id)} aria-pressed={choice === person.id}
                  className={cn('flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm', choice === person.id ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/40')}>
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Portrait person={person} size="sm" />
                    <span className="min-w-0"><span className="block font-medium">{person.name}</span><span className="block truncate text-xs text-muted-foreground">{current ? `heute ${officeTitle(current)}` : 'ohne Amt'}</span></span>
                  </span>
                  <span className={cn('shrink-0 text-xs', verdict.tone === 'good' ? 'text-primary' : verdict.tone === 'weak' ? 'text-warning' : 'text-muted-foreground')}>{verdict.text}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">Gerade kann niemand aus deiner Partei das Amt übernehmen.</p>}
        {preview && <ul className="space-y-1 text-xs text-muted-foreground" aria-label="Folgen">{preview.consequences.map(line => <li key={line}>· {line}</li>)}</ul>}
        {actions.blocked && <p className="text-xs text-warning">{actions.blocked}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Abbrechen</Button>
          <Button disabled={!choice || !!actions.blocked} onClick={() => { actions.onAppoint(officeId, choice); onClose(); }}>Besetzen</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Choose an office for a person and see what follows before deciding. */
export function RoleDialog({ world, personId, actions, onClose }: { world: World; personId: string | null; actions: TeamActions; onClose: () => void }) {
  const people = world.people;
  const person = personId ? people?.persons[personId] : null;
  const [choice, setChoice] = useState('');
  if (!people || !person) return null;
  const current = officeOf(people, person.id);
  const offices = Object.values(people.offices).filter(office => office.holder !== person.id)
    .map(office => ({ office, verdict: fitVerdict(person, office), holder: office.holder ? people.persons[office.holder] : null }));
  const preview = choice ? appointmentPreview(world, choice, person.id) : null;
  const reason = actions.blocked ?? (choice ? appointmentBlockReason(world, choice, person.id) : null);
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Rolle für {person.name}</DialogTitle>
          <DialogDescription>{current ? `Heute: ${officeTitle(current)}.` : 'Heute ohne Amt.'} Du siehst die Folgen, bevor du umbesetzt.</DialogDescription>
        </DialogHeader>
        <ul className="max-h-[45vh] space-y-1.5 overflow-y-auto" aria-label="Ämter">
          {offices.map(({ office, verdict, holder }) => (
            <li key={office.id}>
              <button type="button" onClick={() => setChoice(office.id)} aria-pressed={choice === office.id}
                className={cn('flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm', choice === office.id ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/40')}>
                <span className="min-w-0"><span className="block font-medium">{officeTitle(office)}</span><span className="block truncate text-xs text-muted-foreground">{holder ? `heute ${holder.name}` : 'unbesetzt'}</span></span>
                <span className={cn('shrink-0 text-xs', verdict.tone === 'good' ? 'text-primary' : verdict.tone === 'weak' ? 'text-warning' : 'text-muted-foreground')}>{verdict.text}</span>
              </button>
            </li>
          ))}
        </ul>
        {preview && <ul className="space-y-1 text-xs text-muted-foreground" aria-label="Folgen">{preview.consequences.map(line => <li key={line}>· {line}</li>)}</ul>}
        {reason && choice && <p className="text-xs text-warning">{reason}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Abbrechen</Button>
          <Button disabled={!choice || !!reason} onClick={() => { actions.onAppoint(choice, person.id); onClose(); }}>Umbesetzen</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const glyph = (kind: PersonLink['kind']) => (
  <svg width="24" height="6" aria-hidden="true" className="shrink-0">
    <line x1="0" y1="3" x2="24" y2="3" stroke={LINK_STYLE[kind].stroke} strokeWidth="2" strokeDasharray={LINK_STYLE[kind].dash} />
  </svg>
);

/** The selected person: abilities, links, what they want, and what to do. */
function PersonDetail({ world, person, links, actions, onRole, onSelect }: {
  world: World; person: Person; links: PersonLink[]; actions: TeamActions; onRole: (id: string) => void; onSelect: (id: string) => void;
}) {
  const people = world.people!;
  const office = officeOf(people, person.id);
  const last = person.history.at(-1);
  const wing = wingName(world, person.wing);
  const convictions = beliefs(world, person);
  const career = person.career ?? [];
  return (
    <Panel label={`Person: ${person.name}`} className="space-y-4">
      <div className="flex items-start gap-4">
        <Portrait person={person} size="xl" />
        <div className="min-w-0">
          <h2 className="font-serif text-2xl leading-tight">{person.name}</h2>
          <p className="text-sm text-muted-foreground">{office ? officeTitle(office) : person.role ?? 'ohne Amt'}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {wing && <span className="rounded-md border border-border px-1.5 py-0.5 text-xs">{wing}</span>}
            {!person.real && <span className="rounded-md border border-dashed border-border px-1.5 py-0.5 text-xs text-muted-foreground">Nachwuchs</span>}
          </div>
        </div>
      </div>
      <p className="rounded-xl border border-border bg-background/40 p-3 text-sm">
        {last ? <><span className="text-muted-foreground">{monthLabel(world, last.round)}:</span> {last.text}</> : person.background}
      </p>
      <div>
        <PanelTitle>Fähigkeiten</PanelTitle>
        <ul className="space-y-1.5">
          {SKILLS.map(skill => (
            <li key={skill} className="grid grid-cols-[110px_minmax(0,1fr)_28px] items-center gap-3 text-sm">
              <span>{SKILL_LABELS[skill]}</span>
              <span className="h-1.5 rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${(person.skills[skill] / 20) * 100}%` }} /></span>
              <span className="text-right tabular-nums">{Math.round(person.skills[skill])}</span>
            </li>
          ))}
        </ul>
        <p className="mt-1.5 text-[11px] text-muted-foreground">1–20, Schätzungen des Spiels{person.real ? ', keine Urteile über reale Personen' : ''}.</p>
      </div>
      <div>
        <PanelTitle>Beziehungen</PanelTitle>
        {links.length ? (
          <ul className="divide-y divide-border">
            {links.map(link => (
              <li key={link.other.id}>
                <button type="button" onClick={() => onSelect(link.other.id)} className="flex w-full items-center gap-3 py-2 text-left text-sm hover:text-primary">
                  {glyph(link.kind)}
                  <Portrait person={link.other} size="xs" />
                  <span className="min-w-0 flex-1 truncate">{link.other.name}</span>
                  <span className={cn('shrink-0 text-xs', link.kind === 'tension' ? 'text-warning' : link.kind === 'rivalry' ? 'text-destructive' : 'text-muted-foreground')}>{link.label}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">Noch nichts Bemerkenswertes. Beziehungen wachsen aus dem, was im Spiel passiert.</p>}
      </div>
      <div>
        <PanelTitle>Was {person.name.split(' ')[0]} will</PanelTitle>
        <p className="text-sm">{personWants(world, person)}</p>
      </div>
      {(convictions.length > 0 || career.length > 0) && (
        <details className="text-sm">
          <summary className="cursor-pointer text-xs font-medium text-primary">Überzeugungen und Laufbahn</summary>
          {convictions.length > 0 && (
            <div className="mt-2" aria-label="Überzeugungen">
              <ul className="space-y-0.5 text-xs">{convictions.map(belief => <li key={belief.issue}>{belief.text}</li>)}</ul>
              <p className="mt-1 text-[11px] text-muted-foreground">{beliefSource(world, person)}</p>
            </div>
          )}
          {career.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Laufbahn: {career.map(entry => `${entry.label} (${monthLabel(world, entry.from)}${entry.to !== undefined ? `–${monthLabel(world, entry.to)}` : ' bis heute'})`).join(' · ')}</p>}
        </details>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={() => onRole(person.id)} className="gap-2"><ArrowLeftRight className="h-4 w-4" aria-hidden="true" />Rolle wählen</Button>
        {office && actions.onAssignment
          ? <Button variant="outline" onClick={() => actions.onAssignment!({ person: person.id })} disabled={!!actions.blocked} className="gap-2"><UserPlus className="h-4 w-4" aria-hidden="true" />Auftrag geben</Button>
          : <Button variant="outline" disabled title="Ohne Amt kann niemand Aufträge erledigen.">Ohne Amt</Button>}
      </div>
    </Panel>
  );
}

/**
 * "Ämter": the squad as a board (top, cabinet, reserve). Selecting a person
 * shows only their links, trust as a teal line, tension as a dashed amber
 * one; a tap on a link's label opens what the player can do about it.
 */
export function AemterView({ world, actions }: { world: World; actions: TeamActions }) {
  const tiers = useMemo(() => teamTiers(world), [world]);
  const initial = tiers.cabinet[0]?.person?.id ?? tiers.top[0]?.person?.id ?? '';
  const [selected, setSelected] = useState(initial);
  const [menu, setMenu] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [fill, setFill] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const person = world.people?.persons[selected] ?? world.people?.persons[initial];
  const links = useMemo(() => (person ? personLinks(world, person.id) : []), [world, person]);
  const linked = useMemo(() => new Set(links.map(link => link.other.id)), [links]);
  const reserve = showAll ? tiers.reserve : tiers.reserve.filter((tile, index) => index < 6 || linked.has(tile.person!.id) || tile.person!.id === person?.id);
  const warnings = teamWarnings(world).slice(0, 2);

  const board = useRef<HTMLDivElement>(null);
  const [geometry, setGeometry] = useState<Geometry | null>(null);
  const measure = useCallback(() => {
    const root = board.current;
    if (!root || !person) return setGeometry(null);
    const box = root.getBoundingClientRect();
    const center = (id: string) => {
      const element = root.querySelector<HTMLElement>(`[data-person-id="${CSS.escape(id)}"]`);
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return { x: rect.left - box.left + rect.width / 2, y: rect.top - box.top + rect.height / 2 };
    };
    const from = center(person.id);
    if (!from) return setGeometry(null);
    const to = links.map(link => ({ id: link.other.id, point: center(link.other.id) })).filter(entry => entry.point).map(entry => ({ id: entry.id, ...entry.point! }));
    setGeometry({ width: box.width, height: box.height, from, to });
  }, [person, links]);
  // Measured after layout, in a frame callback: the lines follow the tiles wherever the grid put them.
  useLayoutEffect(() => { const frame = requestAnimationFrame(measure); return () => cancelAnimationFrame(frame); }, [measure, reserve.length]);
  useEffect(() => {
    if (!board.current || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(board.current);
    return () => observer.disconnect();
  }, [measure]);

  if (!world.people || !person) return null;
  const select = (id: string) => {
    setSelected(id);
    setMenu(null);
    // On a phone the person's card sits below the board: bring it into view.
    if (typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches) requestAnimationFrame(() => document.getElementById('team-person')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
      <Panel label="Ämter" className="relative">
        {warnings.length > 0 && (
          <ul className="mb-4 space-y-2" aria-label="Unruhe im Team">
            {warnings.map(warning => {
              // Every warning leads somewhere (screen audit 2: they named a risk and offered nothing to do about it).
              const who = warning.person ? world.people!.persons[warning.person] : null;
              const wing = who?.wing && world.actors[who.wing] ? who.wing : null;
              return (
                <li key={warning.text} className="rounded-lg border border-warning/40 bg-warning/5 px-3 py-2 text-sm">
                  <span className="font-medium">{warning.text}</span> <span className="hidden text-muted-foreground sm:inline">{warning.detail}</span>
                  {warning.office && world.people!.offices[warning.office] && !world.people!.offices[warning.office].holder && (
                    <span className="mt-1.5 flex flex-wrap gap-2">
                      <button type="button" onClick={() => setFill(warning.office!)} className="rounded-md border border-border px-2 py-0.5 text-xs font-semibold hover:border-primary/50">Besetzen</button>
                    </span>
                  )}
                  {who && (
                    <span className="mt-1.5 flex flex-wrap gap-2">
                      <button type="button" onClick={() => select(who.id)} className="rounded-md border border-border px-2 py-0.5 text-xs font-semibold hover:border-primary/50">Zu {who.name.split(' ').at(-1)}</button>
                      {wing && actions.onAssignment && !actions.blocked && (
                        <button type="button" onClick={() => actions.onAssignment!({ task: { kind: 'base', target: wing } })} className="rounded-md border border-border px-2 py-0.5 text-xs font-semibold hover:border-primary/50">
                          Mit {dativeWing(world.actors[wing].displayName)} reden
                        </button>
                      )}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <div ref={board} className="relative space-y-6">
          {geometry && (
            <svg className="pointer-events-none absolute inset-0 z-0 hidden md:block" width={geometry.width} height={geometry.height} aria-hidden="true">
              {geometry.to.map(point => {
                const link = links.find(entry => entry.other.id === point.id)!;
                const style = LINK_STYLE[link.kind];
                return <line key={point.id} x1={geometry.from.x} y1={geometry.from.y} x2={point.x} y2={point.y} stroke={style.stroke} strokeWidth={2} strokeDasharray={style.dash} />;
              })}
            </svg>
          )}
          <Row label="Spitze" tiles={tiers.top} selected={person.id} linked={linked} onSelect={select} onFill={setFill} aside={<WingWeightBox world={world} />} />
          <Row label={tiers.cabinet.length ? 'Kabinett' : 'Ministerien'} tiles={tiers.cabinet} selected={person.id} linked={linked} onSelect={select} onFill={setFill} />
          <Row label="Reserve" tiles={reserve} selected={person.id} linked={linked} onSelect={select} />
          {geometry?.to.map(point => {
            const link = links.find(entry => entry.other.id === point.id)!;
            const x = (geometry.from.x + point.x) / 2;
            const y = (geometry.from.y + point.y) / 2;
            return (
              <div key={point.id} className="absolute z-20 hidden -translate-x-1/2 -translate-y-1/2 md:block" style={{ left: x, top: y }}>
                <button type="button" onClick={() => setMenu(current => (current === point.id ? null : point.id))} aria-expanded={menu === point.id}
                  className={cn('whitespace-nowrap rounded-full border bg-card px-2 py-0.5 text-[11px] font-medium shadow-sm', LINK_STYLE[link.kind].pill)}>
                  {link.label}
                </button>
                {menu === point.id && (
                  <div className="absolute left-1/2 top-full z-30 mt-2 -translate-x-1/2">
                    <LinkMenu world={world} person={person} link={link} actions={actions} onClose={() => setMenu(null)} onRole={setRole} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
          <span className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5">{glyph('trust')}Vertrauen</span>
            <span className="flex items-center gap-1.5">{glyph('tension')}Spannung</span>
            <span className="flex items-center gap-1.5">{glyph('rivalry')}Rivalität</span>
          </span>
          {tiers.reserve.length > 6 && <button type="button" className="text-primary" onClick={() => setShowAll(value => !value)}>{showAll ? 'Reserve einklappen' : `Ganze Reserve (${tiers.reserve.length})`}</button>}
        </div>
      </Panel>
      <div id="team-person" className="scroll-mt-4 space-y-4">
        <PersonDetail world={world} person={person} links={links} actions={actions} onRole={setRole} onSelect={select} />
        {/* On a phone the lines are hidden: the actions on a link sit under the person. */}
        {links.length > 0 && (
          <div className="space-y-2 md:hidden">
            {links.slice(0, 2).map(link => (
              <LinkMenu key={link.other.id} world={world} person={person} link={link} actions={actions} onClose={() => undefined} onRole={setRole} />
            ))}
          </div>
        )}
      </div>
      {role && <RoleDialog key={role} world={world} personId={role} actions={actions} onClose={() => setRole(null)} />}
      {fill && <FillDialog key={fill} world={world} officeId={fill} actions={actions} onClose={() => setFill(null)} />}
    </div>
  );
}
