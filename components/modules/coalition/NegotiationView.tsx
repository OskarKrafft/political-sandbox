import { useMemo, useState } from 'react';
import { CheckCircle2, FileText, MessageSquareQuote, Send, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Ministry, Party, PolicyCluster } from '@/lib/types/enums';
import type { CoalitionAgreement } from '@/lib/types/game-state';
import type { CoalitionPackage, NegotiationPrepData, NegotiationSession, PriorityLevel } from '@/lib/types/negotiation';
import {
  acceptOffer, clonePackage, CLUSTERS, clusterLabel, makeOffer, memberVote, negotiationContext, partyName, samePackage, startSession,
  toAgreement, turnStatement, utility,
} from '@/lib/game-engine/negotiation';
import { roundDate } from '@/lib/game-engine/Campaign';
import { cn } from '@/lib/utils';
import { LEVEL_LABEL, NegotiationProtocol, PackageSummary, VoteSummary } from './NegotiationParts';

interface NegotiationViewProps {
  prepData: NegotiationPrepData;
  moods: Record<string, number>;
  onNegotiationComplete: (agreement: CoalitionAgreement) => void;
  onBack: () => void;
}

const LEVELS: PriorityLevel[] = ['high', 'medium', 'low'];
const points = (value: number) => Math.round(value * 100);

/**
 * Coalition talks the player leads in person. Every judgement — the partner's
 * answer, its counteroffer, the member vote — comes from the negotiation engine.
 */
export const NegotiationView = ({ prepData, moods, onNegotiationComplete, onBack }: NegotiationViewProps) => {
  const ctx = useMemo(() => negotiationContext(prepData), [prepData]);
  const [session, setSession] = useState<NegotiationSession>(() => startSession(ctx));
  const [draft, setDraft] = useState<CoalitionPackage | null>(null);

  const update = (next: NegotiationSession) => {
    setDraft(null);
    setSession(next);
    if (next.status === 'agreed') onNegotiationComplete(toAgreement(ctx, next, { wings: moods }, roundDate(1)));
  };

  const last = session.turns.at(-1)!;
  const partner = partyName(ctx, ctx.partner);
  const player = partyName(ctx, ctx.player);
  const onTable = session.onTable;
  const mandateFair = utility(ctx, ctx.mandateEval, ctx.mandateFair);
  const shown = draft ?? onTable;
  const shownVote = memberVote(ctx, shown);
  const canCounter = session.status === 'open';
  const voteFailed = session.vote !== null && !session.vote.passed;

  const toggleMinistry = (ministry: Ministry) => {
    if (!draft) return;
    const next = clonePackage(draft);
    next.ministryAllocation[ministry] = draft.ministryAllocation[ministry] === ctx.player ? ctx.partner : ctx.player;
    setDraft(next);
  };
  const setCluster = (cluster: PolicyCluster, owningParty: Party, level: PriorityLevel) => {
    if (!draft) return;
    const next = clonePackage(draft);
    next.policyPriorities[cluster] = { owningParty, level };
    setDraft(next);
  };

  if (session.status === 'agreed') {
    return (
      <div className="mx-auto max-w-2xl space-y-6 text-center">
        <h1 className="font-display text-3xl font-bold">Einigung erzielt</h1>
        <p className="text-muted-foreground">{turnStatement(ctx, last)}</p>
        <Button onClick={() => onNegotiationComplete(toAgreement(ctx, session, { wings: moods }, roundDate(1)))}>Vertrag unterzeichnen</Button>
      </div>
    );
  }

  if (session.status === 'vote_failed') {
    return (
      <div className="mx-auto max-w-2xl space-y-6 text-center">
        <h1 className="font-display text-3xl font-bold">Mitgliedervotum gescheitert</h1>
        <p className="text-muted-foreground">Die Mitglieder haben den Vertrag abgelehnt, und die {partner} sieht keinen Vertrag, der eine Mehrheit findet. Bereiten Sie die Verhandlungen neu vor.</p>
        <Button onClick={onBack}>Zur Vorbereitung</Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-20 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-3xl font-bold">
          Runde {session.round} <span className="text-xl font-normal text-muted-foreground">von {session.maxRounds}</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          Wert für Ihr Mandat: <strong className="text-foreground">{points(utility(ctx, ctx.mandateEval, shown))}</strong> (fairer Kompromiss: {points(mandateFair)})
        </p>
      </div>

      <section className="glass-card space-y-5 rounded-2xl border border-white/10 p-6" aria-label={draft ? 'Ihr Gegenangebot' : `Angebot der ${partner}`}>
        {!draft && (
          <div className="flex gap-4">
            <MessageSquareQuote className="mt-1 h-6 w-6 shrink-0 text-muted-foreground" />
            <div className="space-y-1">
              <p className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
                {voteFailed ? 'Nachverhandlung' : session.status === 'final_offer' ? `Letztes Angebot der ${partner}` : `Antwort der ${partner}`}
              </p>
              <p className="text-lg leading-relaxed">{turnStatement(ctx, last)}</p>
            </div>
          </div>
        )}

        {draft ? (
          <DraftEditor ctx={ctx} draft={draft} declared={ctx.declaredMinistry} onToggleMinistry={toggleMinistry} onSetCluster={setCluster} />
        ) : (
          <PackageSummary ctx={ctx} pkg={onTable} declared={ctx.declaredMinistry} />
        )}

        <VoteSummary ctx={ctx} vote={shownVote} title={draft ? 'Mitgliedervotum (Prognose für Ihr Gegenangebot)' : 'Mitgliedervotum (Prognose)'} />

        <div className="flex flex-wrap justify-end gap-3 border-t border-white/10 pt-4">
          <Button variant="ghost" onClick={onBack}>
            <X className="mr-2 h-4 w-4" />Abbrechen
          </Button>
          {draft ? (
            <>
              <Button variant="secondary" onClick={() => setDraft(null)}>Verwerfen</Button>
              <Button disabled={samePackage(draft, onTable)} onClick={() => update(makeOffer(ctx, session, draft))}>
                <Send className="mr-2 h-4 w-4" />Gegenangebot senden
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" disabled={!canCounter} onClick={() => setDraft(clonePackage(onTable))}>
                <FileText className="mr-2 h-4 w-4" />Gegenangebot erstellen
              </Button>
              <Button className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => update(acceptOffer(ctx, session))}>
                <CheckCircle2 className="mr-2 h-4 w-4" />Angebot annehmen
              </Button>
            </>
          )}
        </div>
        {session.status === 'final_offer' && !draft && (
          <p className="text-right text-xs text-muted-foreground">Die {partner} verhandelt nicht weiter. Annehmen oder abbrechen.</p>
        )}
      </section>

      <details className="glass-card rounded-2xl border border-white/10 p-6">
        <summary className="cursor-pointer font-display font-semibold">Bisheriger Verlauf ({session.turns.length} Schritte)</summary>
        <div className="mt-4"><NegotiationProtocol ctx={ctx} turns={session.turns} /></div>
      </details>
      <p className="text-xs text-muted-foreground">
        Die {partner} bewertet jedes Paket mit denselben Präferenzen und roten Linien, mit denen sie später regiert. Ihre Forderungen sinken von Runde zu Runde bis auf einen fairen Kompromiss nach Sitzanteilen. Ihr erklärtes Ressort ({ctx.declaredMinistry ?? 'keins'}) tastet sie nicht an. Die {player}-Flügel stimmen über das Ergebnis ab.
      </p>
    </div>
  );
};

function DraftEditor({ ctx, draft, declared, onToggleMinistry, onSetCluster }: {
  ctx: ReturnType<typeof negotiationContext>;
  draft: CoalitionPackage;
  declared: Ministry | null;
  onToggleMinistry: (ministry: Ministry) => void;
  onSetCluster: (cluster: PolicyCluster, owningParty: Party, level: PriorityLevel) => void;
}) {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Ministerien (klicken zum Wechseln)</h3>
        <div className="flex flex-wrap gap-2">
          {ctx.ministries.map(ministry => {
            const ours = draft.ministryAllocation[ministry] === ctx.player;
            return (
              <button
                key={ministry}
                type="button"
                aria-pressed={ours}
                aria-label={`${ministry}: ${partyName(ctx, draft.ministryAllocation[ministry] ?? ctx.partner)}`}
                onClick={() => onToggleMinistry(ministry)}
                className={cn('rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors',
                  ours ? 'border-party-spd bg-party-spd text-white' : 'border-white/10 bg-secondary/30 text-muted-foreground hover:text-foreground')}
              >
                {ministry}{declared === ministry ? ' ★' : ''}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Schwerpunkte</h3>
        <ul className="space-y-2">
          {CLUSTERS.map(cluster => {
            const priority = draft.policyPriorities[cluster];
            return (
              <li key={cluster} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/5 bg-secondary/10 px-3 py-2 text-sm">
                <span>{clusterLabel(ctx, cluster)}</span>
                <span className="flex gap-2">
                  <select
                    aria-label={`Führung: ${clusterLabel(ctx, cluster)}`}
                    className="rounded border border-white/10 bg-background px-2 py-1 text-xs"
                    value={priority.owningParty}
                    onChange={event => onSetCluster(cluster, event.target.value as Party, priority.level)}
                  >
                    {[ctx.player, ctx.partner].map(party => <option key={party} value={party}>{partyName(ctx, party)}</option>)}
                  </select>
                  <select
                    aria-label={`Gewicht: ${clusterLabel(ctx, cluster)}`}
                    className="rounded border border-white/10 bg-background px-2 py-1 text-xs"
                    value={priority.level}
                    onChange={event => onSetCluster(cluster, priority.owningParty, event.target.value as PriorityLevel)}
                  >
                    {LEVELS.map(level => <option key={level} value={level}>{LEVEL_LABEL[level]}</option>)}
                  </select>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
