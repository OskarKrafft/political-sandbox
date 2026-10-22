"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

export interface HemicycleParty {
  id: string;
  label: string;
  seats: number;
  /** CSS colour (a token reference such as `var(--color-party-spd)` is fine). */
  color: string;
}

export interface Seat { x: number; y: number }

const WIDTH = 720;
const HEIGHT = 404;
const CENTER_X = WIDTH / 2;
const CENTER_Y = HEIGHT - 16;
const INNER = 118;
const OUTER = 344;
const ROWS = 12;
const SEAT_RADIUS = 5.6;

/**
 * Seat positions of a parliament as a hemicycle, ordered from the left end to
 * the right end (by angle, then from the inside out), so that consecutive
 * seats form a party's wedge.
 */
export function seatLayout(total: number): Seat[] {
  const radii = Array.from({ length: ROWS }, (_, row) => INNER + (OUTER - INNER) * (row / (ROWS - 1)));
  const sum = radii.reduce((acc, radius) => acc + radius, 0);
  const perRow = radii.map(radius => Math.floor((total * radius) / sum));
  // Hand out the remainder to the outer rows, which have the most room.
  for (let row = ROWS - 1, left = total - perRow.reduce((a, b) => a + b, 0); left > 0; row = (row - 1 + ROWS) % ROWS, left--) perRow[row]++;
  const seats: (Seat & { angle: number; radius: number })[] = [];
  radii.forEach((radius, row) => {
    const count = perRow[row];
    for (let index = 0; index < count; index++) {
      const angle = Math.PI * (1 - (index + 0.5) / count);
      seats.push({ x: CENTER_X + radius * Math.cos(angle), y: CENTER_Y - radius * Math.sin(angle), angle, radius });
    }
  });
  return seats
    .sort((a, b) => b.angle - a.angle || a.radius - b.radius)
    .map(({ x, y }) => ({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }));
}

/** Which party sits on each seat: the coalition first (from the left), then everybody else. */
export function seatOwners(parties: HemicycleParty[], coalition: string[]): string[] {
  const chosen = parties.filter(party => coalition.includes(party.id));
  const rest = parties.filter(party => !coalition.includes(party.id));
  return [...chosen, ...rest].flatMap(party => Array<string>(party.seats).fill(party.id));
}

/** The seats a coalition holds and whether that is a majority. */
export function coalitionSeats(parties: HemicycleParty[], coalition: string[], majority: number) {
  const seats = parties.filter(party => coalition.includes(party.id)).reduce((acc, party) => acc + party.seats, 0);
  return { seats, majority: seats >= majority, missing: Math.max(0, majority - seats) };
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** A number that counts to its new value (instantly with reduced motion). */
function useCountUp(target: number, duration = 520): number {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (prefersReducedMotion()) {
      from.current = target;
      const frame = requestAnimationFrame(() => setShown(target));
      return () => cancelAnimationFrame(frame);
    }
    const start = performance.now();
    const origin = from.current;
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - progress) ** 3;
      const value = Math.round(origin + (target - origin) * eased);
      setShown(value);
      from.current = value;
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return shown;
}

/**
 * The landing page's hero: the Bundestag of 2025, in which visitors put
 * parties together until they reach a majority. The coalition fills the
 * chamber from the left; a majority crosses the gold line in the middle.
 * Seat arithmetic only – whether a coalition forms is decided in the game.
 */
export function MajorityHemicycle({ parties, majority, initialCoalition }: {
  parties: HemicycleParty[];
  majority: number;
  initialCoalition: string[];
}) {
  const t = useTranslations('LandingPage.hemicycle');
  const total = parties.reduce((acc, party) => acc + party.seats, 0);
  const seats = useMemo(() => seatLayout(total), [total]);
  // The chamber first appears as it sits; then the coalition forms (one orchestrated moment).
  const [coalition, setCoalition] = useState<string[]>(() => (prefersReducedMotion() ? initialCoalition : []));
  const touched = useRef(false);
  useEffect(() => {
    if (coalition.length || touched.current) return;
    const timer = window.setTimeout(() => { if (!touched.current) setCoalition(initialCoalition); }, 1500);
    return () => window.clearTimeout(timer);
  }, [coalition.length, initialCoalition]);

  const owners = useMemo(() => seatOwners(parties, coalition), [parties, coalition]);
  const color = useMemo(() => new Map(parties.map(party => [party.id, party.color])), [parties]);
  const result = coalitionSeats(parties, coalition, majority);
  // Before a coalition forms, the number is the chamber; then the coalition's share of it.
  const count = useCountUp(coalition.length ? result.seats : total);
  const toggle = (id: string) => {
    touched.current = true;
    setCoalition(current => (current.includes(id) ? current.filter(entry => entry !== id) : [...current, id]));
  };
  const names = parties.filter(party => coalition.includes(party.id)).map(party => party.label);
  const verdict = !coalition.length ? t('pick')
    : result.majority ? t('majority', { seats: result.seats, majority })
    : t('missing', { missing: result.missing });

  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full h-auto overflow-visible" role="img"
        aria-label={t('summary', { total, majority, coalition: names.length ? names.join(' + ') : '–', seats: result.seats })}>
        {seats.map((seat, index) => {
          const owner = owners[index];
          const inCoalition = !coalition.length || coalition.includes(owner);
          return (
            <circle
              key={index}
              cx={seat.x}
              cy={seat.y}
              r={SEAT_RADIUS}
              className="landing-seat"
              style={{
                fill: inCoalition ? color.get(owner) : 'var(--color-landing-idle)',
                ['--i' as string]: index,
              }}
            />
          );
        })}
        {/* The majority line: a coalition that holds a majority reaches past the middle. */}
        <line x1={CENTER_X} x2={CENTER_X} y1={CENTER_Y - INNER + 18} y2={CENTER_Y - OUTER - 18} className="landing-majority-line" />
        <text x={CENTER_X} y={CENTER_Y - OUTER - 26} textAnchor="middle" className="landing-majority-label">{majority}</text>
        <text x={CENTER_X} y={CENTER_Y - 34} textAnchor="middle" className="landing-count" aria-hidden="true">{count}</text>
        <text x={CENTER_X} y={CENTER_Y - 6} textAnchor="middle" className="landing-count-label" aria-hidden="true">{coalition.length ? t('ofSeats', { total }) : t('chamber')}</text>
      </svg>

      <div role="group" aria-label={t('partiesLabel')} className="mt-5 flex flex-wrap justify-center gap-2">
        {parties.map(party => {
          const pressed = coalition.includes(party.id);
          return (
            <button
              key={party.id}
              type="button"
              aria-pressed={pressed}
              onClick={() => toggle(party.id)}
              className={cn(
                'inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                pressed ? 'border-foreground/80 bg-foreground text-background' : 'border-border bg-card text-foreground hover:border-foreground/40',
              )}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: party.color }} aria-hidden="true" />
              {party.label}
              <span className={cn('tabular-nums text-xs', pressed ? 'text-background/70' : 'text-muted-foreground')}>{party.seats}</span>
            </button>
          );
        })}
      </div>
      <figcaption className="mt-4 text-center">
        <p className={cn('text-sm font-semibold', coalition.length && result.majority ? 'text-success' : 'text-foreground')} aria-live="polite">{verdict}</p>
        <p className="mt-1 text-xs text-muted-foreground max-w-sm mx-auto">{t('note')}</p>
      </figcaption>
    </figure>
  );
}
