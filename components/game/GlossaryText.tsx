"use client";

import { Fragment, useState, type ReactNode } from 'react';
import { splitNumbers } from '@/lib/text/model-numbers';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { GLOSSARY } from '@/lib/game-data/glossary';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

const PATTERN = new RegExp(`(${GLOSSARY.map(entry => entry.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`);
const TEXT = new Map(GLOSSARY.map(entry => [entry.term, entry.text]));

/**
 * Text with its political terms explained on hover and keyboard focus: each
 * known term (the first time it appears) becomes a focusable explanation.
 * Model numbers (text/model-numbers) stay folded behind a tap, open from the
 * expert level on.
 */
export function GlossaryText({ text }: { text: string }) {
  const level = useDetailLevel();
  const parts = splitNumbers(text);
  if (parts.length === 1 && parts[0].kind === 'text') return <Terms text={text} />;
  return <>{parts.map((part, index) => part.kind === 'text' ? <Terms key={index} text={part.text} /> : <Numbers key={index} text={part.text} open={level === 'expert'} />)}</>;
}

/** A model's numbers behind a small tap target: words first, numbers when asked. The label is a question, not
 * a number: a "123" pill read as a broken value (persona run 5, December 4). */
function Numbers({ text, open: initiallyOpen }: { text: string; open: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  if (open) return <span className="text-muted-foreground"> ({text})</span>;
  return (
    <button type="button" onClick={() => setOpen(true)} aria-label={`Zahlen zeigen: ${text}`} title="Zahlen zeigen" className="ml-1 inline-flex items-center rounded-full border border-border px-1.5 text-[0.7em] leading-4 text-muted-foreground align-middle hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
      wie viel?
    </button>
  );
}

function Terms({ text }: { text: string }) {
  const parts = text.split(PATTERN);
  if (parts.length === 1) return <>{text}</>;
  const seen = new Set<string>();
  const nodes: ReactNode[] = parts.map((part, index) => {
    const explanation = TEXT.get(part);
    if (!explanation || seen.has(part.toLowerCase())) return <Fragment key={index}>{part}</Fragment>;
    seen.add(part.toLowerCase());
    return <Term key={index} term={part} explanation={explanation} />;
  });
  return <TooltipProvider>{nodes}</TooltipProvider>;
}

/**
 * One explained term: on hover and focus as before, and on a tap, which a
 * phone has instead of hover (persona runs, Dec 4: too many technical terms on
 * a phone screen, and nothing to tap to learn them).
 */
function Term({ term, explanation }: { term: string; explanation: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Tooltip delayDuration={200} open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <span tabIndex={0} onClick={() => setOpen(value => !value)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setOpen(value => !value); } }}
          className="cursor-help underline decoration-dotted decoration-muted-foreground/60 underline-offset-2 focus-visible:outline-2 focus-visible:outline-primary rounded-sm">{term}</span>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs text-xs leading-relaxed">{explanation}</TooltipContent>
    </Tooltip>
  );
}
