"use client";

/**
 * Small building blocks the concept-art screens share (round 5): the eyebrow
 * over a serif title with one italic accent word, a panel, a segmented
 * switch, numbered choices and the dashed "Eigener Zug" that hands the
 * player's own words to the Game Master. They use the theme's semantic
 * tokens only, so the app shell's palette (v5) reaches them without changes.
 */

import { useState, type ReactNode } from 'react';
import { Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-[11px] font-semibold uppercase tracking-[0.16em] text-primary', className)}>{children}</p>;
}

/** "Wer trägt <em>was?</em>": an eyebrow, a serif title with an italic accent, and an optional slot on the right. */
export function ScreenHeader({ eyebrow, title, accent, after, right, className }: {
  eyebrow: ReactNode; title: string; accent?: string; after?: string; right?: ReactNode; className?: string;
}) {
  return (
    <header className={cn('flex flex-wrap items-end justify-between gap-4', className)}>
      <div className="min-w-0">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h2 className="mt-1 font-serif text-3xl leading-tight tracking-tight sm:text-[2.6rem]">
          {title}{accent && <> <em className="font-serif italic text-primary">{accent}</em></>}{after && <> {after}</>}
        </h2>
      </div>
      {right && <div className="flex flex-wrap items-center gap-3">{right}</div>}
    </header>
  );
}

export function Panel({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return <section aria-label={label} className={cn('rounded-2xl border border-border bg-card p-4 sm:p-5', className)}>{children}</section>;
}

/** A small uppercase heading inside a panel. */
export function PanelTitle({ children, right, className }: { children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <div className={cn('mb-3 flex items-baseline justify-between gap-3', className)}>
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{children}</h3>
      {right && <span className="text-xs text-muted-foreground">{right}</span>}
    </div>
  );
}

/** Sub-views of a screen as a row of text tabs with an underline (desktop) that scrolls on a phone. */
export function SubTabs<T extends string>({ value, onChange, items, label }: {
  value: T; onChange: (value: T) => void; items: { value: T; label: string; badge?: number | null }[]; label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-border">
      {items.map(item => (
        <button key={item.value} type="button" role="tab" aria-selected={value === item.value} onClick={() => onChange(item.value)}
          className={cn('relative shrink-0 px-3 py-2.5 text-sm transition-colors', value === item.value ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}>
          {item.label}
          {item.badge ? <span aria-hidden="true" className="ml-1.5 text-xs tabular-nums text-primary">{item.badge}</span> : null}
          {value === item.value && <span aria-hidden="true" className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" />}
        </button>
      ))}
    </div>
  );
}

/** A pill-shaped segmented switch ("Heute · Woche · Monat", "Bund · Länder · Kommunen"). */
export function Segmented<T extends string>({ value, onChange, items, label, className }: {
  value: T; onChange: (value: T) => void; items: { value: T; label: string }[]; label: string; className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('inline-flex rounded-xl border border-border bg-card p-1', className)}>
      {items.map(item => (
        <button key={item.value} type="button" role="radio" aria-checked={value === item.value} onClick={() => onChange(item.value)}
          className={cn('rounded-lg px-3 py-1.5 text-xs font-medium transition-colors', value === item.value ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground')}>
          {item.label}
        </button>
      ))}
    </div>
  );
}

/** A numbered choice ("01 Selbst ans Pult"): number, title, one line of what follows. */
export function NumberedChoice({ index, title, hint, detail, selected, disabled, onClick, className }: {
  index: number; title: ReactNode; hint?: ReactNode; detail?: ReactNode; selected?: boolean; disabled?: boolean; onClick?: () => void; className?: string;
}) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} aria-pressed={selected}
      className={cn('group flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        selected ? 'border-primary/60 bg-primary/10' : 'border-border bg-background/40 hover:border-primary/40 hover:bg-primary/5', className)}>
      <span className={cn('font-serif text-xl leading-none tabular-nums', selected ? 'text-primary' : 'text-muted-foreground')}>{String(index).padStart(2, '0')}</span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold leading-snug">{title}</span>
        {hint && <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span>}
        {detail && <span className="mt-1 block text-xs text-muted-foreground/80">{detail}</span>}
      </span>
    </button>
  );
}

/**
 * The dashed "Eigener Zug" (concept art: every choice has one): the player
 * writes what they would do instead, in their own words; the Game Master
 * translates it into the rules of the world. Here it only hands the text on.
 */
export function GmMove({ index, title = 'Eigener Zug', hint, suggestion, onSubmit, compact, className }: {
  index?: number; title?: string; hint: string; suggestion?: string; onSubmit: (text: string) => void; compact?: boolean; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(suggestion ?? '');
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}
        className={cn('flex w-full items-start gap-3 rounded-xl border border-dashed border-primary/50 bg-primary/[0.03] p-3 text-left transition-colors hover:bg-primary/[0.07]', className)}>
        {index !== undefined && <span className="font-serif text-xl leading-none tabular-nums text-primary">{String(index).padStart(2, '0')}</span>}
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-primary">{title}</span>
          {!compact && <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span>}
        </span>
      </button>
    );
  }
  return (
    <form className={cn('space-y-2 rounded-xl border border-dashed border-primary/60 bg-primary/[0.05] p-3', className)}
      onSubmit={event => { event.preventDefault(); if (text.trim()) onSubmit(text.trim()); }}>
      <label className="flex items-center gap-2 text-sm font-semibold text-primary">
        <Sparkles className="h-4 w-4" aria-hidden="true" />{title}
      </label>
      <textarea autoFocus value={text} onChange={event => setText(event.target.value)} rows={3} placeholder={hint}
        className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      <p className="text-xs text-muted-foreground">Der Game Master übersetzt deinen Zug in die Regeln der Welt. Er ändert keine Zahlen direkt.</p>
      <div className="flex gap-2">
        <button type="submit" disabled={!text.trim()} className="rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">An den Game Master</button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground">Abbrechen</button>
      </div>
    </form>
  );
}

/** A thin bar of shares (wings, delegates): each part a colour, with an optional hatched "open" part. */
export function ShareBar({ parts, className, height = 'h-1.5' }: { parts: { share: number; className: string; label?: string }[]; className?: string; height?: string }) {
  return (
    <div className={cn('flex w-full gap-0.5 overflow-hidden rounded-full', height, className)} role="img" aria-label={parts.filter(part => part.label).map(part => `${part.label}: ${Math.round(part.share * 100)} %`).join(', ')}>
      {parts.filter(part => part.share > 0).map((part, index) => <span key={index} className={cn('h-full', part.className)} style={{ width: `${part.share * 100}%` }} />)}
    </div>
  );
}

/** The hatch the concept art uses for "offen" (undecided). */
export const HATCH = 'bg-[repeating-linear-gradient(135deg,color-mix(in_srgb,var(--color-muted-foreground)_60%,transparent)_0_2px,transparent_2px_6px)]';
