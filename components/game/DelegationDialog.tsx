"use client";

import { useRef, useState } from 'react';
import { Hand, Users } from 'lucide-react';
import type { GameState } from '@/lib/types/game-state';
import type { DelegatedMonth, DelegationDigest, DelegationPolicy } from '@/lib/game-engine/delegation';
import { monthsUntilElection } from '@/lib/game-engine/Campaign';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { cn } from '@/lib/utils';
import { ToneIcon } from './ReportList';

const SPANS = [3, 6, 12];

/** When the advisers hand back: the stop rules of `lib/game-engine/delegation.ts`, as the player reads them (in opposition a failed motion is the rule). */
const handBack = (governing: boolean) => [
  'eine politische Entscheidung wartet oder jemand den Parteivorsitz herausfordert,',
  ...(governing ? ['ein Entwurf von dir scheitert,'] : []),
  'ein Ziel erreicht ist,',
  governing ? 'eine Krise kommt, die Koalition wackelt oder die Mitglieder unruhig werden,' : 'eine Krise kommt oder die Mitglieder unruhig werden,',
  'die Wahl in Sicht kommt.',
];

export type RunAdvisers = (limit: number, policy: DelegationPolicy, onMonth: (months: DelegatedMonth[]) => void, stopped: () => boolean) => Promise<DelegationDigest>;

/**
 * Handing the routine to the advisers (vision pillar 8: "delegate to
 * advisers"; 9.1: delegation and useful summaries reduce repetitive
 * administration while preserving strategic control). The player sets how long
 * and whether own bills may be brought in; the advisers follow the player's
 * goals and hand back where the player's judgement is needed, with a digest of
 * what they did and what came of it.
 */
export function DelegationDialog({ state, open, onOpenChange, onRun, onReport }: {
  state: GameState;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRun: RunAdvisers;
  /** Opens the month report of the last month played. */
  onReport: () => void;
}) {
  const level = useDetailLevel();
  // Up to the election at most: there the advisers hand back anyway.
  const left = Math.max(1, monthsUntilElection(state));
  const [span, setSpan] = useState(Math.min(3, left) || 1);
  const [bills, setBills] = useState(true);
  const [phase, setPhase] = useState<'choose' | 'running' | 'done'>('choose');
  const [months, setMonths] = useState<DelegatedMonth[]>([]);
  const [result, setResult] = useState<DelegationDigest | null>(null);
  const [stopping, setStopping] = useState(false);
  const stopRef = useRef(false);
  const limit = Math.min(span, left);

  const start = async () => {
    stopRef.current = false;
    setStopping(false);
    setMonths([]);
    setPhase('running');
    try {
      const digest = await onRun(limit, { bills }, setMonths, () => stopRef.current);
      setResult(digest);
    } finally {
      setPhase('done');
    }
  };
  const close = (next: boolean) => {
    // While the advisers play, the dialog stays: "Anhalten" ends the month under way first.
    if (phase === 'running') return;
    if (!next) { setPhase('choose'); setResult(null); setMonths([]); }
    onOpenChange(next);
  };
  const last = result?.months.at(-1);

  return (
    <Dialog open={open} onOpenChange={close}>
      {/* While the advisers play, "Anhalten" is the only way out: no close button, no Escape. */}
      <DialogContent className="max-w-2xl max-h-[88vh] overflow-hidden flex flex-col" hideClose={phase === 'running'} onEscapeKeyDown={event => { if (phase === 'running') event.preventDefault(); }}>
        {phase === 'choose' && (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-2xl">Den Beratern übergeben</DialogTitle>
              <DialogDescription>
                Deine Beraterinnen und Berater spielen die nächsten Monate nach deinen Zielen: die Karte, die sie empfehlen, und Gespräche für deine Entwürfe. Jeder ihrer Züge ist deiner – im Protokoll wie von Hand gespielt.
              </DialogDescription>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto space-y-5 py-2 pr-1">
              <section aria-labelledby="delegation-span" className="space-y-2">
                <h3 id="delegation-span" className="font-display text-sm font-semibold">Wie lange?</h3>
                <div role="radiogroup" aria-labelledby="delegation-span" className="grid grid-cols-3 gap-2">
                  {SPANS.map(value => (
                    <button key={value} type="button" role="radio" aria-checked={span === value} disabled={value > left && value !== SPANS[0]} onClick={() => setSpan(value)}
                      className={cn('rounded-lg border px-2 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40',
                        span === value ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-muted-foreground hover:text-foreground')}>
                      {Math.min(value, left)} {Math.min(value, left) === 1 ? 'Monat' : 'Monate'}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Höchstens so lange – meist geben die Berater früher zurück.</p>
              </section>
              <label className="flex items-start gap-3 rounded-lg border border-border p-3">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-primary" checked={bills} onChange={event => setBills(event.target.checked)} />
                <span>
                  <span className="block text-sm font-medium">Eigene Gesetzentwürfe zu deinen Zielen einbringen</span>
                  <span className="block text-xs text-muted-foreground">Bindet Gestaltungskraft, bis der Entwurf entschieden ist.</span>
                </span>
              </label>
              <section aria-labelledby="delegation-back" className="space-y-1.5">
                <h3 id="delegation-back" className="font-display text-sm font-semibold">Du bekommst den Schreibtisch zurück, sobald …</h3>
                <ul className="list-disc pl-5 text-sm space-y-0.5">
                  {handBack(!!state.world && (state.world.meta.governingParties as string[]).includes(state.world.meta.player)).map(line => <li key={line}>{line}</li>)}
                </ul>
                {level !== 'simple' && <p className="text-xs text-muted-foreground pt-1">Für die anderen Akteure entscheidet wie sonst der Game Master, Monat für Monat; ohne KI die Regeln des Spiels. Anträge der Opposition stimmt deine Partei mit der Koalition ab.</p>}
              </section>
            </div>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button variant="ghost" onClick={() => close(false)}>Abbrechen</Button>
              <Button onClick={() => void start()} disabled={limit < 1} className="gap-2"><Users className="h-4 w-4" aria-hidden="true" />Übergeben</Button>
            </div>
          </>
        )}

        {phase === 'running' && (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-2xl">Die Berater sind am Zug</DialogTitle>
              <DialogDescription>Monat für Monat, mit allem, was die Welt dazu rechnet.</DialogDescription>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto space-y-4 py-2 pr-1">
              <div className="space-y-1.5">
                <Progress value={(months.length / Math.max(1, limit)) * 100} className="h-2" aria-label="Fortschritt" />
                <p role="status" className="text-sm text-muted-foreground tabular-nums">{months.length} von höchstens {limit} {limit === 1 ? 'Monat' : 'Monaten'} gespielt{stopping ? ' · die Berater halten nach diesem Monat an' : ''}</p>
              </div>
              <MonthList months={months} />
            </div>
            <div className="flex justify-end border-t border-border pt-3">
              <Button variant="outline" className="gap-2" disabled={stopping} onClick={() => { stopRef.current = true; setStopping(true); }}><Hand className="h-4 w-4" aria-hidden="true" />Anhalten</Button>
            </div>
          </>
        )}

        {phase === 'done' && (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-2xl">Während du delegiert hast</DialogTitle>
              <DialogDescription>
                {result?.months.length ? `${result.months.length === 1 ? 'Ein Monat' : `${result.months.length} Monate`}${result.months.length > 1 ? `, ${result.months[0].label} bis ${last!.label}` : `: ${last!.label}`}.` : 'Kein Monat gespielt.'}
              </DialogDescription>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto space-y-5 py-2 pr-1">
              {result && (
                <aside aria-label="Warum die Berater zurückgeben" className="rounded-xl border border-primary/30 bg-primary/5 p-4">
                  <p className="text-xs font-medium text-muted-foreground">Warum die Berater zurückgeben</p>
                  <p className="font-semibold mt-0.5">{result.stop.text}</p>
                </aside>
              )}
              {result && result.numbers.length > 0 && (
                <section aria-label="Die Zahlen">
                  <h3 className="font-display text-sm font-semibold mb-2">Die Zahlen</h3>
                  <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {result.numbers.map(entry => {
                      const delta = Math.round((entry.after - entry.before) * 10) / 10;
                      return (
                        <div key={entry.label} className="rounded-lg border border-border p-2.5">
                          <dt className="text-xs text-muted-foreground">{entry.label}</dt>
                          <dd className="font-display text-lg font-semibold tabular-nums">{entry.after.toLocaleString('de-DE')}{entry.unit}
                            <span className={cn('ml-1.5 text-xs font-medium', delta > 0 ? 'text-success' : delta < 0 ? 'text-destructive' : 'text-muted-foreground')}>
                              {delta > 0 ? '+' : delta < 0 ? '−' : '±'}{Math.abs(delta).toLocaleString('de-DE')}
                            </span>
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </section>
              )}
              {result && <MonthList months={result.months} />}
            </div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
              {last && <Button variant="outline" onClick={() => { close(false); onReport(); }}>Monatsbilanz {last.label}</Button>}
              <Button onClick={() => close(false)}>Zurück an den Schreibtisch</Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function MonthList({ months }: { months: DelegatedMonth[] }) {
  if (!months.length) return null;
  return (
    <ol className="space-y-4" aria-label="Die Monate">
      {months.map(month => (
        <li key={month.round} className="space-y-1.5">
          <h4 className="font-display text-sm font-semibold">{month.label}</h4>
          <p className="text-sm"><span className="text-muted-foreground">Deine Berater: </span>{month.moves.length ? month.moves.join(' · ') : 'kein Zug, der mehr nützt als schadet.'}</p>
          {month.lines.length > 0 && (
            <ul className="space-y-1">
              {month.lines.map(line => (
                <li key={line.text} className="flex gap-2 text-sm"><ToneIcon tone={line.tone} className="mt-0.5" /><span>{line.text}</span></li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}
