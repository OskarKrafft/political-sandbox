"use client";

import { AlertTriangle, ArrowRight, CheckCircle2, Sparkles, TrendingDown, TrendingUp, Eye } from 'lucide-react';
import type { Insight, InsightAction, InsightTone, InsightVisual } from '@/lib/game-engine/insights';
import { Button } from '@/components/ui/button';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { cn } from '@/lib/utils';
import { ModelText } from '@/components/game/GlossaryText';
import { withoutNumbers } from '@/lib/text/model-numbers';

const de = (value: number, digits = 1) => value.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const signed = (value: number, digits = 1) => `${value >= 0 ? '+' : '−'}${de(Math.abs(value), digits)}`;

/** Each tone has an icon and a word as well as a colour (status is never colour alone). */
const TONE: Record<InsightTone, { word: string; icon: typeof AlertTriangle; bar: string; text: string }> = {
  danger: { word: 'Gefahr', icon: AlertTriangle, bar: 'bg-destructive', text: 'text-destructive' },
  warning: { word: 'Handlungsbedarf', icon: TrendingDown, bar: 'bg-warning', text: 'text-warning' },
  opportunity: { word: 'Chance', icon: Sparkles, bar: 'bg-primary', text: 'text-primary' },
  notice: { word: 'Im Blick', icon: Eye, bar: 'bg-foreground/55', text: 'text-muted-foreground' },
  progress: { word: 'Auf Kurs', icon: CheckCircle2, bar: 'bg-success', text: 'text-success' },
};

/**
 * Where a number stands on the way to the player's target (a bullet chart): the
 * start as a tick, the way so far as a bar (green towards the target, red away
 * from it), the target as a line, and underneath the pace needed against the
 * pace so far, in words and arrows.
 */
function Track({ visual }: { visual: Extract<InsightVisual, { kind: 'track' }> }) {
  const low = Math.min(visual.start, visual.value, visual.target);
  const high = Math.max(visual.start, visual.value, visual.target);
  const pad = (high - low) * 0.15 || Math.abs(high) * 0.1 || 1;
  const min = low - pad;
  const max = high + pad;
  const at = (value: number) => `${((value - min) / (max - min)) * 100}%`;
  const towards = Math.sign(visual.target - visual.start) === Math.sign(visual.value - visual.start) || visual.value === visual.start;
  const fmt = (value: number) => `${de(value, visual.digits)}${visual.unit}`;
  const tooSlow = visual.needed !== null && visual.recent !== null && Math.sign(visual.needed) * visual.recent < Math.abs(visual.needed) * 0.9;
  return (
    <div className="space-y-1.5" role="img" aria-label={`Start ${fmt(visual.start)}, heute ${fmt(visual.value)}, Ziel ${fmt(visual.target)}`}>
      <div className="relative h-7">
        <div className="absolute inset-x-0 top-3 h-1.5 rounded-full bg-muted" />
        <div className={cn('absolute top-3 h-1.5 rounded-full', towards ? 'bg-success' : 'bg-destructive')}
          style={{ left: at(Math.min(visual.start, visual.value)), width: `calc(${at(Math.max(visual.start, visual.value))} - ${at(Math.min(visual.start, visual.value))})` }} />
        <span title={`Start: ${fmt(visual.start)}`} className="absolute top-2 h-3.5 w-0.5 -translate-x-1/2 bg-muted-foreground/60" style={{ left: at(visual.start) }} />
        <span title={`Heute: ${fmt(visual.value)}`} className="absolute top-[7px] h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-card bg-foreground shadow" style={{ left: at(visual.value) }} />
        <span title={`Ziel: ${fmt(visual.target)}`} className="absolute top-0 h-7 w-0.5 -translate-x-1/2 bg-foreground" style={{ left: at(visual.target) }} />
        <span className={cn('absolute -top-0.5 whitespace-nowrap text-[10px] font-semibold', (visual.target - min) / (max - min) > 0.7 ? '-translate-x-[calc(100%+6px)]' : 'translate-x-1.5')} style={{ left: at(visual.target) }}>Ziel {fmt(visual.target)}</span>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-muted-foreground">
        <span>Start {fmt(visual.start)} · heute <strong className="text-foreground">{fmt(visual.value)}</strong></span>
        {visual.needed !== null && <span>nötig {signed(visual.needed, visual.digits + 1)} pro Monat</span>}
        {visual.recent !== null && (
          <span className={cn('inline-flex items-center gap-1 font-medium', tooSlow ? 'text-destructive' : 'text-success')}>
            {visual.recent >= 0 ? <TrendingUp className="h-3 w-3" aria-hidden="true" /> : <TrendingDown className="h-3 w-3" aria-hidden="true" />}
            zuletzt {signed(visual.recent, visual.digits + 1)} pro Monat{tooSlow ? ' – zu langsam' : ''}
          </span>
        )}
      </div>
    </div>
  );
}

/** A number against the line at which the world acts: the zone beyond the line hatched, the number as a meter. */
function Line({ visual }: { visual: Extract<InsightVisual, { kind: 'line' }> }) {
  const at = (value: number) => `${Math.max(0, Math.min(100, ((value - visual.min) / (visual.max - visual.min)) * 100))}%`;
  const digits = visual.unit ? 1 : 0;
  const fmt = (value: number) => `${de(value, digits)}${visual.unit ?? ''}`;
  const beyond = visual.dangerAbove ? visual.value > visual.line : visual.value < visual.line;
  const close = beyond || Math.abs(visual.value - visual.line) < (visual.max - visual.min) * 0.12;
  return (
    <div className="space-y-1.5" role="img" aria-label={`${visual.valueLabel ?? 'Heute'} ${fmt(visual.value)}, ${visual.lineLabel ?? 'Grenze'} ${fmt(visual.line)}`}>
      <div className="relative h-6">
        <div className="absolute inset-x-0 top-2.5 h-2 overflow-hidden rounded-full bg-muted">
          <div className={cn('kpi-fill absolute inset-y-0 left-0 rounded-full', close ? 'bg-destructive' : 'bg-warning')} style={{ width: at(visual.value) }} />
          {visual.dangerAbove
            ? <div className="kpi-danger absolute inset-y-0 right-0" style={{ left: at(visual.line) }} />
            : <div className="kpi-danger absolute inset-y-0 left-0" style={{ width: at(visual.line) }} />}
        </div>
        <span title={`${visual.lineLabel ?? 'Grenze'}: ${fmt(visual.line)}`} className="absolute top-0 h-6 w-0.5 -translate-x-1/2 bg-destructive" style={{ left: at(visual.line) }} />
      </div>
      <p className="text-[11px] text-muted-foreground">
        {visual.valueLabel ?? 'heute'} <strong className="text-foreground">{fmt(visual.value)}</strong> · {visual.lineLabel ?? 'Grenze'} {fmt(visual.line)} · {beyond ? 'darüber' : 'Abstand'} {fmt(Math.abs(visual.value - visual.line))}
        {visual.perMonth !== null && Math.abs(visual.perMonth) >= 0.05 && <> · zuletzt {signed(visual.perMonth)} pro Monat</>}
      </p>
    </div>
  );
}

/** Votes for, against the votes needed: Ja blue, the majority as a line. */
function Votes({ visual }: { visual: Extract<InsightVisual, { kind: 'votes' }> }) {
  const at = (value: number) => `${(value / visual.total) * 100}%`;
  return (
    <div className="space-y-1.5" role="img" aria-label={`${visual.body}: ${visual.yes} Stimmen dafür, ${visual.required} nötig, von ${visual.total}`}>
      <div className="relative h-6">
        <div className="absolute inset-x-0 top-2.5 h-2 overflow-hidden rounded-full bg-muted">
          <div className="kpi-fill absolute inset-y-0 left-0 rounded-full" style={{ width: at(visual.yes), background: 'var(--color-ja)' }} />
        </div>
        <span title={`Mehrheit: ${visual.required}`} className="absolute top-0 h-6 w-0.5 -translate-x-1/2 bg-foreground" style={{ left: at(visual.required) }} />
      </div>
      <p className="text-[11px] text-muted-foreground">{visual.body}: <strong className="text-foreground">{visual.yes}</strong> dafür, {visual.required} nötig, es fehlen <strong className="text-foreground">{Math.max(0, visual.required - visual.yes)}</strong></p>
    </div>
  );
}

function Visual({ visual }: { visual: InsightVisual }) {
  if (visual.kind === 'track') return <Track visual={visual} />;
  if (visual.kind === 'line') return <Line visual={visual} />;
  return <Votes visual={visual} />;
}

/** One finding: what the numbers say, what follows, a small picture, and the moves that answer it. */
export function InsightCard({ insight, onAction, index = 0, here, level = 4 }: {
  insight: Insight; onAction: (action: InsightAction) => void; index?: number; here?: string;
  /** The heading level of the finding's title, one below the list's. */
  level?: 3 | 4;
}) {
  const Title = `h${level}` as const;
  const tone = TONE[insight.tone];
  const Icon = tone.icon;
  // The forecast behind a move is said in words where the move is chosen.
  const simple = useDetailLevel() === 'simple';
  // A link to the screen the player is already on leads nowhere.
  const actions = insight.actions.filter(action => !(action.kind === 'area' && action.view === here));
  return (
    <li className="rise-in relative overflow-hidden rounded-xl border border-border bg-card p-4 pl-5" style={{ ['--i' as string]: index }} aria-label={`${tone.word}: ${withoutNumbers(insight.title)}`}>
      <span className={cn('absolute inset-y-0 left-0 w-1', tone.bar)} aria-hidden="true" />
      <p className={cn('flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide', tone.text)}><Icon className="h-3.5 w-3.5" aria-hidden="true" />{tone.word}</p>
      <Title className="mt-1 font-semibold leading-snug"><ModelText text={insight.title} /></Title>
      <p className="mt-1 text-sm text-muted-foreground"><ModelText text={insight.detail} /></p>
      {insight.visual && <div className="mt-3"><Visual visual={insight.visual} /></div>}
      {actions.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          {actions.map((action, position) => (
            <Button key={`${action.kind}:${action.label}`} size="sm" variant={position === 0 && action.kind !== 'area' ? 'default' : action.kind === 'area' ? 'ghost' : 'outline'}
              // A link to a dossier reads as a link: no padding, so it lines up whether it sits beside a button or below.
              className={cn('h-auto min-h-8 gap-1.5 whitespace-normal py-1.5 text-left', action.kind === 'area' && 'px-0 hover:bg-transparent hover:underline')} onClick={() => onAction(action)}>
              <span>{action.label}{action.kind === 'card' && action.expected && !simple ? <span className="font-normal opacity-80"> · {action.expected}</span> : null}</span>
              {action.kind === 'area' && <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
            </Button>
          ))}
        </div>
      )}
    </li>
  );
}

/**
 * "Lagebeurteilung" (October 28: actionable analysis): the findings for a
 * screen, most urgent first, each ending in the moves that answer it.
 */
export function InsightList({ items, onAction, title = 'Was die Lage von dir verlangt', lead, limit, here, level = 3, className }: {
  items: Insight[]; onAction: (action: InsightAction) => void; title?: string; lead?: string; limit?: number;
  /** The screen the list stands on: links back to it are left out. */
  here?: string;
  /** The list's heading level: 2 where it opens a dossier, 3 inside the month. */
  level?: 2 | 3;
  className?: string;
}) {
  if (!items.length) return null;
  const Heading = `h${level}` as const;
  const shown = limit ? items.slice(0, limit) : items;
  return (
    <section aria-label="Lagebeurteilung" className={cn('space-y-3', className)}>
      <div>
        <Heading className="font-display text-lg font-semibold">{title}</Heading>
        {lead && <p className="text-sm text-muted-foreground">{lead}</p>}
      </div>
      <ul className={cn('grid gap-3', shown.length > 1 && 'lg:grid-cols-2')}>
        {shown.map((insight, index) => <InsightCard key={insight.id} insight={insight} onAction={onAction} index={index} here={here} level={level === 2 ? 3 : 4} />)}
      </ul>
      {limit && items.length > limit && <p className="text-xs text-muted-foreground">{items.length - limit === 1 ? 'Ein weiterer Befund steht in den anderen Bereichen.' : `Weitere ${items.length - limit} Befunde stehen in den anderen Bereichen.`}</p>}
    </section>
  );
}
