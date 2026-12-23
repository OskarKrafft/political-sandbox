import type { Proposal, World } from '@/lib/types/world';
import type { CalendarEntry, CalendarKind } from '@/lib/game-engine/calendar';
import { PARTY_COLORS } from '@/lib/types/enums';
import { cn } from '@/lib/utils';

export const KIND: Record<CalendarKind, { label: string; dot: string }> = {
  parliament: { label: 'Parlament', dot: 'bg-primary' },
  government: { label: 'Regierung', dot: 'bg-foreground/55' },
  party: { label: 'Partei', dot: 'bg-destructive' },
  media: { label: 'Medien', dot: 'bg-warning' },
  eu_land: { label: 'EU und Länder', dot: 'bg-sky-400/80' },
  election: { label: 'Wahlen', dot: 'bg-warning' },
};

export const billOf = (world: World | null, entry: CalendarEntry): Proposal | undefined =>
  entry.proposal ? world?.proposals?.find(proposal => proposal.id === entry.proposal) : undefined;

const SIZES = { small: 'h-[17px] w-[14px]', large: 'h-[30px] w-[24px]' };

/**
 * A bill on the calendar is the sheet of paper it is in Vorhaben: upright once it got through, tipped over where it was
 * refused, an outline where it is only due if everything before it passes.
 */
export function Sheet({ author, result, expected, size = 'small', className }: { author: string; result?: CalendarEntry['result']; expected?: boolean; size?: keyof typeof SIZES; className?: string }) {
  const color = (PARTY_COLORS as Record<string, string>)[author] ?? 'var(--color-muted-foreground)';
  return (
    <span aria-hidden="true" className={cn('relative block shrink-0 overflow-hidden rounded-[2px]', SIZES[size],
      expected ? 'border border-dashed border-foreground/60' : 'border border-black/40 bg-[#DCD8CE]', result === 'failed' && 'rotate-[24deg] opacity-70', className)}>
      <span className="absolute inset-x-0 top-0 h-1/4" style={{ background: color }} />
      {!expected && <><span className="absolute inset-x-[15%] top-[42%] h-px bg-black/45" /><span className="absolute left-[15%] right-[30%] top-[58%] h-px bg-black/45" /><span className="absolute left-[15%] right-[20%] top-[74%] h-px bg-black/45" /></>}
    </span>
  );
}

/** An election is a cross on a ballot. */
export function Ballot({ size = 'small', past }: { size?: 'small' | 'large'; past?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className={cn('shrink-0 text-warning', size === 'large' ? 'h-6 w-6' : 'h-4 w-4', past && 'opacity-70')}>
      <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** What an entry looks like in a day's cell. */
export function Mark({ world, entry, size }: { world: World | null; entry: CalendarEntry; size?: 'small' | 'large' }) {
  const bill = billOf(world, entry);
  if (bill) return <Sheet author={bill.author} result={entry.result} expected={entry.expected} size={size} />;
  if (entry.kind === 'election') return <Ballot size={size} past={entry.result === 'done'} />;
  return <i aria-hidden="true" className={cn('block shrink-0 rounded-full', size === 'large' ? 'mx-2 h-2 w-2' : 'h-1.5 w-1.5', KIND[entry.kind].dot, entry.background && 'opacity-50')} />;
}
