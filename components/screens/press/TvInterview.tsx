"use client";

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Sparkles } from 'lucide-react';
import type { InterviewAnswer, PersonId, World } from '@/lib/types/world';
import { Portrait } from '@/components/people/Portrait';
import { Accent } from '@/components/shell/primitives';
import { cn } from '@/lib/utils';
import { adviserNote, interviewQuestions, mediaStrength, TV_SHOW } from '@/lib/game-engine/press-screen';
import { officesOf } from '@/lib/game-engine/world/people-core';

type Given = { kind: 'line'; answer: InterviewAnswer; title: string; short: string; hints: string[] } | { kind: 'own'; text: string };

/**
 * The live TV interview (concept art round 5, "Klartext um zehn"): an event
 * screen over the game. The host asks about the party's bills and the
 * loudest stories; each question has the three lines the engine knows and
 * the player's own answer for the Game Master. Nothing happens until the
 * show ends: then the answers are one appearance (the month's TV slot), and
 * own answers go to the Game Master. Leaving early keeps the slot.
 */
export function TvInterview({ world, personId, onClose, onDone }: {
  world: World; personId: PersonId; onClose: () => void;
  onDone: (answers: InterviewAnswer[], own: { label: string; text: string }[]) => void;
}) {
  const person = world.people!.persons[personId];
  const questions = useMemo(() => interviewQuestions(world, personId), [world, personId]);
  const [given, setGiven] = useState<Given[]>([]);
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState('');
  const index = given.length;
  const question = questions[index];
  const roles = officesOf(world.people!, personId).map(office => office.kind === 'minister' ? `Ministerium ${office.label}` : office.label);
  const note = question ? adviserNote(world, personId, question) : null;

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = overflow; };
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const answer = (entry: Given) => { setGiven(current => [...current, entry]); setWriting(false); setText(''); };
  const finish = () => onDone(
    given.flatMap(entry => (entry.kind === 'line' ? [entry.answer] : [])),
    given.flatMap((entry, position) => (entry.kind === 'own' ? [{ label: questions[position].label, text: entry.text }] : [])),
  );

  // A portal: the tab's entry animation sets a transform, which would pin a fixed layer to the tab instead of the window.
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`${TV_SHOW.name} ${TV_SHOW.accent}: Interview mit ${person.name}`}
      className="fixed inset-0 z-50 overflow-y-auto bg-[#0b0f13] text-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/events/tv-studio.jpg" alt="" className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-70" />
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 bg-gradient-to-t from-[#0b0f13] via-[#0b0f13]/55 to-[#0b0f13]/20" />

      <div className="relative mx-auto flex min-h-full max-w-6xl flex-col px-4 py-4 sm:px-8 sm:py-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 text-sm font-bold uppercase tracking-[0.14em]">
              {TV_SHOW.name} <span className="font-serif font-normal normal-case italic tracking-normal text-white/80">{TV_SHOW.accent}</span>
            </span>
            <span className="rounded-lg bg-black/50 px-2.5 py-1.5 text-xs font-bold tracking-[0.12em]"><span className="mr-1 text-[#DB8086]">●</span>LIVE</span>
            <span className="hidden text-sm font-semibold sm:inline">{TV_SHOW.time}</span>
          </div>
          <button type="button" onClick={onClose} className="flex items-center gap-2 rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-sm font-semibold hover:bg-black/70">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />{question ? 'Absagen' : 'Zurück'}
          </button>
        </div>

        <div className="mt-auto pt-[18vh]">
          <div className="mb-3 flex items-end gap-3">
            <Portrait person={{ id: person.id, name: person.name, real: false }} size="xl" className="rounded-2xl ring-2 ring-white/20" />
            <div>
              <p className="inline-block bg-[#DCD8CE] px-3 py-1 text-lg font-bold text-[#11161B] sm:text-2xl">{person.name}</p>
              <p className="bg-black/60 px-3 py-1 text-sm text-white/85">{roles.join(' · ') || 'ohne Amt'}</p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-end">
            {question ? (
              <section aria-label="Frage" className="rounded-2xl border border-white/10 bg-[#11161B]/92 p-4 backdrop-blur sm:p-6">
                <p className="text-xs text-white/60">
                  <span className="eyebrow mr-2 text-primary">{TV_SHOW.host} fragt</span>Frage {index + 1} von {questions.length} · {question.label}
                </p>
                <p className="mt-2 font-serif text-2xl leading-snug sm:text-[2rem]">„{question.lead}, <Accent>{person.name}?</Accent>“</p>
                <div className="mt-4 grid gap-2 md:grid-cols-3">
                  {question.options.map((option, position) => (
                    <button key={option.line} type="button" onClick={() => answer({ kind: 'line', answer: { issue: question.issue, line: option.line }, title: option.title, short: option.short, hints: option.hints })}
                      className="group flex gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-left transition-colors hover:border-primary/60 hover:bg-primary/10">
                      <span className="font-serif text-2xl leading-none text-white/50 group-hover:text-primary">{String(position + 1).padStart(2, '0')}</span>
                      <span className="min-w-0">
                        <span className="block text-[11px] font-bold uppercase tracking-[0.14em] text-white/70 group-hover:text-primary">{option.title}</span>
                        <span className="mt-1 block text-sm leading-snug">„{option.quote}“</span>
                        {option.hints.length > 0 && <span className="mt-1.5 block text-xs text-white/55">{option.hints.join(' · ')}</span>}
                      </span>
                    </button>
                  ))}
                </div>
                {writing ? (
                  <form className="mt-2 space-y-2 rounded-xl border border-dashed border-primary/60 bg-primary/[0.06] p-3"
                    onSubmit={event => { event.preventDefault(); if (text.trim()) answer({ kind: 'own', text: text.trim() }); }}>
                    <label htmlFor="tv-own" className="flex items-center gap-2 text-sm font-semibold text-primary"><Sparkles className="h-4 w-4" aria-hidden="true" />Eigene Antwort</label>
                    <textarea id="tv-own" autoFocus rows={2} value={text} onChange={event => setText(event.target.value)} placeholder="Was sagst du?"
                      className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white placeholder:text-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
                    <div className="flex gap-2">
                      <button type="submit" disabled={!text.trim()} className="rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">So antworten</button>
                      <button type="button" onClick={() => setWriting(false)} className="rounded-lg px-3 py-1.5 text-sm text-white/70 hover:text-white">Abbrechen</button>
                    </div>
                  </form>
                ) : (
                  <button type="button" onClick={() => setWriting(true)}
                    className="mt-2 flex w-full items-center gap-3 rounded-xl border border-dashed border-primary/50 px-3 py-2.5 text-left hover:bg-primary/[0.06]">
                    <span className="font-serif text-2xl leading-none text-primary">04</span>
                    <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span className="text-sm font-semibold text-primary">Eigene Antwort</span>
                    <span className="hidden text-xs text-white/55 sm:inline">· in deinen Worten, der Game Master übersetzt sie ins Spiel</span>
                  </button>
                )}
              </section>
            ) : (
              <section aria-label="Sendung vorbei" className="rounded-2xl border border-white/10 bg-[#11161B]/92 p-4 backdrop-blur sm:p-6">
                <p className="eyebrow text-primary">Sendung vorbei</p>
                <p className="mt-1 font-serif text-2xl sm:text-3xl">Was <Accent>hängen</Accent> bleibt</p>
                <ol className="mt-3 space-y-2 text-sm">
                  {given.map((entry, position) => (
                    <li key={position} className="flex gap-3">
                      <span className="w-32 shrink-0 text-white/55">{questions[position].label}</span>
                      <span className="min-w-0">
                        <span className="block">{entry.kind === 'line' ? entry.title : <>Eigene Antwort: „{entry.text}“</>}</span>
                        {/* What each answer will likely set off (screen audit 2: the show ended without a word on its effect). */}
                        {entry.kind === 'line' && entry.hints.length > 0 && <span className="block text-xs text-white/60">{entry.hints.join(' · ')}</span>}
                        {entry.kind === 'own' && <span className="block text-xs text-white/60">Der Game Master spielt sie aus, wenn der Monat endet.</span>}
                      </span>
                    </li>
                  ))}
                </ol>
                <p className="mt-3 text-xs text-white/60">Jede Antwort wird eine eigene Geschichte: Die Medien, die Flügel und die anderen Parteien lesen sie nach ihrer eigenen Haltung. Wie sie ankommen, zeigen die Schlagzeilen.</p>
                <button type="button" onClick={finish} className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Abschließen</button>
              </section>
            )}

            {note && (
              <aside aria-label="Notiz" className="rounded-2xl bg-[#DCD8CE] p-4 text-[#11161B]">
                {note.by && (
                  <div className="flex items-center gap-2.5">
                    <Portrait person={{ id: note.by.id, name: note.by.name, real: false }} size="sm" />
                    <div>
                      <p className="text-sm font-bold">Notiz von {note.by.name}</p>
                      <p className="text-xs text-[#11161B]/75">{officesOf(world.people!, note.by.id)[0]?.label ?? ''}</p>
                    </div>
                  </div>
                )}
                <p className="mt-2 font-serif text-lg leading-snug">„{note.text}“</p>
                <dl className="mt-3 grid grid-cols-2 gap-y-1 border-t border-[#11161B]/15 pt-2 text-xs">
                  <dt className="text-[#11161B]/75">Vor der Kamera</dt><dd className="text-right font-semibold">{mediaStrength(world, person)}</dd>
                  <dt className="text-[#11161B]/75">Bisher</dt>
                  <dd className={cn('text-right font-semibold')}>{given.length ? given.map(entry => (entry.kind === 'line' ? entry.short : 'eigen')).join(', ') : 'noch nichts'}</dd>
                </dl>
              </aside>
            )}
          </div>
        </div>
        <p className="mt-4 text-right text-[10px] uppercase tracking-[0.16em] text-white/60">Fiktive Sendung</p>
      </div>
    </div>,
    document.body,
  );
}
