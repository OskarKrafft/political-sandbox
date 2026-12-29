"use client";

import { useEffect, useRef, type ReactNode } from 'react';
import { ChevronDown, RotateCcw } from 'lucide-react';
import { Logo } from '@/components/common/Mark';
import { ThemeSwitch } from '@/components/ThemeSwitch';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ScenePhoto } from '@/components/common/ScenePhoto';
import type { SceneKey } from '@/lib/game-data/scenes';

export type FormationStep = 'Wahlabend' | 'Einladung' | 'Mandat' | 'Verhandlung' | 'Vertrag' | 'Team' | 'Ziele';
/**
 * The way from election night to the government, in words (design: steps you can read, not dots). Since December 16
 * the invitation sits on the mandate's screen and the team is sworn in from the contract, so five steps remain.
 */
export const FORMATION_STEPS: readonly FormationStep[] = ['Wahlabend', 'Mandat', 'Verhandlung', 'Vertrag', 'Ziele'];
/** A later term: who governs is chosen first („Einladung“: which coalition talks). */
export const NEW_TERM_STEPS: readonly FormationStep[] = ['Wahlabend', 'Einladung', 'Mandat', 'Verhandlung', 'Vertrag', 'Ziele'];

/**
 * The frame of the coalition phase, on the redesign's tokens like election
 * night, the idea mode and the cockpit: the mark, where the player is on the
 * way to a government, the theme and a restart.
 */
export function CoalitionFrame({ step, onReset, children, title = 'Regierungsbildung 2025', stepsShown = FORMATION_STEPS, backdrop = 'koalitionsverhandlung' }: { step: FormationStep; onReset?: () => void; children: ReactNode; title?: string; stepsShown?: readonly FormationStep[]; backdrop?: SceneKey }) {
  const current = stepsShown.indexOf(step);
  const steps = useRef<HTMLOListElement>(null);
  // On a phone the steps scroll sideways; keep the current one in view (without moving the page).
  useEffect(() => {
    const list = steps.current;
    const active = list?.querySelector<HTMLElement>('[aria-current="step"]');
    if (list && active && list.scrollWidth > list.clientWidth) list.scrollLeft = active.offsetLeft - list.offsetLeft - (list.clientWidth - active.offsetWidth) / 2;
  }, [current]);
  return (
    <div className="relative isolate flex min-h-screen flex-col bg-background text-foreground">
      {/* The talks' room behind the page head (scene photo, dimmed, fading into the page). */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[460px] overflow-hidden">
        <ScenePhoto scene={backdrop} tone="backdrop" priority className="opacity-45" />
        <div className="absolute inset-0 bg-gradient-to-b from-background/30 via-background/70 to-background" />
      </div>
      <header className="border-b border-border bg-card/90 backdrop-blur-lg">
        <div className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="hidden rounded-md border border-border bg-muted px-2.5 py-1 text-xs text-muted-foreground sm:inline">{title}</span>
          </div>
          <ol ref={steps} aria-label="Regierungsbildung" className="order-3 flex w-full items-center gap-x-4 gap-y-1 overflow-x-auto text-sm lg:order-2 lg:w-auto">
            {stepsShown.map((label, index) => (
              <li key={label} aria-current={index === current ? 'step' : undefined}
                className={cn('flex shrink-0 items-center gap-2', index === current ? 'font-semibold text-foreground' : index < current ? 'text-foreground' : 'text-muted-foreground')}>
                <span className={cn('h-2 w-2 rounded-full', index <= current ? 'bg-primary' : 'bg-border')} aria-hidden="true" />{label}
              </li>
            ))}
          </ol>
          <div className="order-2 flex items-center gap-2 lg:order-3">
            <ThemeSwitch />
            {onReset && (
              <Button variant="ghost" size="sm" aria-label="Neustart" title="Neustart" className="gap-1.5 px-2 text-muted-foreground hover:text-foreground sm:px-3" onClick={onReset}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Neustart</span>
              </Button>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:py-10">{children}</main>
    </div>
  );
}

/** A scene's head: where and when, the headline, and one paragraph of what is at stake. */
export function SceneHead({ kicker, title, lead, className, children }: { kicker: string; title: string; lead?: ReactNode; className?: string; children?: ReactNode }) {
  return (
    <div className={cn('space-y-2', className)}>
      <p className="text-sm font-medium text-muted-foreground">{kicker}</p>
      <h1 className="font-display text-[clamp(2rem,4.5vw,3.2rem)] font-bold leading-[1.05]">{title}</h1>
      {lead && <p className="max-w-3xl text-base text-muted-foreground sm:text-lg">{lead}</p>}
      {children}
    </div>
  );
}

/** One line with its most important point; the rest opens on a tap (the way in stays short, nothing is taken out). */
export function Fold({ title, point, children, label }: { title: string; point?: ReactNode; children: ReactNode; label?: string }) {
  return (
    <details className="group rounded-2xl border border-border bg-card" aria-label={label}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-3 text-sm focus-visible:outline-2 focus-visible:outline-primary sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span>{point && <span className="block text-muted-foreground">{point}</span>}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="px-4 pb-4 pt-1 sm:px-5 sm:pb-5">{children}</div>
    </details>
  );
}

/** A panel with a small caps title, as in the cockpit. */
export function Panel({ title, children, className, label }: { title?: string; children: ReactNode; className?: string; label?: string }) {
  return (
    <section aria-label={label ?? title} className={cn('rounded-2xl border border-border bg-card p-5', className)}>
      {title && <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h2>}
      {children}
    </section>
  );
}
