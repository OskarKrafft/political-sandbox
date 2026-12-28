"use client";

/**
 * The month in numbers as something to handle (owner, December 22, 2026: "kreativere und interaktivere Darstellungen"):
 * whoever judges the player stands as a figure on a track, steps from last month's place to this month's, and stands
 * nearer or farther from the edge at which the world acts. A tap on a figure says why it moved; the handle below takes
 * all of them back through the months, by hand and in both directions. A projection: values, reasons and thresholds are
 * the world's own.
 */

import { useEffect, useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { ReportLine } from '@/lib/game-engine/briefing';
import { goodChange, type Kpi, type KpiTone } from '@/lib/game-engine/cockpit';
import type { MonthCourse } from '@/lib/game-engine/month-course';
import { PARTY_COLORS } from '@/lib/types/enums';
import { Figure } from '@/components/common/Figure';
import { MonthHandle } from '@/components/common/MonthHandle';
import { prefersReducedMotion } from '@/lib/motion';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { cn } from '@/lib/utils';
import { GlossaryText } from './GlossaryText';

const fmt = (value: number, digits: number) => value.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const TONE: Record<KpiTone, string> = { good: 'text-success', ok: 'text-muted-foreground', warn: 'text-warning', bad: 'text-destructive' };
/** The month opens on last month's places; then everyone takes their step. */
const STEP_AFTER_MS = 700;

export function MonthStage({ kpis, course, reasons, partner, openAtFirst }: {
  kpis: Kpi[];
  course: MonthCourse;
  /** Why a number moved this month, by the number's id. */
  reasons: Record<string, ReportLine | undefined>;
  /** The partner in the player's coalition: the figure behind its stability. */
  partner: string | null;
  /** The numbers whose reason stands open from the start. */
  openAtFirst: string[];
}) {
  const [ago, setAgo] = useState(0);
  const [stepped, setStepped] = useState(prefersReducedMotion);
  useEffect(() => { const timer = window.setTimeout(() => setStepped(true), STEP_AFTER_MS); return () => window.clearTimeout(timer); }, []);
  const [open, setOpen] = useState(openAtFirst);
  const now = ago === 0;
  const decided = now ? [] : course.decided(ago);
  const last = course.months;
  const name = (back: number) => (back === last ? 'Zum Start' : `Ende ${course.label(back)}`);
  const move = (to: number) => { setStepped(true); setAgo(to); };
  return (
    <section aria-label="Wo du stehst" className="rounded-xl bg-background/60 px-3 pb-2 pt-3 sm:px-4">
      <ul aria-label="Der Monat in Zahlen" >
        {kpis.map(kpi => (
          <Row key={kpi.id} kpi={kpi} course={course} ago={ago} stepped={stepped} reason={reasons[kpi.id]} color={colorOf(kpi.id, partner)}
            open={open.includes(kpi.id)} onToggle={() => { if (!now) return move(0); setOpen(current => (current.includes(kpi.id) ? current.filter(id => id !== kpi.id) : [...current, kpi.id])); }} />
        ))}
      </ul>
      {last >= 2 && (
        <div className="mt-2 border-t border-border/60">
          <MonthHandle ago={ago} last={last} onMove={move} label="Zurück durch die Monate" name={name(ago)}>
            {!now && ago < last ? <>{decided.length ? decided.slice(0, 2).join(' · ') : 'nichts entschieden'}{decided.length > 2 && ` · ${decided.length - 2} weitere`}</> : undefined}
          </MonthHandle>
        </div>
      )}
    </section>
  );
}

function colorOf(id: string, partner: string | null): string {
  const party = id === 'coalition.stability' ? partner : /^(poll|members|satisfaction)\./.test(id) ? id.split('.')[1] : null;
  return (party && (PARTY_COLORS as Record<string, string>)[party]) || 'var(--color-foreground)';
}

function Row({ kpi, course, ago, stepped, reason, color, open, onToggle }: {
  kpi: Kpi; course: MonthCourse; ago: number; stepped: boolean; reason?: ReportLine; color: string; open: boolean; onToggle: () => void;
}) {
  const panel = useId();
  // At „Einfach“ an index of the model is its place on the track, its word and which way it went (`KpiStrip` says it the same way).
  const plain = useDetailLevel() === 'simple' && !kpi.unit;
  const label = plain ? kpi.plainLabel ?? kpi.label : kpi.label;
  const { at, from, to } = course.rows[kpi.id];
  const now = ago === 0;
  const value = now ? kpi.value : at(ago);
  const before = at(ago + 1);
  const change = value !== null && before !== null ? value - before : null;
  const delta = change !== null && Math.abs(change) >= 10 ** -kpi.digits / 2 ? change : null;
  const place = (point: number) => Math.min(100, Math.max(0, ((point - from) / (to - from)) * 100));
  const standing = !stepped && before !== null ? before : value;
  const danger = now ? kpi.meter.danger : undefined;
  const election = kpi.meter.reference;
  const inside = (point: number) => point > from && point < to;
  return (
    <li>
      <button type="button" onClick={onToggle} aria-expanded={open && now} aria-controls={open && now ? panel : undefined}
        aria-label={plain ? `${label}: ${now ? `${kpi.status.word}, ` : ''}${delta === null ? 'unverändert' : delta > 0 ? 'gestiegen' : 'gesunken'}` : `${label}: ${value === null ? 'keine Angabe' : `${fmt(value, kpi.digits)}${kpi.unit}`}${delta !== null ? `, ${delta > 0 ? 'plus' : 'minus'} ${fmt(Math.abs(delta), kpi.digits)}` : value === null ? '' : ', unverändert'}${now ? `, ${kpi.status.word}` : ''}`}
        className="grid w-full grid-cols-[6.6rem_minmax(0,1fr)_3.3rem_1rem] items-end gap-x-1.5 rounded-md pt-1.5 text-left focus-visible:outline-2 focus-visible:outline-primary sm:grid-cols-[11rem_minmax(0,1fr)_4rem_1rem] sm:gap-x-3">
        <span className="min-w-0 pb-0.5">
          <span className="block text-[13px] font-semibold leading-tight">{label}</span>
          <span className={cn('block text-[11px] font-medium leading-tight', TONE[kpi.status.tone])}>{now ? kpi.status.word : <>&nbsp;</>}</span>
        </span>
        <span className="relative block h-10 border-b border-input" aria-hidden="true">
          {danger && danger.at > from && <span className="stage-edge absolute bottom-0 left-0 h-full border-r-2 border-destructive" style={{ width: `${place(danger.at)}%` }} />}
          {election && inside(election.at) && <span className="absolute bottom-0 h-3 w-0.5 bg-muted-foreground" style={{ left: `${place(election.at)}%` }} />}
          {before !== null && value !== null && <span className="absolute bottom-px -ml-[10px] text-muted-foreground opacity-50" style={{ left: `${place(before)}%` }}><Figure open className="h-8" /></span>}
          {standing !== null && (
            <span className="absolute bottom-px transition-[left] duration-700 ease-in-out" style={{ left: `${place(standing)}%` }}>
              <span key={stepped && delta !== null ? 'stepped' : 'standing'} className={cn('-ml-[10px] block', stepped && delta !== null && 'figure-hop')}><Figure color={color} className="h-8" /></span>
            </span>
          )}
        </span>
        <span className="pb-0.5 text-right">
          {plain ? <span className={cn('block pb-1 text-base leading-none', delta === null ? 'text-muted-foreground' : goodChange(kpi, delta) ? 'text-success' : 'text-destructive')}>{value === null ? '–' : delta === null ? '=' : delta > 0 ? '▲' : '▼'}</span> : <>
          <span className="block font-numeric text-lg font-semibold leading-none">{value === null ? '–' : `${fmt(value, kpi.digits)}${kpi.unit}`}</span>
          <span className={cn('mt-0.5 block font-numeric text-[11px] font-semibold leading-none', delta === null ? 'text-muted-foreground' : goodChange(kpi, delta) ? 'text-success' : 'text-destructive')}>
            {value === null ? '' : delta === null ? '±0' : `${delta > 0 ? '▲' : '▼'}${fmt(Math.abs(delta), kpi.digits)}`}
          </span></>}
        </span>
        <ChevronDown aria-hidden className={cn('mb-2.5 size-4 text-muted-foreground transition-transform', open && now && 'rotate-180')} />
      </button>
      {open && (
        // This month's reason is not a past month's: it steps out of sight there, and keeps its room, so that the handle stays under the finger.
        <div id={panel} className={cn('space-y-1 pb-2 pt-1.5 text-[13px] leading-relaxed text-muted-foreground', !now && 'invisible')}>
          <p className="text-foreground"><GlossaryText text={reason?.detail ?? (delta === null ? 'Diesen Monat hat sich hier kaum etwas bewegt.' : kpi.drivers)} /></p>
          {kpi.meter.danger && <p><GlossaryText text={plain ? kpi.meter.danger.plain : kpi.meter.danger.text} /></p>}
          {election && <p>{election.label}.</p>}
        </div>
      )}
    </li>
  );
}
