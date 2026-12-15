import { cn } from '@/lib/utils';

/**
 * The mark of "Mehrheiten": an abstract Bundestag, two whole arcs of the chamber with the majority line through its
 * middle, in Schwarz-Rot-Gold on a small paper tile (palette v5, December 15, 2026). The owner wanted the abstract
 * form of the first mark back, not a chamber cut into seats: the arcs stay whole.
 */
export function Mark({ className, tile = true }: { className?: string; tile?: boolean }) {
  return (
    <svg viewBox="0 0 36 24" className={cn('shrink-0', className)} aria-hidden="true">
      {tile && <rect x="0.5" y="0.5" width="35" height="23" rx="6" fill="#E7E3D9" stroke="#1D252C" strokeOpacity="0.14" />}
      <path d="M5.5 19.5a12.5 12.5 0 0 1 25 0" fill="none" stroke="#15181B" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M11.5 19.5a6.5 6.5 0 0 1 13 0" fill="none" stroke="#D5372E" strokeWidth="3.4" strokeLinecap="round" />
      <line x1="18" y1="4.5" x2="18" y2="19.5" stroke="#E0A21C" strokeWidth="2.3" strokeLinecap="round" />
    </svg>
  );
}

/** The mark with the name beside it: the shell's top bar and the start page. */
export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 font-sans font-bold tracking-tight text-foreground', compact ? 'text-base' : 'text-[17px]', className)}>
      <Mark className={compact ? 'h-6 w-9' : 'h-[26px] w-10'} />
      <span>Mehrheiten</span>
    </span>
  );
}
