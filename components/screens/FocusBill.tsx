"use client";

/**
 * „Dein Gesetz“ on the Lage tab (concept art round 5, board 2-lage): the
 * player's own bill that needs them most — the one that would fail today, or
 * else the one furthest along — as one calm card with its gates, today's
 * outlook and the two ways to act on it (look closer, or an own move to the
 * Game Master). A view: every word comes from `previewProcedure`, the world's
 * own reading of today's majorities.
 *
 * In opposition the card is „Dein Antrag“ and reads the motion as the wedge
 * it is (`motionReading`, December 23, 2026): what its vote does to the
 * coalition, in the builder's words, since a motion rarely passes. Its
 * picture is the coalition it presses, as the builder drew it: the bridge,
 * the wedge and the junior partner's edge, which every talk moves.
 *
 * Stepping stone (gap G53): the concept's card has a chance in per cent; the
 * world has no probability for a whole procedure (only tight coalition gates
 * carry a day form). The photo follows the issue the bill moves most.
 */

import { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Proposal, World } from '@/lib/types/world';
import { previewProcedure } from '@/lib/game-engine/world/legislation';
import { monthLabel } from '@/lib/game-engine/world/fiscal';
import { billOutlook, billVerdict } from '@/lib/game-engine/bill-outlook';
import { billContent, billOrigin } from '@/lib/game-engine/plain-words';
import { motionReading } from '@/lib/game-engine/wedge';
import { GlossaryText } from '@/components/game/GlossaryText';
import { GmMove } from '@/components/shell/primitives';
import { BillRooms } from '@/components/screens/BillRooms';
import { Button } from '@/components/ui/button';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { cn } from '@/lib/utils';
import { ScenePhoto, proposalScene } from '@/components/common/ScenePhoto';
import { CoalitionRift, EdgeBar } from '@/components/idea/WedgeBuilder';

/** The player's pending bill to show: one that fails today first, then the one furthest along. */
export function focusBill(world: World): { proposal: Proposal; preview: ReturnType<typeof previewProcedure> } | null {
  const own = (world.proposals ?? []).filter(proposal => proposal.status === 'pending' && proposal.author === world.meta.player && world.procedures?.[proposal.procedure]);
  if (!own.length) return null;
  const read = own.map(proposal => ({ proposal, preview: previewProcedure(world, proposal) }));
  read.sort((a, b) => Number(b.preview.some(entry => !entry.passed)) - Number(a.preview.some(entry => !entry.passed))
    || b.proposal.stage - a.proposal.stage || a.proposal.createdRound - b.proposal.createdRound || a.proposal.id.localeCompare(b.proposal.id));
  return read[0];
}

export function FocusBill({ world, onOpen, onGm, className, bill }: {
  world: World; onOpen: () => void; onGm: (text: string) => void; className?: string;
  /** On the desk (`Desk`): this bill, under a row that names it, its origin and its outlook already. */
  bill?: Proposal;
}) {
  const level = useDetailLevel();
  const focus = useMemo(() => (bill ? { proposal: bill, preview: previewProcedure(world, bill) } : focusBill(world)), [world, bill]);
  // A motion in opposition reads as the wedge it is: what its vote does to the coalition, not the votes it lacks.
  const reading = useMemo(() => (focus ? motionReading(world, focus.proposal, focus.preview) : null), [world, focus]);
  if (!focus) return null;
  const { proposal, preview } = focus;
  const procedure = world.procedures![proposal.procedure];
  const stage = procedure.stages[proposal.stage];
  const content = billContent(world, proposal);
  const failed = preview.find(entry => !entry.passed);
  const scene = proposalScene(world, proposal);
  const motion = !(world.meta.governingParties as string[]).includes(proposal.author);
  const line = reading ? reading.line : billVerdict(world, proposal, preview).text;
  const word = reading ? reading.word : billOutlook(world, proposal, failed).word;
  const warn = reading ? reading.outcome === 'holds' : !!failed;
  const rift = reading?.rift ? { ...reading.rift, outcome: reading.outcome } : null;
  return (
    <section {...(bill ? { 'aria-label': proposal.title } : { id: 'focus-bill', 'aria-labelledby': 'focus-bill-title' })}
      className={cn('grid scroll-mt-28 md:grid-cols-[minmax(0,260px)_minmax(0,1fr)]', bill ? 'gap-4 md:gap-5' : 'overflow-hidden rounded-2xl border border-border bg-card', className)}>
      {rift ? (
        // A motion: the coalition it presses instead of the issue's photo, so that a talk shows where it moved the partner.
        <div className="flex flex-col justify-center gap-2 bg-muted/30 px-6 pt-4 md:px-5">
          <CoalitionRift board={rift} player={world.meta.player} said={word} />
          {/* The edge in points of the model's want: the picture above says it in one look at „Einfach“. */}
          {level !== 'simple' && <EdgeBar board={rift} />}
        </div>
      ) : (
        // The bill's scene (concept art board 2): what the law is about, as a picture.
        <div className={cn('relative md:h-auto', bill ? 'h-28 overflow-hidden rounded-xl' : 'h-36')}><ScenePhoto scene={scene} className="absolute inset-0" /></div>
      )}
      <div className={cn('min-w-0', !bill && 'p-5 sm:p-6')}>
        {!bill && <><div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="rounded-md border border-primary/40 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-primary">{motion ? 'Dein Antrag' : 'Dein Gesetz'}</span>
          <span className="text-xs text-muted-foreground">{stage?.label} · seit {monthLabel(world, proposal.stageStartedRound)}</span>
          <span className={cn('ml-auto text-sm font-semibold', warn ? 'text-warning' : 'text-primary')}>{word}</span>
        </div>
        <h2 id="focus-bill-title" className="mt-2 font-serif text-[1.6rem] leading-tight">{proposal.title}</h2></>}
        {/* Where it comes from and what it would change (owner's playtest, December 27, 2026). */}
        <p className={cn('max-w-2xl text-sm leading-relaxed', !bill && 'mt-1.5')}>{billOrigin(world, proposal)}{content && <span className="block text-muted-foreground">Das würde sich ändern: {content}.</span>}</p>
        <p className={cn('mt-2 max-w-2xl text-sm leading-relaxed', warn ? 'text-foreground/85' : 'text-muted-foreground')}><GlossaryText text={line} /></p>
        <div className="mt-4"><BillRooms key={proposal.id} world={world} proposal={proposal} preview={preview} /></div>
        <div className="mt-4 flex flex-wrap items-start gap-2">
          <Button size="sm" className="h-9 gap-1.5" onClick={onOpen}>Im Detail<ArrowRight className="h-4 w-4" aria-hidden="true" /></Button>
          <GmMove compact className="min-w-[12rem] flex-1" context={`Zu deinem Entwurf „${proposal.title}“`} onSubmit={onGm} />
        </div>
      </div>
    </section>
  );
}
