"use client";

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { GameState } from '@/lib/types/game-state';
import { briefing, goalLines, monthReport, type ReportLine } from '@/lib/game-engine/briefing';
import { ToneIcon } from '@/components/game/ReportList';
import { describeState } from '@/lib/saves/library';
import { useResumeStore } from '@/lib/saves/session';

function Lines({ title, lines }: { title: string; lines: ReportLine[] }) {
  if (!lines.length) return null;
  return (
    <section aria-label={title}>
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="mt-1.5 space-y-1">{lines.map((line, index) => (
        <li key={`${index}-${line.text}`} className="flex gap-2 text-sm">
          <ToneIcon tone={line.tone} className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{line.text}</span>
        </li>
      ))}</ul>
    </section>
  );
}

/**
 * "Wo Sie stehen" (vision 9.1: "let players resume after a break with a
 * useful recap"; October 28): after loading a save, or on returning after
 * hours away — what the last month brought, how the player's goals stand and
 * what waits now. Everything from the world's own reports, nothing new.
 */
export function ResumeRecap({ state }: { state: GameState }) {
  const open = useResumeStore(store => store.open);
  const close = useResumeStore(store => store.close);
  if (!state.world || !open) return null;
  const meta = describeState(state);
  const report = monthReport(state);
  const now = briefing(state);
  const last = report ? [...report.decisions, ...report.laws, ...report.events].slice(0, 4) : [];
  return (
    <Dialog open={open} onOpenChange={value => { if (!value) close(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Wo du stehst</DialogTitle>
          <DialogDescription>{meta.partyName} · {meta.month} · {meta.role} · {now?.clock ?? `${meta.term}. Legislatur`}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Lines title={report ? `Zuletzt (${report.month})` : 'Zuletzt'} lines={last} />
          <Lines title="Deine Ziele" lines={goalLines(state, false).slice(0, 4)} />
          <Lines title="Was jetzt ansteht" lines={(now?.agenda ?? []).slice(0, 3)} />
        </div>
        <div className="flex justify-end pt-2">
          <Button onClick={close}>Weiterspielen</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
