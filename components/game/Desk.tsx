"use client";

import { useSyncExternalStore, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { PARTY_COLORS } from '@/lib/types/enums';
import type { DeskItem as DeskItemType } from '@/lib/game-engine/desk';
import { Portrait } from '@/components/people/Portrait';
import { cn } from '@/lib/utils';

const WORD_TONE: Record<DeskItemType['status'], string> = {
  now: 'bg-warning/15 text-warning', open: 'bg-primary text-primary-foreground', may: 'text-muted-foreground', runs: 'text-muted-foreground', done: 'text-success',
};

/**
 * The month on one desk (owner, December 29, 2026: it must be easier to grasp „woher Sachen kommen, was so die
 * Handlungsoptionen sind“). Every matter is a row that says who put it there, what it is and what happens without the
 * player; a tap opens everything it offers in its place, one matter at a time. The rows are `deskItems`; what opens
 * under them are the same cards as before, at full depth.
 */
export function Desk({ items, open, onOpen, render, summary, footer }: {
  items: DeskItemType[];
  open: string | null;
  onOpen: (id: string | null) => void;
  /** What a matter offers. A matter that must stay mounted while closed (the Game Master's field) says so by `keep`. */
  render: (item: DeskItemType) => ReactNode;
  summary: string;
  footer: ReactNode;
}) {
  return (
    <section aria-labelledby="desk-title" data-tour="agenda" className="relative overflow-hidden rounded-2xl border border-border bg-card">
      <div className="px-4 pb-3 pt-4 sm:px-6">
        <h2 id="desk-title" className="font-serif text-2xl leading-tight">Auf deinem Tisch</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{summary}</p>
      </div>
      <ul className="divide-y divide-border border-y border-border" aria-label="Auf deinem Tisch">
        {items.map(item => <DeskRow key={item.id} item={item} open={open === item.id} onToggle={() => onOpen(open === item.id ? null : item.id)}>{render(item)}</DeskRow>)}
      </ul>
      <div className="px-4 py-4 sm:px-6">{footer}</div>
    </section>
  );
}

/** The element ids the rest of the screen scrolls to. */
export const deskAnchor = (item: Pick<DeskItemType, 'kind' | 'proposal'>): string =>
  item.kind === 'dilemma' ? 'decision-dilemma' : item.kind === 'move' ? 'decision-move' : item.kind === 'contest' ? 'decision-contest' : item.kind === 'conference' ? 'decision-motion' : `desk-${item.kind}${item.proposal ? `-${item.proposal}` : ''}`;

function DeskRow({ item, open, onToggle, children }: { item: DeskItemType; open: boolean; onToggle: () => void; children: ReactNode }) {
  const anchor = deskAnchor(item);
  const color = item.party ? (PARTY_COLORS as Record<string, string>)[item.party] : undefined;
  // The move's panel holds the Game Master's field, which may still be reading a sentence: it stays mounted when closed.
  const keep = item.kind === 'move';
  return (
    <li id={anchor} data-tour={item.kind === 'move' ? 'move' : undefined} className={cn('scroll-mt-20', open && 'bg-background/40')}>
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={`${anchor}-panel`}
        className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:px-6">
        <Face item={item} color={color} />
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-3">
            <span className="min-w-0 pt-0.5 text-xs font-medium text-muted-foreground">{item.from}</span>
            <span className={cn('shrink-0 rounded-full py-0.5 text-xs font-semibold', (item.status === 'now' || item.status === 'open') && item.word !== 'Danach' ? 'px-2.5' : '',
              item.word === 'In Gefahr' ? 'text-warning' : item.word === 'Mehrheit' ? 'text-success' : item.word === 'Danach' ? 'text-muted-foreground' : WORD_TONE[item.status])}>{item.word}</span>
          </span>
          <span className="mt-0.5 block text-base font-semibold leading-snug">{item.title}</span>
          {item.voice && (
            <span className="mt-1 block text-sm leading-snug">„{item.voice.says}“ <span className="whitespace-nowrap text-xs text-muted-foreground">{item.voice.person.name}</span></span>
          )}
          {!open && <span className={cn('mt-1 block leading-snug text-muted-foreground', item.voice ? 'text-xs' : 'text-sm')}>{item.line}</span>}
        </span>
        <ChevronDown className={cn('mt-7 h-5 w-5 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </button>
      {(open || keep) && <div id={`${anchor}-panel`} hidden={!open} className="px-4 pb-5 sm:px-6">{children}</div>}
    </li>
  );
}

/** Who the matter is about: the person's portrait in their party's ring, the player themselves, or the party's colour. */
function Face({ item, color }: { item: DeskItemType; color?: string }) {
  if (item.voice) return <Portrait person={item.voice.person} size="md" className="mt-0.5" />;
  return (
    <span aria-hidden="true" className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold" style={{ boxShadow: `0 0 0 2px ${color ?? 'var(--color-border)'}` }}>
      {item.kind === 'move' ? 'Du' : ''}
    </span>
  );
}

const WIDE = '(min-width: 1280px)';
const subscribeWide = (onChange: () => void) => {
  const media = window.matchMedia?.(WIDE);
  media?.addEventListener?.('change', onChange);
  return () => media?.removeEventListener?.('change', onChange);
};
/** Whether the glance column stands beside the desk (then its panels are open anyway). */
export const useWide = () => useSyncExternalStore(subscribeWide, () => !!window.matchMedia?.(WIDE).matches, () => false);

/**
 * Something to look up, not to decide: on a phone one line with its gist, open on a tap; beside the desk on a wide
 * screen it stands open as before.
 */
export function LookUp({ title, gist, children, always = false }: { title: string; gist?: string; children: ReactNode; always?: boolean }) {
  const wide = useWide();
  if (wide && !always) return <>{children}</>;
  return (
    <details className="group overflow-hidden rounded-2xl border border-border bg-card">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{title}</span>
          {gist && <span className="mt-0.5 block truncate text-xs text-muted-foreground group-open:hidden">{gist}</span>}
        </span>
        <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="border-t border-border [&>section]:rounded-none [&>section]:border-0">{children}</div>
    </details>
  );
}
