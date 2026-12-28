"use client";

import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Gavel, Sparkles } from 'lucide-react';
import type { AssignmentTask, PersonId, World } from '@/lib/types/world';
import { Portrait } from '@/components/people/Portrait';
import { Accent } from '@/components/shell/primitives';
import { useEventScreen } from '@/components/shell/useEventScreen';
import { cn } from '@/lib/utils';
import { conferenceView, type ConferenceView } from '@/lib/game-engine/conference-screen';
import { genitiveWing, wingIsPlural, type MotionForecast } from '@/lib/game-engine/world/conference';
import { GmMove, HATCH } from '../parts';

/** 600 delegates as one bar: for, undecided (hatched), against, with the majority line. */
function DelegateBar({ forecast }: { forecast: MotionForecast }) {
  const share = (value: number) => `${(value / forecast.delegates) * 100}%`;
  return (
    <div className="relative">
      <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full" role="img"
        aria-label={`${forecast.yes} dafür, ${forecast.open} unentschieden, ${forecast.no} dagegen; ${forecast.needed} für die Mehrheit`}>
        <span className="h-full bg-[#DCD8CE]" style={{ width: share(forecast.yes) }} />
        <span className={cn('h-full', HATCH)} style={{ width: share(forecast.open) }} />
        <span className="h-full bg-muted-foreground/45" style={{ width: share(forecast.no) }} />
      </div>
      <span aria-hidden="true" className="absolute -top-1.5 h-6 w-0.5 rounded bg-white" style={{ left: share(forecast.needed) }} />
      <div className="mt-1.5 flex justify-between text-xs text-white/60"><span>{forecast.delegates} Delegierte</span><span>{forecast.needed} für die Mehrheit</span></div>
    </div>
  );
}

function WingRows({ forecast }: { forecast: MotionForecast }) {
  return (
    <ul aria-label="Die Flügel" className="divide-y divide-white/10">
      {forecast.wings.map(entry => {
        const share = (value: number) => `${(value / entry.delegates) * 100}%`;
        const label = entry.open >= Math.max(entry.yes, entry.no) ? `${entry.open} offen` : entry.yes >= entry.no ? `${entry.yes} dafür` : `${entry.no} dagegen`;
        return (
          <li key={entry.wing.id} className="grid grid-cols-[minmax(0,10rem)_1fr_5.5rem] items-center gap-3 py-2.5">
            <div className="min-w-0"><p className="truncate text-sm font-semibold">{entry.wing.displayName}</p><p className="text-xs text-white/55">{entry.delegates} Delegierte</p></div>
            <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
              <span className="h-full bg-[#DCD8CE]" style={{ width: share(entry.yes) }} />
              <span className={cn('h-full', HATCH)} style={{ width: share(entry.open) }} />
              <span className="h-full bg-muted-foreground/45" style={{ width: share(entry.no) }} />
            </div>
            <p className={cn('text-right text-sm font-semibold tabular-nums', entry.open >= Math.max(entry.yes, entry.no) && 'text-primary')}>{label}</p>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The party conference (concept art round 5): an event screen over the game.
 * A wing's motion would bind the leadership on one of the party's bills; the
 * delegates' forecast wing by wing; the speakers; the leadership's moves (each
 * an assignment the engine runs, with the forecast after it) and an own move
 * for the Game Master. The vote itself happens when the month ends.
 */
export function ConferenceScreen({ world, onClose, onAssign, onOwnMove, blocked = null, onDecision }: {
  world: World; onClose: () => void;
  onAssign: (personId: PersonId, task: AssignmentTask) => void;
  onOwnMove: (text: string) => void;
  /** Why the team takes no assignment now (a decision of the month waits): the moves say so instead of ignoring a tap. */
  blocked?: string | null;
  /** Leads to the decision that waits. */
  onDecision?: () => void;
}) {
  const view = conferenceView(world);
  if (!view) return null;
  return createPortal(<ConferenceBody view={view} onClose={onClose} onAssign={onAssign} onOwnMove={onOwnMove} blocked={blocked} onDecision={onDecision} />, document.body);
}

function ConferenceBody({ view, onClose, onAssign, onOwnMove, blocked, onDecision }: {
  view: ConferenceView; onClose: () => void; onAssign: (personId: PersonId, task: AssignmentTask) => void; onOwnMove: (text: string) => void;
  blocked: string | null; onDecision?: () => void;
}) {
  const { forecast, standing, motion, wing, proposal } = view;
  const answered = motion.response;
  const billTitle = proposal?.title ?? 'der Entwurf';
  const dialog = useRef<HTMLDivElement>(null);
  useEventScreen(dialog, onClose);
  return (
    <div ref={dialog} role="dialog" aria-modal="true" aria-label={`Parteitag: ${motion.title}`} className="fixed inset-0 z-50 overflow-y-auto bg-[#0b0f13] text-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/events/parteitag.jpg" alt="" className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-45" />
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 bg-gradient-to-r from-[#0b0f13]/90 via-[#0b0f13]/55 to-[#0b0f13]/80" />
      <div className="relative mx-auto max-w-7xl px-4 py-4 sm:px-8 sm:py-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <span className="rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em]">Bundesparteitag · Samstag</span>
            <span className="rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em]">Antrag {genitiveWing(wing.displayName)}</span>
          </div>
          <button type="button" onClick={onClose} className="flex items-center gap-2 rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-sm font-semibold hover:bg-black/70">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />Zurück
          </button>
        </div>

        {/* Phone order is the reading order: the motion, then the vote and your move, then the speakers (persona run Dec 22:
            the speakers list filled the first screen and looked live, so players waited for a debate that runs at month end). */}
        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_34rem] lg:grid-rows-[auto_1fr]">
          <div className="lg:col-start-1 lg:row-start-1">
            <p className="eyebrow text-primary">Antrag {genitiveWing(wing.displayName)}</p>
            <h1 className="mt-2 font-serif text-4xl leading-[1.05] sm:text-6xl">„{billTitle}“. <Accent>Keine Abstriche?</Accent></h1>
            <p className="mt-4 max-w-xl text-white/80">
              {/(Kreis|Lager|flügel)/.test(wing.displayName) ? 'Der ' : 'Die '}{wing.displayName} {wingIsPlural(wing.displayName) ? 'wollen' : 'will'}, dass die Partei keiner Abschwächung von „{billTitle}“ zustimmt. Wird der Antrag angenommen, kannst du dem Entwurf keine Änderung mehr zugestehen, auch wenn der Koalitionspartner oder die Länder einen Preis verlangen.
            </p>
          </div>
          <section aria-label="Abstimmung" className="space-y-5 rounded-2xl border border-white/10 bg-[#11161B]/92 p-5 backdrop-blur sm:p-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <div>
              <p className="eyebrow text-white/60">Wenn jetzt abgestimmt würde</p>
              <p className="mt-1 font-serif text-3xl">Der Antrag ist <Accent>{standing.word}</Accent> {standing.ahead ? 'vorn' : 'dahinter'}</p>
            </div>
            <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
              <div><p className="text-4xl font-bold tabular-nums">{forecast.yes}</p><p className="text-xs text-white/60">dafür</p></div>
              <div><p className="text-4xl font-bold tabular-nums text-white/70">{forecast.no}</p><p className="text-xs text-white/60">dagegen</p></div>
              <div><p className="text-4xl font-bold tabular-nums text-white/70">{forecast.open}</p><p className="text-xs text-white/60">unentschieden</p></div>
              <div className="ml-auto text-right"><p className="text-4xl font-bold tabular-nums text-warning">{standing.missing}</p><p className="text-xs text-white/60">fehlen zur Annahme</p></div>
            </div>
            <DelegateBar forecast={forecast} />
            {/* The moves below compare the end result, so say it here too (screen audit 2: "statt heute 406" beside "312 dafür" read as a contradiction). */}
            {forecast.open > 0 && <p className="-mt-2 text-xs text-white/65">Neigen die Unentschiedenen wie heute, stimmen am Ende {forecast.finalYes} von {forecast.delegates} dafür.</p>}
            <div>
              <p className="eyebrow mb-1 text-white/60">Die Flügel</p>
              <WingRows forecast={forecast} />
              {view.swingNote && <p className="mt-2 text-sm text-white/75">{view.swingNote}</p>}
            </div>
            <div>
              <p className="eyebrow mb-2 text-white/60">Dein Zug · abgestimmt wird am Monatsende</p>
              {answered ? (
                <p className="rounded-xl border border-primary/40 bg-primary/10 p-3 text-sm">
                  <Gavel className="mr-1.5 inline h-4 w-4 text-primary" aria-hidden="true" />
                  {view.moves.find(entry => entry.move === answered.move)?.title}: entschieden.{view.responder ? ` ${view.responder.name} steht auf der Redeliste.` : ''}
                </p>
              ) : (
                <div className="space-y-2">
                  {/* Phone check, December 22: while a decision of the month waited, the moves looked open and a tap did nothing. */}
                  {blocked && (
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-warning/50 bg-warning/10 p-3 text-sm">
                      <span className="min-w-0 flex-1">{blocked}</span>
                      {onDecision && <button type="button" onClick={onDecision} className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">Zur Entscheidung</button>}
                    </div>
                  )}
                  {view.moves.map((entry, index) => (
                    <button key={entry.move} type="button" disabled={!!entry.blocked || !!blocked} onClick={() => entry.person && onAssign(entry.person.id, { kind: 'conference', move: entry.move })}
                      className="flex w-full gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-left transition-colors hover:border-primary/60 hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50">
                      <span className="font-serif text-2xl leading-none text-white/50">{String(index + 1).padStart(2, '0')}</span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">{entry.title}</span>
                        <span className="mt-0.5 block text-xs text-white/65">{entry.blocked ?? entry.hint}</span>
                        {entry.after && <span className="mt-1 block text-xs text-primary">Danach: {entry.after.outcome === 'referred' ? 'keine Abstimmung' : `am Ende ${entry.after.finalYes} statt ${forecast.finalYes} von ${entry.after.delegates} dafür (${entry.after.outcome === 'adopted' ? 'angenommen, bindet dich' : entry.after.outcome === 'amended' ? 'angenommen, ohne Bindung' : 'abgelehnt'})`}</span>}
                      </span>
                    </button>
                  ))}
                  <GmMove index={4} title="Eigener Zug" hint="Ein Deal mit den Antragstellern, eine Geste: Der Game Master spielt es aus." compact
                    className="border-white/20 [&_textarea]:bg-black/40 [&_textarea]:text-white"
                    onSubmit={text => onOwnMove(`Auf dem Parteitag zum ${motion.title}: ${text}`)} />
                </div>
              )}
            </div>
          </section>
          {view.speakers.length > 0 && (
            <section aria-label="Redeliste" className="max-w-xl rounded-2xl border border-white/10 bg-[#11161B]/90 p-4 backdrop-blur lg:col-start-1 lg:row-start-2 lg:self-start">
              <div className="flex items-baseline justify-between"><p className="eyebrow text-white/70">Redeliste</p><p className="text-xs text-white/55">3 Minuten je Rede</p></div>
              <ol className="mt-2 divide-y divide-white/10">
                {view.speakers.map((speaker, index) => (
                  <li key={speaker.person.id} className="flex items-center gap-3 py-2.5">
                    <span className="w-4 font-serif text-lg text-white/50">{index + 1}</span>
                    <Portrait person={speaker.person} size="sm" />
                    <p className="min-w-0 flex-1 text-sm"><span className="font-semibold">{speaker.person.name}</span><span className="text-white/60"> · {speaker.role}</span></p>
                    <span className={cn('shrink-0 text-xs', speaker.atLectern ? 'font-bold uppercase tracking-[0.12em]' : speaker.yours ? 'font-semibold text-primary' : 'text-white/60')}>
                      {speaker.atLectern && <span className="mr-1 text-[#DB8086]">●</span>}{speaker.note}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
        <p className="mt-4 text-right text-[10px] uppercase tracking-[0.16em] text-white/60">Fiktive Personen · Prognose aus dem Modell</p>
      </div>
    </div>
  );
}

/** The motion on the Lage and Team screens: what is pending, and the way into the conference. */
export function MotionCard({ world, onOpen }: { world: World; onOpen: () => void }) {
  const view = conferenceView(world);
  if (!view) return null;
  return (
    <section aria-label="Antrag für den Parteitag" className="flex flex-wrap items-center gap-4 rounded-2xl border border-warning/50 bg-warning/5 p-4">
      <Gavel className="h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-semibold">{view.motion.title}</p>
        <p className="text-sm text-muted-foreground">
          Der Parteitag stimmt ab, wenn der Monat endet. Heute: {view.forecast.yes} dafür, {view.forecast.no} dagegen, {view.forecast.open} offen ({view.forecast.needed} nötig).
          {view.motion.response ? ' Deine Antwort steht.' : ''}
        </p>
      </div>
      <button type="button" onClick={onOpen} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
        <Sparkles className="h-4 w-4" aria-hidden="true" />Zum Parteitag
      </button>
    </section>
  );
}
