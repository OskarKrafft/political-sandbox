"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeft, Check, ChevronRight, Circle, CircleDot, FastForward, Hammer, Loader2, Pause, Play, Sparkles, X } from 'lucide-react';
import type { GameState } from '@/lib/types/game-state';
import type { WorldChange } from '@/lib/types/world';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/common/Mark';
import { ThemeSwitch } from '@/components/ThemeSwitch';
import { GlossaryText } from '@/components/game/GlossaryText';
import { cn } from '@/lib/utils';
import { READING, useIdeaStore, type IdeaPhase } from '@/lib/store/ideaStore';
import { billPath, debrief, epilogueOf, ideaRoutes, narratedFeed, optionBlock, type BillPath, type IdeaFeedItem, type IdeaFork, type IdeaRun } from '@/lib/game-engine/idea';
import { gameMasterAvailable } from '@/lib/game-master-client';
import { monthLabel } from '@/lib/game-engine/bills';
import { prepareQuickGovernment } from '@/lib/game-engine/quick-start';
import { useIdleTask } from '@/hooks/use-idle-steps';
import { VoteCards } from './VoteCards';
import { MajorityBuilder } from './MajorityBuilder';
import { DailyResultCard } from './DailyResult';
import { GermanyMap } from '@/components/map/GermanyMap';
import { Portrait } from '@/components/people/Portrait';
import { GrowWorld } from '@/components/game/RuleSmith';
import { Narrator, PressReview } from '@/components/press/PressReview';
import { landsView } from '@/lib/game-engine/laender-view';
import { lawEffects } from '@/lib/game-engine/law-effects';
import { nextElectionRound } from '@/lib/game-engine/Campaign';
import { EffectLines, LawEffectsPanel } from '@/components/game/LawEffects';
import { IDEA_EXAMPLES as EXAMPLES } from '@/lib/game-data/idea-examples';
import { ReadingProgress, type ReadingStep } from '@/components/common/ReadingProgress';


const HOWTO = [
  { title: 'Idee sagen', text: 'In deinen Worten. Deine Büroleiterin macht daraus einen Gesetzentwurf – und kennt die Welt die Regel noch nicht, wird sie entworfen.' },
  { title: 'Mehrheit finden', text: 'Wie viel deiner Idee, welche Zugeständnisse an wen – jede Station rechnet sofort neu, ob es trägt.' },
  { title: 'Zusehen und eingreifen', text: 'Union, Bundestag, Bundesrat, Presse und Verbände reagieren. Du entscheidest, wo es um deine Idee geht.' },
  { title: 'Auswerten', text: 'Was es gebracht hat, was es gekostet hat, woran es hing – und was es gebraucht hätte.' },
];

const STEPS: { phase: IdeaPhase; label: string }[] = [
  { phase: 'idea', label: 'Idee' }, { phase: 'routes', label: 'Mehrheit' }, { phase: 'play', label: 'Durchspielen' }, { phase: 'debrief', label: 'Bilanz' },
];

/**
 * The idea mode (vision Section 10): bring one idea and play it through the
 * full world. Four steps — the idea, the routes, the play on autopilot with
 * forks, the debrief — and at the end the choice to go on governing in the
 * same world.
 */
export function IdeaMode({ onLeave, onContinue }: { onLeave: () => void; onContinue: (state: GameState) => void }) {
  const phase = useIdeaStore(store => store.phase);
  const run = useIdeaStore(store => store.run);
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="border-b border-border bg-card/80 backdrop-blur-lg">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="hidden rounded-md border border-border bg-muted px-2.5 py-1 text-xs text-muted-foreground sm:inline">Eine Idee durchspielen</span>
          </div>
          <ol aria-label="Ablauf" className="order-3 flex w-full items-center gap-2 text-xs min-[380px]:gap-4 min-[380px]:text-sm sm:order-2 sm:w-auto">
            {STEPS.map(step => {
              const index = STEPS.findIndex(entry => entry.phase === phase);
              const own = STEPS.findIndex(entry => entry.phase === step.phase);
              return (
                <li key={step.phase} aria-current={step.phase === phase ? 'step' : undefined} className={cn('flex items-center gap-2', own === index ? 'font-semibold text-foreground' : own < index ? 'text-foreground' : 'text-muted-foreground')}>
                  <span className={cn('h-2 w-2 rounded-full', own <= index ? 'bg-primary' : 'bg-border')} aria-hidden="true" />{step.label}
                </li>
              );
            })}
          </ol>
          <div className="order-2 flex items-center gap-2 sm:order-3">
            <ThemeSwitch />
            <Button variant="ghost" size="sm" className="gap-1.5" onClick={onLeave}><ArrowLeft className="h-4 w-4" aria-hidden="true" />Startseite</Button>
          </div>
        </div>
      </header>
      {phase === 'idea' || !run ? <IdeaInput /> : phase === 'routes' ? <RoutesPhase run={run} /> : phase === 'play' ? <PlayPhase run={run} /> : <DebriefPhase run={run} onContinue={onContinue} />}
    </div>
  );
}

function IdeaInput() {
  const t = useTranslations('IdeaClarification');
  const clarification = useIdeaStore(store => store.clarification);
  const heading = useRef<HTMLHeadingElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (clarification) heading.current?.focus();
  }, [clarification]);
  const submit = useIdeaStore(store => store.submitIdea);
  const busy = useIdeaStore(store => store.busy);
  const pending = useIdeaStore(store => store.pending);
  const problem = useIdeaStore(store => store.problem);
  const reading = useIdeaStore(store => store.reading);
  const unruled = useIdeaStore(store => store.unruled);
  const growIdea = useIdeaStore(store => store.growIdea);
  // The field shows the words being read (from the start page too) and holds still meanwhile; after a reading that
  // found no rule it keeps them, until the player writes their own (persona run, December 22, 2026).
  const [typed, setTyped] = useState<string | null>(null);
  const text = pending ?? typed ?? clarification?.text ?? reading?.text ?? '';
  const unchanged = clarification && text.trim() === clarification.text;
  const prompt = clarification && (unchanged ? clarification.kind : 'question');
  const suggestion = unchanged && clarification.kind === 'proposal' ? clarification.suggestion : null;
  const edit = () => { field.current?.focus(); field.current?.select(); };
  const withModel = gameMasterAvailable();
  const examples = EXAMPLES.filter(example => withModel || !example.needsModel);
  useIdleTask(prepareQuickGovernment);
  // An example's words bring its rule along, also when they stand in the field again after a run.
  const preset = examples.find(example => example.text === text.trim() && example.changes.length)?.changes;
  /** A tap on an example starts it, as a suggestion does in a chat (persona quick check, December 23, 2026: the first
   * tap only filled the field, and the player waited for a reading of words whose rule the game knew). */
  const start = (example: (typeof EXAMPLES)[number]) => { setTyped(example.text); void submit(example.text, example.changes.length ? example.changes : undefined); };
  return (
    <>
      <main className="mx-auto grid w-full max-w-[1440px] flex-1 items-center gap-10 px-4 py-10 sm:px-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:gap-16 lg:px-12 lg:py-14">
        <section className="min-w-0 space-y-6">
          {prompt ? (
            <div className="max-w-3xl space-y-3">
              <h1 ref={heading} tabIndex={-1} className="font-display text-3xl font-bold leading-tight tracking-tight sm:text-5xl">{t(prompt)}</h1>
              {suggestion && <p id="idea-proposal" className="rounded-2xl border border-primary/40 bg-card p-4 text-xl font-semibold [overflow-wrap:anywhere]">{suggestion}</p>}
              <p id="idea-guidance" className="text-base leading-relaxed text-foreground/80">{t(`${prompt}Help`)}</p>
            </div>
          ) : <>
            <h1 className="font-display text-[clamp(2.6rem,6vw,4.6rem)] font-bold leading-[0.98] tracking-[-0.02em]">Was soll die SPD durchsetzen?</h1>
            <p className="max-w-2xl text-lg leading-relaxed text-foreground/80 sm:text-xl">Bring eine Idee mit, die angeblich nicht geht. Das Spiel spielt sie in der ganzen Welt durch: mit Union, Bundestag, Bundesrat, Presse und Verbänden. Du entscheidest nur dort, wo es um deine Idee geht.</p>
          </>}
          <form id="idea-form" className="space-y-4" onSubmit={event => { event.preventDefault(); if (unchanged) edit(); else void submit(text, preset); }}>
            <label htmlFor="idea-text" className="block text-sm font-semibold">{clarification ? t('original') : 'Ich möchte …'}</label>
            <textarea
              ref={field}
              id="idea-text"
              aria-describedby={clarification ? 'idea-guidance' : undefined}
              value={text}
              rows={3}
              readOnly={!!busy}
              aria-busy={!!busy}
              onChange={event => setTyped(event.target.value)}
              onKeyDown={event => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && text.trim()) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }}
              placeholder="zum Beispiel: eine Vermögensteuer einführen"
              className="w-full max-w-3xl resize-none rounded-2xl border-2 border-foreground/80 bg-card px-5 py-4 text-xl leading-snug text-foreground placeholder:text-muted-foreground read-only:border-border read-only:text-foreground/75 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-2xl"
            />
            {!clarification && <div className="flex max-w-3xl flex-wrap gap-2" aria-label="Beispiele">
              {examples.map(example => (
                <button key={example.label} type="button" disabled={!!busy} onClick={() => start(example)}
                  title={example.needsModel ? 'Diese Regel kennt die Welt noch nicht: Die KI entwirft sie.' : undefined}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-2 text-sm hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-border">
                  {example.needsModel && <Hammer className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />}{example.label}
                </button>
              ))}
            </div>}
          </form>
          {unruled && withModel && reading ? (
            <div className="max-w-3xl space-y-3">
              <div className="rounded-2xl border border-border bg-card p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Deine Büroleiterin</p>
                <p className="mt-1">{reading.summary}</p>
                {/* Persona run 2 (Dec 4): the model's gap notes ("Regel/Variable", "Actor-Refs") read as a broken screen. Plain words first, the notes one tap deeper. */}
                {reading.gaps.length > 0 && <GapNote gaps={reading.gaps} />}
              </div>
              <GrowWorld world={unruled.state.world!} intent={unruled.text} gap={unruled.gap} onGrow={growIdea} adoptLabel="Aufnehmen und durchspielen" />
            </div>
          ) : problem && <p role="alert" className="max-w-3xl rounded-lg border border-warning/40 bg-signal-surface p-3 text-sm">{problem}</p>}
        </section>
        <aside className="rounded-[28px] border border-border bg-card p-6 shadow-[0_1px_2px_hsl(220_25%_12%/0.04),0_12px_40px_-12px_hsl(220_25%_12%/0.12)] sm:p-8">
          <h2 className="font-display text-xl font-semibold">So läuft es ab</h2>
          <ol className="mt-5 space-y-5">
            {HOWTO.map((step, index) => (
              <li key={step.title} className="flex gap-3.5">
                <span className="font-numeric flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-sm font-bold">{index + 1}</span>
                <span><strong className="block">{step.title}</strong><span className="text-sm text-muted-foreground">{step.text}</span></span>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-sm text-muted-foreground">Zehn bis fünfzehn Minuten. Danach kannst du in derselben Welt die ganze Legislatur weiterspielen.</p>
          <p className="mt-2 text-xs text-muted-foreground">{withModel ? 'Mit KI: Deine Büroleiterin liest deine Worte, fehlende Regeln werden entworfen, und der Game Master entscheidet, was die anderen tun. Fehlt die Verbindung, sucht das Spiel nach Stichworten und rechnet nach Regeln.' : 'Ohne KI-Verbindung: Das Spiel sucht nach Stichworten und rechnet nach Regeln.'}</p>
        </aside>
      </main>
      <footer className="sticky bottom-0 border-t border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8 lg:px-12">
          <span role="status" className="flex min-h-5 items-center gap-2 text-sm text-muted-foreground">
            {busy ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />{busy}</> : !unchanged && <span className="hidden sm:inline">Strg/⌘ + Enter liest die Idee.</span>}
          </span>
          {busy === READING && <ReadingProgress steps={READING_STEPS} label="Die Idee wird gelesen" pace={READING_PACE} />}
          {/* While the office works, the footer says what it does: no grey button that looks as if the game hung (persona quick check, December 23, 2026). */}
          {suggestion ? <Button type="button" aria-describedby="idea-proposal" size="lg" className="ml-auto h-11" onClick={() => { setTyped(suggestion); void submit(suggestion); }}>{t('check')}</Button>
            : !busy && <Button type="submit" form="idea-form" size="lg" className="group ml-auto h-11 gap-1 px-6" disabled={!text.trim()}>{unchanged ? t('edit') : clarification ? t('submit') : 'Idee lesen lassen'}<ChevronRight className="h-5 w-5 transition-transform group-hover:translate-x-1" aria-hidden="true" /></Button>}
        </div>
      </footer>
    </>
  );
}

function Panel({ title, children, className, labelledBy }: { title?: string; children: ReactNode; className?: string; labelledBy?: string }) {
  return (
    <section className={cn('rounded-2xl border border-border bg-card p-5', className)} aria-label={labelledBy ? undefined : title}>
      {title && <h2 className="mb-3 text-base font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

/** What the world does not know yet, in plain words; the model's notes for those who want them. */
function GapNote({ gaps }: { gaps: string[] }) {
  return (
    <details className="mt-2 text-sm text-muted-foreground">
      <summary className="cursor-pointer hover:text-foreground">Dafür kennt diese Welt noch keine Regel. Das Grundsatzreferat entwirft sie.</summary>
      <ul className="mt-1 list-disc space-y-0.5 pl-5">{gaps.map(gap => <li key={gap}>{gap}</li>)}</ul>
    </details>
  );
}

/** The model's reading of the idea: three lines, the rest on a tap (a phone showed it as a screen-filling headline). */
function SummaryText({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 160;
  return (
    <p className="text-base text-muted-foreground">
      <span className={cn(!open && long && 'line-clamp-3')}>{text}</span>
      {long && <button type="button" className="mt-1 block text-sm font-medium text-foreground underline underline-offset-2" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'weniger' : 'ganz lesen'}</button>}
    </p>
  );
}

/** A route's short name, icon and one line, like a playing card (owner's ballot c16: less text, a better look, what a route is). */
/**
 * The routes phase is the majority builder (December 13, 2026; owner's ballot
 * c07 and c16 said "Nein" to three route cards): the player assembles the
 * package and sees every gate answer. The chief of staff's routes became its
 * presets; who wins and who pays stands where the track leads, for the package.
 */
function RoutesPhase({ run }: { run: IdeaRun }) {
  const reading = useIdeaStore(store => store.reading);
  const world = run.state.world!;
  const routes = useMemo(() => run.fork?.routes ?? ideaRoutes(world, run.changes), [run.fork, world, run.changes]);
  const drafted = routes.find(route => route.id === 'drafted');
  // Back in the builder after a defeat, the page starts at its top: the gates first (the story had left it far down).
  useEffect(() => { if (run.proposals.length) window.scrollTo?.({ top: 0 }); }, [run.proposals.length]);
  // Who gains and who pays follows the package on screen, at the end of the builder's track (December 23, 2026): the
  // idea alone at full strength was a different law from the one the player brings in.
  return (
    <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6">
      <MajorityBuilder run={run} side={<aside className="space-y-6">
        <section aria-label="So wurde deine Idee gelesen" className="space-y-2">
          {reading?.source === 'model' && reading.summary !== run.text && <><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">So hat deine Büroleiterin sie gelesen</p><SummaryText text={reading.summary} /></>}
          {drafted?.preview.risks[0] && <p className="text-sm text-warning"><GlossaryText text={`Verfassungsrisiko: ${drafted.preview.risks[0].basis}. ${drafted.preview.risks[0].precedent}`} /></p>}
          {(reading?.note || drafted) && (
            <details className="text-sm text-muted-foreground">
              <summary className="cursor-pointer hover:text-foreground">{reading?.note ? 'Im Gesetz, Rechtsgrundlage, Notiz deiner Büroleiterin' : 'Im Gesetz und Rechtsgrundlage'}</summary>
              <div className="mt-1.5 space-y-1.5">
                {drafted && <p>Im Gesetz hieße das: <strong className="text-foreground">{drafted.change}</strong>.</p>}
                {reading?.note && <p>{reading.note}</p>}
                {drafted && <p><GlossaryText text={`${drafted.preview.procedure} (${drafted.preview.legalBasis}).`} /></p>}
              </div>
            </details>
          )}
          {reading?.fallback && <p className="text-sm text-warning">Stichwortsuche statt KI: {reading.fallback}</p>}
        </section>
      </aside>} />
    </main>
  );
}

function PlayPhase({ run }: { run: IdeaRun }) {
  const advance = useIdeaStore(store => store.advance);
  const busy = useIdeaStore(store => store.busy);
  const paused = useIdeaStore(store => store.paused);
  const setPaused = useIdeaStore(store => store.setPaused);
  // Fast until the next fork: remembered as the number of answered forks when the player asked for it.
  const [fastFrom, setFastFrom] = useState<number | null>(null);
  const fast = fastFrom !== null && fastFrom === run.answered.length;
  const world = run.state.world!;
  const running = run.outcome === 'running' && !run.fork;

  // The autopilot: one month at a time, paced so the story can be read; faster until the next decision on request.
  useEffect(() => {
    if (!running || busy || paused) return;
    // A month in which nothing happened to the idea passes quickly (persona run 3: skip quiet months).
    const quietMonth = run.feed.at(-1)?.kind === 'month';
    const timer = setTimeout(() => void advance(), fast ? 60 : quietMonth ? 350 : 1500);
    return () => clearTimeout(timer);
  }, [running, busy, paused, fast, advance, run]);

  // The newest lines stay in view while the story runs: the end of the story at the bottom of the screen, never the panels
  // beneath it (persona run, December 22, 2026: after each decision the phone showed the side panels and the player scrolled
  // up to find what came next). A decision brings itself into view, title first (ForkCard).
  const listEnd = useRef<HTMLLIElement | null>(null);
  useEffect(() => {
    const end = listEnd.current;
    if (run.fork || !end?.scrollIntoView) return;
    const { top } = end.getBoundingClientRect();
    if (top < 0 || top > window.innerHeight) end.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [run.feed.length, run.fork]);

  const bill = world.proposals?.find(proposal => proposal.id === run.proposals.at(-1));
  const procedure = bill ? world.procedures?.[bill.procedure] : undefined;
  const last = run.history.at(-1)!;
  const partnerName = world.actors[world.meta.partner ?? 'CDU']?.displayName ?? 'Union';
  const narrations = useIdeaStore(store => store.narrations);
  const narrating = useIdeaStore(store => store.narrating);
  const feed = useMemo(() => narratedFeed(run, narrations), [run, narrations]);
  const lastAside = [...feed].reverse().find((item): item is Extract<IdeaFeedItem, { kind: 'aside' }> => item.kind === 'aside');
  const path = useMemo(() => billPath(run), [run]);

  return (
    <main className="mx-auto grid w-full max-w-[1440px] flex-1 items-start gap-5 px-4 py-6 sm:px-6 lg:grid-cols-[260px_minmax(0,1fr)_280px]">
      {/* On a phone the way stands in the story's head (PathStrip); this panel would stand above the story, out of sight. */}
      <aside className="hidden space-y-4 lg:sticky lg:top-4 lg:block">
        <Panel>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Der Weg des Gesetzes</p>
          <h2 className="mt-1 text-base font-semibold leading-snug">{bill?.title ?? 'Noch kein Entwurf'}</h2>
          {procedure && bill && (
            <ol className="mt-3 space-y-2" aria-label="Verfahrensstufen">
              {procedure.stages.map((stage, index) => {
                const record = bill.record.find(entry => entry.stage === index);
                const state = record ? (record.passed ? 'passed' : 'failed') : bill.status === 'pending' && index === bill.stage ? 'current' : bill.status === 'pending' && index > bill.stage ? 'open' : 'skipped';
                if (state === 'skipped') return null;
                const Icon = state === 'passed' ? Check : state === 'failed' ? X : state === 'current' ? CircleDot : Circle;
                return (
                  <li key={stage.label} className="flex gap-2 text-sm" aria-label={`${stage.label}: ${state === 'passed' ? 'angenommen' : state === 'failed' ? 'abgelehnt' : state === 'current' ? 'in Beratung' : 'ausstehend'}`}>
                    <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', state === 'passed' ? 'text-success' : state === 'failed' ? 'text-destructive' : state === 'current' ? 'text-primary' : 'text-muted-foreground')} aria-hidden="true" />
                    <span><span className="font-medium">{stage.label}</span>{record?.note && <span className="block text-xs text-muted-foreground"><GlossaryText text={record.note} /></span>}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </Panel>
        {/* A principle, not a step: beside the story on a wide screen; on a phone it would push the story a screen down. */}
        <Panel className="hidden lg:block">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Gerechnet, nicht erzählt</p>
          <p className="mt-1 text-sm text-muted-foreground">Jede Reaktion folgt aus Interessen, roten Linien und Verfahren im Weltmodell. Kein Ereignis hat ein festes Ergebnis.</p>
        </Panel>
      </aside>

      {/* overflow-clip, not hidden: the rounded card still clips, and its head can stick to the top of the screen. */}
      <section aria-label="Was geschieht" className="flex min-h-[60vh] flex-col overflow-clip rounded-2xl border border-border bg-card">
        {/* Persona run (December 22, 2026): on a phone the controls scrolled away with the head of the story, and the
            fast-forward vanished under the thumb when the decision came. The head stays at the top of the screen with the
            month, and its first button keeps its place: it runs to the next decision, and once one waits, it leads there. */}
        <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card/95 px-4 py-3 backdrop-blur sm:px-5">
          <h2 className="text-base font-semibold sm:text-lg"><span className="sr-only">Was geschieht · </span><span className="font-display">{monthLabel(world, world.meta.round)}</span></h2>
          {/* Playtest (personas, Dec 3): a greyed-out fast-forward was tapped up to seven times while a decision waited.
              While one waits, the only control leads to it; once the run ends, the controls go.
              Persona run (Dec 15): on a phone the fast-forward ran off the right edge; the row wraps. */}
          {(run.fork || running) && (
            <div className="flex items-center gap-2">
              {!run.fork && (
                // On a phone the pause is its icon, as in any player; the words from a tablet on.
                <Button key="pause" size="sm" variant="outline" className="gap-1.5 px-2.5 sm:px-3" aria-label={paused ? 'Weiter' : 'Pause'} title={paused ? 'Weiter' : 'Pause'} onClick={() => setPaused(!paused)}>
                  {paused ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}<span className="hidden sm:inline" aria-hidden="true">{paused ? 'Weiter' : 'Pause'}</span>
                </Button>
              )}
              {run.fork ? (
                <Button key="main" size="sm" className="gap-1.5" onClick={() => showFork(run.fork!.id)}>
                  Deine Entscheidung<span className="hidden sm:inline"> wartet</span><span aria-hidden="true">↓</span>
                </Button>
              ) : (
                <Button key="main" size="sm" variant="outline" className="gap-1.5" aria-pressed={fast} onClick={() => { setPaused(false); setFastFrom(fast ? null : run.answered.length); }}>
                  <FastForward className={cn('h-3.5 w-3.5', fast && 'animate-pulse')} aria-hidden="true" />{fast ? 'Spult vor …' : <><span className="sm:hidden">Zur Entscheidung</span><span className="hidden sm:inline">Bis zur nächsten Entscheidung</span></>}
                </Button>
              )}
            </div>
          )}
          {path && <PathStrip path={path} />}
        </div>
        <ol className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {groupPress(feed).map((entry, index) => (Array.isArray(entry) ? <PressItem key={index} items={entry} /> : <FeedItem key={index} item={entry} />))}
          {/* At a decision the reading shows in the decision's own field, where the player looks (persona run Dec 22). */}
          {busy && !run.fork && <li role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />{busy}</li>}
          {run.fork && <li><ForkCard run={run} fork={run.fork} /></li>}
          <li ref={listEnd} aria-hidden="true" />
        </ol>
      </section>

      <aside className="space-y-4 lg:sticky lg:top-4">
        {/* The month stands at the head of the story (December 22, 2026). */}
        <Panel title="Mit deiner Idee und ohne">
          <dl className="space-y-3 text-sm">
            <Compare label="SPD in den Umfragen" value={last.spd} base={last.spdBase} unit=" %" digits={1} />
            <Compare label={`Zufriedenheit der ${partnerName}`} value={last.partner} base={last.partnerBase} />
            <Compare label="Stabilität der Koalition" value={last.stability} base={last.stabilityBase} />
          </dl>
          <p className="mt-3 text-xs text-muted-foreground">„Ohne“: dieselbe Welt ohne deine Idee, nach den Regeln des Spiels gerechnet.</p>
        </Panel>
        {/* Beside the story on a wide screen; on a phone her line already stands in the story, and this one repeated it below. */}
        {(lastAside || narrating !== null) && <Narrator className="hidden lg:block" text={lastAside?.text} by={lastAside?.by} writing={narrating !== null} />}
      </aside>
    </main>
  );
}

const STATION_STYLE: Record<BillPath['stations'][number]['state'], string> = {
  // The accent and success share a colour: the station under way is a lighter, breathing segment, a passed one solid.
  passed: 'bg-success', failed: 'bg-destructive', current: 'bg-primary/45 motion-safe:animate-pulse', open: 'bg-muted-foreground/25',
};

/**
 * The bill's way in the story's head on a phone (December 23, 2026; persona quick check on PR 105: "Oben einen simplen
 * Fortschrittsbalken"): one segment per station up to „Gesetz“, and one line on what comes next and when.
 */
function PathStrip({ path }: { path: BillPath }) {
  return (
    <div className="basis-full lg:hidden">
      <div className="flex items-center gap-1" aria-hidden="true">
        {path.stations.map((station, index) => <span key={`${station.label}:${index}`} className={cn('h-1.5 flex-1 rounded-full transition-colors duration-500', STATION_STYLE[station.state])} />)}
        <span className={cn('ml-1 text-[11px] font-semibold', path.tone === 'positive' ? 'text-success' : 'text-muted-foreground')}>Gesetz</span>
      </div>
      <p className={cn('mt-1 text-xs', path.tone === 'negative' ? 'font-medium text-destructive' : path.tone === 'positive' ? 'font-medium text-success' : 'text-muted-foreground')}>
        <span className="sr-only">Der Weg des Gesetzes: </span>{path.line}
      </p>
    </div>
  );
}

/** Brings a decision into view, its title just below the story's sticky head, and gives it the focus without a second scroll. */
function showFork(id: string) {
  const heading = document.getElementById(`fork-${id}`);
  heading?.closest<HTMLElement>('[role="group"]')?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  heading?.focus({ preventScroll: true });
}

function Compare({ label, value, base, unit = '', digits = 0 }: { label: string; value: number; base: number; unit?: string; digits?: number }) {
  const delta = value - base;
  const fmt = (number: number) => number.toLocaleString('de-DE', { maximumFractionDigits: digits, minimumFractionDigits: digits });
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex items-baseline justify-between gap-2">
        <span className="font-numeric text-xl font-semibold">{fmt(value)}{unit}</span>
        <span className="font-numeric text-xs text-muted-foreground">ohne: {fmt(base)}{unit}{Math.abs(delta) >= 10 ** -digits / 2 && <span className={cn('ml-1 font-semibold', delta > 0 ? 'text-success' : 'text-destructive')}>{delta > 0 ? '+' : '−'}{fmt(Math.abs(delta))}</span>}</span>
      </dd>
    </div>
  );
}

type PressFeedItem = Extract<IdeaFeedItem, { kind: 'press' }>;

/** Consecutive headlines become one press review. */
/**
 * Press items grouped, and quiet months folded: consecutive months in which
 * nothing happened to the idea read as one line, "März – Mai 2025: ruhig"
 * (persona run 3, Dec 4: "let players skip quiet months").
 */
function groupPress(feed: IdeaFeedItem[]): (IdeaFeedItem | PressFeedItem[])[] {
  const entries: (IdeaFeedItem | PressFeedItem[])[] = [];
  let quiet: { round: number; first: string; last: string } | null = null;
  feed.forEach((item, index) => {
    // A month followed straight by the next month had nothing to show.
    if (item.kind === 'month' && feed[index + 1]?.kind === 'month') {
      quiet = quiet ? { ...quiet, last: item.label } : { round: item.round, first: item.label, last: item.label };
      return;
    }
    if (quiet) {
      const sameYear = quiet.first.slice(-4) === quiet.last.slice(-4);
      const label = quiet.first === quiet.last ? `${quiet.first}: ruhig` : `${sameYear ? quiet.first.replace(/ \d{4}$/, '') : quiet.first} – ${quiet.last}: ruhig`;
      entries.push({ kind: 'month', round: quiet.round, label });
      quiet = null;
    }
    const last = entries.at(-1);
    if (item.kind === 'press' && Array.isArray(last)) last.push(item);
    else entries.push(item.kind === 'press' ? [item] : item);
  });
  return entries;
}

function PressItem({ items }: { items: PressFeedItem[] }) {
  return <li className="animate-fade-in pl-[52px]"><PressReview headlines={items} by={items[0].by} /></li>;
}

function FeedItem({ item }: { item: IdeaFeedItem }) {
  const base = 'animate-fade-in';
  if (item.kind === 'month') {
    return <li className={cn(base, 'flex items-center gap-3 pt-2')}><span className="font-display text-sm font-bold">{item.label}</span><span className="h-px flex-1 bg-border" aria-hidden="true" /></li>;
  }
  if (item.kind === 'person') {
    return (
      <li className={cn(base, 'flex gap-3')}>
        <Portrait person={{ id: item.id, name: item.name, party: item.partyId, real: item.real ?? true }} size={item.note ? 'lg' : 'md'} className="shrink-0" />
        <div className="min-w-0 space-y-1.5">
          <p className="text-sm"><strong>{item.name}</strong> <span className="text-muted-foreground">({item.party})</span> {item.text}</p>
          {/* Owner's ballot (c04): faces and short AI-written quotes, marked as fiction. */}
          {item.note && (
            <figure className="rounded-2xl rounded-tl-sm border-l-4 bg-muted px-3 py-2" style={{ borderLeftColor: item.color }}>
              <blockquote className="font-display text-base leading-snug">„{item.note}“</blockquote>
              <figcaption className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground">Erfundenes Zitat · Spiel</figcaption>
            </figure>
          )}
        </div>
      </li>
    );
  }
  if (item.kind === 'group') {
    return <li className={cn(base, 'pl-[52px] text-sm')}><strong>{item.name}:</strong> {item.text}</li>;
  }
  if (item.kind === 'aside') {
    return (
      <li className={cn(base, 'pl-[52px] text-sm italic text-muted-foreground')}>
        <span className="sr-only">Deine Büroleiterin: </span>{item.text}
        {/* Her line by the Game Master is marked where it stands, on every screen (on a phone the panel beside it is gone). */}
        {item.by && <span className="ml-1.5 inline-flex items-center gap-0.5 align-baseline text-[10px] font-semibold not-italic uppercase tracking-wide text-primary" title={`Von der KI geschrieben (${item.by})`}><Sparkles className="h-2.5 w-2.5" aria-hidden="true" /><span aria-hidden="true">KI</span><span className="sr-only">von der KI geschrieben</span></span>}
      </li>
    );
  }
  if (item.kind === 'press') return null;
  if (item.kind === 'step') {
    // Rules in words, their numbers on tap, also in the story (the package's line listed every number: Murat, PR 105).
    return <li className={cn(base, 'rounded-lg border px-3 py-2 text-sm', item.tone === 'positive' ? 'border-success/40 bg-ja-surface' : item.tone === 'negative' ? 'border-destructive/40 bg-nein-surface' : 'border-border bg-muted')}><GlossaryText text={item.text} /></li>;
  }
  return (
    <li className={cn(base, 'space-y-2 rounded-xl border border-border bg-background p-3')}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <strong className="text-sm">{item.body}</strong>
        <span className={cn('text-sm font-semibold', item.passed ? 'text-success' : 'text-destructive')}>{item.passed ? 'angenommen' : 'abgelehnt'}</span>
      </div>
      <VoteCards cards={item.cards} label={`Abstimmung: ${item.body}`} />
      <p className="font-numeric text-xs text-muted-foreground"><GlossaryText text={item.result} /></p>
      {item.lands ? (
        <div className="grid gap-3 sm:grid-cols-[200px_minmax(0,1fr)]">
          <GermanyMap lands={item.lands} mode="vote" label={`Karte: ${item.body}`} />
          {item.reasons.length > 0 && <ul className="space-y-0.5 text-xs text-muted-foreground">{item.reasons.map(reason => <li key={reason}><GlossaryText text={reason} /></li>)}</ul>}
        </div>
      ) : item.reasons.length > 0 && <ul className="space-y-0.5 text-xs text-muted-foreground">{item.reasons.map(reason => <li key={reason}><GlossaryText text={reason} /></li>)}</ul>}
    </li>
  );
}

function ForkCard({ run, fork }: { run: IdeaRun; fork: IdeaFork }) {
  const chooseOption = useIdeaStore(store => store.chooseOption);
  const answerInWords = useIdeaStore(store => store.answerInWords);
  const busy = useIdeaStore(store => store.busy);
  const [words, setWords] = useState('');
  // The words being read stay in the field until the answer is there (persona run Dec 22: the field emptied at once,
  // the button greyed out and the reading showed far above, so "nothing happened").
  const [asked, setAsked] = useState<string | null>(null);
  const card = useRef<HTMLDivElement | null>(null);
  // A new decision comes into view title first, below the story's head (persona run, December 22, 2026: the scroll to the
  // end of the story ran after the focus and left a phone at the card's last lines, or at the panels beneath it).
  useEffect(() => { showFork(fork.id); }, [fork.id]);
  const ask = (text: string) => {
    if (!text || busy) return;
    setAsked(text);
    void answerInWords(text).finally(() => {
      setAsked(null);
      setWords('');
      // The new ways stand just above the field: the first one takes the focus, or what she understood if none.
      requestAnimationFrame(() => card.current?.querySelector<HTMLElement>('[data-new-way]:not(:disabled), [data-words-summary]')?.focus());
    });
  };
  return (
    // Calm decision card (concept art round 5, Dec 15): dark surface, a warm edge and pill instead of a yellow box,
    // serif title, numbered options, and the "Eigener Zug" as the dashed last option.
    <div ref={card} role="group" aria-labelledby={`fork-${fork.id}`} className="animate-fade-in relative scroll-mt-16 space-y-4 overflow-hidden rounded-2xl border border-border bg-card p-4 sm:p-5">
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] bg-warning/70" />
      <p className="inline-block rounded-md border border-warning/40 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-warning">Deine Entscheidung</p>
      <h3 id={`fork-${fork.id}`} tabIndex={-1} className="font-serif text-[1.45rem] leading-tight focus:outline-none">{fork.title}</h3>
      <p className="text-[15px] leading-relaxed text-muted-foreground"><GlossaryText text={fork.body} /></p>
      {fork.words && (
        <p data-words-summary tabIndex={-1} className="rounded-xl border border-border bg-background/50 p-3 text-sm focus:outline-none"><Sparkles className="mr-1 inline h-3.5 w-3.5 text-primary" aria-hidden="true" />{fork.words.summary}{fork.words.gaps.length > 0 && <span className="block text-muted-foreground">Dafür kennt diese Welt noch keine Regel; das Spiel rechnet mit dem Nächstliegenden.</span>}</p>
      )}
      <div className="grid gap-2">
        {fork.options.map((option, index) => {
          const block = optionBlock(run, option) ?? option.block ?? null;
          return (
            <button key={option.id} type="button" disabled={!!block || !!busy} onClick={() => chooseOption(option.id)} data-new-way={option.id.startsWith('gm:') ? '' : undefined}
              className="group grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-xl border border-border bg-background/50 px-4 py-3 text-left transition-colors hover:border-primary/70 hover:bg-background focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60">
              <span className="mt-0.5 font-numeric text-xs text-muted-foreground group-hover:text-primary" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              <span className="min-w-0 space-y-1">
                <span className="block font-semibold">{option.label}</span>
                <span className="block text-sm text-muted-foreground"><GlossaryText text={option.preview} /></span>
                {/* What the bill would do once it works, before it is chosen: the debrief's words (December 23, 2026). */}
                {option.effects && option.effects.length > 0 && (
                  <span className="block rounded-lg border border-border/70 bg-card/60 px-3 py-1.5">
                    <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Wenn es voll wirkt</span>
                    <EffectLines lines={option.effects} inline />
                  </span>
                )}
                {option.details && option.details.length > 0 && (
                  <span className="block space-y-0.5 text-sm">{option.details.map(line => <span key={line} className="block"><GlossaryText text={line} /></span>)}</span>
                )}
                {block && <span className="block text-xs text-warning">{block}</span>}
              </span>
            </button>
          );
        })}
      </div>
      <form className="space-y-2 rounded-xl border-[1.3px] border-dashed border-primary/45 bg-primary/[0.045] p-3" onSubmit={event => { event.preventDefault(); ask(words.trim()); }}>
        <p aria-hidden="true">
          <span className="flex items-center gap-2 text-[13px] font-semibold text-foreground"><Sparkles className="h-3.5 w-3.5 text-primary" />Eigener Zug</span>
          <span className="mt-0.5 block text-[12px] leading-snug text-muted-foreground">Sag in deinen Worten, was du tust. Deine Büroleiterin übersetzt es ins Spiel.</span>
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <label htmlFor={`words-${fork.id}`} className="sr-only">Oder in eigenen Worten</label>
          <input id={`words-${fork.id}`} value={asked ?? words} onChange={event => setWords(event.target.value)} readOnly={asked !== null} aria-busy={asked !== null} placeholder="„Ich gehe mit der Idee in eine Talkshow“ …"
            className="min-w-0 flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground read-only:text-foreground/75 focus-visible:outline-2 focus-visible:outline-primary" />
          <Button type="submit" size="sm" variant="secondary" className="gap-1.5" disabled={!words.trim() || !!busy}>
            {asked !== null ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}{asked !== null ? 'Sie liest …' : 'Büroleiterin fragen'}
          </Button>
        </div>
        {asked !== null && busy && <p role="status" className="flex items-center gap-2 text-[12px] text-muted-foreground">{busy}</p>}
      </form>
    </div>
  );
}

function DebriefPhase({ run, onContinue }: { run: IdeaRun; onContinue: (state: GameState) => void }) {
  const reset = useIdeaStore(store => store.reset);
  const written = useIdeaStore(store => store.epilogue);
  const narrations = useIdeaStore(store => store.narrations);
  const plan = useIdeaStore(store => store.plan);
  const result = useMemo(() => debrief(run), [run]);
  const epilogue = epilogueOf(run, written);
  const feed = useMemo(() => narratedFeed(run, narrations), [run, narrations]);
  const world = run.state.world!;
  const bill = world.proposals?.find(proposal => proposal.id === run.proposals.at(-1));
  const bundesrat = bill?.record.find(record => record.kind === 'bundesrat' && record.votes);
  // The play phase leaves the page scrolled to its end; the verdict starts at the top (phone shots, Dec 3).
  useEffect(() => { window.scrollTo?.({ top: 0 }); }, []);
  // A law Karlsruhe voided is not a success: the stamp says so (December 14).
  const voided = run.court?.voided === true;
  const enacted = run.outcome === 'enacted' && !voided;
  const top = [...result.effects].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 3);
  // What the law does once it works, and from when, before the way on (persona quick check, December 23, 2026).
  const effects = enacted && bill ? lawEffects(world, bill) : null;
  return (
    <main className="mx-auto w-full max-w-[1200px] flex-1 space-y-6 px-4 py-8 sm:px-6">
      {/* The day's challenge opens with its score and share card: that is what the player came for. */}
      {plan?.daily && <DailyResultCard run={run} plan={plan} />}
      {/* Owner's ballot (c05, c08, Dec 3): election-night mood yes, the old debrief unreadable on a phone.
          The verdict is a stamp, three numbers carry the result, everything else is one tap deeper. */}
      <section aria-label="Ergebnis" className={cn('animate-fade-in space-y-3 rounded-[28px] border-2 p-6 sm:p-8', enacted ? 'border-success bg-success/5' : 'border-destructive/70 bg-destructive/5')}>
        <p className="text-sm text-muted-foreground">Auswertung nach {result.months} {result.months === 1 ? 'Monat' : 'Monaten'}</p>
        <p className={cn('inline-block -rotate-2 rounded-md border-4 px-3 py-1 font-display text-2xl font-black uppercase tracking-widest sm:text-3xl', enacted ? 'border-success text-success' : 'border-destructive text-destructive')}>
          {enacted ? 'Beschlossen' : voided ? 'Gekippt' : result.title.startsWith('Gescheitert') || result.lead.startsWith('Gescheitert') ? 'Gescheitert' : 'Offen'}
        </p>
        <h1 className="sr-only">{result.title}</h1>
        <p className="max-w-3xl text-lg font-medium">{result.lead}</p>
        {result.changes.length > 0 && <ul className="max-w-3xl list-disc space-y-0.5 pl-5">{result.changes.map(change => <li key={change}><GlossaryText text={change} /></li>)}</ul>}
        {top.length > 0 && (
          <ul className="grid gap-3 pt-2 sm:grid-cols-3">
            {top.map(effect => (
              <li key={effect.label} className="rounded-xl border border-border bg-card p-3">
                <p className="text-xs text-muted-foreground">{effect.label}</p>
                <p className="font-numeric text-2xl font-semibold">{effect.with}</p>
                {Math.abs(effect.delta) >= 0.05 && <p className={cn('font-numeric text-sm font-semibold', effect.delta > 0 ? 'text-success' : 'text-destructive')}>{effect.delta > 0 ? '+' : '−'}{Math.abs(effect.delta).toLocaleString('de-DE', { maximumFractionDigits: 1 })} durch deine Idee</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
      {effects && <LawEffectsPanel world={world} effects={effects} electionRound={nextElectionRound(run.state)} className="max-w-3xl" />}
      {/* Your majority's score, when your package is the bill the story ended with (not after a route of the office). */}
      {plan && !plan.daily && (!plan.bill || plan.bill === run.proposals.at(-1)) && <DailyResultCard run={run} plan={plan} />}
      <Narrator text={epilogue.text} by={epilogue.by} className="max-w-3xl" />
      <div className="flex flex-wrap gap-3">
        <Button size="lg" onClick={() => onContinue(run.state)}>In dieser Welt weiterregieren</Button>
        <ShareResult text={`Ich habe in „Mehrheiten“ durchgespielt: ${run.text} Ergebnis: ${result.title}. ${result.lead}`} />
      </div>
      <NextIdeas current={run.text} onReset={reset} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Mit deiner Idee und ohne">
          <dl className="space-y-3 text-sm">
            {result.effects.map(effect => (
              <div key={effect.label}>
                <dt className="text-muted-foreground">{effect.label}</dt>
                <dd className="flex items-baseline justify-between gap-2">
                  <span className="font-numeric text-xl font-semibold">{effect.with}</span>
                  <span className="font-numeric text-xs text-muted-foreground">ohne: {effect.without}{Math.abs(effect.delta) >= 0.05 && <span className={cn('ml-1 font-semibold', effect.delta > 0 ? 'text-success' : 'text-destructive')}>{effect.delta > 0 ? '+' : '−'}{Math.abs(effect.delta).toLocaleString('de-DE', { maximumFractionDigits: 1 })}</span>}</span>
                </dd>
              </div>
            ))}
          </dl>
        </Panel>
        {result.path.length > 0 && (
          <Panel title="Der Weg des Gesetzes">
            <ol className="space-y-2 text-sm">
              {result.path.map(step => (
                <li key={step.label} className="flex gap-2">
                  {step.state === 'passed' ? <Check className="mt-0.5 h-4 w-4 text-success" aria-hidden="true" /> : step.state === 'failed' ? <X className="mt-0.5 h-4 w-4 text-destructive" aria-hidden="true" /> : <Circle className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />}
                  <span><strong>{step.label}</strong>{step.note && <span className="block text-muted-foreground"><GlossaryText text={step.note} /></span>}</span>
                </li>
              ))}
            </ol>
          </Panel>
        )}
        {result.lessons.length > 0 && (
          <Panel title="Woran es hing">
            <ul className="list-disc space-y-1 pl-5 text-sm">{result.lessons.map(lesson => <li key={lesson}><GlossaryText text={lesson} /></li>)}</ul>
          </Panel>
        )}
        {bundesrat && bill && (
          <Panel title="Die Länder">
            <p className="text-xs text-muted-foreground"><GlossaryText text={bundesrat.note} /></p>
            <GermanyMap className="mt-3" lands={landsView(world, bundesrat)} mode="vote" label={`Bundesrat: ${bill.title}`} />
          </Panel>
        )}
        {result.conditions.length > 0 && (
          <Panel title="Was es bräuchte">
            <ul className="list-disc space-y-1 pl-5 text-sm">{result.conditions.map(condition => <li key={condition}>{condition}</li>)}</ul>
          </Panel>
        )}
        {result.decisions.length > 0 && (
          <Panel title="Deine Entscheidungen" className="lg:col-span-2">
            <ol className="space-y-2 text-sm">{result.decisions.map((decision, index) => <li key={index}><span className="block text-muted-foreground">{decision.fork}</span>{decision.label}</li>)}</ol>
          </Panel>
        )}
      </div>
      <details className="rounded-2xl border border-border bg-card">
        <summary className="cursor-pointer px-5 py-3 font-semibold">Der ganze Verlauf</summary>
        <ol className="space-y-3 border-t border-border px-5 py-4">
          {groupPress(feed).map((entry, index) => (Array.isArray(entry) ? <PressItem key={index} items={entry} /> : <FeedItem key={index} item={entry} />))}
        </ol>
      </details>
    </main>
  );
}

/**
 * The next idea, one tap away (retention: a finished run should lead into the
 * next one, not to a dead end). Other examples start at once; the field opens
 * for the player's own.
 */
function NextIdeas({ current, onReset }: { current: string; onReset: () => void }) {
  const submitIdea = useIdeaStore(store => store.submitIdea);
  const others = EXAMPLES.filter(example => example.text !== current && (!example.needsModel || gameMasterAvailable())).slice(0, 3);
  const start = (text: string, changes: WorldChange[]) => { onReset(); void submitIdea(text, changes.length ? changes : undefined); };
  return (
    <section aria-labelledby="next-idea" className="rounded-2xl border border-border bg-card p-5">
      <h2 id="next-idea" className="font-display text-lg font-semibold">Noch eine Idee?</h2>
      <p className="mt-1 text-sm text-muted-foreground">Dieselbe Welt, ein neuer Versuch. Tipp eine an oder schreib deine eigene.</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {others.map(example => (
          <li key={example.label}>
            <button type="button" onClick={() => start(example.text, example.changes)} className="rounded-full border border-border bg-background px-3.5 py-1.5 text-sm transition-colors hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-primary">{example.label}</button>
          </li>
        ))}
        <li><button type="button" onClick={onReset} className="rounded-full border-2 border-foreground/80 px-3.5 py-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary">Eigene Idee schreiben</button></li>
      </ul>
    </section>
  );
}

/** The result as a short text to send to a friend: the system's share sheet where there is one, else the clipboard. */
function ShareResult({ text }: { text: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const share = async () => {
    const url = typeof window !== 'undefined' ? window.location.origin : '';
    try {
      if (typeof navigator !== 'undefined' && navigator.share) { await navigator.share({ title: 'Mehrheiten', text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`.trim());
      setState('copied');
    } catch (error) {
      // The player closed the share sheet: nothing to report.
      if ((error as Error)?.name !== 'AbortError') setState('failed');
    }
  };
  return (
    <Button size="lg" variant="outline" onClick={() => void share()} aria-live="polite">
      {state === 'copied' ? 'Kopiert – jetzt einfügen' : state === 'failed' ? 'Teilen ging nicht' : 'Ergebnis teilen'}
    </Button>
  );
}

/**
 * The steps say what happens while the model reads an idea (playtest, personas, Dec 3). It took ~25 s then; since its
 * vocabulary is cached it takes 4–8 s, by the answer's length (December 23, 2026), and the bar stands at two thirds
 * after 6 s: on the old pace it had crept to a third when the reading arrived.
 */
const READING_STEPS: ReadingStep[] = [
  { at: 0, text: 'Die Regierung wird gebildet …' },
  { at: 1200, text: 'Deine Büroleiterin liest deine Idee …' },
  { at: 3500, text: 'Sie sucht die Gesetze und Regeln, die deine Idee berührt …' },
  { at: 6000, text: 'Sie prüft, wer zustimmen müsste …' },
  { at: 9000, text: 'Gleich fertig: der Entwurf wird geschrieben …' },
];
const READING_PACE = 6_000;
