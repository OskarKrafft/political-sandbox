"use client";

import { useState, type ReactNode } from 'react';
import { Radio, Tv } from 'lucide-react';
import type { AssignmentTask, PersonId, World } from '@/lib/types/world';
import { lineOfTheWeek, ownAppearances, TV_SHOW } from '@/lib/game-engine/press-screen';
import { GmMove, Panel, PanelTitle, ScreenHeader, SubTabs } from '../parts';
import { Newsroom } from './Newsroom';
import { TvInterview } from './TvInterview';
import { TvRequest } from './TvRequest';

export interface PressActions {
  onAssign: (personId: PersonId, task: AssignmentTask) => void;
  onOwnMove: (text: string) => void;
  /** Why the team takes no assignment now (a decision of the month waits): statements and the studio say so instead of ignoring a tap. */
  blocked?: string | null;
}

type View = 'schlagzeilen' | 'auftritte' | 'spiegel';

function LineOfTheWeek({ world }: { world: World }) {
  const line = lineOfTheWeek(world);
  if (!line) return null;
  return (
    <Panel label="Dein Satz der Woche">
      <PanelTitle>Dein Satz der Woche</PanelTitle>
      <p className="mt-2 font-serif text-xl italic leading-snug">„{line.title}“</p>
      <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        Gelesen als <span className="rounded-md bg-primary/15 px-1.5 py-0.5 text-primary">{line.frame}</span> zu {line.issueLabel}
        {line.best && <> · am freundlichsten {line.best.name}</>}{line.worst && line.worst.tone < (line.best?.tone ?? 0) && <>, am kritischsten {line.worst.name}</>}
      </p>
    </Panel>
  );
}

function Appearances({ world }: { world: World }) {
  const entries = ownAppearances(world);
  if (!entries.length) return <Panel label="Deine Auftritte"><p className="text-sm text-muted-foreground">Noch kein Auftritt und keine Erklärung. Der Sendeplatz des Monats wartet bei „{TV_SHOW.name} {TV_SHOW.accent}“.</p></Panel>;
  return (
    <Panel label="Deine Auftritte">
      <ul className="divide-y divide-border">
        {entries.map(entry => (
          <li key={entry.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
            {entry.tv ? <Tv className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> : <Radio className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
            <div className="min-w-0">
              <p className="text-sm">{entry.outcome}</p>
              <p className="text-xs text-muted-foreground">{entry.round === world.meta.round ? 'Diesen Monat' : `Vor ${world.meta.round - entry.round} ${world.meta.round - entry.round === 1 ? 'Monat' : 'Monaten'}`}</p>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/**
 * The press screen (concept art round 5, "Was über dich berichtet wird"):
 * the theme of the week, the running stories with every outlet's reading and
 * the player's reactions on each, the month's TV slot with the live
 * interview, the media climate and the player's own appearances. Everything
 * shown is read from the world's narratives; every reaction is an
 * assignment the engine runs, or the player's own move for the Game Master.
 */
export function PresseScreen({ world, actions, narrated = [], dateLabel, voice, mirror, interview: guest, onInterview }: {
  world: World;
  actions: PressActions;
  /** Who is in the studio, when the dashboard holds it (the team's „Fernsehinterview“ comes here). */
  interview?: PersonId | null;
  onInterview?: (person: PersonId | null) => void;
  /** The narrator's headlines for this month, when the AI wrote them. */
  narrated?: { outlet: string; text: string }[];
  dateLabel?: string;
  /** The chief of staff's line for the month (MonthVoice), shown above the stories. */
  voice?: ReactNode;
  /** The echo of the player's press releases (Pressespiegel). */
  mirror?: ReactNode;
}) {
  const [view, setView] = useState<View>('schlagzeilen');
  const [own, setOwn] = useState<PersonId | null>(null);
  const interview = onInterview ? guest ?? null : own;
  const setInterview = onInterview ?? setOwn;
  const appearances = ownAppearances(world).length;
  return (
    <div className="space-y-5">
      <ScreenHeader eyebrow={`Presse${dateLabel ? ` · ${dateLabel}` : ''}`} title="Was über dich" accent="berichtet" after="wird" />
      <SubTabs label="Presse" value={view} onChange={setView} items={[
        { value: 'schlagzeilen', label: 'Schlagzeilen' },
        { value: 'auftritte', label: 'Deine Auftritte', badge: appearances || null },
        ...(mirror ? [{ value: 'spiegel' as const, label: 'Pressespiegel' }] : []),
      ]} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-5">
        <div className="min-w-0 space-y-4">
          {view === 'schlagzeilen' && (
            <>
              <Newsroom world={world} narrated={narrated} blocked={actions.blocked ?? null} onAssign={actions.onAssign} onOwnMove={actions.onOwnMove} />
              {voice}
            </>
          )}
          {view === 'auftritte' && <Appearances world={world} />}
          {view === 'spiegel' && mirror}
        </div>
        <aside className="space-y-4">
          <TvRequest world={world} onStart={setInterview} onOwnMove={actions.onOwnMove} blocked={actions.blocked ?? null} />
          <LineOfTheWeek world={world} />
          <GmMove title="Eigenen Auftritt planen" hint="Ein Gastbeitrag, ein Besuch auf der Baustelle, ein Hintergrundgespräch: Der Game Master setzt es um und spielt die Reaktionen aus."
            onSubmit={text => actions.onOwnMove(`Auftritt: ${text}`)} />
        </aside>
      </div>
      {interview && !actions.blocked && world.people?.persons[interview] && (
        <TvInterview world={world} personId={interview} onClose={() => setInterview(null)}
          onDone={(answers, own) => {
            if (answers.length) actions.onAssign(interview, { kind: 'appearance', issue: answers[0].issue, answers });
            setInterview(null);
            if (own.length) actions.onOwnMove(`Im Fernsehinterview „${TV_SHOW.name} ${TV_SHOW.accent}“ sagt ${world.people!.persons[interview].name}: ${own.map(entry => `zu ${entry.label}: „${entry.text}“`).join('; ')}`);
          }} />
      )}
    </div>
  );
}
