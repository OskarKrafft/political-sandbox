/** The mark of "Mehrheiten": a chamber with the majority line through its middle. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 18" className={className} aria-hidden="true">
      <path d="M2 17a14 14 0 0 1 28 0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M9 17a7 7 0 0 1 14 0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
      <line x1="16" y1="1" x2="16" y2="17" stroke="var(--color-majority)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
