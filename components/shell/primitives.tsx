"use client";

/**
 * The shell's building blocks (concept art round 5, palette v5, December 15, 2026). Every screen of the app frame uses
 * these instead of its own styles, so the calm look stays one look: a dark neutral base, one sage accent, paper used
 * sparingly, colour only for yes / no / open / own party. Documented in docs/ai_context/design_system.md.
 */

import { useId, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import { ArrowRight, Mic } from 'lucide-react';
import { OwnMoveIcon as Sparkles } from '@/components/look/OwnMoveIcon';
import { cn } from '@/lib/utils';

/** The small uppercase label above a title or a panel ("Lage · Monat 9 von 50"). */
export function Eyebrow({ children, tone = 'accent', className, as: Tag = 'p' }: { children: ReactNode; tone?: 'accent' | 'muted'; className?: string; as?: 'p' | 'h2' | 'h3' | 'span' }) {
  return <Tag className={cn('eyebrow', tone === 'muted' && 'text-muted-foreground', className)}>{children}</Tag>;
}

/** One word of a serif title set in italic sage: "Die Länder <Accent>zögern</Accent>." */
export function Accent({ children }: { children: ReactNode }) {
  return <em data-slot="accent" className="font-serif italic text-primary">{children}</em>;
}

/** A screen's head: eyebrow, serif title, an optional line under it and a slot on the right (numbers, a switch). */
export function PageHeader({ eyebrow, title, lead, right, className, id }: {
  eyebrow?: ReactNode; title: ReactNode; lead?: ReactNode; right?: ReactNode; className?: string; id?: string;
}) {
  return (
    <header data-slot="page-head" className={cn('flex flex-wrap items-end justify-between gap-x-8 gap-y-4', className)}>
      <div className="min-w-0">
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h1 id={id} className="mt-1 font-serif text-[2.1rem] leading-[1.04] sm:text-[2.75rem]">{title}</h1>
        {lead && <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{lead}</p>}
      </div>
      {right && <div className="max-w-full">{right}</div>}
    </header>
  );
}

/** A card of the shell: radius 16, one hairline, an optional eyebrow head with a link on the right. */
export function Panel({ title, hint, action, children, className, tone = 'card', labelledBy, id }: {
  title?: ReactNode; hint?: ReactNode; action?: ReactNode; children: ReactNode; className?: string;
  /** "paper": the light card for a document or a decision on the dark base; use it sparingly. */
  tone?: 'card' | 'paper' | 'plain'; labelledBy?: string; id?: string;
}) {
  const generated = useId();
  const headingId = labelledBy ?? (title ? `${generated}-title` : undefined);
  return (
    <section id={id} data-slot="panel" aria-labelledby={headingId}
      className={cn('rounded-2xl p-4 sm:p-5',
        tone === 'card' && 'border border-border bg-card',
        tone === 'paper' && 'bg-paper text-paper-foreground',
        className)}>
      {(title || action) && (
        <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          {title && <h2 id={headingId} className={cn('eyebrow !text-[10.5px]', tone === 'paper' ? '!text-paper-muted' : '!text-muted-foreground')}>{title}</h2>}
          {hint && <span className={cn('text-xs', tone === 'paper' ? 'text-paper-muted' : 'text-muted-foreground')}>{hint}</span>}
          {action && <span className="ml-auto text-xs font-medium text-primary">{action}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

/** A link-like button in a panel head ("Kalender ›"). */
export function PanelLink({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="rounded text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{children} ›</button>;
}

/** A segmented switch ("Woche | Monat | Wahlperiode", "Regierung | Partei"). */
export function Segmented<T extends string>({ options, value, onChange, label, className }: {
  options: { value: T; label: ReactNode }[]; value: T; onChange: (value: T) => void; label: string; className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('inline-flex gap-0.5 rounded-[10px] border border-input p-[3px]', className)}>
      {options.map(option => (
        <button key={option.value} type="button" role="radio" aria-checked={value === option.value} onClick={() => onChange(option.value)}
          className={cn('whitespace-nowrap rounded-[7px] px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === option.value ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground')}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** A number of the head: label, value, a thin bar (concept: "Umfrage SPD 16,4 % ▲0,6"). */
export function Meter({ label, value, unit, share, note, className }: {
  label: string; value: ReactNode; unit?: ReactNode; share?: number | null; note?: ReactNode; className?: string;
}) {
  return (
    <div className={cn('min-w-[6.5rem]', className)}>
      <p className="text-[11.5px] text-muted-foreground">{label}</p>
      <p className="font-numeric mt-0.5 text-xl font-bold leading-tight">
        {value}{unit && <small className="ml-0.5 text-[11px] font-medium text-muted-foreground">{unit}</small>}
        {note && <span className="ml-1.5 text-[11px] font-medium text-muted-foreground">{note}</span>}
      </p>
      {share !== undefined && share !== null && (
        <div className="mt-1.5 h-[3px] overflow-hidden rounded bg-foreground/10" aria-hidden="true">
          <div className="h-full rounded bg-primary" style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%` }} />
        </div>
      )}
    </div>
  );
}

/** A state dot or check for a gate: done (sage), open (amber), no (rose), waiting (hairline). */
export function GateIcon({ state, className }: { state: 'done' | 'open' | 'no' | 'waiting'; className?: string }) {
  return (
    <span aria-hidden="true" className={cn('grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border-[1.4px] text-[11px] font-extrabold',
      state === 'done' && 'border-primary/60 bg-primary/10 text-primary',
      state === 'open' && 'border-warning/60 bg-warning/10 text-warning',
      state === 'no' && 'border-destructive/60 bg-destructive/10 text-destructive',
      state === 'waiting' && 'border-input',
      className)}>
      {state === 'done' ? '✓' : state === 'open' ? '!' : state === 'no' ? '×' : ''}
    </span>
  );
}

type SpeechRecognitionLike = { lang: string; interimResults: boolean; start: () => void; stop: () => void; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null };

const noSubscribe = () => () => undefined;
const speechSupported = () => {
  const scope = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  return !!(scope.SpeechRecognition ?? scope.webkitSpeechRecognition);
};

/** Speech to text where the browser has it (Chrome, Safari); elsewhere the mic is not shown. */
function useDictation(onText: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const supported = useSyncExternalStore(noSubscribe, speechSupported, () => false);
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const toggle = () => {
    if (listening) { recognition.current?.stop(); return; }
    const scope = window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
    const Recognition = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
    if (!Recognition) return;
    const instance = new Recognition();
    instance.lang = 'de-DE';
    instance.interimResults = false;
    instance.onresult = event => { const text = Array.from(event.results).map(result => result[0]?.transcript ?? '').join(' ').trim(); if (text) onText(text); };
    instance.onend = () => setListening(false);
    recognition.current = instance;
    setListening(true);
    instance.start();
  };
  return { supported, listening, toggle };
}

/**
 * "Eigener Zug": the last option of every choice (concept art round 5). The player says in their own words what they
 * would do instead; the Game Master translates it into moves of this game (bills, cards, talks), and the world computes
 * what follows. Compact: a dashed chip in a row of options. Block: a dashed card with a line of explanation.
 */
export function GmMove({ onSubmit, title = 'Eigener Zug', hint = 'Beschreib es in deinen Worten. Der Game Master übersetzt es ins Spiel.', placeholder = 'Ich will, dass …', compact, context, className, disabled }: {
  /** Receives the player's sentence (with the context in front, if given). */
  onSubmit: (text: string) => void;
  title?: string; hint?: string; placeholder?: string; compact?: boolean;
  /** What the move answers, put in front of the sentence for the Game Master ("Zur Lage 'Rentenpaket': …"). */
  context?: string;
  className?: string; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const fieldId = useId();
  const dictation = useDictation(spoken => { setOpen(true); setText(current => (current ? `${current} ${spoken}` : spoken)); });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = text.trim();
    if (trimmed.length < 3) return;
    onSubmit(context ? `${context}: ${trimmed}` : trimmed);
    setText('');
    setOpen(false);
  };
  const shell = 'own-move rounded-xl border-[1.3px] border-dashed border-primary/45 bg-primary/[0.045]';
  if (!open) {
    return compact ? (
      <button type="button" disabled={disabled} onClick={() => setOpen(true)}
        className={cn('own-move inline-flex h-9 items-center gap-1.5 rounded-[10px] border-[1.3px] border-dashed border-primary/45 bg-primary/[0.045] px-3 text-[13px] font-semibold text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50', className)}>
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />{title}
      </button>
    ) : (
      <div className={cn(shell, 'flex items-center gap-3 px-3.5 py-3', className)}>
        <button type="button" disabled={disabled} onClick={() => setOpen(true)} className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg disabled:opacity-50">
          <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[9px] bg-primary/15 text-primary"><Sparkles className="h-4 w-4" aria-hidden="true" /></span>
          <span className="min-w-0">
            <span className="block text-[13.5px] font-semibold text-foreground">{title}</span>
            <span className="mt-0.5 block text-[11.5px] leading-snug text-muted-foreground">{hint}</span>
          </span>
        </button>
        {dictation.supported && (
          <button type="button" onClick={dictation.toggle} aria-label="Diktieren" className={cn('shrink-0 rounded-md p-1 text-muted-foreground hover:text-foreground', dictation.listening && 'text-primary')}>
            <Mic className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    );
  }
  return (
    <form onSubmit={submit} className={cn(shell, 'w-full space-y-2 p-3', className)}>
      <label htmlFor={fieldId} className="flex items-center gap-2 text-[13px] font-semibold text-foreground">
        <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />{title}
        <span className="font-normal text-muted-foreground">· {hint}</span>
      </label>
      <div className="flex items-start gap-2">
        <textarea id={fieldId} autoFocus value={text} onChange={event => setText(event.target.value)} rows={2} maxLength={600} placeholder={placeholder}
          onKeyDown={event => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) submit(event); if (event.key === 'Escape') setOpen(false); }}
          className="min-h-[2.75rem] flex-1 resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        {dictation.supported && (
          <button type="button" onClick={dictation.toggle} aria-label="Diktieren" className={cn('mt-2 shrink-0 rounded-md p-1 text-muted-foreground hover:text-foreground', dictation.listening && 'text-primary')}>
            <Mic className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="flex items-center justify-end gap-2">
        <button type="button" onClick={() => setOpen(false)} className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground">Abbrechen</button>
        <button type="submit" disabled={text.trim().length < 3} className="inline-flex h-8 items-center gap-1.5 rounded-[9px] bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50">
          An den Game Master <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
