"use client";

import { Sparkles } from 'lucide-react';
import type { NarrationOutlet } from '@/lib/modules/game-master';
import { cn } from '@/lib/utils';

/** Each paper in its own register (lib/personas.ts): the tabloid shouts, the left daily winks, the broadsheet weighs. */
const OUTLET_STYLE: Record<NarrationOutlet, string> = {
  BILD: 'font-display text-[15px] font-black uppercase leading-tight tracking-tight',
  taz: 'text-[15px] font-semibold italic leading-snug',
  FAZ: 'text-[15px] font-medium leading-snug [font-stretch:88%]',
};

/** The papers' headlines as one strip, marked as fiction written by the Game Master. */
export function PressReview({ headlines, by, className }: { headlines: { outlet: NarrationOutlet; text: string }[]; by: string; className?: string }) {
  if (!headlines.length) return null;
  return (
    <section aria-label="Pressespiegel" className={cn('rounded-xl border border-border bg-background', className)}>
      <ul className="grid divide-y divide-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {headlines.map(item => (
          <li key={item.outlet} className="space-y-1 p-3">
            <p className="text-[11px] font-bold tracking-[0.08em] text-muted-foreground">{item.outlet}</p>
            <p className={OUTLET_STYLE[item.outlet]}>{item.text}</p>
          </li>
        ))}
      </ul>
      <p className="border-t border-border px-3 py-1.5 text-[11px] text-muted-foreground">Fiktion, von der KI ({by}) geschrieben über das, was in diesem Monat geschehen ist. Die Schlagzeilen selbst verändern nichts.</p>
    </section>
  );
}

/** The chief of staff: her latest line, who wrote it, and whether she is writing. */
export function Narrator({ text, by, writing, className }: { text?: string; by?: string; writing?: boolean; className?: string }) {
  return (
    <figure className={cn('rounded-2xl border border-border bg-muted p-4', className)}>
      <figcaption className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <span>Deine Büroleiterin</span>
        {by && <span className="inline-flex items-center gap-1 font-normal normal-case tracking-normal" title={`Geschrieben vom Game Master (${by})`}><Sparkles className="h-3 w-3" aria-hidden="true" />KI</span>}
      </figcaption>
      {text && <blockquote className="mt-1 text-sm">{text}</blockquote>}
      {writing && <p role="status" className="mt-1 text-xs text-muted-foreground"><span className="inline-flex gap-0.5 align-middle" aria-hidden="true"><span className="h-1 w-1 animate-pulse rounded-full bg-current" /><span className="h-1 w-1 animate-pulse rounded-full bg-current [animation-delay:150ms]" /><span className="h-1 w-1 animate-pulse rounded-full bg-current [animation-delay:300ms]" /></span> schreibt …</p>}
    </figure>
  );
}
