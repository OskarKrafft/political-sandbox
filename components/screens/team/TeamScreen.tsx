"use client";

import { useState } from 'react';
import { MessageSquare, Sparkles, Users } from 'lucide-react';
import type { World } from '@/lib/types/world';
import { Portrait } from '@/components/people/Portrait';
import { Button } from '@/components/ui/button';
import { ContestCard } from '@/components/game/team/ContestCard';
import { cn } from '@/lib/utils';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { SKILL_LABELS, SKILLS, skillLevel } from '@/lib/game-engine/world/people-core';
import { figureGroups } from '@/lib/game-engine/team';
import { nextGeneration, reconcileHost, squadLinks } from '@/lib/game-engine/team-screen';
import { Panel, PanelTitle, ScreenHeader, SubTabs } from '../parts';
import { AemterView, type TeamActions } from './AemterView';
import { StructureView } from './StructureView';
import { WingsView } from './WingsView';

type View = 'aemter' | 'struktur' | 'fluegel' | 'beziehungen' | 'nachwuchs';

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

const TALENTS = 8;

/** "Nachwuchs": who comes next and what they are ready for; one tap tries them on that seat (`AemterView`). */
function NextGenView({ world, onTry }: { world: World; onTry: (person: string, office: string | null) => void }) {
  const simple = useDetailLevel() === 'simple';
  const talents = nextGeneration(world);
  const [all, setAll] = useState(false);
  return (
    <Panel label="Nachwuchs">
      <PanelTitle>Wer als Nächstes kommt</PanelTitle>
      <p className="mb-4 text-sm text-muted-foreground">Wer nicht gefördert wird, sucht sich einen anderen Weg.</p>
      <ul className="grid gap-x-6 md:grid-cols-2">
        {(all ? talents : talents.slice(0, TALENTS)).map(({ person, ready }) => (
          <li key={person.id} className="border-t border-border py-3">
            <div className="flex items-center gap-3">
              <Portrait person={person} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-tight">{person.name}</p>
                <p className="text-xs text-muted-foreground">{person.background}</p>
                {ready && <p className="mt-1 text-xs">bereit für <span className="font-semibold">{ready.title}</span>{ready.fit >= ready.holderFit && <span className="block text-primary">passt mindestens so gut wie heute</span>}</p>}
              </div>
              <Button size="sm" variant="outline" className="min-h-10 shrink-0" aria-label={`${person.name} ausprobieren`} onClick={() => onTry(person.id, ready?.office.id ?? null)}>Ausprobieren</Button>
            </div>
            <details className="mt-1 text-xs">
              <summary className="cursor-pointer py-1.5 text-muted-foreground">Fähigkeiten, Ehrgeiz {person.ambition >= 15 ? 'hoch' : person.ambition >= 12 ? 'mittel' : 'gering'}</summary>
              <ul className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1">
                {SKILLS.map(skill => (
                  <li key={skill} className="flex items-center gap-2"><span className="w-20 shrink-0 text-muted-foreground">{SKILL_LABELS[skill]}</span><span className="h-1 flex-1 rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${(person.skills[skill] / 20) * 100}%` }} /></span></li>
                ))}
              </ul>
              <p className="mt-1.5 text-muted-foreground">Potenzial {simple ? skillLevel(person.potential) : `${Math.round(person.potential)} von 20`}</p>
            </details>
          </li>
        ))}
      </ul>
      {!all && talents.length > TALENTS && <button type="button" onClick={() => setAll(true)} className="mt-1 min-h-11 text-sm font-medium text-primary">{talents.length - TALENTS} weitere zeigen</button>}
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
  const [start, setStart] = useState<{ person: string; office: string | null } | null>(null);
  if (!world.people) return null;
  const tense = squadLinks(world).filter(link => link.kind === 'rivalry' || link.kind === 'tension').length;
  return (
    <section aria-label="Team" className="space-y-5">
      <ScreenHeader eyebrow={<><Users className="mr-1.5 inline h-3.5 w-3.5 align-[-2px]" aria-hidden="true" />Team · Partei, Fraktion, Kabinett</>} title="Wer trägt" accent="was?" />
      {onBack && <ContestCard world={world} onBack={onBack} blocked={actions.blocked} />}
      <SubTabs label="Team-Ansichten" value={view} onChange={next => { setStart(null); setView(next); }} items={[
        { value: 'aemter', label: 'Ämter' },
        { value: 'struktur', label: 'Struktur' },
        { value: 'fluegel', label: 'Flügel' },
        { value: 'beziehungen', label: 'Beziehungen', badge: tense || null },
        { value: 'nachwuchs', label: 'Nachwuchs' },
      ]} />
      {view === 'aemter' && <AemterView world={world} actions={actions} start={start} />}
      {view === 'struktur' && <StructureView world={world} onOwnMove={actions.onOwnMove} onNextGen={() => setView('nachwuchs')} />}
      {view === 'fluegel' && <WingsView world={world} actions={actions} />}
      {view === 'beziehungen' && <RelationsView world={world} actions={actions} />}
      {view === 'nachwuchs' && <NextGenView world={world} onTry={(person, office) => { setStart({ person, office }); setView('aemter'); }} />}
    </section>
  );
}
