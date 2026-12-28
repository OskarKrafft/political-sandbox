"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { BookOpen, Check, FilePen, Handshake, Landmark, Loader2, MessageSquareText, Play, PlugZap, Scale, Sparkles, UserRound, Wand2 } from 'lucide-react';
import type { ActionCard, GameState } from '@/lib/types/game-state';
import type { AssignmentTask, GmMove, GmProvenance, GmReading, RuleDraft } from '@/lib/types/world';
import { ruleRoutes } from '@/lib/game-engine/world/extensions';
import { GrowWorld } from './RuleSmith';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { AiSettingsButton } from '@/components/settings/AiSettings';
import { askGameMaster, checkGameMaster, gameMasterAvailable, judgeLines, lastModelFailure, testModelConnection, type GmAnswer, type Judged } from '@/lib/game-master-client';
import type { ModelCheck } from '@/lib/modules/model-status';
import { anchorSources, draftCrossings, judgesAll, resolveMove, type ResolvedMove } from '@/lib/game-engine/game-master';
import { capacityWords, draftCapacityWords } from '@/lib/game-engine/plain-words';
import { partWords } from '@/lib/game-engine/reason-words';
import { firmnessWords } from '@/lib/text/model-numbers';
import { draftChanges, monthLabel, previewBill, type BillDraft } from '@/lib/game-engine/bills';
import { findCard } from '@/lib/game-engine/action-availability';
import { asSentence, draftProposal, formatPreview } from '@/lib/game-engine/world/legislation';
import { describeChanges, appointmentPreview, talkPreview } from '@/lib/game-engine/world/people';
import { formatDistribution } from '@/lib/game-engine/world/distribution';
import { intents, toJudgements } from '@/lib/game-engine/world/gm-records';
import type { BillFromGameMaster } from '@/lib/game-engine/GameLoop';
import { GlossaryText } from './GlossaryText';
import { BargainFinder } from './BargainFinder';
import { ToneIcon } from './ReportList';
import { ReadingProgress, type ReadingStep } from '@/components/common/ReadingProgress';

export interface GameMasterHandlers {
  /** Logs the reading; returns its id (bills from it carry it). */
  onRecordIntent: (text: string, reading: GmReading, provenance: GmProvenance) => string | null;
  onIntroduce: (draft: BillDraft, gm: BillFromGameMaster) => void;
  onOpenWorkshop: (draft: BillDraft) => void;
  /** Plays a card; a press release opens with the GM's text. */
  onPlayCard: (card: ActionCard, pressText?: string) => void;
  onAssign: (person: string, task: AssignmentTask) => void;
  onAppoint: (office: string, person: string) => void;
  /** Takes a rule the rule smith drafted into the world (M4); absent: the gaps stay a note. */
  onGrowWorld?: (draft: RuleDraft, intent: string, provenance: GmProvenance) => RuleDraft | null;
}

/** What the chief of staff does while the model reads the player's move (a few seconds with the live model). */
const MOVE_STEPS: ReadingStep[] = [
  { at: 0, text: 'Deine Büroleiterin liest deine Idee …' },
  { at: 2500, text: 'Sie gleicht sie mit der Lage ab …' },
  { at: 6000, text: 'Sie prüft, was dein Apparat jetzt tun kann …' },
  { at: 11000, text: 'Gleich fertig: Sie schreibt dir die Züge auf …' },
];

const EXAMPLES = [
  'die Vermögensteuer wieder einführen',
  'Torsten Becker in eine Talkshow zur Bundeswehr schicken',
  'die Union bei der Rente auf meine Seite ziehen',
];

const ICONS: Record<GmMove['kind'], typeof Landmark> = { bill: Landmark, card: Play, assignment: Handshake, appointment: UserRound };

/**
 * The AI connection at a glance, with a one-click test (owner, October 14:
 * the connection failed silently in a playtest). The test makes one tiny call.
 */
export function ModelConnection({ onResult }: { onResult?: (configured: boolean) => void }) {
  const [check, setCheck] = useState<ModelCheck | null>(null);
  const [testing, setTesting] = useState(false);
  const failure = lastModelFailure();
  const test = async () => {
    setTesting(true);
    try {
      const result = await testModelConnection();
      setCheck(result);
      // A limit or a timeout does not mean there is no model: only a missing key does.
      onResult?.(result.available !== false);
    } finally {
      setTesting(false);
    }
  };
  const seconds = (ms?: number) => (ms === undefined ? '' : `, ${(ms / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} s`);
  const text = check
    ? check.ok ? `KI verbunden: ${check.model}${seconds(check.ms)}.` : `KI nicht verbunden: ${check.message ?? 'unbekannter Fehler'}`
    : failure ? `Letzter KI-Aufruf fehlgeschlagen: ${failure}` : null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <Button type="button" size="sm" variant="ghost" className="h-7 gap-1.5 px-2 text-xs" disabled={testing} onClick={() => void test()}>
        {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <PlugZap className="w-3.5 h-3.5" aria-hidden="true" />}
        {testing ? 'Teste …' : 'KI-Verbindung testen'}
      </Button>
      {text && <span role="status" className={check?.ok ? 'text-success' : 'text-muted-foreground'}>{text}</span>}
      <AiSettingsButton variant="link" />
    </div>
  );
}

/**
 * "Ich möchte …" in "Ihr Zug" (vision Section 5, pillar 1; M3, first slice).
 * In the fiction the player tells the chief of staff what they want, and she
 * says what the apparatus can do (owner, October 15: "das sollte vielleicht
 * nicht der Game Master sein sondern ein Berater"). Behind her voice it is the
 * Game Master's interpreter (vision 5, jobs 1 and 4): one model call that
 * translates the intent into moves of this game — bills as routes, cards,
 * assignments, reshuffles — which the world previews before the player takes
 * them. Whether it succeeds is decided by actors and procedures, never by the
 * model. Out of the fiction stay what is the game's: the gaps of the world,
 * the AI's provenance and the referee's judgements of red lines.
 */
export function GameMasterPanel({ state, intent, onIntentTaken, ...handlers }: {
  state: GameState;
  /** A sentence handed over by the situation assessment, taken once into the field. */
  /** A sentence handed in from elsewhere; `ask`: read it at once ("Eigener Zug", concept art round 5). */
  intent?: { text: string; key: number; ask?: boolean } | null;
  onIntentTaken?: () => void;
} & GameMasterHandlers) {
  const level = useDetailLevel();
  const [text, setText] = useState('');
  // A finding of the situation assessment can hand the player a sentence to start from ("Den Game Master fragen").
  const [queued, setQueued] = useState<string | null>(null);
  useEffect(() => {
    if (!intent) return;
    const frame = requestAnimationFrame(() => {
      setText(intent.text);
      if (intent.ask) setQueued(intent.text);
      const field = document.getElementById('gm-intent');
      field?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
      (field as HTMLTextAreaElement | null)?.focus();
      onIntentTaken?.();
    });
    return () => cancelAnimationFrame(frame);
  }, [intent, onIntentTaken]);
  const [busy, setBusy] = useState(false);
  const [current, setCurrent] = useState<{ text: string; answer: GmAnswer; intentId: string | null; round: number } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [available, setAvailable] = useState(gameMasterAvailable());
  const [connection, setConnection] = useState(0);
  const world = state.world;
  // Whether a model answers is known once per session (no model call).
  useEffect(() => { let live = true; void checkGameMaster().then(result => { if (live) setAvailable(result); }); return () => { live = false; }; }, []);

  // A reading belongs to its month: the moves it offered may no longer fit the next one.
  useEffect(() => {
    if (current && current.round !== state.round.number) setCurrent(null);
  }, [current, state.round.number]);
  useEffect(() => { if (current) headingRef.current?.focus(); }, [current]);

  const ask = async (intent: string) => {
    const trimmed = intent.trim();
    if (trimmed.length < 3 || busy) return;
    setBusy(true);
    try {
      const answer = await askGameMaster(state, trimmed);
      // A model answered: whatever an earlier test said, the connection works now.
      if (answer.source === 'model') { setAvailable(true); setConnection(count => count + 1); }
      const intentId = handlers.onRecordIntent(trimmed, answer.reading, answer.provenance);
      setCurrent({ text: trimmed, answer, intentId, round: state.round.number });
    } finally {
      setBusy(false);
    }
  };

  // An "Eigener Zug" from another screen: read it as soon as the panel has it.
  useEffect(() => {
    if (!queued || !world) return;
    setQueued(null);
    void ask(queued);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queued]);

  if (!world) return null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    // The field already says "Ich möchte …"; players often type it again.
    void ask(`Ich möchte ${text.trim().replace(/^ich\s+möchte\s+/i, '')}`);
  };

  return (
    <section aria-labelledby="gm-title" className="space-y-4 rounded-xl border border-dashed border-primary/45 bg-background/40 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="gm-title" className="font-display text-base font-semibold flex items-center gap-2">
          <MessageSquareText className="w-4 h-4 text-primary" aria-hidden="true" />Deine Büroleiterin
        </h3>
        <p className="text-xs text-muted-foreground max-w-xl">Sag ihr, was du erreichen willst. Sie sagt, was dein Apparat jetzt tun kann, und die Welt rechnet jeden Zug vor; ob es gelingt, entscheiden die Akteure und Verfahren.</p>
      </div>

      <form onSubmit={submit} className="space-y-2">
        <label htmlFor="gm-intent" className="text-sm font-medium">Ich möchte …</label>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <Textarea
            id="gm-intent" value={text} onChange={event => setText(event.target.value)} rows={2} maxLength={1_400}
            placeholder="zum Beispiel: die Mietpreisbremse verschärfen und dafür in den Medien werben"
            onKeyDown={event => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) submit(event); }}
            className="min-h-[3.25rem] flex-1 resize-y bg-background"
            aria-describedby="gm-hint"
          />
          {/* While she reads, the button gives way to what she does (below): a grey „Liest …“ read as a hung game
              (persona quick check, December 23, 2026). */}
          {!busy && (
            <Button type="submit" disabled={text.trim().length < 3} className="gap-2 sm:w-36">
              <Wand2 className="w-4 h-4" aria-hidden="true" />Übersetzen
            </Button>
          )}
        </div>
        {busy && <ReadingProgress steps={MOVE_STEPS} label="Deine Büroleiterin liest deine Idee" pace={7_000} />}
        <p id="gm-hint" className="text-xs text-muted-foreground">
          {available ? 'Strg/⌘ + Enter sendet. Jede Lesart steht im Protokoll und wird beim Nachspielen nicht neu erfragt.' : 'Ohne KI-Modell: deine Büroleiterin sucht nach Stichworten in Regeln, Aktionen und Personen.'}
        </p>
        <ModelConnection key={connection} onResult={setAvailable} />
        {!text && !current && (
          <div className="flex flex-wrap gap-1.5" aria-label="Beispiele">
            {EXAMPLES.map(example => (
              <button key={example} type="button" onClick={() => setText(example)} className="rounded-full border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground hover:border-primary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                … {example}
              </button>
            ))}
          </div>
        )}
      </form>

      <div aria-live="polite">
        {current && !busy && (
          <Reading
            key={current.intentId ?? current.text} state={state} current={current} level={level} headingRef={headingRef} handlers={handlers}
            onClarify={answer => { void ask(`${current.text} – ${current.answer.reading.question?.text ?? 'Rückfrage'} ${answer.trim()}`); }}
          />
        )}
      </div>

      <History state={state} />
    </section>
  );
}

function Reading({ state, current, level, headingRef, handlers, onClarify }: {
  state: GameState;
  current: { text: string; answer: GmAnswer; intentId: string | null };
  level: ReturnType<typeof useDetailLevel>;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  handlers: GameMasterHandlers;
  onClarify: (answer: string) => void;
}) {
  const { reading, provenance, source, fallback } = current.answer;
  const moves = useMemo(() => reading.moves.map(move => resolveMove(state, move)), [state, reading]);
  const [taken, setTaken] = useState<number[]>([]);
  const take = (index: number) => setTaken(list => [...list, index]);
  const anchors = state.world ? anchorSources(state.world, reading.anchors) : { held: [], named: reading.anchors };
  return (
    <article className="space-y-4" aria-label="Lesart deiner Büroleiterin">
      <div>
        <h4 ref={headingRef} tabIndex={-1} className="text-sm font-semibold outline-none">So verstehe ich dich</h4>
        <p className="text-sm mt-1">{reading.summary}</p>
        {level !== 'simple' && (reading.level || reading.anchors.length > 0) && (
          <p className="text-xs text-muted-foreground mt-1 flex items-start gap-1.5">
            <BookOpen className="w-3.5 h-3.5 mt-px shrink-0" aria-hidden="true" />
            <span>{[
              reading.level && `Ebene: ${reading.level}`,
              anchors.held.length && `Rechtsgrundlagen: ${anchors.held.join(', ')} (im Recht der Welt hinterlegt)`,
              anchors.named.length && `${anchors.held.length ? 'weitere ' : 'Rechtsgrundlagen '}laut Büroleiterin: ${anchors.named.join(', ')}`,
            ].filter(Boolean).join(' · ')}. Das Verfahren selbst bestimmt die Welt.</span>
          </p>
        )}
      </div>

      {reading.question && (
        <Question question={reading.question} onClarify={onClarify} />
      )}

      {moves.length > 0 ? (
        <ol className="grid gap-3 lg:grid-cols-2">
          {moves.map((resolved, index) => (
            <MoveCard key={index} index={index} state={state} resolved={resolved} level={level} done={taken.includes(index)} intent={current.intentId ? { id: current.intentId, text: current.text } : undefined}
              handlers={handlers} onTaken={() => take(index)} />
          ))}
        </ol>
      ) : !reading.question && (
        <p className="text-sm text-muted-foreground">Kein Zug, der jetzt passt. {reading.note}</p>
      )}

      {reading.gaps.length > 0 && (
        <div className="rounded-lg border border-dashed border-border p-3 space-y-3">
          <div>
            <p className="text-sm font-medium">Was diese Welt noch nicht kennt</p>
            <ul className="mt-1 list-disc pl-5 text-xs text-muted-foreground space-y-0.5">{reading.gaps.map(gap => <li key={gap}>{gap}</li>)}</ul>
            <p className="text-xs text-muted-foreground mt-1">Vermerkt für den Ausbau der Welt. Bis dahin rechnet das Spiel mit der nächstbesten Annäherung, wo es eine gibt.</p>
          </div>
          {/* The rule smith (M4, first slice): the world can grow by the missing rule. */}
          {handlers.onGrowWorld && state.world && (
            <GrowWorld world={state.world} intent={current.text} gap={reading.gaps.join(' ')}
              onGrow={(draft, provenance) => handlers.onGrowWorld!(draft, current.text, provenance)}
              then={draft => (
                <div>
                  <h4 className="mb-2 text-sm font-semibold">Deine Idee auf der neuen Regel</h4>
                  <ol className="grid gap-3 lg:grid-cols-2">
                    {ruleRoutes(draft).map((move, index) => {
                      const resolved = resolveMove(state, move);
                      return <MoveCard key={index} index={moves.length + index} state={state} resolved={resolved} level={level} done={taken.includes(moves.length + index)} intent={current.intentId ? { id: current.intentId, text: current.text } : undefined}
                        handlers={handlers} onTaken={() => take(moves.length + index)} />;
                    })}
                  </ol>
                </div>
              )} />
          )}
        </div>
      )}
      {moves.length > 0 && reading.note && <p className="text-xs text-muted-foreground">{reading.note}</p>}

      {source !== 'model' && (
        <p className="rounded-lg border border-warning/50 bg-warning/5 p-3 text-xs" role="status">
          <span className="font-medium">Stichwortsuche statt KI.</span> {fallback}
        </p>
      )}
      <p className="text-xs text-muted-foreground border-t border-border pt-2">
        {source === 'model' ? `Geschrieben von der KI (${provenance.model})` : 'Lesart der Stichwortsuche'} · im Protokoll{level === 'expert' ? ` · Anfrage ${provenance.hash}` : ''}
      </p>
    </article>
  );
}

/** Her question back: one of her answers, or the player's own words (owner: "hier muss weiter freitext möglich sein"). */
function Question({ question, onClarify }: { question: NonNullable<GmReading['question']>; onClarify: (answer: string) => void }) {
  const [own, setOwn] = useState('');
  const send = (event: FormEvent) => {
    event.preventDefault();
    if (own.trim().length >= 2) onClarify(own);
  };
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3" role="group" aria-label="Rückfrage deiner Büroleiterin">
      <p className="text-sm font-medium">{question.text}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {question.options.map(option => <Button key={option} size="sm" variant="outline" className="h-auto min-h-8 whitespace-normal py-1.5 text-left" onClick={() => onClarify(option)}>{option}</Button>)}
      </div>
      <form onSubmit={send} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="gm-clarify" className="sr-only">Antwort in eigenen Worten</label>
        <Textarea id="gm-clarify" value={own} onChange={event => setOwn(event.target.value)} rows={1} maxLength={600}
          placeholder="Oder in eigenen Worten, z. B. „nur für Minderjährige“"
          onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) send(event); }}
          className="min-h-9 flex-1 resize-y bg-background text-sm" />
        <Button type="submit" size="sm" variant="secondary" className="sm:self-start" disabled={own.trim().length < 2}>Antworten</Button>
      </form>
    </div>
  );
}

function MoveCard({ index, state, resolved, level, done, intent, handlers, onTaken }: {
  index: number;
  state: GameState;
  resolved: ResolvedMove;
  level: ReturnType<typeof useDetailLevel>;
  done: boolean;
  intent?: { id: string; text: string };
  handlers: GameMasterHandlers;
  onTaken: () => void;
}) {
  const { move, block, title, kindLabel } = resolved;
  const Icon = ICONS[move.kind];
  const label = move.kind === 'bill' ? move.label : null;
  return (
    <li className={cn('flex flex-col rounded-xl border bg-background p-4', done ? 'border-success/50' : 'border-border')} aria-label={`Vorschlag ${index + 1}: ${title}`}>
      <p className="text-xs text-muted-foreground flex items-center gap-1.5">
        <Icon className="w-3.5 h-3.5" aria-hidden="true" />{kindLabel}{label ? ` · ${label}` : ''}
        {move.kind === 'bill' && move.approximate && <span className="rounded-full bg-warning/15 px-2 py-0.5 text-warning">Annäherung</span>}
      </p>
      <h5 className="font-semibold leading-snug mt-1">{title}</h5>
      {move.rationale && <p className="text-xs text-muted-foreground mt-1"><GlossaryText text={move.rationale} /></p>}
      {move.kind === 'bill' && resolved.draft && <BillMove state={state} draft={resolved.draft} block={block} level={level} done={done} intent={intent} handlers={handlers} onTaken={onTaken} />}
      {move.kind === 'card' && <CardMove state={state} move={move} block={block} done={done} handlers={handlers} onTaken={onTaken} />}
      {move.kind === 'assignment' && <AssignmentMove state={state} move={move} block={block} done={done} handlers={handlers} onTaken={onTaken} />}
      {move.kind === 'appointment' && <AppointmentMove state={state} move={move} block={block} done={done} handlers={handlers} onTaken={onTaken} />}
    </li>
  );
}

const Blocked = ({ text }: { text: string }) => <p className="text-xs text-warning mt-2"><GlossaryText text={text} /></p>;
const Done = ({ text }: { text: string }) => <p className="mt-3 flex items-center gap-1.5 text-sm text-success" role="status"><Check className="w-4 h-4" aria-hidden="true" />{text}</p>;

function BillMove({ state, draft, block, level, done, intent, handlers, onTaken }: {
  state: GameState; draft: BillDraft; block: string | null; level: ReturnType<typeof useDetailLevel>; done: boolean;
  intent?: { id: string; text: string }; handlers: GameMasterHandlers; onTaken: () => void;
}) {
  const world = state.world!;
  const [judged, setJudged] = useState<Judged | 'asking' | 'none' | null>(null);
  const changes = useMemo(() => draftChanges(world, draft), [world, draft]);
  const proposal = useMemo(() => (changes.length ? draftProposal(world, world.meta.player, changes, draft.title ?? 'Entwurf') : null), [world, changes, draft.title]);
  const crossings = useMemo(() => (proposal ? draftCrossings(world, proposal) : []), [world, proposal]);
  // Lines that a judgement could matter for, then the partner's, then the rest; at most two in full (all for experts).
  const ordered = useMemo(() => [...crossings].sort((a, b) => Number(!!b.matters) - Number(!!a.matters)
    || Number(b.actor === world.meta.partner) - Number(a.actor === world.meta.partner)), [crossings, world.meta.partner]);
  const shown = level === 'expert' ? ordered : ordered.slice(0, ordered.some(crossing => crossing.matters) ? Math.max(1, ordered.filter(crossing => crossing.matters).length) : 1).slice(0, 2);
  const rest = ordered.slice(shown.length);
  // Every crossed line by default (owner: "öfter fragen"); only those that can decide when the model value says so.
  const askable = judgesAll(world) ? crossings : crossings.filter(crossing => crossing.matters);
  const decisive = crossings.some(crossing => crossing.matters);
  const judgements = useMemo(() => (judged && typeof judged === 'object' ? toJudgements(world, judged.lines, judged.ruleFirmness, judged.provenance.model) : undefined), [world, judged]);
  const preview = useMemo(() => (changes.length ? previewBill(world, draft, judgements) : null), [world, draft, changes.length, judgements]);
  const judge = async () => {
    if (!proposal) return;
    setJudged('asking');
    const result = await judgeLines(world, proposal, askable, world.procedures?.[proposal.procedure]?.stages ?? []);
    setJudged(result ?? 'none');
  };
  if (done) return <Done text="Eingebracht – unter Vorhaben verfolgst du den Entwurf." />;
  return (
    <div className="mt-2 space-y-2 text-xs">
      {changes.length > 0 && <p>{describeChanges(world, changes)}</p>}
      {preview?.procedure && (
        <p className={cn('flex items-start gap-1.5', preview.procedure.passes && !preview.procedure.risks.length ? 'text-muted-foreground' : 'text-warning')}>
          <Landmark className="w-3.5 h-3.5 mt-px shrink-0" aria-hidden="true" />
          <span><GlossaryText text={level === 'simple' ? formatPreview(preview.procedure, true) : asSentence(formatPreview(preview.procedure))} /></span>
        </p>
      )}
      {preview && level !== 'simple' && formatDistribution(preview.procedure?.distribution ?? []) && <p className="text-muted-foreground">{formatDistribution(preview.procedure?.distribution ?? [])}.</p>}
      {preview?.procedure && !preview.procedure.passes && (
        <BargainFinder key={JSON.stringify(changes)} world={world} changes={changes} judgements={judgements} onAdopt={package_ => handlers.onOpenWorkshop(package_)} adoptLabel="In der Werkstatt öffnen" />
      )}
      {preview && preview.timing && <p className="text-muted-foreground">{level === 'simple' ? `${capacityWords(world)} ${draftCapacityWords(preview.cost, preview.capacity) ?? ''}` : `Bindet ${Math.round(preview.cost)} Gestaltungskraft (frei ${Math.round(preview.capacity.free)}) ·`} Beschluss frühestens im {monthLabel(world, preview.timing.decidedRound - 1)}</p>}
      {crossings.length > 0 && (
        <div className="rounded-lg bg-muted/40 p-2 space-y-1" aria-label="Rote Linien">
          {/* The lines that can decide come first; the rest in one line, so the choice stays readable (on phones too). */}
          {shown.map(crossing => {
            const own = judgements?.find(entry => entry.actor === crossing.actor && entry.line === crossing.line);
            return (
              <p key={`${crossing.actor}:${crossing.line}`} className="flex items-start gap-1.5">
                <Scale className="w-3.5 h-3.5 mt-px shrink-0 text-warning" aria-hidden="true" />
                <span>
                  <GlossaryText text={`${crossing.name}: rote Linie „${crossing.line}“ · ${level === 'simple' ? firmnessWords(crossing.ruleFirmness) : `Festigkeit ${crossing.ruleFirmness.toLocaleString('de-DE', { maximumFractionDigits: 2 })} nach Regel`}${level === 'expert' && crossing.factors ? ` (${crossing.factors})` : ''}`} />
                  {own && <span className="block text-foreground">Game Master: ×{own.factor.toLocaleString('de-DE')} – {own.reason}</span>}
                </span>
              </p>
            );
          })}
          {rest.length > 0 && <p className="text-muted-foreground pl-5">Außerdem: {rest.map(crossing => `${crossing.name} („${crossing.line}“)`).join(', ')}{rest.some(crossing => crossing.matters) ? '' : ' – ohne Einfluss auf die Mehrheit'}.</p>}
          {judged === null && !decisive && <p className="text-muted-foreground">Eine Einschätzung des Game Masters würde die Abstimmung nach heutigem Stand nicht kippen{askable.length ? '; sie zeigt aber, wie fest die Linie hier ist' : ''}.</p>}
          {judged === null && gameMasterAvailable() && askable.length > 0 && <Button size="sm" variant="ghost" className="h-7 gap-1.5 px-2 text-xs" onClick={() => void judge()}><Sparkles className="w-3.5 h-3.5" aria-hidden="true" />Game Master einschätzen lassen</Button>}
          {judged === 'asking' && <p className="text-muted-foreground flex items-center gap-1.5" role="status"><Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />Der Game Master wägt ab …</p>}
          {judged === 'none' && <p className="text-muted-foreground">Keine Einschätzung erhalten; es gilt die Festigkeit nach Regel. Vor der Abstimmung fragt das Spiel erneut, wenn es darauf ankommt.</p>}
        </div>
      )}
      {block && <Blocked text={block} />}
      <div className="flex flex-wrap gap-2 pt-1">
        <Button size="sm" disabled={!!block} className="gap-1.5" onClick={() => {
          handlers.onIntroduce(draft, { intent, ...(judged && typeof judged === 'object' ? { judgements: judged } : {}) });
          onTaken();
        }}><Landmark className="w-3.5 h-3.5" aria-hidden="true" />Einbringen</Button>
        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => handlers.onOpenWorkshop(draft)}><FilePen className="w-3.5 h-3.5" aria-hidden="true" />In der Werkstatt anpassen</Button>
      </div>
    </div>
  );
}

function CardMove({ state, move, block, done, handlers, onTaken }: {
  state: GameState; move: Extract<GmMove, { kind: 'card' }>; block: string | null; done: boolean; handlers: GameMasterHandlers; onTaken: () => void;
}) {
  const card = findCard(move.card, state.world);
  if (!card) return null;
  if (done) return <Done text={state.actionPlayed ? 'Gespielt – was daraus wird, zeigt die Monatsbilanz.' : 'Geöffnet.'} />;
  const press = card.execution.kind === 'module';
  return (
    <div className="mt-2 space-y-2 text-xs">
      <p className="text-muted-foreground">{card.description}</p>
      {card.preview.length > 0 && <div className="flex flex-wrap gap-1.5">{card.preview.map(fact => <span key={fact} className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">{fact}</span>)}</div>}
      {move.text && <blockquote className="border-l-2 border-primary/40 pl-2 italic">{move.text}</blockquote>}
      <p className="text-muted-foreground">Die Hauptaktion des Monats.</p>
      {block && <Blocked text={block} />}
      <Button size="sm" disabled={!!block} className="gap-1.5" onClick={() => { handlers.onPlayCard(card, move.text); onTaken(); }}>
        <Play className="w-3.5 h-3.5" aria-hidden="true" />{press ? 'Pressemitteilung öffnen' : 'Spielen'}
      </Button>
    </div>
  );
}

function AssignmentMove({ state, move, block, done, handlers, onTaken }: {
  state: GameState; move: Extract<GmMove, { kind: 'assignment' }>; block: string | null; done: boolean; handlers: GameMasterHandlers; onTaken: () => void;
}) {
  const world = state.world!;
  const person = world.people?.persons[move.person];
  const task = move.task;
  const talk = useMemo(() => {
    if (task.kind !== 'talk' || !person || block) return null;
    const proposal = world.proposals?.find(entry => entry.id === task.proposal);
    return proposal ? talkPreview(world, proposal, task.actor, person) : null;
  }, [world, task, person, block]);
  if (done) {
    const result = [...(world.people?.assignments ?? [])].reverse().find(entry => entry.round === world.meta.round && entry.person === move.person && entry.task.kind === task.kind);
    return result ? <p className="mt-3 flex items-start gap-1.5 text-sm" role="status"><ToneIcon tone={result.tone} className="mt-0.5" /><span><GlossaryText text={result.outcome} /></span></p> : <Done text="Beauftragt." />;
  }
  const VOTES = { yes: 'Ja', no: 'Nein', abstain: 'Enthaltung' } as const;
  return (
    <div className="mt-2 space-y-2 text-xs">
      {talk && <p className="text-muted-foreground">Heute: {talk.before ? VOTES[talk.before.vote] : '–'} · nach dem Gespräch voraussichtlich: {talk.after ? VOTES[talk.after.vote] : '–'}{talk.price !== null && talk.price < 1 ? ` · Preis: der Entwurf auf ${partWords(talk.price)} abgeschwächt` : ''}</p>}
      <p className="text-muted-foreground">Ein Auftrag an dein Team; kostet keinen Monat.</p>
      {block && <Blocked text={block} />}
      <Button size="sm" variant="outline" disabled={!!block} className="gap-1.5" onClick={() => { handlers.onAssign(move.person, task); onTaken(); }}>
        <Handshake className="w-3.5 h-3.5" aria-hidden="true" />Beauftragen
      </Button>
    </div>
  );
}

function AppointmentMove({ state, move, block, done, handlers, onTaken }: {
  state: GameState; move: Extract<GmMove, { kind: 'appointment' }>; block: string | null; done: boolean; handlers: GameMasterHandlers; onTaken: () => void;
}) {
  const world = state.world!;
  const [confirming, setConfirming] = useState(false);
  const preview = useMemo(() => (block ? null : appointmentPreview(world, move.office, move.person)), [world, move, block]);
  if (done) return <Done text="Umbesetzt – die Folgen stehen unter Team." />;
  return (
    <div className="mt-2 space-y-2 text-xs">
      {preview && <ul className="list-disc pl-5 text-muted-foreground space-y-0.5">{preview.consequences.map(line => <li key={line}><GlossaryText text={line} /></li>)}</ul>}
      {block && <Blocked text={block} />}
      {!confirming
        ? <Button size="sm" variant="outline" disabled={!!block} onClick={() => setConfirming(true)}>Umbesetzen …</Button>
        : (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => { handlers.onAppoint(move.office, move.person); onTaken(); }}>Umbesetzung bestätigen</Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>Abbrechen</Button>
          </div>
        )}
    </div>
  );
}

/** Earlier ideas in this game, with what the world could not yet represent (the rule smith's work list). */
function History({ state }: { state: GameState }) {
  const world = state.world!;
  const list = intents(world);
  if (!list.length) return null;
  const gaps = list.reduce((sum, entry) => sum + entry.reading.gaps.length, 0);
  return (
    <details className="text-xs">
      <summary className="cursor-pointer text-muted-foreground">Frühere Ideen ({list.length}){gaps ? ` · ${gaps} ${gaps === 1 ? 'Lücke' : 'Lücken'} der Welt vermerkt` : ''}</summary>
      <ol className="mt-2 space-y-2">
        {[...list].reverse().slice(0, 12).map(entry => (
          <li key={entry.id} className="rounded-lg border border-border p-2">
            <p><span className="text-muted-foreground">{monthLabel(world, entry.round)} · </span>„{entry.text}“</p>
            <p className="text-muted-foreground mt-0.5">{entry.reading.summary}{entry.model === 'local' ? ' (Stichwortsuche)' : ''}</p>
            {entry.reading.gaps.map(gap => <p key={gap} className="mt-0.5">Lücke: {gap}</p>)}
          </li>
        ))}
      </ol>
    </details>
  );
}
