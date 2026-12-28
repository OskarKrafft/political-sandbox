"use client";

import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, MessageSquare, Sparkles, UserPlus } from 'lucide-react';
import type { AssignmentTask, Person, World } from '@/lib/types/world';
import { Portrait } from '@/components/people/Portrait';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { SKILL_LABELS, SKILLS, officeFit, officeOf, officeTitle, skillLevel } from '@/lib/game-engine/world/people-core';
import { GlossaryText } from '@/components/game/GlossaryText';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { appointmentBlockReason, appointmentPreview } from '@/lib/game-engine/world/people';
import { beliefs, beliefSource, fitVerdict, teamWarnings } from '@/lib/game-engine/team';
import { dativeWing } from '@/lib/game-engine/world/conference';
import { personLinks, personWants, reconcileHost, teamTiers, tryAppointment, wingWeights, type PersonLink } from '@/lib/game-engine/team-screen';
import { monthLabel } from '@/lib/game-engine/bills';
import { prefersReducedMotion } from '@/lib/motion';
import { Panel, PanelTitle, ShareBar } from '../parts';
import { LinkGlyph } from './link-style';
import { TeamBoard } from './TeamBoard';
import { TrialPanel } from './TrialPanel';
import { wingBg, wingParts } from './wing-colors';

export interface TeamActions {
  blocked: string | null;
  onAppoint: (office: string, person: string) => void;
  onAssign: (person: string, task: AssignmentTask) => void;
  /** Opens the assignment dialog, for a person or with a task preset. */
  onAssignment?: (initial: { person?: string; task?: AssignmentTask }) => void;
  /** Hands the player's own words to the Game Master. */
  onOwnMove?: (text: string) => void;
}

/** How many of the reserve sit on the bench before it is unfolded. */
const BENCH = 9;
const KIND_WORD: Record<PersonLink['kind'], string> = { trust: 'Vertrauen', affinity: 'gleicher Flügel', tension: 'Spannung', rivalry: 'Rivalität' };

/** Where the board and the person stand one below the other (phone, tablet), what matters now comes into view. */
function show(selector: string, block: 'start' | 'nearest') {
  if (!window.matchMedia?.('(max-width: 1279px)').matches) return;
  requestAnimationFrame(() => document.querySelector(selector)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block }));
}

export const wingName = (world: World, id?: string) => (id ? world.actors[id]?.displayName ?? id : null);

/** The wings' share of the members beside their share of the offices; during a trial the lower bar already shows it. */
function WingBalance({ world }: { world: World }) {
  const wings = wingWeights(world);
  if (!wings.length) return null;
  const row = (label: string, share: (wing: (typeof wings)[number]) => number) => (
    <><span className="text-xs text-muted-foreground">{label}</span><ShareBar height="h-2.5" parts={wingParts(wings, share)} /></>
  );
  return (
    <div role="group" className="mt-4 border-t border-border pt-3" aria-label="Gewicht der Flügel">
      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5">
        {row('Mitglieder', wing => wing.share)}
        {row('Ämter', wing => wing.officeShare)}
      </div>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">{wings.map(wing => <span key={wing.id} className="flex items-center gap-1.5"><i aria-hidden="true" className={cn('h-2 w-2 rounded-full', wingBg(wing.id))} />{wing.name}</span>)}</p>
    </div>
  );
}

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
        {preview && <ul className="space-y-1 text-xs text-muted-foreground" aria-label="Folgen">{preview.consequences.map(line => <li key={line}>· <GlossaryText text={line} /></li>)}</ul>}
        {actions.blocked && <p className="text-xs text-warning">{actions.blocked}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Abbrechen</Button>
          <Button disabled={!choice || !!actions.blocked} onClick={() => { actions.onAppoint(officeId, choice); onClose(); }}>Besetzen</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** The selected person: abilities, links, what they want, and what to do. */
function PersonDetail({ world, person, links, actions, onRole, onSelect }: {
  world: World; person: Person; links: PersonLink[]; actions: TeamActions; onRole: (id: string) => void; onSelect: (id: string) => void;
}) {
  const people = world.people!;
  const simple = useDetailLevel() === 'simple';
  const office = officeOf(people, person.id);
  const last = person.history.at(-1);
  const wing = wingName(world, person.wing);
  const convictions = beliefs(world, person);
  const career = person.career ?? [];
  return (
    <Panel label={`Person: ${person.name}`} className="space-y-4">
      <div id="team-person-head" className="scroll-mb-24 space-y-3">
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
      <p className="text-sm">{personWants(world, person)}</p>
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={() => onRole(person.id)} className="gap-2"><ArrowLeftRight className="h-4 w-4" aria-hidden="true" />Rolle wählen</Button>
        {office && actions.onAssignment
          ? <Button variant="outline" onClick={() => actions.onAssignment!({ person: person.id })} disabled={!!actions.blocked} className="gap-2"><UserPlus className="h-4 w-4" aria-hidden="true" />Auftrag geben</Button>
          : <Button variant="outline" disabled title="Ohne Amt kann niemand Aufträge erledigen.">Ohne Amt</Button>}
      </div>
      </div>
      <p className="rounded-xl border border-border bg-background/40 p-3 text-sm">
        {last ? <><span className="text-muted-foreground">{monthLabel(world, last.round)}:</span> {last.text}</> : person.background}
      </p>
      <div>
        <PanelTitle>Fähigkeiten</PanelTitle>
        <ul className="space-y-1.5">
          {SKILLS.map(skill => (
            <li key={skill} className="grid grid-cols-[110px_minmax(0,1fr)_auto] items-center gap-3 text-sm">
              <span>{SKILL_LABELS[skill]}</span>
              <span className="h-1.5 rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${(person.skills[skill] / 20) * 100}%` }} /></span>
              <span className={cn('text-right', simple ? 'w-24 text-muted-foreground' : 'w-7 tabular-nums')}>{simple ? skillLevel(person.skills[skill]) : Math.round(person.skills[skill])}</span>
            </li>
          ))}
        </ul>
        <p className="mt-1.5 text-[11px] text-muted-foreground">{simple ? '' : '1–20, '}Schätzungen des Spiels{person.real ? ', keine Urteile über reale Personen' : ''}.</p>
      </div>
      <div>
        <PanelTitle>Beziehungen</PanelTitle>
        {links.length ? (
          <ul className="divide-y divide-border">
            {links.map(link => (
              <li key={link.other.id}>
                <button type="button" onClick={() => onSelect(link.other.id)} className="flex w-full items-center gap-3 py-2 text-left text-sm hover:text-primary">
                  <LinkGlyph kind={link.kind} />
                  <Portrait person={link.other} size="xs" />
                  <span className="min-w-0 flex-1 truncate">{link.other.name}</span>
                  <span className={cn('shrink-0 text-xs', link.kind === 'tension' ? 'text-warning' : link.kind === 'rivalry' ? 'text-destructive' : 'text-muted-foreground')}>{link.label}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">Noch nichts Bemerkenswertes. Beziehungen wachsen aus dem, was im Spiel passiert.</p>}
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
    </Panel>
  );
}

/**
 * "Ämter": the team on its seats (`TeamBoard`) and the person in front beside it. „Rolle wählen“ (or picking a face up
 * with the mouse) tries a reshuffle on the board before it is made (`tryAppointment`).
 */
export function AemterView({ world, actions, start }: {
  world: World;
  actions: TeamActions;
  /** Opens with this person being moved, to a seat if one is given (from Nachwuchs). */
  start?: { person: string; office: string | null } | null;
}) {
  const tiers = useMemo(() => teamTiers(world), [world]);
  const initial = tiers.cabinet[0]?.person?.id ?? tiers.top[0]?.person?.id ?? '';
  const [selected, setSelected] = useState(start?.person ?? initial);
  const [touched, setTouched] = useState(!!start);
  const [moving, setMoving] = useState(!!start);
  const [target, setTarget] = useState<string | null>(start?.office ?? null);
  const [fill, setFill] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  // Coming from Nachwuchs with someone to try, the seats come into view.
  const opened = !!start;
  useEffect(() => { if (opened) show('#team-board', 'start'); }, [opened]);
  const person = world.people?.persons[selected] ?? world.people?.persons[initial];
  const links = useMemo(() => (person ? personLinks(world, person.id) : []), [world, person]);
  const trial = useMemo(() => (moving && target && person ? tryAppointment(world, target, person.id) : null), [world, moving, target, person]);
  const linked = new Set(links.map(link => link.other.id));
  const bench = new Set(tiers.reserve.filter((tile, index) => showAll || index < BENCH || linked.has(tile.person!.id) || tile.person!.id === person?.id).map(tile => tile.person!.id));
  const warnings = teamWarnings(world).slice(0, 2);
  if (!world.people || !person) return null;

  const stop = () => { setMoving(false); setTarget(null); };
  const select = (id: string) => {
    setSelected(id);
    setTouched(true);
    setTarget(null);
    // Below the board (phone, tablet), the person's head comes into view, no further: the seats stay in sight.
    if (!moving) show('#team-person-head', 'nearest');
  };
  const move = (id: string) => { setSelected(id); setTouched(true); setTarget(null); setMoving(true); show('#team-board', 'start'); };
  /** Back on the seat they hold today: nothing to try. */
  const seat = (office: string | null) => {
    setTarget(office && world.people!.offices[office].holder === person.id ? null : office);
    if (office) show(`[data-seat="${CSS.escape(office)}"]`, 'nearest');
  };
  const menu = (link: PersonLink, close: () => void) => <LinkMenu world={world} person={person} link={link} actions={actions} onClose={close} onRole={move} />;
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
      <Panel label="Ämter">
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
        <div id="team-board" className="scroll-mt-20">
        <TeamBoard world={trial?.world ?? world} real={world} trial={trial} selected={person.id} touched={touched} links={links} moving={moving ? person : null} target={target} bench={bench}
          onFace={select} onSeat={seat} onPick={move} onDropped={onSeat => { if (!onSeat) stop(); }} onFill={setFill} linkMenu={menu} />
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-muted-foreground">
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {[...new Set(links.map(link => link.kind))].filter(kind => kind !== 'affinity' && !moving).map(kind => <span key={kind} className="flex items-center gap-1.5"><LinkGlyph kind={kind} />{KIND_WORD[kind]}</span>)}
          </span>
          {tiers.reserve.length > BENCH && <button type="button" className="min-h-9 text-primary" onClick={() => setShowAll(value => !value)}>{showAll ? 'Reserve einklappen' : `Ganze Reserve (${tiers.reserve.length})`}</button>}
        </div>
        <WingBalance world={trial?.world ?? world} />
      </Panel>
      {moving ? (
        // Below the board it stays at the foot of the screen, so that the faces changing places are seen.
        <div className="z-30 self-start max-xl:sticky max-xl:bottom-[calc(4.75rem+env(safe-area-inset-bottom))]">
          <TrialPanel world={world} person={person} target={target} blocked={actions.blocked} onSeat={seat} onClose={stop} onTake={() => { actions.onAppoint(target!, person.id); stop(); }} />
        </div>
      ) : (
        <div className="space-y-4">
          <PersonDetail world={world} person={person} links={links} actions={actions} onRole={move} onSelect={select} />
          {/* On a phone the lines carry no labels: the actions on a link sit under the person. */}
          {links.length > 0 && <div className="space-y-2 md:hidden">{links.slice(0, 2).map(link => <div key={link.other.id}>{menu(link, () => undefined)}</div>)}</div>}
        </div>
      )}
      {fill && <FillDialog key={fill} world={world} officeId={fill} actions={actions} onClose={() => setFill(null)} />}
    </div>
  );
}
