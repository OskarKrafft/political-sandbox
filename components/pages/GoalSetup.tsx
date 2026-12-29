"use client";

import { playerRole } from '@/lib/game-engine/world/parties';
import { aiOptions, clientTimeoutMs } from '@/lib/store/aiSettings';
import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Plus, Sparkles, Target, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CoalitionFrame, NEW_TERM_STEPS } from '@/components/modules/coalition/CoalitionFrame';
import type { GoalCondition, GoalEvaluation, World } from '@/lib/types/world';
import { calendarYear } from '@/lib/game-engine/world/fiscal';
import {
  describeCondition, formatMeasureValue, goalSuggestions, goalVocabulary, isYesNo, measureRef, measureWords, validateGoal, type GoalDraft, type GoalMeasureOption,
} from '@/lib/game-engine/goals';
import { withoutNumbers } from '@/lib/text/model-numbers';
import { ReadingProgress, type ReadingStep } from '@/components/common/ReadingProgress';

/** What the translation endpoint returns (see app/api/goals/route.ts). */
export type TranslationResponse =
  | { ok: true; summary: string; conditions: GoalCondition[]; note: string; interpretation: { model: string; raw: string } }
  | { ok: false; note: string; interpretation?: { model: string; raw: string } }
  | { error: string; message?: string };

export type Translate = (text: string, vocabulary: GoalMeasureOption[], role?: string) => Promise<TranslationResponse>;

const translateWithApi: Translate = async (text, vocabulary, role) => {
  const response = await fetch('/api/goals', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, vocabulary, ...(role ? { role } : {}), ...aiOptions('goals') }),
    signal: AbortSignal.timeout?.(clientTimeoutMs()),
  });
  return response.json();
};

/** What the model does while it reads a goal (a few seconds with the live model). */
const GOAL_STEPS: ReadingStep[] = [
  { at: 0, text: 'Die KI liest dein Ziel …' },
  { at: 2500, text: 'Sie sucht die Größen, an denen es sich messen lässt …' },
  { at: 6000, text: 'Sie legt fest, ab wann es als erreicht gilt …' },
  { at: 11000, text: 'Gleich fertig …' },
];

type Status =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'proposal'; draft: GoalDraft; note: string }
  | { kind: 'rejected'; note: string }
  | { kind: 'unavailable'; message?: string }
  | { kind: 'failed'; message?: string };

/**
 * The player sets their own goals for the legislative period. Free text is
 * translated by the model into conditions over the world; the player sees and
 * can adjust the translation before adopting it. Without a model connection,
 * ready-made goals are offered.
 */
export function GoalSetup({ world, onConfirm, translate = translateWithApi, previous, onReset }: {
  world: World;
  /** Leave the game (the frame's "Neustart"). */
  onReset?: () => void;
  onConfirm: (goals: GoalDraft[]) => void;
  translate?: Translate;
  /** The last term's goals as measured at its election (several terms): those not reached are offered again. */
  previous?: GoalEvaluation[];
}) {
  const vocabulary = useMemo(() => goalVocabulary(world), [world]);
  const byRef = useMemo(() => new Map(vocabulary.map(option => [option.ref, option])), [vocabulary]);
  // Goals of the last term not reached come first, then the suggestions (one goal is offered once).
  const suggestions = useMemo(() => {
    const unmet = (world.goals ?? []).filter(goal => previous?.some(evaluation => evaluation.goalId === goal.id && !evaluation.met))
      .map(goal => ({ text: goal.text, summary: goal.summary, conditions: goal.conditions.map(condition => ({ ...condition, measure: { ...condition.measure } })) }))
      .filter(draft => validateGoal(world, draft).length === 0);
    // Same goal: same summary, or same text (saves from before the summaries were said in words).
    const fresh = goalSuggestions(world).filter(draft => !unmet.some(entry => entry.summary === draft.summary || entry.text === draft.text));
    return [...unmet, ...fresh];
  }, [world, previous]);
  const later = (world.meta.elections?.length ?? 0) > 0;
  const year = calendarYear(world, world.meta.electionRound ?? 56);
  const governs = world.meta.governingParties.includes(world.meta.player);
  // A game carried on from an idea arrives here after months in office, not before the first one (persona quick check,
  // December 23, 2026: „plötzlich schon im nächsten Abschnitt“), and from the foot of the debrief: the page starts at its top.
  const inOffice = world.meta.round - (world.meta.governmentSince ?? world.meta.startRound);
  useEffect(() => { window.scrollTo?.({ top: 0 }); }, []);
  const [text, setText] = useState('');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  // The first suggestion is taken already, so the way to the first month is one tap (quick check 14: 13 steps before
  // the first decision; since December 23, 2026 in government too: on a phone the start stood grey above suggestions
  // below the screen); the player can remove it or add others. Not after an election: there the last term's goals lead.
  const [goals, setGoals] = useState<GoalDraft[]>(() => (!later && suggestions[0] ? [suggestions[0]] : []));

  const submit = async () => {
    if (text.trim().length < 3) return;
    setStatus({ kind: 'loading' });
    try {
      const answer = await translate(text.trim(), vocabulary, playerRole(world));
      if ('error' in answer) setStatus(answer.error === 'no_model' ? { kind: 'unavailable', message: answer.message } : { kind: 'failed', message: answer.message });
      else if (answer.ok) setStatus({ kind: 'proposal', draft: { text: text.trim(), summary: answer.summary, conditions: answer.conditions, interpretation: answer.interpretation }, note: answer.note });
      else setStatus({ kind: 'rejected', note: answer.note });
    } catch {
      setStatus({ kind: 'failed' });
    }
  };

  const adopt = (draft: GoalDraft) => setGoals(current => [...current, draft]);
  const adoptProposal = (draft: GoalDraft) => {
    adopt(draft);
    setStatus({ kind: 'idle' });
    setText('');
  };
  const updateGoal = (index: number, draft: GoalDraft) => setGoals(current => current.map((goal, i) => i === index ? draft : goal));
  const removeGoal = (index: number) => setGoals(current => current.filter((_, i) => i !== index));
  const invalid = goals.some(goal => validateGoal(world, goal).length > 0);
  // The suggestion's own sentence while its target stands; once the player moves it, what is measured now.
  const yardstick = (goal: GoalDraft) => {
    const untouched = suggestions.some(entry => entry.text === goal.text && entry.conditions.every((condition, index) => condition.target === goal.conditions[index]?.target));
    return withoutNumbers(untouched ? goal.summary : goal.conditions.map(condition => describeCondition(world, condition)).join(' · '));
  };
  const openSuggestions = suggestions.filter(suggestion => !goals.some(goal => goal.text === suggestion.text));

  return (
    // The last step of forming a government, in the same frame as election night and the talks (concept art: one product, one frame).
    <CoalitionFrame step="Ziele" onReset={onReset} title={later ? `${(world.meta.elections?.length ?? 0) + 1}. Legislatur` : 'Regierungsbildung 2025'}
      stepsShown={governs ? (later ? NEW_TERM_STEPS : undefined) : ['Wahlabend', 'Ziele']}>
      <div className="mx-auto max-w-4xl space-y-5">
        <header className="space-y-2">
          <p className="eyebrow">{later ? `${(world.meta.elections?.length ?? 0) + 1}. Legislatur · ${governs ? 'in der Regierung' : 'in der Opposition'}` : !governs ? 'Vor dem ersten Monat in der Opposition' : inOffice > 1 ? `Nach ${inOffice} Monaten im Amt` : 'Vor dem ersten Regierungsmonat'}</p>
          <h1 className="font-serif text-[clamp(2rem,4.5vw,3rem)] leading-[1.05]">Deine Ziele bis zur <em className="text-primary">Wahl {year}</em></h1>
          <p className="max-w-2xl text-muted-foreground">
            Was soll {governs ? 'deine Regierung' : 'deine Partei in der Opposition'} bis dahin erreicht haben? Am Wahltag wird abgerechnet.{later && previous?.some(goal => !goal.met) ? ' Was du zuletzt nicht erreicht hast, steht oben bei den Vorschlägen.' : ''}
          </p>
        </header>

        {/* What the player plays for comes first, then the other ways to say it (review of December 29, 2026, finding 11). */}
        <section className="space-y-3 rounded-2xl border border-primary/40 bg-card p-4 sm:p-5" aria-label="Deine Ziele">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold"><Target className="h-5 w-5 text-primary" aria-hidden="true" />Dafür spielst du</h2>
          {goals.length === 0 && <p className="text-sm text-muted-foreground">Noch nichts. Schreib ein eigenes Ziel oder nimm einen Vorschlag.</p>}
          {goals.length > 0 && <ol className="divide-y divide-border">
            {goals.map((goal, index) => (
              <li key={`${goal.text}-${index}`} className="py-2 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="pt-1.5 text-[15px] font-semibold leading-snug">{goal.text}</p>
                  <Button size="icon" variant="ghost" className="-mr-2 shrink-0 text-muted-foreground" aria-label={`Ziel entfernen: ${goal.text}`} onClick={() => removeGoal(index)}><X className="h-4 w-4" aria-hidden="true" /></Button>
                </div>
                <details className="group">
                  <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1.5 rounded text-sm text-muted-foreground focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0">Erreicht, wenn: {yardstick(goal)}</span>
                    <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-label="Messlatte anpassen" />
                  </summary>
                  <GoalEditor world={world} byRef={byRef} draft={goal} onChange={draft => updateGoal(index, draft)} />
                </details>
              </li>
            ))}
          </ol>}
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-5" aria-label="Ziel formulieren">
          <label htmlFor="goal-text" className="block font-display text-lg font-semibold">Eigenes Ziel</label>
          <textarea
            id="goal-text"
            className="block min-h-[68px] w-full rounded-xl border border-border bg-secondary/20 p-3 text-sm outline-none focus:ring-1 focus:ring-primary"
            rows={2}
            placeholder="In deinen Worten, z. B. „Kinderarmut halbieren, ohne neue Schulden“"
            value={text}
            onChange={event => setText(event.target.value)}
          />
          {/* While the model reads, the button gives way to what it does: a grey button with a spinner read as a dead one
              (persona quick check, December 23, 2026: „statt ewig auf einen toten Button zu starren“). */}
          {status.kind === 'loading'
            ? <ReadingProgress steps={GOAL_STEPS} label="Dein Ziel wird übersetzt" pace={6_000} />
            // The button comes with the first words: before, there is nothing to press.
            : text.trim().length >= 3 && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">Du siehst vorher, woran es gemessen wird.</span>
                <Button onClick={submit}>
                  <Sparkles className="mr-2 h-4 w-4" aria-hidden="true" />
                  Ziel messbar machen
                </Button>
              </div>
            )}

          {status.kind === 'proposal' && (
            <div className="space-y-3 rounded-xl border border-primary/40 bg-primary/5 p-4" role="region" aria-label="Übersetzung der KI">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">So würde das Ziel gemessen</p>
              <GoalEditor world={world} byRef={byRef} draft={status.draft} onChange={draft => setStatus({ ...status, draft })} />
              {status.note && <p className="text-xs text-muted-foreground">{status.note}</p>}
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setStatus({ kind: 'idle' })}>Verwerfen</Button>
                <Button onClick={() => adoptProposal(status.draft)} disabled={validateGoal(world, status.draft).length > 0}>Ziel übernehmen</Button>
              </div>
            </div>
          )}
          {status.kind === 'rejected' && (
            <p className="rounded-xl border border-warning/50 bg-warning/5 p-4 text-sm" role="status">{status.note}</p>
          )}
          {status.kind === 'unavailable' && (
            <p className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground" role="status">
              {status.message ?? 'Die KI-Übersetzung ist hier nicht verfügbar (kein Modellzugang eingerichtet).'} Wähl Ziele aus den Vorschlägen und pass die Werte an.
            </p>
          )}
          {status.kind === 'failed' && (
            <p className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm" role="status">
              Die Übersetzung ist fehlgeschlagen{status.message ? `: ${status.message}` : '.'} Versuch es noch einmal oder wähl einen Vorschlag.
            </p>
          )}
        </section>

        {openSuggestions.length > 0 && (
          <section className="space-y-2" aria-label="Vorschläge">
            <h2 className="font-display text-lg font-semibold">Oder dafür</h2>
            <div className="grid gap-2 md:grid-cols-2">
              {openSuggestions.map(suggestion => (
                <button
                  key={suggestion.text}
                  type="button"
                  aria-label={`Vorschlag übernehmen: ${suggestion.text}`}
                  onClick={() => adopt(suggestion)}
                  className="flex min-h-11 items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2 text-left text-sm font-medium transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <Plus className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />{suggestion.text}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* The way on stays in reach while the player scrolls through the suggestions (persona run 12: the start lay below the screen). */}
        <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t border-border bg-background/95 px-4 py-3 backdrop-blur">
          {/* What the start commits to, in view without scrolling to „Deine Ziele“ (a taken suggestion is no surprise). */}
          {goals.length === 0
            ? <span className="text-sm text-muted-foreground">Übernimm ein Ziel, dann geht es los.</span>
            : <span className="min-w-0 basis-full truncate text-sm text-muted-foreground sm:flex-1 sm:basis-auto">{goals.length === 1 ? `Dein Ziel: ${goals[0].text}` : `${goals.length} Ziele`}</span>}
          <Button size="lg" disabled={goals.length === 0 || invalid} onClick={() => onConfirm(goals)}>{governs ? 'Regierungsarbeit beginnen' : 'Oppositionsarbeit beginnen'}</Button>
        </div>
      </div>
    </CoalitionFrame>
  );
}

/** The conditions of a goal with adjustable target values. */
function GoalEditor({ world, byRef, draft, onChange }: {
  world: World;
  byRef: Map<string, GoalMeasureOption>;
  draft: GoalDraft;
  onChange: (draft: GoalDraft) => void;
}) {
  const setTarget = (index: number, target: number) => onChange({
    ...draft, conditions: draft.conditions.map((condition, i) => i === index ? { ...condition, target } : condition),
  });
  return (
    <div className="mt-2 space-y-2">
      <p className="text-sm text-muted-foreground">{draft.summary}</p>
      <ul className="space-y-2">
        {draft.conditions.map((condition, index) => {
          const option = byRef.get(measureRef(condition.measure));
          if (!option) return <li key={index} className="text-xs text-destructive">Unbekannte Messgröße</li>;
          if (isYesNo(option.unit)) return <li key={index} className="text-sm">{describeCondition(world, condition)}</li>;
          // A problem's pressure and a course have no unit of their own: the player sets them on the 0–100 scale of the
          // Lagebild and reads the word beside the number (owner's ballot, December 3: model values in words).
          const issue = option.ref.startsWith('problem.') ? world.issues[option.ref.slice('problem.'.length)] : option.ref.startsWith('policy.') ? world.issues[option.ref.slice('policy.'.length)] : undefined;
          const problem = option.ref.startsWith('problem.');
          const scale = issue ? 100 : 1;
          const label = issue ? (problem ? `Druck bei ${issue.problemLabel}` : `Kurs bei ${issue.label}`) : option.label;
          const hundred = !!issue || option.unit === 'Index 0–100';
          const step = issue ? 1 : option.max - option.min <= 1 ? 0.01 : option.max - option.min <= 100 ? 0.5 : 1;
          const word = (value: number) => withoutNumbers(measureWords(world, option, value));
          return (
            <li key={index} className="flex flex-wrap items-center gap-2 text-sm">
              <span>{label}:</span>
              <span className="text-muted-foreground">{condition.op === '>=' ? 'mindestens' : 'höchstens'}</span>
              <input
                type="number"
                aria-label={`Zielwert: ${label}`}
                className="w-24 rounded border border-border bg-background px-2 py-1 text-sm"
                min={option.min * scale} max={option.max * scale} step={step}
                value={Math.round(condition.target * scale * 100) / 100}
                onChange={event => setTarget(index, Number(event.target.value) / scale)}
              />
              <span className="text-muted-foreground">{hundred ? 'von 100' : option.unit}</span>
              <span className="text-xs text-muted-foreground">
                {issue ? `(${word(condition.target)}; heute ${Math.round(option.current * scale)}, ${word(option.current)})` : `(heute ${formatMeasureValue(option, option.current)})`}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
