"use client";

import { useId, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { GameState } from '@/lib/types/game-state';
import { monthReport, type ReportLine } from '@/lib/game-engine/briefing';
import { pressedCoalition } from '@/lib/game-engine/opposition';
import { monthLabel } from '@/lib/game-engine/bills';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useDetailLevel, type DetailLevel } from '@/lib/store/uiPreferences';
import { ReportList } from './ReportList';
import { MonthVoice } from '@/components/cockpit/MonthVoice';
import { cockpitKpis, monthVerdict } from '@/lib/game-engine/cockpit';
import { monthCourse } from '@/lib/game-engine/month-course';
import { momentHeadline, monthMoments } from '@/lib/game-engine/month-moments';
import { MonthMoments } from './MonthMoments';
import { MonthStage } from './MonthStage';
import { cn } from '@/lib/utils';
import type { Insight, InsightAction } from '@/lib/game-engine/insights';
import { InsightCard } from '@/components/cockpit/Insights';

const VERDICT_TONE = { good: 'text-success', up: 'text-success', bad: 'text-destructive', down: 'text-destructive', mixed: 'text-foreground', calm: 'text-foreground' } as const;
/** Sections whose lines carry their detail even at the simple level: the player's own sphere and the actors' acts. */
const DETAILED = ['Deine Entscheidungen', 'Gesetzgebung', 'Dein Gesetz wirkt', 'Deine Gesetze wirken', 'Streit in der Koalition', 'Dein Team', 'Personen', 'Parteien'];

interface Section { title: string; lines: ReportLine[]; empty: string | null; note?: string; world?: boolean }

function ReportSection({ section, lines, level, index, note = true }: { section: Section; lines: ReportLine[]; level: DetailLevel; index: number; note?: boolean }) {
  return (
    <section aria-label={section.title} className="rise-in" style={{ ['--i' as string]: index }}>
      <h3 className="font-display text-sm font-semibold mb-2">{section.title}</h3>
      {note && section.note && <p className="text-xs text-muted-foreground -mt-1 mb-2">{section.note}</p>}
      <ReportList lines={lines} empty={section.empty ?? undefined} showDetail={level !== 'simple' || DETAILED.includes(section.title)} />
    </section>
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
  const restId = useId();
  const report = useMemo(() => (open ? monthReport(state) : null), [open, state]);
  // "Alles aus dem Monat" opens for one month's report at a time.
  const [allFor, setAllFor] = useState<number | null>(null);
  if (!report || !state.world) return null;
  const next = monthLabel(state.world, state.world.meta.round);
  const sections: Section[] = [
    // What the player decided comes first, so the numbers below read as their consequences (vision 9.1: feedback).
    { title: 'Deine Entscheidungen', lines: report.decisions ?? [], empty: 'Diesen Monat hast du nichts entschieden; die Welt hat ohne dich weitergemacht.' },
    { title: 'Gesetzgebung', lines: report.laws, empty: 'Kein Entwurf hat diesen Monat eine Stufe genommen.' },
    // The player's laws while they take effect: what works already (December 23, 2026).
    { title: (report.taking?.length ?? 0) > 1 ? 'Deine Gesetze wirken' : 'Dein Gesetz wirkt', lines: report.taking ?? [], empty: null },
    // In opposition: the government's quarrels in one place (persona run 10).
    { title: 'Streit in der Koalition', lines: report.coalition ?? [], empty: pressedCoalition(state.world) ? 'Die Koalition hält diesen Monat still.' : null },
    { title: 'Ereignisse', lines: report.events, empty: null, world: true },
    { title: 'Dein Team', lines: report.team, empty: null },
    // Who chose the acts is said only when the Game Master did (screen audit 2: the rules' case read as an error message).
    { title: 'Personen', lines: report.persons, empty: null, note: report.personsBy === 'model' ? 'Gespielt vom Game Master; die Folgen berechnet die Welt.' : undefined, world: true },
    { title: 'Parteien', lines: report.parties ?? [], empty: null, note: report.partiesBy === 'model' ? 'Gespielt vom Game Master; die Folgen berechnen Verfahren und Welt.' : undefined, world: true },
    { title: 'Jetzt voll in Kraft', lines: report.inForce, empty: null },
    { title: 'Deine Ziele', lines: report.goals, empty: 'Keine eigenen Ziele erfasst.', world: true },
  ];
  // At the simple level the report leads with what the player did and what changed the month for them (a shock, an
  // election, a voice on their bill, a goal reached or lost); the world's other news and the goals that stand where
  // they stood wait behind one tap, below it (screen audit 2: the report filled three phone screens).
  const simple = level === 'simple';
  const front = (section: Section) => (simple && section.world ? section.lines.filter(line => line.pivotal) : section.lines);
  const rest = sections.filter(section => simple && section.world).map(section => ({ section, lines: section.lines.filter(line => !line.pivotal) })).filter(entry => entry.lines.length);
  const waiting = rest.reduce((sum, entry) => sum + entry.lines.length, 0);
  const all = allFor === report.round && waiting > 0;
  const shown = sections.filter(section => front(section).length || (section.empty && !section.lines.length));
  const kpis = cockpitKpis(state);
  const course = monthCourse(state, kpis)!;
  // Why a number moved stands behind its figure (December 22: one place for a number and its reason).
  const reasons = Object.fromEntries([...report.numbers, ...(report.coalition ?? [])].filter(line => line.metric).map(line => [line.metric!, line]));
  // What the player got or lost leads the report; the numbers say the rest (a law passed was „Ein ruhiger Monat.“).
  const moments = monthMoments(state);
  const said = momentHeadline(moments);
  const verdict = { ...monthVerdict(kpis), ...(said && { tone: said.tone, headline: said.text }) };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Focus starts on "Weiter": Enter continues (as in turn summaries), and no term's explanation pops open on its own. */}
      <DialogContent className="max-w-3xl max-h-[88vh] overflow-hidden flex flex-col" onOpenAutoFocus={event => { event.preventDefault(); proceed.current?.focus(); }}>
        <DialogHeader>
          <DialogTitle className="font-display text-3xl">
            <span className="block font-sans text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Monatsbilanz</span>{' '}{report.month}
          </DialogTitle>
          <DialogDescription className={cn('font-display text-lg font-semibold', VERDICT_TONE[verdict.tone])}>
            {verdict.headline}{verdict.biggest && <span className="ml-2 font-sans text-sm font-normal text-muted-foreground max-sm:hidden">Am deutlichsten: {verdict.biggest}</span>}
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto space-y-6 py-2 pr-1">
          <MonthMoments moments={moments} world={state.world} />
          <MonthStage key={report.round} kpis={kpis} course={course} reasons={reasons} partner={state.world.meta.partner ?? null}
            openAtFirst={simple ? (verdict.mover ? [verdict.mover] : []) : kpis.filter(kpi => reasons[kpi.id]).map(kpi => kpi.id)} />
          <div className="rise-in" style={{ ['--i' as string]: kpis.length }}><MonthVoice state={state} /></div>
          {shown.map((section, index) => <ReportSection key={section.title} section={section} lines={front(section)} level={level} index={kpis.length + 1 + index} />)}
          {waiting > 0 && (
            <div className="space-y-4">
              <Button variant="outline" size="sm" className="w-full justify-between" aria-expanded={all} aria-controls={all ? restId : undefined} onClick={() => setAllFor(all ? null : report.round)}>
                <span>Alles aus dem Monat{!all && <>{' '}<span className="text-muted-foreground">· {waiting} {waiting === 1 ? 'weiterer Punkt' : 'weitere Punkte'}</span></>}</span>
                <ChevronDown aria-hidden className={cn('size-4 transition-transform', all && 'rotate-180')} />
              </Button>
              {all && (
                <div id={restId} role="region" aria-label="Alles aus dem Monat" className="space-y-6">
                  {rest.map((entry, index) => <ReportSection key={entry.section.title} section={entry.section} lines={entry.lines} level={level} index={index} note={!front(entry.section).length} />)}
                </div>
              )}
            </div>
          )}
          {ahead.length > 0 && onAction && (
            <section aria-label="Als Nächstes" className="rise-in space-y-2" style={{ ['--i' as string]: kpis.length + shown.length + 1 }}>
              <h3 className="font-display text-sm font-semibold">Als Nächstes</h3>
              <p className="-mt-1 text-xs text-muted-foreground">Was die Zahlen nach diesem Monat von dir verlangen.</p>
              {/* At the simple level the most urgent finding alone; the rest wait on their screens. */}
              <ul className="grid gap-2">{ahead.slice(0, level === 'simple' ? 1 : 2).map((insight, index) => <InsightCard key={insight.id} insight={insight} onAction={onAction} index={index} />)}</ul>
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
