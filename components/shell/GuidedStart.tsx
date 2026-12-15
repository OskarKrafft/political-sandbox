"use client";

/**
 * The guided start (concept art round 5, docs/concept-art/1b-einstieg.jpg): one tab after the other, the rest opens
 * when the player needs it. Four steps: read the situation, look at the plans, meet the team, end the first month.
 * Kalender, Analyse and Presse stay dimmed with a lock until the first month ends (they can still be opened). Per
 * browser, like the tour; shown only in a game's first months, so a returning player is never held back.
 */

import { Check, ListChecks, Activity, Users, ArrowRight } from 'lucide-react';
import type { GameState } from '@/lib/types/game-state';
import { useUiPreferences } from '@/lib/store/uiPreferences';
import type { ShellTab, TabState } from './AppShell';
import { cn } from '@/lib/utils';

export const INTRO_STEPS: { id: string; title: string; hint: string; tab: ShellTab; label: string; Icon: typeof Activity }[] = [
  { id: 'lage', title: 'Lage lesen', hint: 'Was passiert ist und was dich braucht', tab: 'lage', label: 'Lage', Icon: Activity },
  { id: 'vorhaben', title: 'Deine Vorhaben ansehen', hint: 'Was du durchsetzen willst, und deine Ziele bis zur Wahl', tab: 'vorhaben', label: 'Vorhaben', Icon: ListChecks },
  { id: 'team', title: 'Dein Team kennenlernen', hint: 'Wer mit am Tisch sitzt, und wer die Partei zusammenhält', tab: 'team', label: 'Team', Icon: Users },
  { id: 'month', title: 'Ersten Monat beenden', hint: 'Die Welt rechnet weiter, die anderen antworten', tab: 'lage', label: 'Lage', Icon: Activity },
];
const LOCKED: ShellTab[] = ['kalender', 'analyse', 'presse'];
/** The guided start belongs to a game's first months. */
const INTRO_MONTHS = 3;

export function useGuidedStart(state: GameState) {
  const stored = useUiPreferences(preferences => preferences.introSteps);
  const game = useUiPreferences(preferences => preferences.introGame);
  // Steps of another game do not count here.
  const steps = game === (state.gameId ?? null) ? stored : [];
  const done = useUiPreferences(preferences => preferences.introDone);
  const startRound = state.world?.meta.elections?.at(-1)?.round ?? 1;
  const active = !done && !!state.world && state.round.number - startRound < INTRO_MONTHS && !steps.includes('month');
  // Reading the situation counts as soon as the player moves on to any step after it.
  const taken = (id: string) => steps.includes(id) || (id === 'lage' && steps.length > 0);
  const next = INTRO_STEPS.find(step => !taken(step.id)) ?? null;
  const tabs: Partial<Record<ShellTab, TabState>> = {};
  if (active) {
    for (const tab of LOCKED) if (!steps.includes(tab)) tabs[tab] = { locked: true };
    if (next && next.id !== 'lage' && next.id !== 'month') tabs[next.tab] = { ...tabs[next.tab], next: true };
  }
  return { active, next, taken, tabs };
}

export function GuidedStart({ state, onOpen }: { state: GameState; onOpen: (tab: ShellTab) => void }) {
  const { active, next, taken } = useGuidedStart(state);
  const setIntroDone = useUiPreferences(preferences => preferences.setIntroDone);
  if (!active) return null;
  const count = INTRO_STEPS.filter(step => taken(step.id)).length;
  return (
    <section aria-labelledby="guided-start-title" className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id="guided-start-title" className="eyebrow !text-primary">Dein Einstieg</h2>
        <span className="text-xs text-muted-foreground">Ein Reiter nach dem anderen. Der Rest öffnet sich, wenn du ihn brauchst.</span>
        <span className="ml-auto text-xs tabular-nums text-muted-foreground">{Math.min(count + 1, INTRO_STEPS.length)} von {INTRO_STEPS.length}</span>
      </div>
      <ol className="space-y-1">
        {INTRO_STEPS.map((step, index) => {
          const isDone = taken(step.id);
          const isNext = next?.id === step.id;
          return (
            <li key={step.id}>
              <button type="button" onClick={() => onOpen(step.tab)}
                className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-foreground/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isNext && 'border border-primary/40 bg-primary/[0.06]')}>
                <span aria-hidden="true" className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[11px] font-bold',
                  isDone ? 'border-primary/50 text-primary' : isNext ? 'border-primary bg-primary text-primary-foreground' : 'border-input text-muted-foreground')}>
                  {isDone ? <Check className="h-3.5 w-3.5" /> : index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn('block text-sm font-semibold', isDone && 'text-muted-foreground line-through decoration-muted-foreground/50')}>{step.title}</span>
                  <span className="block text-xs text-muted-foreground">{step.hint}</span>
                </span>
                <span className={cn('flex shrink-0 items-center gap-1.5 text-xs', isNext ? 'font-semibold text-primary' : 'text-muted-foreground')}>
                  <step.Icon className="h-3.5 w-3.5" aria-hidden="true" />{step.label}{isNext && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
        <span>Schon erfahren? <button type="button" onClick={() => setIntroDone(true)} className="font-semibold text-primary hover:underline">Alle Reiter sofort öffnen</button></span>
        <span>Die Anleitung findest du jederzeit unter Einstellungen.</span>
      </div>
    </section>
  );
}
