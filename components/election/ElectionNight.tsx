"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Sparkles } from 'lucide-react';
import type { ElectionNight as Night } from '@/lib/game-engine/election';
import { seatLayout } from '@/components/landing/MajorityHemicycle';
import { Mark } from '@/components/common/Mark';
import { ThemeSwitch } from '@/components/ThemeSwitch';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { checkGameMaster, narrate } from '@/lib/game-master-client';

/** Seating from the left of the chair to the right, as in the Bundestag. */
const SEATING = ['LINKE', 'BSW', 'SPD', 'GRUNE', 'SSW', 'CDU', 'FDP', 'AFD'];
const COUNT_MS = 4200;
const LINE_MS = 1700;
const CONSTITUENCIES = 299;

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

const de = (value: number, digits = 1) => value.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const shareText = (value: number) => `${de(value, value < 5 && value >= 4.9 ? 2 : 1)} %`;
const delta = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : '±'}${de(Math.abs(value))}`;

/**
 * Election night as a broadcast (design system: the 2025 opening and the end
 * of the term). The count runs once — the clock from 18:00, the columns
 * growing to the result, the chamber filling seat by seat — then the
 * evening's lines and the chief of staff. Every number is the result itself:
 * no invented forecasts on the way. Reduced motion and "Überspringen" show the
 * result at once. The Game Master may speak the chief of staff's line; the
 * game's own line stands otherwise.
 */
export function ElectionNight({ night, kicker, continueLabel, onContinue, note }: {
  night: Night;
  /** "Wahlabend" or "Wahlabend · Ende der Legislatur". */
  kicker: string;
  continueLabel: string;
  onContinue: () => void;
  /** What the numbers are (official result, or the game's normalised polls). */
  note: string;
}) {
  const [progress, setProgress] = useState(() => (reducedMotion() ? 1 : 0));
  const [linesShown, setLinesShown] = useState(() => (reducedMotion() ? night.lines.length : 0));
  const [aside, setAside] = useState<{ text: string; by?: string }>({ text: night.aside });
  const done = progress >= 1;

  // The count: one orchestrated moment, then the lines one by one.
  useEffect(() => {
    if (done) return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const value = Math.min(1, (now - start) / COUNT_MS);
      setProgress(value);
      if (value < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [done]);
  useEffect(() => {
    if (!done || linesShown >= night.lines.length) return;
    const timer = window.setTimeout(() => setLinesShown(count => count + 1), linesShown === 0 ? 300 : LINE_MS);
    return () => window.clearTimeout(timer);
  }, [done, linesShown, night.lines.length]);

  // The chief of staff, from the Game Master when one answers (text only, checked against the evening's numbers).
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    let alive = true;
    void (async () => {
      if (!(await checkGameMaster())) return;
      const player = night.parties.find(party => party.name === 'SPD');
      const answer = await narrate({
        occasion: 'election', month: night.date, facts: [...night.lines, ...night.majorities.slice(0, 4).map(entry => `Mehrheit: ${entry.names} mit ${entry.seats} von ${night.totalSeats} Sitzen`)],
        standing: player ? `SPD: ${shareText(player.share)}, ${player.seats} Sitze; Mehrheit ab ${night.majority} Sitzen` : `Mehrheit ab ${night.majority} Sitzen`, headlines: false,
      }).catch(() => null);
      if (alive && answer?.aside) setAside({ text: answer.aside, by: answer.provenance.model });
    })();
    return () => { alive = false; };
  }, [night]);

  const eased = 1 - (1 - progress) ** 3;
  const minutes = Math.round(eased * (5 * 60 + 30));
  const clock = `${String(18 + Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')} Uhr`;
  const counted = Math.round(eased * CONSTITUENCIES);
  const tallest = Math.max(...night.parties.map(party => party.share), 1);
  const ordered = useMemo(() => [...night.parties].sort((a, b) => (SEATING.indexOf(a.id) + 99) % 99 - (SEATING.indexOf(b.id) + 99) % 99), [night.parties]);
  const seats = useMemo(() => seatLayout(night.totalSeats), [night.totalSeats]);
  const owners = useMemo(() => ordered.flatMap(party => Array<string>(party.seats).fill(party.color)), [ordered]);
  const filled = Math.round(eased * owners.length);
  const summary = night.parties.map(party => `${party.name} ${shareText(party.share)}${party.delta !== null ? ` (${delta(party.delta)})` : ''}, ${party.seats} Sitze`).join('; ');

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Mark className="h-5 w-9" />
          <span className="inline-flex items-center gap-1.5 rounded-md bg-nein px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-primary-foreground">
            <span className={cn('h-1.5 w-1.5 rounded-full bg-current', !done && 'animate-pulse')} aria-hidden="true" />{done ? 'Ergebnis' : 'Live'}
          </span>
          <span className="text-sm font-semibold">{kicker}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-numeric text-sm text-muted-foreground" aria-hidden="true">{night.date} · {clock}</span>
          <ThemeSwitch />
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1320px] flex-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section className="space-y-4" aria-labelledby="night-title">
          <div className="space-y-1">
            <p className="text-sm font-medium text-muted-foreground" role="status">{done ? 'Ergebnis' : `Auszählung: ${counted} von ${CONSTITUENCIES} Wahlkreisen`}</p>
            <h1 id="night-title" className="font-display text-[clamp(2rem,5vw,3.4rem)] font-bold leading-[1.02]">{night.title}</h1>
          </div>
          <figure className="rounded-2xl border border-border bg-card p-4 sm:p-6">
            <div role="img" aria-label={`Ergebnis: ${summary}`}>
              {/* Columns as on television; on a phone, rows that keep every name and number readable. */}
              <div className="hidden h-[300px] items-end gap-2 sm:flex sm:gap-4">
                {night.parties.map(party => (
                  <div key={party.id} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                    <span className={cn('font-numeric text-lg font-bold transition-opacity duration-500', done ? 'opacity-100' : 'opacity-0')}>{shareText(party.share)}</span>
                    <div className="relative w-full max-w-[72px] rounded-t-md" style={{ height: `${(party.share / tallest) * 230 * eased}px`, background: party.color, opacity: party.out ? 0.45 : 1 }} />
                    <span className="w-full truncate text-center text-sm font-semibold">{party.name}</span>
                    <span className={cn('font-numeric text-xs transition-opacity duration-500', done ? 'opacity-100' : 'opacity-0', party.delta === null ? 'text-muted-foreground' : party.delta >= 0 ? 'text-success' : 'text-destructive')}>{party.delta === null ? 'neu' : delta(party.delta)}</span>
                  </div>
                ))}
              </div>
              <ul className="space-y-2 sm:hidden">
                {night.parties.map(party => (
                  <li key={party.id} className="grid grid-cols-[5.5rem_minmax(0,1fr)_3.6rem_2.6rem] items-center gap-2 text-sm">
                    <span className="truncate font-semibold">{party.name}</span>
                    <span className="h-4 overflow-hidden rounded-sm bg-muted"><span className="block h-full rounded-sm" style={{ width: `${(party.share / tallest) * 100 * eased}%`, background: party.color, opacity: party.out ? 0.45 : 1 }} /></span>
                    <span className={cn('font-numeric text-right font-bold transition-opacity duration-500', done ? 'opacity-100' : 'opacity-0')}>{shareText(party.share)}</span>
                    <span className={cn('font-numeric text-right text-xs transition-opacity duration-500', done ? 'opacity-100' : 'opacity-0', party.delta === null ? 'text-muted-foreground' : party.delta >= 0 ? 'text-success' : 'text-destructive')}>{party.delta === null ? 'neu' : delta(party.delta)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <figcaption className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">{note}</figcaption>
          </figure>
          <ol aria-label="Die Lage am Wahlabend" className="space-y-2">
            {night.lines.slice(0, linesShown).map(line => (
              <li key={line} className="animate-fade-in border-l-4 border-primary bg-card px-4 py-2.5 text-base font-medium shadow-sm">{line}</li>
            ))}
          </ol>
        </section>

        <aside className="space-y-4">
          <figure className="rounded-2xl border border-border bg-card p-4">
            <figcaption className="flex items-baseline justify-between text-sm font-semibold">
              <span>Der {night.title.includes('2025') ? '21.' : 'neue'} Bundestag</span>
              <span className="font-numeric text-muted-foreground">{night.totalSeats} Sitze · Mehrheit {night.majority}</span>
            </figcaption>
            <svg viewBox="0 0 720 404" className="mt-2 h-auto w-full" role="img" aria-label={`Sitzverteilung: ${ordered.filter(party => party.seats).map(party => `${party.name} ${party.seats}`).join(', ')}`}>
              {seats.map((seat, index) => (
                <circle key={index} cx={seat.x} cy={seat.y} r={5.6} style={{ fill: index < filled ? owners[index] : 'var(--color-muted)', transition: 'fill 120ms' }} />
              ))}
              <line x1={360} x2={360} y1={404 - 16 - 118 + 18} y2={404 - 16 - 344 - 14} stroke="var(--color-majority)" strokeWidth={2.5} strokeDasharray="5 4" />
            </svg>
          </figure>
          <section aria-labelledby="majorities-title" className={cn('rounded-2xl border border-border bg-card p-4 transition-opacity duration-500', done ? 'opacity-100' : 'opacity-0')}>
            <h2 id="majorities-title" className="text-sm font-semibold">Rechnerische Mehrheiten</h2>
            <p className="text-xs text-muted-foreground">Ohne Parteien, mit denen eine andere nicht regieren will (Unvereinbarkeiten der Parteien).</p>
            {night.majorities.length ? (
              <ul className="mt-2 space-y-1.5">
                {night.majorities.slice(0, 5).map(entry => (
                  <li key={entry.names} className="flex items-center justify-between gap-2 text-sm">
                    <span className="flex items-center gap-1.5">{entry.parties.map(id => <span key={id} className="h-2.5 w-2.5 rounded-full" style={{ background: night.parties.find(party => party.id === id)?.color }} aria-hidden="true" />)}<span className={cn(entry.parties.includes('SPD') && 'font-semibold')}>{entry.names}</span></span>
                    <span className="font-numeric text-muted-foreground">{entry.seats}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-sm">Keine.</p>}
          </section>
          <figure className={cn('rounded-2xl border border-border bg-muted p-4 transition-opacity duration-500', linesShown >= night.lines.length ? 'opacity-100' : 'opacity-0')}>
            <figcaption className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <span>Ihre Büroleiterin</span>
              {aside.by && <span className="inline-flex items-center gap-1 font-normal normal-case tracking-normal" title={`Geschrieben vom Game Master (${aside.by})`}><Sparkles className="h-3 w-3" aria-hidden="true" />KI</span>}
            </figcaption>
            <blockquote className="mt-1 text-base">{aside.text}</blockquote>
          </figure>
          <div className="flex flex-wrap gap-2">
            <Button size="lg" className="group h-12" onClick={onContinue}>{continueLabel}<ChevronRight className="ml-1 h-5 w-5 transition-transform group-hover:translate-x-1" aria-hidden="true" /></Button>
            {!(done && linesShown >= night.lines.length) && <Button size="lg" variant="ghost" className="h-12" onClick={() => { setProgress(1); setLinesShown(night.lines.length); }}>Überspringen</Button>}
          </div>
        </aside>
      </main>
    </div>
  );
}
