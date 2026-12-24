"use client";

/**
 * A failed bill's second chance (L10, T4): how it would end today, where the one who decided it stood then and stands
 * now, what weighs differently, and the way back into the procedure with the same text. A view: the judgement and its
 * parts come from `world/attempts.ts`, the second attempt is an ordinary bill. For the laws passed in between it asks
 * what the vote would be without them (`without-law.ts`, computed in the engine worker).
 */

import { useMemo, useState } from 'react';
import { RotateCcw, TrendingDown, TrendingUp } from 'lucide-react';
import type { ActorId, Proposal, World } from '@/lib/types/world';
import { PARTY_COLORS } from '@/lib/types/enums';
import type { BillDraft } from '@/lib/game-engine/bills';
import { attemptVerdict, retryDraft, whatChanged, type ChangedDecider } from '@/lib/game-engine/world/attempts';
import { retryAlliances, type AllianceTask } from '@/lib/game-engine/world/alliances';
import { lawsSince } from '@/lib/game-engine/without-law';
import { withoutLawFor } from '@/lib/advisers-client';
import { Figure } from '@/components/common/Figure';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const WORD = { yes: 'Ja', no: 'Nein', abstain: 'Enthaltung' } as const;
/** Lines shown at once: the weightiest differences. */
const SHOWN = 4;

export function RetryPanel({ world, proposal, onRetry, onAlliance, blocked }: { onAlliance?: (task: AllianceTask) => void; world: World; proposal: Proposal; onRetry: (draft: BillDraft) => void; /** Why no bill can be written now. */ blocked?: string | null }) {
  const change = useMemo(() => whatChanged(world, proposal), [world, proposal]);
  const draft = useMemo(() => retryDraft(world, proposal), [world, proposal]);
  if (!change || !draft) return null;
  const offers = onAlliance ? retryAlliances(world, proposal) : [];
  const verdict = attemptVerdict(world, proposal, change);
  const { decider, votes } = change;
  return (
    <section aria-label="Seit damals" className="rounded-xl bg-background/60 p-4">
      <p className={cn('text-sm font-semibold', verdict.passes ? 'text-success' : 'text-foreground')}>{verdict.text}</p>
      {votes && <p className="mt-1 text-xs text-muted-foreground">Damals {votes.before} Ja bei {votes.requiredBefore} nötigen, heute {votes.after} bei {votes.required}.</p>}
      {decider && decider.before !== null && decider.after !== null && <Track decider={decider} />}
      {decider && decider.parts.length > 0 && (
        <ul aria-label="Was heute anders wiegt" className="mt-3 space-y-1.5 text-sm">
          {decider.parts.slice(0, SHOWN).map(part => (
            <li key={part.id} className="flex items-start gap-2">
              {part.value > 0
                ? <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-label="spricht mehr dafür" />
                : <TrendingDown className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-label="spricht mehr dagegen" />}
              <span>{part.text}</span>
            </li>
          ))}
        </ul>
      )}
      {decider && decider.before === null && decider.now && <p className="mt-2 text-xs text-muted-foreground">{decider.name} heute: {WORD[decider.now.vote]} ({decider.now.reason}).</p>}
      {decider && decider.after !== null && <WithoutLaws key={`${proposal.id}:${world.meta.round}`} world={world} proposal={proposal} />}
      {change.otherProcedure && <p className="mt-2 text-xs text-muted-foreground">Der Entwurf braucht heute ein anderes Verfahren als damals.</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button size="sm" variant={verdict.passes ? 'default' : 'outline'} onClick={() => onRetry(draft)} disabled={!!blocked} className="gap-2"><RotateCcw className="h-4 w-4" aria-hidden="true" />Noch einmal versuchen</Button>
        {blocked && <span className="text-xs text-muted-foreground">{blocked}</span>}
      </div>
      {onAlliance && offers.length > 0 && (
        <div className="mt-4 space-y-2 border-t pt-3">
          <h4 className="text-sm font-semibold">Wer würde sich mit dir verbünden?</h4>
          <p className="text-sm">Du versprichst, den Vorschlag einzubringen. Der Verband wirbt dafür neue Mitglieder. Das kostet ihn Geld für Kampagnen und garantiert dir keine Stimme.</p>
          {offers.map(({ task, label, counter }) => (
            <Button key={JSON.stringify(task)} size="sm" variant="outline" className="h-auto min-h-11 w-full flex-col items-start gap-1 whitespace-normal text-left" onClick={() => onAlliance(task)}>
              <span>Bündnis prüfen · {world.actors[task.group].displayName}</span>
              <span className="font-normal">{counter ? 'Gegenforderung' : 'Dein Versprechen'} · {label}</span>
            </Button>
          ))}
        </div>
      )}
    </section>
  );
}

/** One question per law passed since the defeat: how would it stand without it? The answer reruns the game, so it is asked, not shown at once. */
function WithoutLaws({ world, proposal }: { world: World; proposal: Proposal }) {
  const laws = useMemo(() => lawsSince(world, proposal), [world, proposal]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  if (!laws.length) return null;
  const ask = async (law: string) => {
    setAnswers(known => ({ ...known, [law]: 'Rechnet das Spiel ohne dieses Gesetz noch einmal …' }));
    const answer = await withoutLawFor(world, proposal.id, law);
    setAnswers(known => ({ ...known, [law]: answer?.text ?? 'Für dieses Gesetz lässt sich kein Vergleich rechnen.' }));
  };
  return (
    <div className="mt-4">
      <p className="text-xs font-semibold text-muted-foreground">Und ohne dieses Gesetz?</p>
      <ul aria-label="Gesetze seit damals" className="mt-2 space-y-2">
        {laws.map(law => (
          <li key={law.id} className="text-sm">
            {answers[law.id]
              ? <p role="status">{answers[law.id]}</p>
              : <Button size="sm" variant="outline" onClick={() => void ask(law.id)} className="h-auto min-h-9 max-w-full whitespace-normal text-left">{law.title}</Button>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Where a margin stands between a clear no (0) and a clear yes (100); the middle is where the vote turns. */
const place = (margin: number) => 50 + 44 * (margin / (Math.abs(margin) + 0.35));

/** The decider between no and yes: faint where it stood then, in colour where it stands now. */
function Track({ decider }: { decider: ChangedDecider }) {
  const before = place(decider.before!);
  const after = place(decider.after!);
  const colour = (PARTY_COLORS as Record<ActorId, string>)[decider.id] ?? 'var(--color-muted-foreground)';
  const word = (margin: number) => (margin >= 0 ? 'Ja' : 'Nein');
  return (
    <div role="img" aria-label={`${decider.name}: damals ${word(decider.before!)}, heute ${word(decider.after!)}`} className="mt-4">
      <div className="relative h-16">
        <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-muted" />
        <span className="absolute bottom-0 left-1/2 h-16 w-[3px] -translate-x-1/2 bg-majority" />
        <span className="absolute bottom-0 h-[3px]" style={{ left: `${Math.min(before, after)}%`, width: `${Math.abs(after - before)}%`, background: decider.total > 0 ? 'var(--color-success)' : 'var(--color-destructive)' }} />
        <span className="absolute bottom-[3px] -translate-x-1/2 opacity-30" style={{ left: `${before}%` }}><Figure color={colour} open className="h-12" /></span>
        <span className="absolute bottom-[3px] -translate-x-1/2" style={{ left: `${after}%` }}><Figure color={colour} className="h-12" /></span>
      </div>
      <div className="mt-1 flex justify-between text-xs font-semibold"><span className="text-destructive">Nein</span><span className="font-normal text-muted-foreground">{decider.name}: blass damals, kräftig heute</span><span className="text-success">Ja</span></div>
    </div>
  );
}
