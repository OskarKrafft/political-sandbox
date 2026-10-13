"use client";

import type { World } from '@/lib/types/world';
import { issuePressure } from '@/lib/game-engine/Campaign';
import { cn } from '@/lib/utils';
import { redLineStatus, situationReport } from '@/lib/game-engine/situation-report';
import { formatFactors } from '@/lib/game-engine/world/situation';
import { useDetailLevel } from '@/lib/store/uiPreferences';

const pct = (value: number) => `${Math.round(value * 100)}`;

/**
 * The state of the world as the player's advisers see it: pressing issues,
 * the coalition partner's mood and red lines, the party wings, how the
 * situation shapes behaviour right now, and the contested assumptions the
 * model runs on (vision pillars 4 and 8).
 */
export function WorldPanel({ world, onAssumption }: { world: World; onAssumption?: (id: string, option: string) => void }) {
  const v = world.variables;
  const issues = Object.values(world.issues)
    .map(issue => ({ issue, pressure: issuePressure(world, issue.id), problem: v[`problem.${issue.id}`], salience: v[`salience.${issue.id}`] }))
    .sort((a, b) => b.pressure - a.pressure);
  const partner = world.meta.partner ? world.actors[world.meta.partner] : null;
  const wings = Object.values(world.actors).filter(actor => actor.kind === 'wing' && actor.party === world.meta.player);
  const level = useDetailLevel();
  const situation = level === 'simple' ? [] : situationReport(world);

  return (
    <section className="glass-card rounded-xl p-5 space-y-5" aria-label="Lagebild">
      <h2 className="font-display text-lg font-semibold">Lagebild</h2>

      <div>
        <h3 className="text-sm font-semibold mb-2">Drängendste Themen</h3>
        <ul className="space-y-2">{issues.slice(0, 5).map(({ issue, problem, salience }) => (
          <li key={issue.id} className="text-sm">
            <div className="flex justify-between gap-2"><span>{issue.label}</span><span className="text-xs text-muted-foreground">Problemdruck {pct(problem)} · Wichtigkeit {pct(salience)} %</span></div>
            <div className="h-1.5 rounded-full bg-muted mt-1 overflow-hidden"><div className={cn('h-full', problem > 0.7 ? 'bg-destructive' : problem > 0.5 ? 'bg-warning' : 'bg-success')} style={{ width: `${problem * 100}%` }} /></div>
            <p className="text-xs text-muted-foreground mt-0.5">{issue.problemLabel}</p>
          </li>
        ))}</ul>
      </div>

      {partner && <div>
        <h3 className="text-sm font-semibold mb-2">{partner.displayName}</h3>
        <p className="text-sm">Zufriedenheit {Math.round(v[`satisfaction.${partner.id}`])} · Vertrauen {Math.round(v[`trust.${partner.id}`])} · verlässt die Koalition unter Stabilität {partner.traits.exitThreshold}</p>
        <ul className="mt-2 space-y-1 text-xs">{redLineStatus(world, partner.id).map(line => (
          <li key={line.label} className={line.crossed ? 'text-destructive' : 'text-muted-foreground'} title={formatFactors(line.firmness.factors)}>
            {line.crossed ? 'Überschritten: ' : 'Rote Linie: '}{line.label} · Festigkeit {line.firmness.value.toLocaleString('de-DE', { maximumFractionDigits: 2 })}
          </li>
        ))}</ul>
      </div>}

      <div>
        <h3 className="text-sm font-semibold mb-2">Parteiflügel</h3>
        <ul className="grid grid-cols-3 gap-2 text-xs">{wings.map(wing => (
          <li key={wing.id} className="rounded-lg bg-muted/50 p-2"><p className="text-muted-foreground">{wing.displayName}</p><p className="font-display text-lg">{Math.round(v[`wing.${wing.id}`])}</p></li>
        ))}</ul>
      </div>

      {situation.length > 0 && <details>
        <summary className="cursor-pointer text-sm font-semibold">Verhalten nach Lage</summary>
        <p className="text-xs text-muted-foreground mt-2">Akteure handeln nach Grundhaltung × Lage. So verändert die aktuelle Lage ihr Verhalten – Grundhaltung → heute, mit den Faktoren dazwischen.</p>
        <div className="mt-3 space-y-4">{situation.map(section => (
          <section key={section.id} aria-label={section.title}>
            <h4 className="text-sm font-medium">{section.title}</h4>
            <p className="text-xs text-muted-foreground">{section.explanation}</p>
            <ul className="mt-1.5 space-y-1 text-xs">{section.rows.map(row => (
              <li key={row.subject} className="rounded-md bg-muted/40 px-2 py-1">
                <div className="flex flex-wrap justify-between gap-x-2"><span>{row.subject}</span><span className="tabular-nums">{row.base === row.now ? row.now : <>{row.base} → <strong>{row.now}</strong></>}</span></div>
                {row.factors.length > 0 && <p className="text-muted-foreground">{formatFactors(row.factors)}</p>}
              </li>
            ))}</ul>
          </section>
        ))}</div>
      </details>}

      {level !== 'simple' && <details>
        <summary className="cursor-pointer text-sm font-semibold">Annahmen des Weltmodells</summary>
        <p className="text-xs text-muted-foreground mt-2">Wo die Forschung uneins ist, entscheiden Sie, mit welcher Annahme die Welt rechnet. Die Erklärungen und Prognosen folgen Ihrer Wahl.</p>
        <ul className="mt-3 space-y-3">{Object.values(world.assumptions).map(assumption => {
          const current = assumption.options.find(option => option.id === assumption.current);
          return <li key={assumption.id} className="text-sm">
            <label className="block font-medium" htmlFor={`assumption-${assumption.id}`}>{assumption.question}</label>
            <select
              id={`assumption-${assumption.id}`}
              className="mt-1 w-full rounded-md border border-border bg-card px-2 py-1 text-sm"
              value={assumption.current}
              onChange={event => onAssumption?.(assumption.id, event.target.value)}
              disabled={!onAssumption}
            >
              {assumption.options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
            {current && <p className="text-xs text-muted-foreground mt-1">{current.rationale}{current.sources.length ? ` (${current.sources.join('; ')})` : ''}</p>}
          </li>;
        })}</ul>
      </details>}
      {level === 'simple' && <p className="text-xs text-muted-foreground">Warum Akteure gerade so handeln und mit welchen Annahmen das Modell rechnet, zeigt die Detailstufe „Fortgeschritten“.</p>}
    </section>
  );
}
