"use client";

import { useMemo, useRef } from 'react';
import type { GameState } from '@/lib/types/game-state';
import { monthReport, type MonthReport } from '@/lib/game-engine/briefing';
import { pressedCoalition } from '@/lib/game-engine/opposition';
import { monthLabel } from '@/lib/game-engine/bills';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { ReportList } from './ReportList';
import { MonthVoice } from '@/components/cockpit/MonthVoice';
import { cockpitKpis, goodChange, monthVerdict, type Kpi, type KpiTone } from '@/lib/game-engine/cockpit';
import { useCountUp } from '@/lib/motion';
import { cn } from '@/lib/utils';
import type { Insight, InsightAction } from '@/lib/game-engine/insights';
import { InsightCard } from '@/components/cockpit/Insights';

const fmt = (value: number, digits: number) => value.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const TONE: Record<KpiTone, string> = { good: 'text-success', ok: 'text-muted-foreground', warn: 'text-warning', bad: 'text-destructive' };
const VERDICT_TONE = { good: 'text-success', up: 'text-success', bad: 'text-destructive', down: 'text-destructive', mixed: 'text-foreground', calm: 'text-foreground' } as const;

/** One key number of the month: it counts from last month's value to this month's, with its change and its reading. */
function NumberTile({ kpi, index }: { kpi: Kpi; index: number }) {
  const delta = kpi.delta !== null && Math.abs(kpi.delta) >= 10 ** -kpi.digits / 2 ? kpi.delta : null;
  const shown = useCountUp(kpi.value, 1100, kpi.digits, kpi.value - (kpi.delta ?? 0));
  return (
    <li className="rise-in rounded-xl border border-border bg-card px-3 py-2.5" style={{ ['--i' as string]: index }}
      aria-label={`${kpi.label}: ${fmt(kpi.value, kpi.digits)}${kpi.unit}${delta !== null ? `, ${delta > 0 ? 'plus' : 'minus'} ${fmt(Math.abs(delta), kpi.digits)}` : ', unverändert'}, ${kpi.status.word}`}>
      <p className="truncate text-[11px] font-medium text-muted-foreground">{kpi.label}</p>
      <p className="flex items-baseline gap-1.5">
        <span className="font-numeric text-2xl font-semibold leading-tight">{fmt(shown, kpi.digits)}{kpi.unit}</span>
        <span className={cn('font-numeric text-xs font-semibold', delta === null ? 'text-muted-foreground' : goodChange(kpi, delta) ? 'text-success' : 'text-destructive')}>
          {delta === null ? '±0' : `${delta > 0 ? '▲' : '▼'}${fmt(Math.abs(delta), kpi.digits)}`}
        </span>
      </p>
      <p className={cn('text-[11px] font-semibold', TONE[kpi.status.tone])}>{kpi.status.word}</p>
    </li>
  );
}

/**
 * The month report (vision 9.1: feedback and reward): what the month did to
 * the bills, the headline numbers and their causes, the events, what the
 * team, other persons and the other parties did, the player's goals and the rules now in force. Read from the world; nothing is invented.
 */
export function MonthReportDialog({ state, open, onOpenChange, next: ahead = [], onAction }: {
  state: GameState; open: boolean; onOpenChange: (open: boolean) => void;
  /** The situation assessment after the month: what the numbers ask of the player next. */
  next?: Insight[]; onAction?: (action: InsightAction) => void;
}) {
  const level = useDetailLevel();
  const proceed = useRef<HTMLButtonElement>(null);
  const report = useMemo(() => (open ? monthReport(state) : null), [open, state]);
  if (!report || !state.world) return null;
  const next = monthLabel(state.world, state.world.meta.round);
  const sections: { title: string; lines: MonthReport['laws']; empty: string | null; note?: string }[] = [
    // What the player decided comes first, so the numbers below read as their consequences (vision 9.1: feedback).
    { title: 'Deine Entscheidungen', lines: report.decisions ?? [], empty: 'Diesen Monat hast du nichts entschieden; die Welt hat ohne dich weitergemacht.' },
    { title: 'Gesetzgebung', lines: report.laws, empty: 'Kein Entwurf hat diesen Monat eine Stufe genommen.' },
    // In opposition: the government's quarrels in one place (persona run 10).
    { title: 'Streit in der Koalition', lines: report.coalition ?? [], empty: pressedCoalition(state.world) ? 'Die Koalition hält diesen Monat still.' : null },
    { title: 'Warum sich die Zahlen bewegt haben', lines: report.numbers, empty: 'Keine nennenswerte Bewegung bei Zustimmung, Umfrage, Parteibasis und Stabilität.' },
    { title: 'Ereignisse', lines: report.events, empty: null },
    { title: 'Dein Team', lines: report.team, empty: null },
    { title: 'Personen', lines: report.persons, empty: null, note: report.personsBy === 'model' ? 'Wer handelt, hat der Game Master entschieden; was daraus folgt, berechnet die Welt.' : 'Wer handelt, haben die Regeln des Spiels entschieden (keine KI erreichbar); was daraus folgt, berechnet die Welt.' },
    { title: 'Parteien', lines: report.parties ?? [], empty: null, note: report.partiesBy === 'model' ? 'Was die anderen Parteien tun, hat der Game Master entschieden; was daraus folgt, entscheiden Verfahren und Welt.' : 'Was die anderen Parteien tun, haben die Regeln des Spiels entschieden; was daraus folgt, entscheiden Verfahren und Welt.' },
    { title: 'Jetzt voll in Kraft', lines: report.inForce, empty: null },
    { title: 'Deine Ziele', lines: report.goals, empty: 'Keine eigenen Ziele erfasst.' },
  ];
  const shown = sections.filter(section => section.lines.length || section.empty);
  const kpis = cockpitKpis(state);
  const verdict = monthVerdict(kpis);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Focus starts on "Weiter": Enter continues (as in turn summaries), and no term's explanation pops open on its own. */}
      <DialogContent className="max-w-3xl max-h-[88vh] overflow-hidden flex flex-col" onOpenAutoFocus={event => { event.preventDefault(); proceed.current?.focus(); }}>
        <DialogHeader>
          <DialogTitle className="font-display text-3xl">
            <span className="block font-sans text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Monatsbilanz</span>{' '}{report.month}
          </DialogTitle>
          <DialogDescription className={cn('font-display text-lg font-semibold', VERDICT_TONE[verdict.tone])}>
            {verdict.headline}{verdict.biggest && <span className="ml-2 font-sans text-sm font-normal text-muted-foreground">Am deutlichsten: {verdict.biggest}</span>}
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto space-y-6 py-2 pr-1">
          <ul aria-label="Der Monat in Zahlen" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {kpis.map((kpi, index) => <NumberTile key={kpi.id} kpi={kpi} index={index} />)}
          </ul>
          <div className="rise-in" style={{ ['--i' as string]: kpis.length }}><MonthVoice state={state} /></div>
          {shown.map((section, index) => (
            <section key={section.title} aria-label={section.title} className="rise-in" style={{ ['--i' as string]: kpis.length + 1 + index }}>
              <h3 className="font-display text-sm font-semibold mb-2">{section.title}</h3>
              {section.note && <p className="text-xs text-muted-foreground -mt-1 mb-2">{section.note}</p>}
              <ReportList lines={section.lines} empty={section.empty ?? undefined} showDetail={level !== 'simple' || ['Deine Entscheidungen', 'Gesetzgebung', 'Streit in der Koalition', 'Dein Team', 'Personen', 'Parteien'].includes(section.title)} />
            </section>
          ))}
          {ahead.length > 0 && onAction && (
            <section aria-label="Als Nächstes" className="rise-in space-y-2" style={{ ['--i' as string]: kpis.length + shown.length + 1 }}>
              <h3 className="font-display text-sm font-semibold">Als Nächstes</h3>
              <p className="-mt-1 text-xs text-muted-foreground">Was die Zahlen nach diesem Monat von dir verlangen.</p>
              <ul className="grid gap-2">{ahead.slice(0, 2).map((insight, index) => <InsightCard key={insight.id} insight={insight} onAction={onAction} index={index} />)}</ul>
            </section>
          )}
        </div>
        <div className="flex justify-end border-t border-border pt-3">
          <Button ref={proceed} onClick={() => onOpenChange(false)}>Weiter in den {next}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
