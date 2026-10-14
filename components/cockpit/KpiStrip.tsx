"use client";

import type { Kpi } from '@/lib/game-engine/cockpit';
import { cn } from '@/lib/utils';

const fmt = (value: number, digits: number) => value.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** A trend as a thin line with its last point; only drawn where there is history. */
export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  const width = 52;
  const height = 20;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values.map((value, index) => [(index / Math.max(1, values.length - 1)) * (width - 4) + 2, height - 3 - ((value - min) / span) * (height - 6)]);
  const last = points.at(-1)!;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className={cn('overflow-visible', className)} aria-hidden="true">
      <polyline points={points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" opacity={0.7} />
      <circle cx={last[0]} cy={last[1]} r={2.2} fill="currentColor" />
    </svg>
  );
}

/**
 * The month's key numbers in the cockpit's header: value, change against last
 * month and — from the third month on — the trend (owner: trends only where
 * there is history). The player's poll opens the poll history.
 */
export function KpiStrip({ kpis, onPolls, className }: { kpis: Kpi[]; onPolls?: () => void; className?: string }) {
  return (
    <ul className={cn('flex items-stretch gap-1 overflow-x-auto', className)} aria-label="Kennzahlen">
      {kpis.map((kpi, index) => {
        const delta = kpi.delta !== null && Math.abs(kpi.delta) >= 10 ** -kpi.digits / 2 ? kpi.delta : null;
        const body = (
          <>
            <span className="block truncate text-[11px] font-medium text-muted-foreground">{kpi.label}</span>
            <span className="flex items-center gap-2">
              <span className="whitespace-nowrap font-numeric text-lg font-semibold leading-none">{fmt(kpi.value, kpi.digits)}{kpi.unit}</span>
              {delta !== null && <span className={cn('font-numeric text-xs font-semibold', delta > 0 ? 'text-success' : 'text-destructive')}>{delta > 0 ? '▲' : '▼'}{fmt(Math.abs(delta), kpi.digits)}</span>}
              {kpi.trend && <Sparkline values={kpi.trend} className="text-muted-foreground" />}
            </span>
          </>
        );
        const tile = 'min-w-max rounded-lg px-2.5 py-1.5 text-left';
        return (
          <li key={kpi.id} aria-label={`${kpi.label}: ${fmt(kpi.value, kpi.digits)}${kpi.unit}${delta !== null ? `, ${delta > 0 ? 'plus' : 'minus'} ${fmt(Math.abs(delta), kpi.digits)} zum Vormonat` : ''}`}>
            {index === 0 && onPolls ? (
              <button type="button" onClick={onPolls} title={`${kpi.hint} Verlauf aller Parteien ansehen.`} className={cn(tile, 'block w-full hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary')}>{body}</button>
            ) : (
              <div title={kpi.hint} className={tile}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
