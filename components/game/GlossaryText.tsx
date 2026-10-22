"use client";

import { Fragment, type ReactNode } from 'react';
import { GLOSSARY } from '@/lib/game-data/glossary';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

const PATTERN = new RegExp(`(${GLOSSARY.map(entry => entry.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`);
const TEXT = new Map(GLOSSARY.map(entry => [entry.term, entry.text]));

/**
 * Text with its political terms explained on hover and keyboard focus: each
 * known term (the first time it appears) becomes a focusable explanation.
 */
export function GlossaryText({ text }: { text: string }) {
  const parts = text.split(PATTERN);
  if (parts.length === 1) return <>{text}</>;
  const seen = new Set<string>();
  const nodes: ReactNode[] = parts.map((part, index) => {
    const explanation = TEXT.get(part);
    if (!explanation || seen.has(part.toLowerCase())) return <Fragment key={index}>{part}</Fragment>;
    seen.add(part.toLowerCase());
    return (
      <Tooltip key={index} delayDuration={200}>
        <TooltipTrigger asChild>
          <span tabIndex={0} className="cursor-help underline decoration-dotted decoration-muted-foreground/60 underline-offset-2 focus-visible:outline-2 focus-visible:outline-primary rounded-sm">{part}</span>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs text-xs leading-relaxed">{explanation}</TooltipContent>
      </Tooltip>
    );
  });
  return <TooltipProvider>{nodes}</TooltipProvider>;
}
