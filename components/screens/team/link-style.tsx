import type { PersonLink } from '@/lib/game-engine/team-screen';

/** How a link between two people is drawn: trust solid, tension and rivalry dashed. */
export const LINK_STYLE: Record<PersonLink['kind'], { stroke: string; dash?: string; pill: string }> = {
  trust: { stroke: 'var(--color-primary)', pill: 'border-primary/50 text-primary' },
  affinity: { stroke: 'color-mix(in srgb, var(--color-primary) 45%, transparent)', pill: 'border-primary/30 text-primary/80' },
  tension: { stroke: 'var(--color-warning)', dash: '5 5', pill: 'border-warning/60 text-warning' },
  rivalry: { stroke: 'var(--color-destructive)', dash: '5 4', pill: 'border-destructive/60 text-destructive' },
};

export const LinkGlyph = ({ kind }: { kind: PersonLink['kind'] }) => (
  <svg width="24" height="6" aria-hidden="true" className="shrink-0">
    <line x1="0" y1="3" x2="24" y2="3" stroke={LINK_STYLE[kind].stroke} strokeWidth="2" strokeDasharray={LINK_STYLE[kind].dash} />
  </svg>
);
