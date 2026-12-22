import { cn } from '@/lib/utils';

/**
 * The game figure of the start page's vote, as a drawing: a head on a flared body. One figure stands for one voice (a
 * member of the Bundestag, the party base, the partner). `open` draws the outline only: a place not taken.
 */
export function Figure({ color = 'currentColor', open, className }: { color?: string; open?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 100 162" className={cn('block', className)} aria-hidden="true">
      <path d="M6 157Q10 117 34 73A33 33 0 1 1 66 73Q90 117 94 157Z" fill={open ? 'none' : color} stroke={open ? color : 'none'} strokeWidth="7" strokeLinejoin="round" />
    </svg>
  );
}
