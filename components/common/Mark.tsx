import { cn } from '@/lib/utils';

/**
 * The mark of "Mehrheiten": an abstract Bundestag, two whole arcs of the chamber with the majority line through its
 * middle. This is the first mark (October 13, 2026), drawn freely in the text's own ink with the gold line. The
 * Schwarz-Rot-Gold version on a small paper tile (December 15) is gone: the owner liked the first one better (playtest
 * note #88, December 22). It takes its colour from the text around it, so it holds on every ground.
 */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 18" className={cn('shrink-0', className)} aria-hidden="true">
      <path d="M2 17a14 14 0 0 1 28 0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M9 17a7 7 0 0 1 14 0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
      <line x1="16" y1="1" x2="16" y2="17" stroke="var(--color-majority)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/** The mark with the name beside it, in the first logo's wide Archivo: the shell's top bar and the start page. */
export function Logo({ className, compact, name = 'Mehrheiten' }: { className?: string; compact?: boolean; name?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 font-sans font-semibold tracking-tight text-foreground [font-stretch:112%]', compact ? 'text-base' : 'text-lg', className)}>
      <Mark className={compact ? 'h-[18px] w-8' : 'h-5 w-9'} />
      <span>{name}</span>
    </span>
  );
}
