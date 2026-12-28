"use client";

import { useEffect, useRef, useState } from 'react';
import { Handshake, Loader2 } from 'lucide-react';
import type { RedLineJudgement, World, WorldChange } from '@/lib/types/world';
import type { BillDraft } from '@/lib/game-engine/bills';
import { describeBargain, findBargains, type Bargain, type BargainSearch } from '@/lib/game-engine/bargains';
import { withArticle } from '@/lib/game-engine/world/party-names';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { GlossaryText } from './GlossaryText';

function BargainCard({ world, bargain, index, onAdopt, adoptLabel, blockOf }: {
  world: World; bargain: Bargain; index: number; onAdopt: (draft: BillDraft) => void; adoptLabel: string; blockOf?: (draft: BillDraft) => string | null;
}) {
  const level = useDetailLevel();
  const text = describeBargain(world, bargain);
  const block = blockOf?.(bargain.draft) ?? null;
  return (
    <li className="rounded-lg border border-border bg-background p-3 space-y-2" aria-label={`Paket ${index + 1}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-medium">Paket {index + 1}: {text.idea}</p>
        <span className={cn('text-xs', bargain.secure ? 'text-success' : 'text-warning')}>{bargain.secure ? (level === 'simple' ? 'käme sicher durch' : 'trägt mit Puffer') : bargain.preview.passes ? (level === 'simple' ? 'käme nur knapp durch' : 'nur knapp') : `scheitert ${bargain.preview.failsAtPhrase}`}</span>
      </div>
      {text.groups.map(group => (
        <div key={group.who} className="text-xs">
          <p className="text-muted-foreground">Der Preis {group.who}:</p>
          <ul className="list-disc pl-5">{group.items.map(item => <li key={item}><GlossaryText text={item} /></li>)}</ul>
        </div>
      ))}
      <div className="text-xs space-y-0.5">
        <p><span className="font-medium">{text.price}.</span>{level !== 'simple' && <> {text.wings}.</>}</p>
        {text.lines && <p className="text-warning"><GlossaryText text={`${text.lines}.`} /></p>}
        {(level !== 'simple' || bargain.cost.conference < 0.5) && <p className={cn(bargain.cost.conference < 0.5 ? 'text-warning' : 'text-muted-foreground')}>{text.conference}.</p>}
        {text.budget && level !== 'simple' && <p className="text-muted-foreground">{text.budget}.</p>}
        {level !== 'simple' ? <p className={cn(bargain.fits ? 'text-muted-foreground' : 'text-warning')}>{text.capacity}.</p>
          : !bargain.fits && !block && <p className="text-warning">Dafür reicht die Kraft deiner Leute gerade nicht.</p>}
        {!bargain.secure && <p className="text-muted-foreground"><GlossaryText text={`${text.verdict}.`} /></p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" className="gap-1.5" disabled={!!block} onClick={() => onAdopt(bargain.draft)}>
          <Handshake className="w-3.5 h-3.5" aria-hidden="true" />{adoptLabel}
        </Button>
        {block && <span className="text-xs text-warning"><GlossaryText text={block} /></span>}
      </div>
    </li>
  );
}

/**
 * The grand bargain (Tauschgeschäft): when a draft fails, the world model
 * works out what the blocking deciders would want in return — from their own
 * preferences — and what each package would cost the SPD. Computed on demand
 * (it judges a hundred packages or so), never decided here: a package is
 * adopted as an ordinary draft.
 */
export function BargainFinder({ world, changes, judgements, onAdopt, adoptLabel = 'Paket übernehmen', blockOf, passes }: {
  world: World;
  changes: WorldChange[];
  judgements?: RedLineJudgement[];
  onAdopt: (draft: BillDraft) => void;
  adoptLabel?: string;
  /** Why a package could not be adopted now (e.g. not enough capacity), or null. */
  blockOf?: (draft: BillDraft) => string | null;
  /** Whether the draft passes today (then the search offers a cushion rather than a way through). */
  passes?: boolean;
}) {
  const simple = useDetailLevel() === 'simple';
  const own = world.actors[world.meta.player]?.displayName ?? world.meta.player;
  const [result, setResult] = useState<BargainSearch | 'running' | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const search = () => {
    setResult('running');
    // Let the "rechnet" state paint before the search occupies the thread.
    timer.current = setTimeout(() => setResult(findBargains(world, changes, { judgements })), 20);
  };

  if (result === null) {
    return (
      <div className="rounded-lg border border-dashed border-border p-3 space-y-2 text-xs" aria-label="Tauschgeschäft">
        <p className="text-muted-foreground">
          {passes ? 'Heute trägt es nur knapp. Was würde ihm Puffer geben?' : 'Was würde es kosten, das durchzubringen?'} {simple ? 'Deine Leute hören sich um, was die Blockierer im Gegenzug wollen.' : `Das Weltmodell sucht, was die Blockierer im Gegenzug wollen – aus ihren eigenen Zielen – und was jedes Paket ${withArticle(own, 'accusative')} kostet.`}
        </p>
        <Button size="sm" variant="secondary" className="gap-1.5" onClick={search}><Handshake className="w-3.5 h-3.5" aria-hidden="true" />Tauschgeschäft suchen</Button>
      </div>
    );
  }
  if (result === 'running') {
    return <p className="text-xs text-muted-foreground flex items-center gap-1.5" role="status"><Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />{simple ? 'Deine Leute hören sich um …' : 'Das Weltmodell prüft Pakete …'}</p>;
  }
  const list = result.bargains.length ? result.bargains : result.partial;
  return (
    <section className="space-y-2 text-xs" aria-label="Tauschgeschäft">
      <p className="text-muted-foreground">
        {simple ? (result.secure ? 'Das braucht kein Tauschgeschäft: Der Entwurf käme heute sicher durch.'
          : result.bargains.length ? result.bargains.length === 1 ? 'So käme der Entwurf heute durch:' : 'So käme der Entwurf heute durch. Was deine Partei am wenigsten kostet, steht zuerst.'
          : list.length ? 'Sicher durch käme heute kein Tausch. Am weitesten kommt:' : 'Kein Tausch hilft weiter: Wer blockiert, will nichts, was du ihm anbieten könntest.')
          : result.secure ? 'Braucht kein Tauschgeschäft: Der Entwurf trägt heute mit Puffer.'
          : result.bargains.length ? `${result.bargains.length === 1 ? 'Ein Paket trägt' : `${result.bargains.length} Pakete tragen`} heute mit Puffer, das günstigste für deine Partei zuerst (${result.judged} Pakete geprüft):`
          : list.length ? `Kein Paket trägt heute mit Puffer (${result.judged} geprüft). Am weitesten kommt:`
          : `Kein Paket kommt weiter (${result.judged} geprüft): Wer blockiert, will nichts, was diese Welt im Tausch anbieten kann.`}
      </p>
      {list.length > 0 && (
        <ul className="space-y-2">
          {list.map((bargain, index) => <BargainCard key={bargain.key} world={world} bargain={bargain} index={index} onAdopt={onAdopt} adoptLabel={adoptLabel} blockOf={blockOf} />)}
        </ul>
      )}
      <p className="text-muted-foreground">Eine Rechnung nach heutigem Stand, keine Zusage: Bis zur Abstimmung können Stimmungen und Erinnerungen kippen.</p>
      <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => setResult(null)}>Ausblenden</Button>
    </section>
  );
}
