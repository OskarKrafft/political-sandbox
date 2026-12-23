/**
 * A wing's colour on the team screens (concept art round 5: Parl. Linke in
 * the accent, Seeheimer in grey, Jusos in a muted red). Wings of other
 * parties take the same three slots by their order of weight.
 */

const KNOWN: Record<string, number> = { parlamentarische_linke: 0, seeheimer: 1, jusos: 2 };
const SLOTS = ['bg-primary', 'bg-muted-foreground/70', 'bg-[#DB8086]', 'bg-warning/80'];
const DOTS = ['text-primary', 'text-muted-foreground', 'text-[#DB8086]', 'text-warning'];

export function wingSlot(id: string, order: string[] = []): number {
  if (id in KNOWN) return KNOWN[id];
  const index = order.indexOf(id);
  return index >= 0 ? index % SLOTS.length : SLOTS.length - 1;
}

export const wingBg = (id: string, order?: string[]) => SLOTS[wingSlot(id, order)];
export const wingText = (id: string, order?: string[]) => DOTS[wingSlot(id, order)];

/** The wings as parts of a bar; whoever stands near no wing is the muted rest. */
export function wingParts<T extends { id: string; name: string }>(wings: T[], share: (wing: T) => number) {
  const rest = 1 - wings.reduce((sum, wing) => sum + share(wing), 0);
  return [...wings.map(wing => ({ share: share(wing), className: wingBg(wing.id), label: wing.name })), ...(rest > 0.005 ? [{ share: rest, className: 'bg-muted', label: 'ohne Flügel' }] : [])];
}
