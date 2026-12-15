import { useMemo, useState } from 'react';
import { CheckCircle2, FileText, MessageSquareQuote, Send, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Ministry, Party, PolicyCluster } from '@/lib/types/enums';
import type { CoalitionAgreement } from '@/lib/types/game-state';
import type { CoalitionPackage, NegotiationPrepData, NegotiationSession, PriorityLevel } from '@/lib/types/negotiation';
import {
  acceptOffer, clonePackage, CLUSTERS, clusterLabel, delegationUtility, makeOffer, memberVote, negotiationContext, partyColour, partyName, samePackage, type NegotiationScenario,
  startSession, toAgreement, turnStatement,
} from '@/lib/game-engine/negotiation';
import { roundDate } from '@/lib/game-engine/Campaign';
import { cn } from '@/lib/utils';
import { LEVEL_LABEL, NegotiationProtocol, PackageSummary, VoteSummary } from './NegotiationParts';
import { SceneHead } from './CoalitionFrame';

interface NegotiationViewProps {
  prepData: NegotiationPrepData;
  moods: Record<string, number>;
  onNegotiationComplete: (agreement: CoalitionAgreement) => void;
  onBack: () => void;
  /** A later term's talks (several terms); absent: the 2025 talks. */
  scenario?: NegotiationScenario;
}

const LEVELS: PriorityLevel[] = ['high', 'medium', 'low'];
const points = (value: number) => Math.round(value * 100);

/**
 * Coalition talks the player leads in person. Every judgement — the partner's
 * answer, its counteroffer, the member vote — comes from the negotiation engine.
 */
export const NegotiationView = ({ prepData, moods, onNegotiationComplete, onBack, scenario }: NegotiationViewProps) => {
  const ctx = useMemo(() => negotiationContext(prepData, scenario), [prepData, scenario]);
  const [session, setSession] = useState<NegotiationSession>(() => startSession(ctx));
  const [draft, setDraft] = useState<CoalitionPackage | null>(null);

  const update = (next: NegotiationSession) => {
    setDraft(null);
    setSession(next);
    if (next.status === 'agreed') onNegotiationComplete(toAgreement(ctx, next, { wings: moods }, roundDate(1)));
  };

  const last = session.turns.at(-1)!;
  const partner = partyName(ctx, ctx.partner);
  const onTable = session.onTable;
  const mandateFair = delegationUtility(ctx, ctx.mandateFair);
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
      <div className="mx-auto max-w-2xl space-y-6">
        <SceneHead kicker="Koalitionsverhandlungen" title="Einigung erzielt" lead={turnStatement(ctx, last)} />
        <Button size="lg" onClick={() => onNegotiationComplete(toAgreement(ctx, session, { wings: moods }, roundDate(1)))}>Vertrag unterzeichnen</Button>
      </div>
    );
  }

  if (session.status === 'vote_failed') {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <SceneHead kicker="Koalitionsverhandlungen" title="Mitgliedervotum gescheitert"
          lead={`Die Mitglieder haben den Vertrag abgelehnt, und die ${partner} sieht keinen Vertrag, der eine Mehrheit findet. Bereite die Verhandlungen neu vor.`} />
        <Button size="lg" onClick={onBack}>Zur Vorbereitung</Button>
      </div>
    );
  }

  const value = points(delegationUtility(ctx, shown));
  const fair = points(mandateFair);
  return (
    <div className="space-y-6 pb-8">
      <SceneHead kicker="Koalitionsverhandlungen · du verhandelst selbst" title={`Runde ${session.round} von ${session.maxRounds}`}
        lead={`Die ${partner} bewertet jedes Paket mit denselben Präferenzen und roten Linien, mit denen sie später regiert; ihre Forderungen sinken von Runde zu Runde bis auf einen fairen Kompromiss nach Sitzanteilen. Ihr erklärtes Ressort (${ctx.declaredMinistry ?? 'keins'}) tastet sie nicht an.`} />
      <ol className="flex max-w-md gap-1.5" aria-label={`Runde ${session.round} von ${session.maxRounds}`}>
        {Array.from({ length: session.maxRounds }, (_, index) => (
          <li key={index} className={cn('h-2 flex-1 rounded-full', index < session.round ? 'bg-primary' : 'bg-muted')} />
        ))}
      </ol>

      <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]" aria-label={draft ? 'Dein Gegenangebot' : `Angebot der ${partner}`}>
        <div className="space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-6">
          {!draft && (
            <div className="flex gap-4 rounded-xl bg-background p-4" style={{ boxShadow: `inset 4px 0 0 ${partyColour(ctx.partner)}` }}>
              <MessageSquareQuote className="mt-1 h-6 w-6 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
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
          <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
            <Button variant="ghost" onClick={onBack}><X className="mr-2 h-4 w-4" aria-hidden="true" />Abbrechen</Button>
            {draft ? (
              <>
                <Button variant="outline" onClick={() => setDraft(null)}>Verwerfen</Button>
                <Button disabled={samePackage(draft, onTable)} onClick={() => update(makeOffer(ctx, session, draft))}>
                  <Send className="mr-2 h-4 w-4" aria-hidden="true" />Gegenangebot senden
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" disabled={!canCounter} onClick={() => setDraft(clonePackage(onTable))}>
                  <FileText className="mr-2 h-4 w-4" aria-hidden="true" />Gegenangebot erstellen
                </Button>
                <Button className="bg-success text-success-foreground hover:bg-success/90" onClick={() => update(acceptOffer(ctx, session))}>
                  <CheckCircle2 className="mr-2 h-4 w-4" aria-hidden="true" />Angebot annehmen
                </Button>
              </>
            )}
          </div>
          {session.status === 'final_offer' && !draft && (
            <p className="text-right text-xs text-muted-foreground">Die {partner} verhandelt nicht weiter. Annehmen oder abbrechen.</p>
          )}
        </div>
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Wert für dein Mandat</p>
            <p className="font-numeric text-3xl font-semibold">{value}</p>
            <div className="relative mt-2 h-2 rounded-full bg-muted" aria-hidden="true">
              <span className={cn('block h-full rounded-full', value >= fair ? 'bg-success' : 'bg-warning')} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
              <span className="absolute -top-1 h-4 w-0.5 bg-foreground" style={{ left: `${Math.max(0, Math.min(100, fair))}%` }} />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Fairer Kompromiss nach Sitzanteilen: {fair}.</p>
          </div>
          <VoteSummary ctx={ctx} vote={shownVote} title={draft ? 'Mitgliedervotum (Prognose für dein Gegenangebot)' : 'Mitgliedervotum (Prognose)'} />
        </div>
      </section>

      <details className="rounded-2xl border border-border bg-card p-5">
        <summary className="cursor-pointer font-semibold">Bisheriger Verlauf ({session.turns.length} Schritte)</summary>
        <div className="mt-4"><NegotiationProtocol ctx={ctx} turns={session.turns} /></div>
      </details>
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
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Ministerien (antippen zum Wechseln)</h3>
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
                className={cn('rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary',
                  ours ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-muted-foreground hover:text-foreground')}
              >
                {ministry}{declared === ministry ? ' ★' : ''}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Schwerpunkte</h3>
        <ul className="space-y-2">
          {CLUSTERS.map(cluster => {
            const priority = draft.policyPriorities[cluster];
            return (
              <li key={cluster} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm">
                <span>{clusterLabel(ctx, cluster)}</span>
                <span className="flex gap-2">
                  <select
                    aria-label={`Führung: ${clusterLabel(ctx, cluster)}`}
                    className="rounded border border-border bg-background px-2 py-1 text-xs"
                    value={priority.owningParty}
                    onChange={event => onSetCluster(cluster, event.target.value as Party, priority.level)}
                  >
                    {[ctx.player, ctx.partner].map(party => <option key={party} value={party}>{partyName(ctx, party)}</option>)}
                  </select>
                  <select
                    aria-label={`Gewicht: ${clusterLabel(ctx, cluster)}`}
                    className="rounded border border-border bg-background px-2 py-1 text-xs"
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
