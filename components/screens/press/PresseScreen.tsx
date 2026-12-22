"use client";

import { useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, Radio, Sparkles, Tv } from 'lucide-react';
import type { AssignmentTask, InterviewAnswer, PersonId, World } from '@/lib/types/world';
import { cn } from '@/lib/utils';
import {
  billPole, distanceWords, lineOfTheWeek, mediaClimate, mediaStrength, ownAppearances, pressItems, pressTopics, responders, TV_SHOW, tvSlot,
  type OutletClimate, type PressItem, type Responder,
} from '@/lib/game-engine/press-screen';
import { answerLine } from '@/lib/game-engine/world/people';
import { GmMove, NumberedChoice, Panel, PanelTitle, ScreenHeader, ShareBar, SubTabs } from '../parts';
import { TvInterview } from './TvInterview';

export interface PressActions {
  onAssign: (personId: PersonId, task: AssignmentTask) => void;
  onOwnMove: (text: string) => void;
  /** Why the team takes no assignment now (a decision of the month waits): statements and the studio say so instead of ignoring a tap. */
  blocked?: string | null;
}

type View = 'schlagzeilen' | 'auftritte' | 'spiegel';

const TOPIC_COLORS = ['bg-primary', 'bg-muted-foreground/60', 'bg-muted-foreground/40', 'bg-muted-foreground/25'];

function TonePill({ tone, children }: { tone: number; children: ReactNode }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-0.5 text-xs text-foreground',
      tone <= -0.2 ? 'bg-destructive/15' : tone >= 0.2 ? 'bg-primary/15' : 'bg-muted')}>
      <span aria-hidden="true" className={cn('h-1.5 w-1.5 rounded-full', tone <= -0.2 ? 'bg-destructive' : tone >= 0.2 ? 'bg-primary' : 'bg-muted-foreground')} />
      {children}
    </span>
  );
}

function ThemeOfWeek({ world }: { world: World }) {
  const topics = pressTopics(world);
  if (!topics.length) return null;
  return (
    <Panel label="Thema der Woche" className="grid items-center gap-4 sm:grid-cols-[auto_1fr] lg:grid-cols-[auto_1fr_15rem]">
      <div>
        <PanelTitle>Thema der Woche</PanelTitle>
        <p className="font-serif text-3xl leading-tight">{topics[0].label}</p>
      </div>
      <div className="min-w-0">
        <ShareBar height="h-2" parts={topics.map((topic, index) => ({ share: topic.share, className: TOPIC_COLORS[index] ?? 'bg-muted', label: topic.label }))} />
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {topics.map((topic, index) => (
            <span key={topic.label} className={cn(index === 0 && 'text-primary')}>{topic.label} {Math.round(topic.share * 100)} %</span>
          ))}
        </div>
      </div>
      <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-1">Anteil an allen Berichten, die gerade laufen. Was nicht nachgelegt wird, verliert jeden Monat an Aufmerksamkeit.</p>
    </Panel>
  );
}

function ResponseChoices({ world, item, actions, onDismiss }: { world: World; item: PressItem; actions: PressActions; onDismiss: () => void }) {
  if (!item.issue || !world.issues[item.issue]) {
    return (
      <div className="grid gap-2 sm:grid-cols-2">
        <NumberedChoice index={1} title="Nicht reagieren" hint="Die Debatte läuft ohne dich weiter." onClick={onDismiss} />
        <GmMove index={2} title="Eigener Zug" hint="Gastbeitrag, Hintergrund, eine Geste: in deinen Worten." onSubmit={text => actions.onOwnMove(`Zur Meldung „${item.fact}“: ${text}`)} />
      </div>
    );
  }
  const issue = item.issue;
  const { voice, expert } = responders(world, issue);
  const waiting = actions.blocked ?? null;
  const statement = (responder: Responder | null, line: InterviewAnswer['line']) => {
    if (!responder || responder.blocked || waiting) return;
    actions.onAssign(responder.person.id, { kind: 'statement', issue, line });
  };
  const course = answerLine(world, { issue, line: 'course' });
  // With the player's own bill on the issue the statement stands by the bill, in the direction it moves.
  const courseHint = course.bill
    ? `Zum Gesetz stehen: „${course.bill.title}“ geht Richtung ${billPole(world, issue, course.bill.direction)}.`
    : `Kurs erklären: ${course.stance >= 0.5 ? world.issues[issue].highPole : world.issues[issue].lowPole}.`;
  return (
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
      <NumberedChoice index={1} disabled={!voice || !!voice.blocked || !!waiting}
        title={voice ? `Statement: ${voice.person.name}` : 'Statement'}
        hint={waiting ?? voice?.blocked ?? courseHint}
        detail={voice && !voice.blocked ? `${voice.role} · Presse, eine Stufe unter dem Fernsehen` : undefined}
        onClick={() => statement(voice, 'course')} />
      <NumberedChoice index={2} disabled={!expert || !!expert.blocked || !!waiting}
        title={expert ? `${expert.person.name} antworten lassen` : 'Fachlich antworten'}
        hint={waiting ?? expert?.blocked ?? 'Fachlich und ruhig, mit einer Brücke zum Partner. Weniger Fallhöhe für dich.'}
        detail={expert && !expert.blocked ? expert.role : undefined}
        onClick={() => statement(expert, 'bridge')} />
      <NumberedChoice index={3} title="Nicht reagieren" hint="Die Debatte läuft ohne dich weiter." onClick={onDismiss} />
      <GmMove index={4} title="Eigener Zug" hint="Gastbeitrag, Hintergrund, eine Geste: in deinen Worten." compact
        onSubmit={text => actions.onOwnMove(`Zur Meldung „${item.fact}“ (${item.issueLabel}): ${text}`)} />
    </div>
  );
}

function Headlines({ world, items, actions }: { world: World; items: PressItem[]; actions: PressActions }) {
  const [open, setOpen] = useState<string | null>(items[0]?.id ?? null);
  const [dismissed, setDismissed] = useState<string[]>([]);
  if (!items.length) return <Panel label="Schlagzeilen"><p className="text-sm text-muted-foreground">Gerade läuft keine Geschichte. Ein Auftritt, ein Gesetz oder ein Streit macht wieder Schlagzeilen.</p></Panel>;
  return (
    <Panel label="Schlagzeilen" className="p-0 sm:p-0">
      <ul className="divide-y divide-border">
        {items.map(item => {
          const expanded = open === item.id;
          // The narrator's headline when a model wrote one; otherwise the lead outlet's, in its voice (press-headlines.ts).
          const text = item.headline ?? item.lead.headline;
          const others = item.readings.filter(reading => reading.id !== item.lead.id);
          return (
            <li key={item.id}>
              {/* A phone puts the outlet and its voice on one line and the headline below at full width (concept board 2f,
                  phone; screen audit 2: the pill overlapped a headline squeezed between them); wider screens keep one row. */}
              <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : item.id)}
                className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 px-4 py-3 text-left transition-colors hover:bg-muted/30 sm:grid-cols-[auto_6rem_minmax(0,1fr)_auto] sm:px-5">
                {expanded ? <ChevronDown className="col-start-1 row-start-1 mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> : <ChevronRight className="col-start-1 row-start-1 mt-1 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
                <span className="col-start-2 row-start-1 self-center pt-0.5 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground sm:self-start">{item.lead.name}</span>
                <span className="col-span-2 col-start-2 row-start-2 min-w-0 sm:col-span-1 sm:col-start-3 sm:row-start-1">
                  {!expanded && <span className="block text-sm font-medium leading-snug">{text}</span>}
                  {expanded && <span className="block text-xs text-muted-foreground">über {item.subjectName} · {item.issueLabel} · {item.frame}{item.round < world.meta.round ? ` · seit ${world.meta.round - item.round} ${world.meta.round - item.round === 1 ? 'Monat' : 'Monaten'}` : ' · diesen Monat'}</span>}
                </span>
                <span className="col-start-3 row-start-1 justify-self-end sm:col-start-4"><TonePill tone={item.lead.tone}>{item.lead.voice}</TonePill></span>
              </button>
              {expanded && (
                <div className="space-y-4 px-4 pb-5 sm:px-5 sm:pl-[3.25rem]">
                  <p className="font-serif text-2xl leading-snug">{text}</p>
                  {item.sides && <p className="text-sm text-muted-foreground">{item.sides}</p>}
                  {item.distance && <p className="text-xs text-muted-foreground">{item.distance}</p>}
                  {item.users && <p className="text-xs text-muted-foreground">{item.users}</p>}
                  {others.length > 0 && (
                    <div>
                      <p className="eyebrow mb-2 text-muted-foreground">So titeln die anderen</p>
                      {/* One story, every paper's spin: the outlet and its voice, then its headline (second audit, Presse). */}
                      <ul className="space-y-2.5">
                        {others.map(reading => (
                          <li key={reading.id} className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-baseline gap-x-3">
                            <span className="text-[11px] font-bold uppercase leading-tight tracking-[0.12em] text-muted-foreground">
                              {reading.name}
                              <span className={cn('block font-normal normal-case tracking-normal', reading.tone <= -0.2 ? 'text-destructive' : reading.tone >= 0.2 ? 'text-primary' : '')}>{reading.voice}</span>
                            </span>
                            <span className="text-sm leading-snug">{reading.headline}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {!dismissed.includes(item.id) ? (
                    <div>
                      <p className="eyebrow mb-2 text-muted-foreground">Wie reagierst du?</p>
                      <ResponseChoices world={world} item={item} actions={actions} onDismiss={() => { setDismissed(current => [...current, item.id]); setOpen(null); }} />
                    </div>
                  ) : <p className="text-xs text-muted-foreground">Du lässt die Debatte laufen.</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function TvRequest({ world, onStart, onOwnMove, blocked }: { world: World; onStart: (person: PersonId) => void; onOwnMove: (text: string) => void; blocked: string | null }) {
  const slot = tvSlot(world);
  const [declined, setDeclined] = useState(false);
  return (
    <Panel label="Anfragen">
      <PanelTitle right={<span className="text-xs text-muted-foreground">{slot.usedBy || declined ? 'erledigt' : '1 offen'}</span>}>Anfragen</PanelTitle>
      <div className="mt-3 flex gap-3">
        <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/events/tv-studio.jpg" alt="" className="h-full w-full object-cover" />
          <Tv className="absolute bottom-1 left-1 h-3.5 w-3.5 text-white/80" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="font-semibold">{TV_SHOW.name} {TV_SHOW.accent}</p>
          <p className="text-xs text-muted-foreground">Diesen Monat, {TV_SHOW.time} · {TV_SHOW.host} · live</p>
          <p className="mt-1 text-xs text-muted-foreground">Der Sendeplatz des Monats: nur eine Person deiner Partei bekommt ihn.</p>
        </div>
      </div>
      {slot.usedBy ? (
        <p className="mt-3 text-sm text-primary">{slot.usedBy} war schon im Studio.</p>
      ) : declined ? (
        <p className="mt-3 text-sm text-muted-foreground">Abgesagt. Die Sendung läuft ohne deine Partei.</p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {slot.chair && (
            <button type="button" disabled={!!slot.chairBlocked || !!blocked} title={slot.chairBlocked ?? undefined} onClick={() => onStart(slot.chair!.id)}
              className="rounded-lg border border-border px-3 py-1.5 text-sm font-semibold hover:border-primary/50 disabled:opacity-50">
              Zusagen
            </button>
          )}
          {slot.best && (
            <button type="button" disabled={!!blocked} onClick={() => onStart(slot.best!.id)} className="rounded-lg border border-border px-3 py-1.5 text-sm font-semibold hover:border-primary/50 disabled:opacity-50">
              {slot.best.name.split(' ').at(-1)} schicken
            </button>
          )}
          <button type="button" onClick={() => setDeclined(true)} className="rounded-lg border border-border px-3 py-1.5 text-sm font-semibold hover:border-primary/50">Absagen</button>
          <button type="button" aria-label="Eigener Zug zur Anfrage" onClick={() => onOwnMove(`Zur Einladung in „${TV_SHOW.name} ${TV_SHOW.accent}“: `)}
            className="rounded-lg border border-dashed border-primary/50 px-2.5 py-1.5 text-primary hover:bg-primary/5">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
      {/* Phone check, December 22: while a decision of the month waited, the studio took the whole interview and dropped it. */}
      {!slot.usedBy && !declined && blocked && <p className="mt-2 text-xs text-warning">{blocked}</p>}
      {!slot.usedBy && !declined && slot.chair && (
        <p className="mt-2 text-xs text-muted-foreground">
          Zusagen: {slot.chair.name} ({mediaStrength(world, slot.chair)} vor der Kamera){slot.chairBlocked ? ` – ${slot.chairBlocked}` : ''}
          {slot.best ? `. ${slot.best.name}: ${mediaStrength(world, slot.best)}.` : '.'}
        </p>
      )}
    </Panel>
  );
}

/**
 * One outlet's tone as a reading, not a control (screen audit 2: a handle on a gradient looked like a slider):
 * a bar from the neutral axis toward critical (left, red) or favourable (right, sage), the range of its stories
 * as a thin whisker behind it.
 */
function ClimateRow({ outlet }: { outlet: OutletClimate }) {
  const position = (value: number) => ((value + 1) / 2) * 100;
  const tone = outlet.tone;
  return (
    <li className="grid grid-cols-[6.5rem_1fr_5.5rem] items-center gap-3 py-2.5">
      <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{outlet.name}</span>
      <span className="relative h-4" aria-hidden="true">
        <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border" />
        {outlet.spread && outlet.spread[1] - outlet.spread[0] > 0.3 && (
          <span className="absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-foreground/25" style={{ left: `${position(outlet.spread[0])}%`, width: `${position(outlet.spread[1]) - position(outlet.spread[0])}%` }} />
        )}
        {tone !== null && Math.abs(tone) >= 0.02 && (
          <span className={cn('absolute top-1/2 h-2.5 min-w-[3px] -translate-y-1/2', tone < 0 ? 'rounded-l-[2px] bg-destructive/80' : 'rounded-r-[2px] bg-primary')}
            style={tone < 0 ? { left: `${position(tone)}%`, right: '50%' } : { left: '50%', width: `${position(tone) - 50}%` }} />
        )}
        <span className="absolute inset-y-0 left-1/2 w-px bg-muted-foreground" />
      </span>
      <span className="text-right text-xs text-muted-foreground">{outlet.voice}</span>
    </li>
  );
}

function Climate({ world }: { world: World }) {
  const climate = mediaClimate(world);
  // Why every newsroom reads the player's party critically, when all other parties keep it out (G55).
  const distance = distanceWords(world, world.meta.player);
  return (
    <Panel label="Medienklima">
      <PanelTitle right={<span className="text-xs text-muted-foreground">← kritisch · wohlwollend →</span>}>Medienklima</PanelTitle>
      <ul className="mt-1 divide-y divide-border" aria-label="Ton der Medien gegenüber deiner Seite">
        {climate.map(outlet => <ClimateRow key={outlet.id} outlet={outlet} />)}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">Gewichtet nach Aufmerksamkeit, über alle laufenden Geschichten über {(world.meta.governingParties as string[]).includes(world.meta.player) ? 'deine Partei und die Regierung' : 'deine Partei'}.</p>
      {distance && <p className="mt-1 text-xs text-muted-foreground">{distance}</p>}
    </Panel>
  );
}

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
  const items = useMemo(() => pressItems(world, narrated), [world, narrated]);
  const appearances = ownAppearances(world).length;
  return (
    <div className="space-y-5">
      <ScreenHeader eyebrow={`Presse${dateLabel ? ` · ${dateLabel}` : ''}`} title="Was über dich" accent="berichtet" after="wird" />
      <SubTabs label="Presse" value={view} onChange={setView} items={[
        { value: 'schlagzeilen', label: 'Schlagzeilen', badge: items.length || null },
        { value: 'auftritte', label: 'Deine Auftritte', badge: appearances || null },
        ...(mirror ? [{ value: 'spiegel' as const, label: 'Pressespiegel' }] : []),
      ]} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-4">
          {view === 'schlagzeilen' && (
            <>
              {voice}
              <ThemeOfWeek world={world} />
              <Headlines key={items[0]?.id ?? 'none'} world={world} items={items} actions={actions} />
            </>
          )}
          {view === 'auftritte' && <Appearances world={world} />}
          {view === 'spiegel' && mirror}
        </div>
        <aside className="space-y-4">
          <TvRequest world={world} onStart={setInterview} onOwnMove={actions.onOwnMove} blocked={actions.blocked ?? null} />
          <Climate world={world} />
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
