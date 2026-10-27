"use client";

import { useMemo, useRef } from 'react';
import type { GameState } from '@/lib/types/game-state';
import { monthReport, type MonthReport } from '@/lib/game-engine/briefing';
import { monthLabel } from '@/lib/game-engine/bills';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { ReportList } from './ReportList';
import { MonthVoice } from '@/components/cockpit/MonthVoice';

/**
 * The month report (vision 9.1: feedback and reward): what the month did to
 * the bills, the headline numbers and their causes, the events, what the
 * team, other persons and the other parties did, the player's goals and the rules now in force. Read from the world; nothing is invented.
 */
export function MonthReportDialog({ state, open, onOpenChange }: { state: GameState; open: boolean; onOpenChange: (open: boolean) => void }) {
  const level = useDetailLevel();
  const proceed = useRef<HTMLButtonElement>(null);
  const report = useMemo(() => (open ? monthReport(state) : null), [open, state]);
  if (!report || !state.world) return null;
  const next = monthLabel(state.world, state.world.meta.round);
  const sections: { title: string; lines: MonthReport['laws']; empty: string | null; note?: string }[] = [
    // What the player decided comes first, so the numbers below read as their consequences (vision 9.1: feedback).
    { title: 'Ihre Entscheidungen', lines: report.decisions ?? [], empty: 'Diesen Monat haben Sie nichts entschieden; die Welt hat ohne Sie weitergemacht.' },
    { title: 'Gesetzgebung', lines: report.laws, empty: 'Kein Entwurf hat diesen Monat eine Stufe genommen.' },
    { title: 'Zahlen und warum sie sich bewegt haben', lines: report.numbers, empty: 'Keine nennenswerte Bewegung bei Zustimmung, Umfrage, Mitgliedern und Stabilität.' },
    { title: 'Ereignisse', lines: report.events, empty: null },
    { title: 'Ihr Team', lines: report.team, empty: null },
    { title: 'Personen', lines: report.persons, empty: null, note: report.personsBy === 'model' ? 'Wer handelt, hat der Game Master entschieden; was daraus folgt, berechnet die Welt.' : 'Wer handelt, haben die Regeln des Spiels entschieden (keine KI erreichbar); was daraus folgt, berechnet die Welt.' },
    { title: 'Parteien', lines: report.parties ?? [], empty: null, note: report.partiesBy === 'model' ? 'Was die anderen Parteien tun, hat der Game Master entschieden; was daraus folgt, entscheiden Verfahren und Welt.' : 'Was die anderen Parteien tun, haben die Regeln des Spiels entschieden; was daraus folgt, entscheiden Verfahren und Welt.' },
    { title: 'Jetzt voll in Kraft', lines: report.inForce, empty: null },
    { title: 'Ihre Ziele', lines: report.goals, empty: 'Keine eigenen Ziele erfasst.' },
  ];
  const shown = sections.filter(section => section.lines.length || section.empty);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Focus starts on "Weiter": Enter continues (as in turn summaries), and no term's explanation pops open on its own. */}
      <DialogContent className="max-w-3xl max-h-[88vh] overflow-hidden flex flex-col" onOpenAutoFocus={event => { event.preventDefault(); proceed.current?.focus(); }}>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Monatsbilanz {report.month}</DialogTitle>
          <DialogDescription>Was Ihre Züge und die Lage bewirkt haben – berechnet vom Weltmodell.</DialogDescription>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto space-y-6 py-2 pr-1">
          <MonthVoice state={state} />
          {shown.map(section => (
            <section key={section.title} aria-label={section.title}>
              <h3 className="font-display text-sm font-semibold mb-2">{section.title}</h3>
              {section.note && <p className="text-xs text-muted-foreground -mt-1 mb-2">{section.note}</p>}
              <ReportList lines={section.lines} empty={section.empty ?? undefined} showDetail={level !== 'simple' || ['Ihre Entscheidungen', 'Gesetzgebung', 'Ihr Team', 'Personen', 'Parteien'].includes(section.title)} />
            </section>
          ))}
        </div>
        <div className="flex justify-end border-t border-border pt-3">
          <Button ref={proceed} onClick={() => onOpenChange(false)}>Weiter in den {next}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
