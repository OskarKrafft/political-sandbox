"use client";

import { Fragment, useState, type ReactNode } from 'react';
import { splitNumbers, type TextPart } from '@/lib/text/model-numbers';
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
  return <>{withNumbers(parts, level === 'expert', (part, key) => <Terms key={key} text={part} />)}</>;
}

/**
 * Text whose model numbers fold behind a tap, without the glossary: short
 * lines that stand on their own (a goal, a finding's title).
 */
export function ModelText({ text }: { text: string }) {
  const level = useDetailLevel();
  const parts = splitNumbers(text);
  if (parts.length === 1 && parts[0].kind === 'text') return <>{text}</>;
  return <>{withNumbers(parts, level === 'expert', (part, key) => <Fragment key={key}>{part}</Fragment>)}</>;
}

/**
 * The parts in order, each number behind its tap target. The punctuation right
 * after a number stays on the target's line: "klar vorn [wie viel?]." never
 * leaves the full stop alone on the next line of a phone screen.
 */
function withNumbers(parts: TextPart[], open: boolean, renderText: (text: string, key: string) => ReactNode): ReactNode[] {
  const nodes: ReactNode[] = [];
  let shown = 0;
  parts.forEach((part, index) => {
    if (part.kind === 'text') {
      const rest = part.text.slice(shown);
      shown = 0;
      if (rest) nodes.push(renderText(rest, `t${index}`));
      return;
    }
    const next = parts[index + 1];
    const glue = next?.kind === 'text' ? (next.text.match(/^[.,;:!?)]+/)?.[0] ?? '') : '';
    shown = glue.length;
    nodes.push(<Numbers key={`n${index}`} text={part.text} open={open} glue={glue} />);
  });
  return nodes;
}

/** A model's numbers behind a small tap target: words first, numbers when asked. The label is a question, not
 * a number: a "123" pill read as a broken value (persona run 5, December 4). Folded, the target and the punctuation
 * after it keep one line; opened, the numbers wrap like any text (persona run, December 22: an opened red line ran
 * off a phone's screen and pushed the page sideways). */
function Numbers({ text, open: initiallyOpen, glue }: { text: string; open: boolean; glue: string }) {
  const [open, setOpen] = useState(initiallyOpen);
  if (open) return <span className="text-muted-foreground [overflow-wrap:anywhere]"> ({text}){glue}</span>;
  return (
    <span className="whitespace-nowrap">
      <button type="button" onClick={() => setOpen(true)} aria-label={`Zahlen zeigen: ${text}`} title="Zahlen zeigen" className="ml-1 inline-flex items-center rounded-full border border-border px-1.5 text-[0.7em] leading-4 text-muted-foreground align-middle hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
        wie viel?
      </button>{glue}
    </span>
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
