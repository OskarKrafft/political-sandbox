"use client";

import { ArrowRight, LineChart } from 'lucide-react';
import { changeTone, type Kpi, type KpiTone } from '@/lib/game-engine/cockpit';
import type { Insight, InsightAction } from '@/lib/game-engine/insights';
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useChangeFlash, useCountUp } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { ModelText } from '@/components/game/GlossaryText';

const fmt = (value: number, digits: number) => value.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });

const TONE_TEXT: Record<KpiTone, string> = { good: 'text-success', ok: 'text-muted-foreground', warn: 'text-warning', bad: 'text-destructive' };
/** A change of the player's number is good or bad; one of the other side's is only a change. */
const CHANGE_TEXT = { good: 'text-success', bad: 'text-destructive', neutral: 'text-muted-foreground' } as const;
const TONE_FILL: Record<KpiTone, string> = { good: 'bg-success', ok: 'bg-foreground/55', warn: 'bg-warning', bad: 'bg-destructive' };

/** A trend as a thin line with its last point; only drawn where there is history. */
export function Sparkline({ values, className, width = 52, height = 20 }: { values: number[]; className?: string; width?: number; height?: number }) {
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

/** The gauge: the value on its scale, the danger zone the world acts in (hatched), the last election as a tick. */
function Meter({ kpi, className, large = false }: { kpi: Kpi; className?: string; large?: boolean }) {
  const { min, max, danger, reference } = kpi.meter;
  const at = (value: number) => `${Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100))}%`;
  return (
    <span className={cn('relative block overflow-hidden rounded-full bg-muted', large ? 'h-2.5' : 'h-1', className)} aria-hidden="true">
      <span className={cn('kpi-fill absolute inset-y-0 left-0 rounded-full', TONE_FILL[kpi.status.tone])} style={{ width: at(kpi.value) }} />
      {danger && <span className="kpi-danger absolute inset-y-0 left-0 border-r-2 border-destructive" style={{ width: at(danger.at) }} />}
      {reference && <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-foreground" style={{ left: at(reference.at) }} />}
    </span>
  );
}

function KpiTile({ kpi, onWhy, onPolls, finding, onAction }: { kpi: Kpi; onWhy?: () => void; onPolls?: () => void; finding?: Insight; onAction?: (action: InsightAction) => void }) {
  // At „Einfach“ an index of the model (0–100) is its word; what people count, the poll, stays a number (owner's playtest, December 27, 2026).
  const simple = useDetailLevel() === 'simple';
  const plain = simple && !kpi.unit;
  // What would help this number now: the move the situation assessment found for it (a card by forecast, base work, …).
  const lever = finding?.actions.find(action => action.kind !== 'area');
  const delta = kpi.delta !== null && Math.abs(kpi.delta) >= 10 ** -kpi.digits / 2 ? kpi.delta : null;
  const shown = useCountUp(kpi.value, 900, kpi.digits);
  const flash = useChangeFlash(kpi.value);
  const label = plain ? kpi.plainLabel ?? kpi.label : kpi.label;
  const value = plain ? kpi.status.word : `${fmt(kpi.value, kpi.digits)}${kpi.unit}`;
  const change = plain ? (delta === null ? 'unverändert' : delta > 0 ? 'gestiegen' : 'gesunken') : delta !== null ? `${delta > 0 ? 'plus' : 'minus'} ${fmt(Math.abs(delta), kpi.digits)} zum Vormonat` : 'unverändert';
  return (
    <li>
      <Popover>
        <PopoverTrigger aria-label={`${label}: ${value}, ${plain ? '' : `${kpi.status.word}, `}${change}. Erklärung öffnen`}
          className={cn('kpi-tile group block min-w-[6.75rem] rounded-lg px-2.5 py-1.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary data-[state=open]:bg-muted',
            !kpi.rival && flash === 'up' && 'kpi-flash-up', !kpi.rival && flash === 'down' && 'kpi-flash-down')}>
          <span className="block truncate text-[11px] font-medium text-muted-foreground">{label}</span>
          <span className="flex items-baseline gap-1.5">
            {plain ? <span className={cn('whitespace-nowrap text-base font-semibold leading-tight', TONE_TEXT[kpi.status.tone])}>{kpi.status.word}</span>
              : <span className="whitespace-nowrap font-numeric text-lg font-semibold leading-tight">{fmt(shown, kpi.digits)}{kpi.unit}</span>}
            {delta !== null && <span className={cn('font-numeric text-[11px] font-semibold', CHANGE_TEXT[changeTone(kpi, delta)])}>{delta > 0 ? '▲' : '▼'}{!plain && fmt(Math.abs(delta), kpi.digits)}</span>}
          </span>
          <span className="mt-0.5 flex items-center gap-1.5">
            <Meter kpi={kpi} className={plain ? 'my-[3px] w-16' : 'w-12 shrink-0'} />
            {!plain && <span className={cn('truncate text-[10.5px] font-semibold leading-none', TONE_TEXT[kpi.status.tone])}>{kpi.status.word}</span>}
          </span>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 space-y-3 rounded-xl p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-muted-foreground">{label}</p>
              <p className={cn('font-semibold leading-none', plain ? 'mt-1 text-2xl' : 'font-numeric text-3xl')}>{value}</p>
            </div>
            {!plain && <span className={cn('mt-1 rounded-full border px-2 py-0.5 text-xs font-semibold', TONE_TEXT[kpi.status.tone])}>{kpi.status.word}</span>}
          </div>
          <div className="space-y-1">
            <Meter kpi={kpi} large />
            {!plain && <div className="flex justify-between font-numeric text-[10px] text-muted-foreground"><span>{kpi.meter.min}</span><span>{kpi.meter.max}</span></div>}
          </div>
          <p className="text-sm">{plain ? kpi.hint.replace(/ \(0–100\)\.$/, '.') : kpi.hint}</p>
          {kpi.meter.danger && <p className="rounded-lg bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive">{plain ? kpi.meter.danger.plain : `${kpi.meter.danger.text} Heute ${fmt(kpi.value - kpi.meter.danger.at, 0)} Punkte darüber.`}</p>}
          {kpi.meter.reference && <p className="text-xs text-muted-foreground">Strich: {kpi.meter.reference.label}</p>}
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="text-muted-foreground">Zum Vormonat: <strong className={cn('font-numeric', delta === null || kpi.rival ? 'text-foreground' : CHANGE_TEXT[changeTone(kpi, delta)])}>{plain ? change : delta === null ? '±0' : `${delta > 0 ? '+' : '−'}${fmt(Math.abs(delta), kpi.digits)}`}</strong></span>
            {kpi.trend && <Sparkline values={kpi.trend} width={110} height={26} className="text-primary" />}
          </div>
          <p className="text-xs text-muted-foreground">{kpi.drivers}</p>
          {finding && (
            <div className="space-y-1.5 rounded-lg border border-border bg-muted/40 p-2.5">
              <p className="text-xs font-semibold">Lagebeurteilung</p>
              <p className="text-xs"><ModelText text={finding.title} /></p>
              {lever && onAction && <PopoverClose onClick={() => onAction(lever)} className="block rounded-md bg-primary px-2.5 py-1.5 text-left text-xs font-semibold text-primary-foreground hover:bg-primary/90"><span>{lever.label}{lever.kind === 'card' && lever.expected && !simple ? <span className="font-normal opacity-80"> · {lever.expected}</span> : null}</span></PopoverClose>}
            </div>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            {onWhy && <PopoverClose onClick={onWhy} className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90">Warum hat es sich bewegt? <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></PopoverClose>}
            {onPolls && <PopoverClose onClick={onPolls} className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold hover:bg-muted"><LineChart className="h-3.5 w-3.5" aria-hidden="true" />Verlauf aller Parteien</PopoverClose>}
          </div>
        </PopoverContent>
      </Popover>
    </li>
  );
}

/**
 * The month's key numbers in the cockpit's header (October 28: readable at a
 * glance): each with its value, its change against last month, a gauge with
 * the line at which the world acts, and its reading in a word. A tap explains
 * it: what it means, what moves it, how far it is from the danger line, and
 * the way to "Warum?". The poll also opens the history of all parties.
 */
export function KpiStrip({ kpis, onPolls, onWhy, findings = [], onAction, className }: {
  kpis: Kpi[]; onPolls?: () => void; onWhy?: () => void; findings?: Insight[]; onAction?: (action: InsightAction) => void; className?: string;
}) {
  return (
    <ul className={cn('flex items-stretch gap-1 overflow-x-auto', className)} aria-label="Kennzahlen" data-tour="kpis">
      {kpis.map((kpi, index) => <KpiTile key={kpi.id} kpi={kpi} onWhy={onWhy} onPolls={index === 0 ? onPolls : undefined} finding={findings.find(entry => entry.metric === kpi.id)} onAction={onAction} />)}
    </ul>
  );
}
