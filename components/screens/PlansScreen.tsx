"use client";

/**
 * Vorhaben (concept art round 5): what the player wants to get through, as one list with each bill's path through its
 * stages, and beside it the player's own line (their goals) and a new idea for the Game Master. "Regierung" lists the
 * government's bills, "Partei" the party's own line (its record, its milestones). A view of the world: every number
 * here is the world's own (`previewProcedure` reads today's majorities), never an estimate made up for the screen.
 *
 * Stepping stone (gap G53): the concept's coalition agreement as a list of 48 named projects does not exist in the
 * world yet; the bar counts the bills the government has brought in.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, FilePen } from 'lucide-react';
import type { GameState } from '@/lib/types/game-state';
import type { Proposal, World } from '@/lib/types/world';
import { decidedRound, firstStageFor, previewProcedure, voteRound } from '@/lib/game-engine/world/legislation';
import type { BillDraft } from '@/lib/game-engine/bills';
import { isPlan } from '@/lib/game-engine/bill-course';
import { stageRound } from '@/lib/game-engine/calendar';
import { monthLabel } from '@/lib/game-engine/world/fiscal';
import { playerGoverns } from '@/lib/game-engine/Campaign';
import { billContent, billOrigin } from '@/lib/game-engine/plain-words';
import { billOutlook, billVerdict } from '@/lib/game-engine/bill-outlook';
import { describeCondition, evaluateGoal } from '@/lib/game-engine/goals';
import { GlossaryText, ModelText } from '@/components/game/GlossaryText';
import { BillDetail } from '@/components/game/LegislationPanel';
import { BillBoard } from './BillBoard';
import { BillRooms } from './BillRooms';
import type { AllianceTask } from '@/lib/game-engine/world/alliances';
import { RetryPanel } from './RetryPanel';
import { LawRemains, fateText } from '@/components/common/LawRemains';
import { fateOf, lawFate } from '@/lib/game-engine/remains';
import { Accent, GateIcon, GmMove, PageHeader, Panel, Segmented } from '@/components/shell/primitives';
import { Button } from '@/components/ui/button';
import { prefersReducedMotion } from '@/lib/motion';
import { cn } from '@/lib/utils';

const SHORT_MONTHS = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'];
const shortMonth = (round: number) => SHORT_MONTHS[round % 12];

type Filter = 'all' | 'own' | 'risk';

/**
 * A bill's path: each stage with its month, passed (with its record) or ahead (with today's outlook). With `onOpen`
 * each stage is a door: a tap opens what happens there (`BillRooms`).
 */
export function StageTrack({ world, proposal, preview, open, onOpen }: { world: World; proposal: Proposal; preview: ReturnType<typeof previewProcedure>; open?: number; onOpen?: (stage: number) => void }) {
  const procedure = world.procedures?.[proposal.procedure];
  if (!procedure) return null;
  const from = firstStageFor(world, proposal.author, procedure);
  const current = stageRound(world, proposal);
  // The month each later stage is expected in: the current stage's, plus the typical months of the stages between.
  const expectedAt = (index: number) => current + procedure.stages.slice(proposal.stage + 1, index + 1).reduce((sum, stage) => sum + stage.months, 0);
  const stages = procedure.stages.map((stage, index) => ({ stage, index })).filter(({ index }) => index >= from);
  return (
    <ol className={cn('flex items-start overflow-x-auto pb-1', onOpen && 'pt-1.5')} aria-label="Verfahrensstufen">
      {stages.map(({ stage, index }, position) => {
        const record = proposal.record.find(entry => entry.stage === index);
        const outlook = preview.find(entry => entry.stage === index);
        const state = record?.passed ? 'done' : record && !record.passed ? 'no' : index === proposal.stage ? (outlook && !outlook.passed ? 'open' : 'waiting') : 'waiting';
        const when = record ? shortMonth(voteRound(record)) : index >= proposal.stage ? shortMonth(expectedAt(index)) : '';
        // „Bundesrat (Zustimmung)“: the body on top, its rule muted below, so four stages fit a phone (month 40: the
        // last label ran off the card).
        const [, body, rule] = /^(.*?)(?: \((.+)\))?$/.exec(stage.label) ?? [stage.label, stage.label];
        return (
          <li key={`${stage.label}:${index}`} className="relative flex min-w-[76px] flex-1 flex-col items-center text-center"
            aria-label={`${stage.label}: ${record ? (record.passed ? 'passiert' : 'gescheitert') : index === proposal.stage ? 'in Beratung' : 'ausstehend'}`}>
            {onOpen && <button type="button" onClick={() => onOpen(index)} aria-pressed={open === index} aria-label={`${stage.label} ansehen`}
              className={cn('absolute inset-x-0.5 -bottom-1 -top-1.5 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-primary', open === index ? 'bg-foreground/10' : 'hover:bg-foreground/5')} />}
            {position > 0 && <span aria-hidden="true" className={cn('pointer-events-none absolute right-1/2 top-[9px] h-px w-full', record?.passed || index <= proposal.stage ? 'bg-primary/50' : 'bg-input')} />}
            <GateIcon state={state} className={cn('relative z-10 bg-card', onOpen && 'pointer-events-none')} />
            <span className="pointer-events-none relative mt-1.5 w-full hyphens-auto px-0.5 text-[11.5px] font-medium leading-tight [overflow-wrap:anywhere]">{body}</span>
            {rule && <span className="pointer-events-none relative w-full hyphens-auto px-0.5 text-[10.5px] leading-tight text-muted-foreground [overflow-wrap:anywhere]">{rule}</span>}
            <span className="pointer-events-none relative text-[10.5px] text-muted-foreground">{when}</span>
          </li>
        );
      })}
    </ol>
  );
}

function PlanRow({ world, proposal, open, onToggle, onGm, onRetry, onAlliance, retryBlocked }: { onAlliance?: (task: AllianceTask) => void; world: World; proposal: Proposal; open: boolean; onToggle: () => void; onGm: (text: string) => void; onRetry: (draft: BillDraft) => void; retryBlocked?: string | null }) {
  const preview = useMemo(() => (proposal.status === 'pending' ? previewProcedure(world, proposal) : []), [world, proposal]);
  const procedure = world.procedures?.[proposal.procedure];
  const failed = preview.find(record => !record.passed);
  const stage = procedure?.stages[proposal.stage];
  const owner = procedure?.label ?? '';
  // A law someone took back is decided and no longer in force (L10, T6).
  const fates = useMemo(() => (proposal.status === 'enacted' ? lawFate(world, proposal) : []), [world, proposal]);
  const fate = fateOf(fates);
  const status = proposal.status === 'pending'
    ? { text: billOutlook(world, proposal, failed).word, tone: failed ? 'text-warning' : 'text-primary' }
    : proposal.status === 'enacted' ? { text: fate === 'undone' ? 'zurückgenommen' : fate === 'changed' ? 'verändert' : 'in Kraft', tone: fate === 'undone' ? 'text-destructive' : fate === 'changed' ? 'text-foreground' : 'text-primary' } : { text: 'gescheitert', tone: 'text-destructive' };
  const content = useMemo(() => (open ? billContent(world, proposal) : null), [open, world, proposal]);
  // Where it stands: the stage it is in, or where it ended (the status word beside it says how).
  const lastRecord = proposal.record.at(-1);
  const where = proposal.status === 'pending' ? stage?.label ?? ''
    : proposal.status === 'failed' ? (lastRecord ? `im ${procedure?.stages[lastRecord.stage]?.label ?? 'Verfahren'}` : '') : 'beschlossen';
  return (
    <li data-plan={proposal.id} className={cn('scroll-mt-20 border-t border-border first:border-t-0', open && 'bg-foreground/[0.02]')}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-foreground/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5">
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-dim transition-transform', !open && '-rotate-90')} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold leading-snug">{proposal.title}</span>
          <span className="block text-xs text-muted-foreground">
            {proposal.author === world.meta.player ? 'dein Entwurf' : `Entwurf: ${world.actors[proposal.author]?.displayName ?? proposal.author}`}
            {proposal.status === 'pending' ? ` · seit ${monthLabel(world, proposal.createdRound)}` : ` · ${monthLabel(world, decidedRound(proposal) - 1)}`}
          </span>
        </span>
        <span className="hidden w-36 shrink-0 text-xs leading-tight text-muted-foreground md:line-clamp-2" title={owner}>{owner}</span>
        <span className="hidden w-36 shrink-0 items-center gap-1.5 text-xs text-muted-foreground sm:flex">
          <i aria-hidden="true" className={cn('h-1.5 w-1.5 shrink-0 rounded-full', proposal.status === 'pending' ? (failed ? 'bg-warning' : 'bg-primary') : proposal.status === 'enacted' ? 'bg-primary' : 'bg-destructive')} />
          <span className="line-clamp-2 leading-tight" title={where}>{where}</span>
        </span>
        <span className={cn('w-24 shrink-0 text-right text-xs font-semibold', status.tone)}>{status.text}</span>
      </button>
      {open && (
        <div className="space-y-3 px-4 pb-4 sm:pl-12 sm:pr-5">
          {/* Where it comes from and what it would change, before how far it is (owner's playtest, December 27, 2026: a bill
              stood in his list and he did not know why). */}
          <p className="text-sm">{billOrigin(world, proposal)}{content && <span className="block text-muted-foreground">Das würde sich ändern: {content}.</span>}</p>
          {proposal.status === 'failed' && proposal.author === world.meta.player && <RetryPanel world={world} proposal={proposal} onRetry={onRetry} onAlliance={onAlliance} blocked={retryBlocked} />}
          {proposal.status === 'enacted' && proposal.author === world.meta.player && fates.length > 0 && (
            <section aria-label="Was bleibt" className="space-y-3 rounded-xl bg-background/60 p-4">
              <ul className="space-y-1 text-sm">{fates.map(entry => <li key={entry.id}><GlossaryText text={entry.text} />: <span className="font-semibold">{fateText(world, entry)}</span></li>)}</ul>
              <LawRemains key={`${proposal.id}:${world.meta.round}`} world={world} law={proposal.id} />
            </section>
          )}
          <BillRooms key={proposal.id} world={world} proposal={proposal} preview={preview} />
          {proposal.status === 'pending' && (
            <div className="flex flex-wrap items-center gap-3">
              <p className={cn('min-w-0 flex-1 text-xs', failed ? 'text-warning' : 'text-muted-foreground')}>
                <GlossaryText text={billVerdict(world, proposal, preview).text} />
              </p>
              <GmMove compact context={`Zum Entwurf „${proposal.title}“`} onSubmit={onGm} />
            </div>
          )}
          {/* Everything else about the bill opens here, not in a second list below (screen audit 2). */}
          <BillDetail world={world} proposal={proposal} />
        </div>
      )}
    </li>
  );
}

/** Decided drafts shown before „ältere zeigen“. */
const RECENT_DECIDED = 8;

export function PlansScreen({ state, onGameMaster, onWorkshop, onAlliance, workshopBlocked, party, details, start }: {
  state: GameState;
  /** Hands a sentence to the Game Master (the Lage tab's field reads it). */
  onGameMaster: (text: string) => void;
  /** Opens the workshop, with a draft to start from when a failed bill is taken up again. */
  onWorkshop: (draft?: BillDraft) => void;
  onAlliance?: (task: AllianceTask) => void;
  workshopBlocked?: string | null;
  /** The party view's content (milestones, the party's line): mounted by the dashboard. */
  party?: ReactNode;
  /** Below the list on the government side: what the bills need, the opposition's motions and the checks, the rules being implemented. */
  details?: ReactNode;
  /** The bill whose row is open when the screen opens (a tap in the Kalender). */
  start?: string | null;
}) {
  const world = state.world;
  const [side, setSide] = useState<'government' | 'party'>('government');
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<string | null>(start ?? null);
  const [older, setOlder] = useState(!!start);
  const list = useRef<HTMLElement>(null);
  useEffect(() => {
    if (start) list.current?.querySelector(`[data-plan="${CSS.escape(start)}"]`)?.scrollIntoView({ block: 'start' });
  }, [start]);
  if (!world) return null;
  const governs = playerGoverns(world);
  const all = (world.proposals ?? []).filter(proposal => isPlan(world, proposal));
  const own = (proposal: Proposal) => proposal.author === world.meta.player;
  const pending = all.filter(proposal => proposal.status === 'pending');
  const decided = all.filter(proposal => proposal.status !== 'pending');
  const atRisk = (proposal: Proposal) => proposal.status === 'pending' && previewProcedure(world, proposal).some(record => !record.passed);
  const listed = [...pending, ...[...decided].sort((a, b) => decidedRound(b) - decidedRound(a))]
    .filter(proposal => (filter === 'own' ? own(proposal) : filter === 'risk' ? atRisk(proposal) : true));
  const lit = new Set(listed.map(proposal => proposal.id));
  // What is in the procedure, then the latest decisions; older ones on request (month 40: 23 decided drafts made a
  // phone scroll past 17 failures, and the 25th draft was cut without a word).
  const inProcedure = listed.filter(proposal => proposal.status === 'pending').length;
  const shown = older ? listed : listed.slice(0, inProcedure + RECENT_DECIDED);
  const firstOpen = open ?? pending.find(own)?.id ?? pending[0]?.id ?? null;
  // A sheet taken up on the board opens its row, whatever the list was showing.
  const take = (id: string) => {
    setOpen(id);
    if (shown.some(proposal => proposal.id === id)) return;
    setFilter('all');
    setOlder(true);
  };
  const show = () => list.current?.querySelector(`[data-plan="${CSS.escape(firstOpen ?? '')}"]`)?.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  const goals = world.goals ?? [];
  const playerName = world.actors[world.meta.player]?.displayName ?? world.meta.player;
  const partnerName = world.meta.partner ? world.actors[world.meta.partner]?.displayName ?? world.meta.partner : null;
  const filterLabel: Record<Filter, string> = { all: 'Alle', own: governs ? `${playerName}-Entwürfe` : 'Deine', risk: 'Gefährdet' };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={governs ? 'Vorhaben · Koalitionsvertrag und Partei' : 'Vorhaben · Anträge und Partei'}
        title={<>Was du <Accent>durchsetzen</Accent> willst</>}
        right={<Segmented label="Sicht" value={side} onChange={setSide} options={[{ value: 'government', label: governs ? 'Regierung' : 'Parlament' }, { value: 'party', label: 'Partei' }]} />} />

      {side === 'party' ? party : (
        <>
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
          <div className="min-w-0 space-y-4">
            <Panel title={governs && partnerName ? `Vorhaben der Koalition aus ${partnerName} und ${playerName}` : 'Deine Vorhaben im Bundestag'}
              hint={`${all.length} Entwürfe in dieser Legislatur`}
              action={
                <span role="radiogroup" aria-label="Filter" className="flex gap-1.5">
                  {(['all', 'own', 'risk'] as Filter[]).map(value => (
                    <button key={value} type="button" role="radio" aria-checked={filter === value} onClick={() => setFilter(value)}
                      className={cn('rounded-[5px] border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em]', filter === value ? 'border-primary/50 bg-primary/10 text-primary' : 'border-input text-muted-foreground hover:text-foreground')}>
                      {filterLabel[value]}
                    </button>
                  ))}
                </span>
              }>
              <BillBoard world={world} bills={all} lit={lit} selected={firstOpen || null} onSelect={take} onShow={show} />
            </Panel>

            <section ref={list} aria-label="Gesetzgebung" className="overflow-hidden rounded-2xl border border-border bg-card">
              {listed.length === 0
                ? <p className="p-5 text-sm text-muted-foreground">{all.length ? 'Nichts in diesem Filter.' : 'Noch keine Gesetzentwürfe. Schreib rechts eine Idee auf, oder bring einen Entwurf aus der Werkstatt ein.'}</p>
                : <ul>
                    {shown.map(proposal => <PlanRow key={proposal.id} world={world} proposal={proposal} open={firstOpen === proposal.id} onToggle={() => setOpen(firstOpen === proposal.id ? '' : proposal.id)} onGm={onGameMaster} onRetry={onWorkshop} onAlliance={onAlliance} retryBlocked={workshopBlocked} />)}
                    {shown.length < listed.length && (
                      <li className="border-t border-border">
                        <button type="button" onClick={() => setOlder(true)} className="w-full px-5 py-3 text-left text-sm font-medium text-primary hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                          {listed.length - shown.length} ältere {listed.length - shown.length === 1 ? 'Entwurf' : 'Entwürfe'} zeigen
                        </button>
                      </li>
                    )}
                  </ul>}
            </section>
          </div>

          <aside className="space-y-4">
            <Panel title={`Deine Linie bis ${monthLabel(world, world.meta.electionRound ?? 56).split(' ')[1]}`} hint={goals.length ? `${goals.length} ${goals.length === 1 ? 'Ziel' : 'Ziele'}` : undefined}>
              {goals.length === 0 ? <p className="text-sm text-muted-foreground">Keine eigenen Ziele erfasst.</p> : (
                <ul className="divide-y divide-border">
                  {goals.map(goal => {
                    const evaluation = evaluateGoal(state, goal);
                    return (
                      <li key={goal.id} className="py-2.5 first:pt-0 last:pb-0" aria-label={`Ziel: ${goal.text}`}>
                        <div className="flex items-baseline justify-between gap-3">
                          <p className="text-sm font-semibold">{goal.text}</p>
                          <span className={cn('shrink-0 text-xs font-medium', evaluation.met ? 'text-primary' : 'text-warning')}>{evaluation.met ? 'erfüllt' : 'noch nicht'}</span>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">{goal.conditions.map((condition, index) => <span key={index}>{index > 0 && ' · '}<ModelText text={describeCondition(world, condition)} /></span>)}</p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>

            <Panel title="Neues Vorhaben">
              <p className="mb-3 text-sm text-muted-foreground">Schreib eine Idee auf. Der Game Master prüft, wer zustimmen müsste, was sie kostet und wo sie bricht.</p>
              <GmMove title="Ich will, dass …" hint="Der Game Master übersetzt es in einen Entwurf, eine Karte oder ein Gespräch." onSubmit={onGameMaster} />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => onWorkshop()} disabled={!!workshopBlocked} className="gap-2"><FilePen className="h-4 w-4" aria-hidden="true" />Gesetzentwurf selbst schreiben</Button>
                {workshopBlocked && <span className="text-xs text-muted-foreground">{workshopBlocked}</span>}
              </div>
            </Panel>
          </aside>
        </div>
        {details}
        </>
      )}
    </div>
  );
}
