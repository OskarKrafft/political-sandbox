"use client";

/**
 * The month turns (October 28: the polish round): while the world computes the
 * month, the calendar turns over full-screen — the month just played leaves,
 * the next one arrives, and a line says what is happening behind it. It shows
 * only what is true (the two months, that the world is computing) and is never
 * shown with reduced motion. A page turning, not a wait: it has no progress bar
 * (persona quick check, December 23, 2026: the bar read as loading, and the
 * player waited for „den April“ instead of watching the month turn).
 */
export function MonthTurn({ from, to }: { from: string; to: string }) {
  return (
    <div role="status" aria-live="polite" aria-label={`Monat beendet: ${from} wird ${to}`}
      className="month-turn fixed inset-0 z-[70] grid place-items-center bg-background/80 backdrop-blur-md">
      <div className="px-6 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Monat beendet</p>
        <div className="relative mt-3 h-[4.5rem] overflow-hidden sm:h-24">
          <p className="month-turn-out font-display text-5xl font-bold leading-[4.5rem] text-muted-foreground sm:text-7xl sm:leading-[6rem]">{from}</p>
          <p className="month-turn-in absolute inset-0 font-display text-5xl font-bold leading-[4.5rem] sm:text-7xl sm:leading-[6rem]">{to}</p>
        </div>
        <p className="mt-5 text-sm text-muted-foreground">Gremien stimmen ab, Wählerinnen und Wähler reagieren, die Presse schreibt.</p>
      </div>
    </div>
  );
}

/** Whether the screen may animate: a real browser without the reduced-motion setting (tests and jsdom never wait). */
export function canAnimate(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
