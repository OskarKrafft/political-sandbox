"use client";

import { useState } from 'react';
import type { World } from '@/lib/types/world';
import { latestExplanation } from '@/lib/game-engine/world/explain';
import { cn } from '@/lib/utils';

const format = (value: number, digits = 1) => `${value > 0 ? '+' : value < 0 ? '−' : '±'}${Math.abs(value).toLocaleString('de-DE', { maximumFractionDigits: digits, minimumFractionDigits: digits })}`;

/**
 * "Warum?" — the causal trace behind the last change of each headline
 * metric (vision pillar 8). Contributions are linearised estimates of the
 * model's own terms, so they add up to the change up to small interactions.
 */
export function WhyPanel({ world }: { world: World }) {
  const player = world.meta.player;
  const metrics = [
    { id: 'gov.approval', label: 'Zustimmung' },
    { id: `poll.${player}`, label: `${player}-Umfrage` },
    { id: `members.${player}`, label: 'Mitglieder' },
    ...(world.meta.partner ? [{ id: 'coalition.stability', label: 'Stabilität' }] : []),
  ];
  const [selected, setSelected] = useState(metrics[1].id);
  const explanation = latestExplanation(world, selected);
  const maximum = Math.max(0.01, ...(explanation?.drivers.map(driver => Math.abs(driver.value)) ?? [0]));

  return (
    <section className="glass-card rounded-xl p-5" aria-label="Warum hat sich das verändert?">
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
        ? <p className="text-sm text-muted-foreground mt-3">Die erste Erklärung erscheint nach dem nächsten Monat.</p>
        : <div className="mt-4 space-y-3">
          <p className="text-sm">
            Runde {explanation.round}: {explanation.before.toLocaleString('de-DE', { maximumFractionDigits: 1 })} → <strong>{explanation.after.toLocaleString('de-DE', { maximumFractionDigits: 1 })}</strong> ({format(explanation.after - explanation.before)})
            <span className="text-muted-foreground"> · Zielwert bei gleichbleibender Lage: {explanation.target.toLocaleString('de-DE', { maximumFractionDigits: 1 })}</span>
          </p>
          {explanation.drivers.length === 0
            ? <p className="text-sm text-muted-foreground">Keine nennenswerten Veränderungen.</p>
            : <ul className="space-y-2">{explanation.drivers.map(driver => (
              <li key={driver.id} className="grid grid-cols-[1fr_120px_56px] items-center gap-3 text-sm">
                <span className="truncate" title={driver.label}>{driver.label}</span>
                <span className="h-2 rounded-full bg-muted relative overflow-hidden" aria-hidden="true">
                  <span className={cn('absolute top-0 h-full', driver.value >= 0 ? 'left-1/2 bg-success' : 'right-1/2 bg-destructive')} style={{ width: `${Math.abs(driver.value) / maximum * 50}%` }} />
                </span>
                <span className={cn('text-right tabular-nums', driver.value >= 0 ? 'text-success' : 'text-destructive')}>{format(driver.value, 2)}</span>
              </li>
            ))}</ul>}
          <p className="text-xs text-muted-foreground">Meinungen passen sich nur schrittweise an; „Nachwirkung“ zeigt, was aus früheren Monaten noch nachzieht. Die Beiträge sind eine lineare Zerlegung des Modells.</p>
        </div>}
    </section>
  );
}
