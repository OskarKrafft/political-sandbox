/** Scrolls to the waiting decision's card once a dialog has closed (the card is where the month waits). */
export function scrollToDecision(): void {
  window.setTimeout(() => document.getElementById('decision-dilemma')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }), 50);
}
