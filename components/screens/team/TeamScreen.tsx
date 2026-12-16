"use client";

import { useState } from 'react';
import { MessageSquare, Sparkles, Users } from 'lucide-react';
import type { World } from '@/lib/types/world';
import { Portrait } from '@/components/people/Portrait';
import { Button } from '@/components/ui/button';
import { ContestCard } from '@/components/game/team/ContestCard';
import { cn } from '@/lib/utils';
import { SKILL_LABELS, SKILLS, officeOf } from '@/lib/game-engine/world/people-core';
import { figureGroups } from '@/lib/game-engine/team';
import { nextGeneration, reconcileHost, squadLinks, wingWeights } from '@/lib/game-engine/team-screen';
import { Panel, PanelTitle, ScreenHeader, ShareBar, SubTabs } from '../parts';
import { AemterView, RoleDialog, type TeamActions } from './AemterView';
import { StructureView } from './StructureView';
import { wingBg } from './wing-colors';

type View = 'aemter' | 'struktur' | 'fluegel' | 'beziehungen' | 'nachwuchs';

const moodWord = (mood: number) => (mood >= 65 ? 'zufrieden' : mood >= 50 ? 'abwartend' : mood >= 35 ? 'unruhig' : 'aufgebracht');

/** "Flügel": each wing's weight, mood, what it cares about and who carries it, with a talk as the move. */
function WingsView({ world, actions }: { world: World; actions: TeamActions }) {
  const wings = wingWeights(world);
  const people = world.people;
  if (!wings.length) return <Panel><p className="text-sm text-muted-foreground">Deine Partei hat im Spiel keine Flügel als eigene Akteure.</p></Panel>;
  return (
    <div className="space-y-4">
      <Panel label="Gewicht der Flügel">
        <PanelTitle>Gewicht in der Partei und Anteil an den Ämtern</PanelTitle>
        <ShareBar height="h-2.5" parts={wings.map(wing => ({ share: wing.share, className: wingBg(wing.id), label: wing.name }))} />
        <ShareBar className="mt-2 opacity-70" height="h-1.5" parts={wings.map(wing => ({ share: wing.officeShare, className: wingBg(wing.id), label: `${wing.name} in Ämtern` }))} />
        <p className="mt-2 text-xs text-muted-foreground">Oben: Anteil an den Mitgliedern. Unten: Anteil an den Ämtern deines Teams (Personen ohne Flügel nicht gezählt).</p>
      </Panel>
      <ul className="grid gap-4 lg:grid-cols-3">
        {wings.map(wing => {
          const close = people ? Object.values(people.persons).filter(person => person.wing === wing.id && !person.left && !officeOf(people, person.id)) : [];
          return (
            <li key={wing.id}>
              <Panel label={wing.name} className="h-full space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="flex items-center gap-2 font-serif text-xl"><span aria-hidden="true" className={cn('h-2.5 w-2.5 rounded-full', wingBg(wing.id))} />{wing.name}</h2>
                  <span className="text-sm tabular-nums text-muted-foreground">{Math.round(wing.share * 100)} %</span>
                </div>
                <p className="text-sm">Stimmung: <span className={cn('font-medium', wing.mood < 45 ? 'text-warning' : 'text-primary')}>{moodWord(wing.mood)}</span> <span className="tabular-nums text-muted-foreground">({Math.round(wing.mood)})</span></p>
                <p className="text-sm text-muted-foreground">{wing.identity}</p>
                <p className="text-xs">Wichtig: {wing.cares.join(' · ')}</p>
                <div>
                  <p className="mb-1.5 text-xs text-muted-foreground">In Ämtern</p>
                  {wing.inOffice.length ? <ul className="flex flex-wrap gap-2">{wing.inOffice.map(person => <li key={person.id} className="flex items-center gap-1.5 text-xs"><Portrait person={person} size="xs" />{person.name}</li>)}</ul> : <p className="text-xs text-warning">Niemand. Ein Flügel ohne Amt fühlt sich schnell übergangen.</p>}
                </div>
                {close.length > 0 && <p className="text-xs text-muted-foreground">Ohne Amt: {close.map(person => person.name).join(', ')}</p>}
                {actions.onAssignment && (
                  <Button variant="outline" size="sm" className="gap-2" disabled={!!actions.blocked} onClick={() => actions.onAssignment!({ task: { kind: 'base', target: wing.id } })}>
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />Gespräch mit dem Flügel
                  </Button>
                )}
              </Panel>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** "Beziehungen": every notable pair, rivalries and tensions first, with an Aussprache or an own move; then the other parties' heads. */
function RelationsView({ world, actions }: { world: World; actions: TeamActions }) {
  const links = squadLinks(world);
  const groups = figureGroups(world);
  return (
    <div className="space-y-5">
      <Panel label="Beziehungen im Team">
        <PanelTitle right={`${links.length} ${links.length === 1 ? 'Verbindung' : 'Verbindungen'}`}>Im Team</PanelTitle>
        {links.length ? (
          <ul className="divide-y divide-border">
            {links.map(link => {
              const { host, reason } = reconcileHost(world, link.person.id, link.other.id);
              const blocked = actions.blocked ?? reason;
              const tense = link.kind === 'tension' || link.kind === 'rivalry';
              return (
                <li key={`${link.person.id}|${link.other.id}`} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="flex -space-x-2"><Portrait person={link.person} size="sm" /><Portrait person={link.other} size="sm" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{link.person.name} und {link.other.name} <span className={cn('ml-1 text-xs', link.kind === 'rivalry' ? 'text-destructive' : link.kind === 'tension' ? 'text-warning' : 'text-primary')}>{link.label}</span></span>
                    <span className="block text-xs text-muted-foreground">{link.detail}</span>
                  </span>
                  {tense && (
                    <span className="flex gap-2">
                      <Button size="sm" variant="outline" className="gap-1.5" disabled={!!blocked || !host} title={blocked ?? undefined}
                        onClick={() => host && actions.onAssign(host.id, { kind: 'reconcile', a: link.person.id, b: link.other.id })}>
                        <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />Aussprache
                      </Button>
                      {actions.onOwnMove && <Button size="sm" variant="ghost" className="gap-1.5 text-primary" onClick={() => actions.onOwnMove!(`${link.person.name} und ${link.other.name}: `)}><Sparkles className="h-3.5 w-3.5" aria-hidden="true" />Eigener Zug</Button>}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        ) : <p className="text-sm text-muted-foreground">Noch ist nichts vorgefallen. Beziehungen wachsen aus dem, was im Spiel passiert: Entlassungen, Kampfkandidaturen, öffentliche Kritik, Streit um deine Entwürfe.</p>}
      </Panel>
      {groups.length > 0 && (
        <Panel label="Köpfe der anderen Parteien">
          <PanelTitle>Köpfe der anderen Parteien</PanelTitle>
          <p className="mb-3 text-xs text-muted-foreground">Erfundene Personen in ihren Rollen zu Spielbeginn; was sie im Spiel tun, ist Fiktion.</p>
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {groups.map(group => (
              <div key={group.party} className="min-w-0">
                <p className="mb-1.5 text-sm font-medium">{group.name}</p>
                <ul className="space-y-1.5">
                  {group.figures.map(person => (
                    <li key={person.id} className="flex items-center gap-2 text-sm"><Portrait person={person} size="xs" /><span className="min-w-0 shrink-0 truncate">{person.name}</span><span className="ml-auto min-w-0 truncate text-xs text-muted-foreground" title={person.role}>{person.role}</span></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}

/** "Nachwuchs": who comes next, what they are ready for and how far they have grown. */
function NextGenView({ world, actions }: { world: World; actions: TeamActions }) {
  const talents = nextGeneration(world);
  const [role, setRole] = useState<string | null>(null);
  return (
    <Panel label="Nachwuchs">
      <PanelTitle>Wer als Nächstes kommt</PanelTitle>
      <p className="mb-4 text-sm text-muted-foreground">Wer nicht gefördert wird, sucht sich einen anderen Weg.</p>
      <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
        {talents.map(talent => (
          <li key={talent.person.id} className="rounded-xl border border-border bg-background/40 p-3">
            <div className="flex gap-3">
              <Portrait person={talent.person} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{talent.person.name}</p>
                <p className="text-xs text-muted-foreground">{talent.person.background}</p>
                {talent.ready && <p className="mt-1 text-xs">bereit für: <span className="font-semibold">{talent.ready.title}</span>{talent.ready.fit >= talent.ready.holderFit ? <span className="text-primary"> · passt besser als heute</span> : null}</p>}
              </div>
            </div>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1">
              {SKILLS.map(skill => (
                <li key={skill} className="flex items-center gap-2 text-xs"><span className="w-20 shrink-0 text-muted-foreground">{SKILL_LABELS[skill]}</span><span className="h-1 flex-1 rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${(talent.person.skills[skill] / 20) * 100}%` }} /></span></li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">Ehrgeiz {talent.person.ambition >= 15 ? 'hoch' : talent.person.ambition >= 12 ? 'mittel' : 'gering'} · Potenzial {Math.round(talent.person.potential)}</span>
              <Button size="sm" variant="outline" onClick={() => setRole(talent.person.id)}>Rolle wählen</Button>
            </div>
          </li>
        ))}
      </ul>
      {role && <RoleDialog key={role} world={world} personId={role} actions={actions} onClose={() => setRole(null)} />}
    </Panel>
  );
}

/**
 * The team screen (concept art round 5, "Wer trägt was?"): offices with the
 * links between people, the party's structure from the Bund to the
 * Kommunen, the wings, the relations and the next generation. Every number
 * is the world's; every action is an engine action (appoint, assign) or the
 * player's own words for the Game Master.
 */
export function TeamScreen({ world, actions, onBack }: {
  world: World;
  actions: TeamActions;
  /** Back a side in a challenge for the chair (or stay neutral). */
  onBack?: (person: string | null) => void;
}) {
  const [view, setView] = useState<View>('aemter');
  if (!world.people) return null;
  const tense = squadLinks(world).filter(link => link.kind === 'rivalry' || link.kind === 'tension').length;
  return (
    <section aria-label="Team" className="space-y-5">
      <ScreenHeader eyebrow={<><Users className="mr-1.5 inline h-3.5 w-3.5 align-[-2px]" aria-hidden="true" />Team · Partei, Fraktion, Kabinett</>} title="Wer trägt" accent="was?" />
      {onBack && <ContestCard world={world} onBack={onBack} blocked={actions.blocked} />}
      <SubTabs label="Team-Ansichten" value={view} onChange={setView} items={[
        { value: 'aemter', label: 'Ämter' },
        { value: 'struktur', label: 'Struktur' },
        { value: 'fluegel', label: 'Flügel' },
        { value: 'beziehungen', label: 'Beziehungen', badge: tense || null },
        { value: 'nachwuchs', label: 'Nachwuchs' },
      ]} />
      {view === 'aemter' && <AemterView world={world} actions={actions} />}
      {view === 'struktur' && <StructureView world={world} onOwnMove={actions.onOwnMove} onNextGen={() => setView('nachwuchs')} />}
      {view === 'fluegel' && <WingsView world={world} actions={actions} />}
      {view === 'beziehungen' && <RelationsView world={world} actions={actions} />}
      {view === 'nachwuchs' && <NextGenView world={world} actions={actions} />}
    </section>
  );
}
