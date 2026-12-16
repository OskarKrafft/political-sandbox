"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import type { World } from '@/lib/types/world';
import { latestExplanation } from '@/lib/game-engine/world/explain';
import { monthLabel } from '@/lib/game-engine/world/fiscal';
import { assumptionAlternatives, assumptionImpact, canReplay, type AssumptionImpact } from '@/lib/game-engine/world/counterfactual';
import { SCENARIOS } from '@/lib/game-data/scenarios';
import { Button } from '@/components/ui/button';
import { InsightCard } from '@/components/cockpit/Insights';
import type { Insight, InsightAction } from '@/lib/game-engine/insights';
import { cn } from '@/lib/utils';

const format = (value: number, digits = 1) => `${value > 0 ? '+' : value < 0 ? '−' : '±'}${Math.abs(value).toLocaleString('de-DE', { maximumFractionDigits: digits, minimumFractionDigits: digits })}`;
const plain = (value: number) => value.toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 });

interface ImpactRun {
  /** The world the run belongs to (round and number of inputs). */
  key: string;
  results: AssumptionImpact[];
  done: number;
  total: number;
}

/**
 * "Warum?" — the causal trace behind the last change of each headline
 * metric (vision pillar 8), the assumptions each driver rests on, and on
 * request a replay of the whole game under every alternative assumption
 * (vision L8): which assumption made the difference? Then the player's next
 * question (October 28: actionable analysis): what moves this number now —
 * the findings that concern it and the card the forecast rates best.
 */
export function WhyPanel({ world, findings = [], lever, onAction }: {
  world: World;
  findings?: Insight[];
  /** What moves a number now (lib/game-engine/insights.ts leverFor); forecasts, so asked per selected number only. */
  lever?: (metric: string) => Insight | null;
  onAction?: (action: InsightAction) => void;
}) {
  const level = useDetailLevel();
  const player = world.meta.player;
  const metrics = [
    { id: 'gov.approval', label: 'Zustimmung' },
    { id: `poll.${player}`, label: `${player}-Umfrage` },
    { id: `members.${player}`, label: 'Parteibasis' },
    ...(world.meta.partner ? [{ id: 'coalition.stability', label: 'Stabilität' }] : []),
  ];
  const [selected, setSelected] = useState(metrics[1].id);
  const explanation = latestExplanation(world, selected);
  const moves = useMemo(() => {
    const concerning = findings.filter(finding => finding.metric === selected);
    const offered = new Set(concerning.flatMap(finding => finding.actions.filter(action => action.kind === 'card').map(action => action.label)));
    const own = lever?.(selected);
    // The lever adds what the findings do not already offer.
    const fresh = own && !(own.actions[0] && offered.has(own.actions[0].label)) ? [own] : [];
    return [...concerning, ...fresh];
  }, [findings, lever, selected]);
  const maximum = Math.max(0.01, ...(explanation?.drivers.map(driver => Math.abs(driver.value)) ?? [0]));

  const worldKey = `${world.meta.round}:${world.log.length}`;
  const [run, setRun] = useState<ImpactRun | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const scenario = SCENARIOS[world.meta.scenarioId];
  const replayable = canReplay(world, scenario);
  const current = run?.key === worldKey ? run : null;

  const startRun = () => {
    if (!replayable) return;
    if (timer.current) clearTimeout(timer.current);
    const alternatives = assumptionAlternatives(world);
    const metricIds = metrics.map(metric => metric.id);
    const results: AssumptionImpact[] = [];
    let index = 0;
    setRun({ key: worldKey, results: [], done: 0, total: alternatives.length });
    // One replay per tick keeps the interface responsive.
    const tick = () => {
      const impact = assumptionImpact(world, scenario, alternatives[index], metricIds);
      if (impact) results.push(impact);
      index++;
      setRun({ key: worldKey, results: [...results], done: index, total: alternatives.length });
      if (index < alternatives.length) timer.current = setTimeout(tick, 0);
    };
    timer.current = setTimeout(tick, 0);
  };

  const ranked = current
    ? [...current.results].filter(result => Number.isFinite(result.deltas[selected])).sort((a, b) => Math.abs(b.deltas[selected]) - Math.abs(a.deltas[selected]))
    : [];

  return (
    <section className="rounded-2xl border border-border bg-card p-5" aria-label="Warum hat sich das verändert?">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold">Warum hat sich das verändert?</h2>
        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Kennzahl">
          {metrics.map(metric => (
            <button
              key={metric.id}
              role="tab"
              aria-selected={selected === metric.id}
              onClick={() => setSelected(metric.id)}
              className={cn('rounded-full px-3 py-1 text-xs border', selected === metric.id ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:border-primary')}
            >
              {metric.label}
            </button>
          ))}
        </div>
      </div>
      {!explanation
        ? <p className="text-sm text-muted-foreground mt-3">Nach dem ersten Monat steht hier, warum sich jede Zahl bewegt hat.</p>
        : <div className="mt-4 space-y-3">
          <p className="text-sm">
            {/* The month that just ended (the trace carries the round its step reached), not "Runde 9" (screen audit 2). */}
            Im {monthLabel(world, explanation.round - 1)}: {explanation.before.toLocaleString('de-DE', { maximumFractionDigits: 1 })} → <strong>{explanation.after.toLocaleString('de-DE', { maximumFractionDigits: 1 })}</strong> ({format(explanation.after - explanation.before)})
            <span className="text-muted-foreground"> · Zielwert bei gleichbleibender Lage: {explanation.target.toLocaleString('de-DE', { maximumFractionDigits: 1 })}</span>
          </p>
          {explanation.drivers.length === 0
            ? <p className="text-sm text-muted-foreground">Keine nennenswerten Veränderungen.</p>
            : <ul className="space-y-2">{(level === 'simple' ? explanation.drivers.slice(0, 3) : explanation.drivers).map(driver => (
              <li key={driver.id} className="text-sm">
                <div className="grid grid-cols-[1fr_120px_56px] items-center gap-3">
                  <span className="truncate" title={driver.label}>{driver.label}</span>
                  <span className="h-2 rounded-full bg-muted relative overflow-hidden" aria-hidden="true">
                    <span className={cn('absolute top-0 h-full', driver.value >= 0 ? 'left-1/2 bg-success' : 'right-1/2 bg-destructive')} style={{ width: `${Math.abs(driver.value) / maximum * 50}%` }} />
                  </span>
                  <span className={cn('text-right tabular-nums', driver.value >= 0 ? 'text-success' : 'text-destructive')}>{format(driver.value, 2)}</span>
                </div>
                {level !== 'simple' && driver.assumptions.length > 0 && (
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Beruht auf der Annahme: {driver.assumptions.map(assumption => `${assumption.question} → „${assumption.optionLabel}“`).join('; ')}
                  </p>
                )}
              </li>
            ))}</ul>}
          <p className="text-xs text-muted-foreground">Meinungen passen sich nur schrittweise an; „Nachwirkung“ zeigt, was aus früheren Monaten noch nachzieht. Die Beiträge sind eine lineare Zerlegung des Modells.</p>
        </div>}

      {onAction && moves.length > 0 && (
        <div className="mt-5 border-t border-border pt-4" role="region" aria-label="Was diese Zahl jetzt bewegt">
          <h3 className="font-display font-semibold">Was diese Zahl jetzt bewegt</h3>
          <ul className={cn('mt-3 grid gap-3', moves.length > 1 && 'lg:grid-cols-2')}>
            {moves.map((move, index) => <InsightCard key={move.id} insight={move} onAction={onAction} index={index} here="why" />)}
          </ul>
        </div>
      )}

      {level !== 'simple' && <div className="mt-5 border-t border-border pt-4" role="region" aria-label="Welche Annahme macht den Unterschied?">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display font-semibold">Welche Annahme macht den Unterschied?</h3>
          <Button size="sm" variant="secondary" className="h-auto min-h-9 whitespace-normal py-1.5 text-left" onClick={startRun} disabled={!replayable || (!!current && current.done < current.total)}>
            {current && current.done < current.total ? `Spiele nach … ${current.done}/${current.total}` : current ? 'Erneut prüfen' : 'Ganze Legislatur unter anderen Annahmen nachspielen'}
          </Button>
        </div>
        {!replayable && <p className="mt-2 text-xs text-muted-foreground">Für Spielstände aus älteren Versionen nicht verfügbar.</p>}
        {replayable && !current && (
          <p className="mt-2 text-xs text-muted-foreground">
            Das Spiel wird mit denselben Entscheidungen und demselben Zufall nachgespielt, jeweils mit einer umstrittenen Annahme anders gesetzt. So siehst du, wie viel deines Ergebnisses an deiner Politik liegt und wie viel an Annahmen über die Welt.
          </p>
        )}
        {current && ranked.length > 0 && (
          <ol className="mt-3 space-y-1.5 text-sm">
            {ranked.slice(0, 6).map((result, index) => (
              <li key={`${result.assumption}:${result.option}`} className={cn('flex flex-wrap justify-between gap-2', index === 0 && 'font-medium')}>
                <span>{result.question} → „{result.optionLabel}“</span>
                <span className="tabular-nums text-muted-foreground">
                  heute {plain(result.values[selected])} statt {plain(world.variables[selected])}{' '}
                  <span className={cn(result.deltas[selected] >= 0 ? 'text-success' : 'text-destructive')}>({format(result.deltas[selected])})</span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>}
    </section>
  );
}
