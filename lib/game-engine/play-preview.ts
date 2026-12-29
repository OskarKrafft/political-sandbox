/**
 * How the bills in a play would fare, seen as the play leaves the world: a card that reaches out to the partner and
 * brings a bill does both in one move, so the partner votes on the bill with the gesture already received. Until
 * December 29, 2026 the bill was previewed alone, and the coalition's own compromise card was announced as failing in
 * the coalition committee, only to carry once it was played.
 */

import type { ActorAct, World } from '../types/world';
import { applyActs } from './world/engine';
import { previewActs, type ProcedurePreview } from './world/legislation';

export function previewPlay(world: World, acts: ActorAct[]): ProcedurePreview[] {
  if (!acts.some(act => act.kind === 'propose')) return [];
  const beside = acts.filter(act => act.kind !== 'propose');
  const after = beside.length ? applyActs(world, world.meta.player, beside, { id: 'preview', title: 'Vorschau' }).world : world;
  return previewActs(after, world.meta.player, acts);
}
