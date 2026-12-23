"use client";

import type { World } from '@/lib/types/world';
import { lawEffectLines, lawTiming, weightiestLines, type LawEffectLine, type LawEffects } from '@/lib/game-engine/law-effects';
import { monthLabel } from '@/lib/game-engine/world/fiscal';
import { cn } from '@/lib/utils';

/**
 * What an enacted law does and from when (persona quick check, December 23, 2026: after „Beschlossen“ Jonas wanted to
 * see what his decision changes over the months, not only polls and moods; vision 11.5, scenario 2). The track runs
 * from the month it was decided to the next election: a wedge while the rules phase in, a band once they work in
 * full, the part behind today lit. Below, what it does at full effect: money in euros, the problems in words.
 */
export function LawEffectsPanel({ world, effects, electionRound, compact = false, className }: {
  world: World;
  effects: LawEffects;
  electionRound: number;
  /** Lage: the eyebrow and title, the track and the three weightiest lines. */
  compact?: boolean;
  className?: string;
}) {
  const timing = lawTiming(world, effects, electionRound);
  const lines = lawEffectLines(effects);
  const shown = compact ? weightiestLines(lines) : lines;
  return (
    <section aria-label={compact ? `Dein Gesetz wirkt: ${effects.title}` : 'Was dein Gesetz bewirkt'} className={cn('rounded-2xl border border-border bg-card p-4 sm:p-5', className)}>
      {compact
        ? <>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">{effects.progress >= 1 - 1e-9 ? 'Dein Gesetz wirkt jetzt voll' : effects.building && effects.progress < 1e-9 ? 'Dein Gesetz wird umgesetzt' : 'Dein Gesetz wirkt'}</p>
            <p className="mt-1 line-clamp-2 font-serif text-[17px] leading-snug">„{effects.title}“</p>
          </>
        : <h2 className="font-display text-lg font-semibold">Was dein Gesetz bewirkt</h2>}
      <p className="mt-2 text-sm">{timing.text}</p>
      <LawTrack world={world} effects={effects} electionRound={electionRound} />
      {timing.afterElection && <p className="mt-2 text-sm text-warning">Voll wirkt es erst nach der Wahl: Bis dahin sehen die Wähler nur einen Teil.</p>}
      {timing.waiting && <p className="mt-2 text-sm text-warning">{timing.waiting}</p>}
      {shown.length > 0 && (
        <>
          {!compact && <p className="mt-4 text-xs font-semibold text-muted-foreground">Wenn es voll wirkt</p>}
          <EffectLines lines={shown} className={compact ? 'mt-3' : 'mt-1.5'} />
        </>
      )}
      {!compact && <p className="mt-2 text-xs text-muted-foreground">Gerechnet mit den Zahlen von heute, jede Regel voll in Kraft. Was die Welt daraus macht, zeigt jeder Monat.</p>}
    </section>
  );
}

/**
 * Effect lines as label and value, the value in its tone: the same words before a package is decided (the builder, a
 * route after a defeat) and after (the debrief, Lage). `inline` renders spans, for use inside a button. A value that
 * changes while the player builds pops in, so that the lever's effect shows where it lands.
 */
export function EffectLines({ lines, inline = false, className }: { lines: LawEffectLine[]; inline?: boolean; className?: string }) {
  const tone = (line: LawEffectLine) => cn('shrink-0 text-right text-sm font-semibold tabular-nums animate-scale-in', line.tone === 'gain' ? 'text-success' : line.tone === 'loss' ? 'text-destructive' : 'text-foreground');
  if (inline) {
    return (
      <span className={cn('block divide-y divide-border/60', className)}>
        {lines.map(line => (
          // Narrow (a choice's card on a phone): a value that does not fit beside its label goes beneath it, to the right.
          <span key={line.label} className="flex flex-wrap items-baseline justify-between gap-x-3 py-1">
            <span className="text-sm text-muted-foreground">{line.label}</span>
            <span key={line.text} className={cn(tone(line), 'ml-auto')}>{line.text}</span>
          </span>
        ))}
      </span>
    );
  }
  return (
    <dl className={cn('divide-y divide-border/60', className)}>
      {lines.map(line => (
        <div key={line.label} className="flex items-baseline justify-between gap-3 py-1.5">
          <dt className="min-w-0 flex-1 text-sm text-muted-foreground">
            {line.label}
            {/* While the law phases in, how much of this line works already (each rule at its own pace). */}
            {line.share !== undefined && (
              // One length for every line, so the bars compare at a glance (the label's width varies with the value beside it).
              <span className="mt-1.5 block h-1 w-full max-w-36 rounded-full bg-muted" role="img" aria-label={`Wirkt schon zu ${Math.round(line.share * 100)} %`}>
                <span className={cn('block h-1 rounded-full transition-[width] duration-700', line.tone === 'gain' ? 'bg-success' : line.tone === 'loss' ? 'bg-destructive' : 'bg-foreground/60')} style={{ width: `${Math.round(line.share * 100)}%` }} />
              </span>
            )}
          </dt>
          <dd key={line.text} className={tone(line)}>
            {line.text}
            {line.now !== undefined && <span className="mt-0.5 block text-[11px] font-normal text-muted-foreground">jetzt {line.now}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** The law's months: decided (left), the wedge to full effect, the band to the election (right); today lit. */
export function LawTrack({ world, effects, electionRound }: { world: World; effects: LawEffects; electionRound: number }) {
  const start = effects.enactedRound;
  const end = Math.max(electionRound, effects.fullRound + 1, world.meta.round + 1);
  const at = (round: number) => Math.min(100, Math.max(0, ((round - start) / (end - start)) * 100));
  const full = at(effects.fullRound);
  const now = at(world.meta.round);
  const shapes = (
    <>
      {full > 0 && <span className="absolute inset-y-0 left-0 bg-primary" style={{ width: `${full}%`, clipPath: 'polygon(0 100%, 100% 0, 100% 100%)' }} />}
      <span className="absolute inset-y-0 right-0 rounded-r-sm bg-primary" style={{ left: `${full}%` }} />
    </>
  );
  const tick = Math.min(96, Math.max(4, full));
  return (
    <div aria-hidden="true" className="mt-1">
      <div className="relative h-4 text-[11px] text-muted-foreground">
        {full > 0 && full < 100 && <span className="absolute bottom-0.5 -translate-x-1/2" style={{ left: `${tick}%` }}>voll</span>}
      </div>
      <div className="relative h-3">
        <span className="absolute inset-0 opacity-40">{shapes}</span>
        {full > 0 && full < 100 && <span className="absolute -inset-y-1 w-px bg-foreground/50" style={{ left: `${full}%` }} />}
        {now > 0 && (
          <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${now}%` }}>
            <span className="absolute inset-y-0 left-0" style={{ width: `${(100 / now) * 100}%` }}>{shapes}</span>
          </span>
        )}
        <span className="absolute -inset-y-0.5 w-0.5 -translate-x-1/2 rounded-full bg-foreground" style={{ left: `${now}%` }} />
      </div>
      <div className="mt-1 flex justify-between gap-2 text-[11px] text-muted-foreground">
        <span>Beschlossen {monthLabel(world, start)}</span>
        {end === electionRound && <span>Wahl {monthLabel(world, electionRound)}</span>}
      </div>
    </div>
  );
}
