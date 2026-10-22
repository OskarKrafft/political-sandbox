"use client";

import { useEffect, useState } from 'react';
import { useGameStore } from '@/lib/store/gameStore';
import { MetricsSidebar } from '@/components/game/MetricsSidebar';
import { EventFeed } from '@/components/game/EventFeed';
import { NewsTicker } from '@/components/game/NewsTicker';
import { PollTrendChart } from '@/components/game/PollTrendChart';
import { CAMPAIGN_END_ROUND, campaignPhase } from '@/lib/game-engine/Campaign';
import { getCardBlockReason } from '@/lib/game-engine/action-availability';
import { DilemmaPanel, GameRules, ImplementationQueue } from '@/components/game/CampaignPanel';
import { CampaignSummary } from './CampaignSummary';
import { Button } from '@/components/ui/button';
import { RotateCcw } from 'lucide-react';
import type {
  ActionCard as ActionCardType,
  ActionOutcome,
} from '@/lib/types/game-state';
import type { DashboardViewModel } from '@/lib/types/ui-view-models';
import type { Party } from '@/lib/types/enums';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useTranslations, useFormatter } from 'next-intl';
import { PressReleaseModule } from '@/components/game/PressReleaseModule';
import { ArrowRight } from 'lucide-react';
import type { MediaSimulationOutput } from '@/lib/types/ai-contracts';
import { pressReleaseActs } from '@/lib/modules/press-interpretation';
import { LegislationPanel } from '@/components/game/LegislationPanel';
import { BudgetPanel } from '@/components/game/BudgetPanel';
import { WhyPanel } from '@/components/game/WhyPanel';
import { WorldPanel } from '@/components/game/WorldPanel';
import { BillWorkshop } from '@/components/game/BillWorkshop';
import { capacity, workshopBlockReason, type BillDraft } from '@/lib/game-engine/bills';
import { stagePhrase } from '@/lib/game-engine/world/legislation';
import { FilePen } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MonthBriefing } from '@/components/game/MonthBriefing';
import { AdviserPanel } from '@/components/game/AdviserPanel';
import { ActionMenu } from '@/components/game/ActionMenu';
import { MonthReportDialog } from '@/components/game/MonthReportDialog';
import { ModelSettingsPanel } from '@/components/game/ModelSettingsPanel';
import { DetailLevelSwitch, WelcomeDialog } from '@/components/game/DetailLevel';
import { ToneIcon } from '@/components/game/ReportList';
import { useUiPreferences } from '@/lib/store/uiPreferences';
import { TeamMoves } from '@/components/game/team/TeamMoves';
import { TeamPanel } from '@/components/game/team/TeamPanel';
import { ContestCard } from '@/components/game/team/ContestCard';
import { MotionsCard } from '@/components/game/MotionsCard';
import { AssignmentDialog } from '@/components/game/team/AssignmentDialog';
import { teamBlockReason } from '@/lib/game-engine/GameLoop';
import type { AssignmentTask } from '@/lib/types/world';
import { GameMasterPanel } from '@/components/game/GameMasterPanel';
import { gameMasterAvailable } from '@/lib/game-master-client';
import { GameMasterMonth } from '@/lib/game-master-month';

/** How long the move rests before the Game Master is asked about it (a burst of moves is one question). */
const GM_SYNC_DELAY_MS = 1_200;

export const GameDashboard = () => {
  const t = useTranslations('GameDashboard');
  const format = useFormatter();
  const { state, resetGame, playAction, introduceBill, advanceRound, resolveDilemma, setAssumption, setModelValue, assignTask, appoint, amendBill, recordIntent, recordJudgements, recordPersons, backContest, setLine } = useGameStore();
  const [pressDraft, setPressDraft] = useState('');
  const [judging, setJudging] = useState(false);
  const [gmBusy, setGmBusy] = useState(false);
  // The Game Master is asked when the month opens and as the move changes it, so the month end rarely waits (pillar 10).
  const [gmMonth] = useState(() => new GameMasterMonth(() => useGameStore.getState().state.world, { recordJudgements, recordPersons }, setGmBusy));
  const [showPolls, setShowPolls] = useState(false);
  const [activeModuleCard, setActiveModuleCard] = useState<ActionCardType | null>(null);
  const [workshopOpen, setWorkshopOpen] = useState(false);
  const [workshopDraft, setWorkshopDraft] = useState<BillDraft | null>(null);
  const [workshopKey, setWorkshopKey] = useState(0);
  const [reportOpen, setReportOpen] = useState(false);
  const [assignment, setAssignment] = useState<{ open: boolean; key: number; initial?: { person?: string; task?: AssignmentTask } }>({ open: false, key: 0 });
  const [dossier, setDossier] = useState('legislation');
  // Once the month's card is played, the menu folds away (it would only list cards for next month).
  const [menuShownRound, setMenuShownRound] = useState<number | null>(null);
  const level = useUiPreferences(preferences => preferences.detailLevel);
  const welcomed = useUiPreferences(preferences => preferences.welcomed);
  const setWelcomed = useUiPreferences(preferences => preferences.setWelcomed);
  const setDetailLevel = useUiPreferences(preferences => preferences.setDetailLevel);

  const world = state.world;
  // The game screen opens at its top: the briefing comes first.
  useEffect(() => { if (typeof window !== 'undefined') window.scrollTo({ top: 0 }); }, []);
  // The Game Master judges red lines of bills decided next month and decides which of the actions on offer persons and
  // parties take (G29: "immer KI"): asked in the background when the month opens and after the player's moves.
  const ended = !!state.campaign.result || state.round.number >= CAMPAIGN_END_ROUND;
  useEffect(() => {
    if (!world || ended) return;
    const timer = setTimeout(() => gmMonth.sync(), GM_SYNC_DELAY_MS);
    return () => clearTimeout(timer);
  }, [world, ended, gmMonth]);
  // Ending the month opens its report: what the player's moves did (vision 9.1: feedback). It waits only for answers of
  // the Game Master still on their way and for what the latest moves changed. All are logged; without a model the rules decide.
  const endMonth = async () => {
    if (state.campaign.pendingDilemma || judging) return;
    if (world && gameMasterAvailable()) {
      setJudging(true);
      try {
        await gmMonth.settle();
      } finally {
        setJudging(false);
      }
    }
    advanceRound();
    setReportOpen(true);
  };

  // Convert game state to UI model
  // The middle of the game's month in UTC: the month is the same in every time zone of server and browser
  // (the first of the month at local midnight read as March 31 in a UTC formatter).
  const currentDate = new Date(Date.UTC(state.round.year, state.round.month - 1, 15, 12));

  // Build latest polls from engine state
  const comparisonSnapshot = state.pollHistory.length > 1
    ? state.pollHistory[state.pollHistory.length - 2]
    : state.pollHistory[0];
  const latestPolls: { party: Party; percentage: number; change: number }[] = (Object.keys(state.polls) as Party[])
    .filter(p => state.polls[p] > 0)
    .map(p => ({
      party: p,
      percentage: state.polls[p],
      change: Number((state.polls[p] - (comparisonSnapshot?.results[p] ?? state.polls[p])).toFixed(1)),
    }))
    .sort((a, b) => b.percentage - a.percentage);

  // Transform engine GameState to DashboardViewModel
  const gameState: DashboardViewModel = {
    currentRound: state.round.number,
    maxRounds: CAMPAIGN_END_ROUND,
    formattedDate: format.dateTime(currentDate, { month: 'long', year: 'numeric' }),
    phase: campaignPhase(state),
    publicApproval: state.publicApproval,
    latestPolls,
    factionApproval: state.factionApproval,
    memberApproval: state.memberApproval,
    coalitionStability: state.coalition?.stability ?? null,
    partnerTrust: null,
    hand: state.hand || [],
    recentEvents: (state.events || []).slice(-5).reverse(),
  };

  const handlePlayCard = (action: ActionCardType, pressText?: string) => {
    if (getCardBlockReason(state, action)) return;
    if (action.execution.kind === 'module' && action.execution.moduleId === 'press_release') {
      setPressDraft(pressText ?? '');
      setActiveModuleCard(action);
      return;
    }

    playAction(action);
  };

  const handlePressReleaseComplete = (result: MediaSimulationOutput) => {
    if (!activeModuleCard) return;

    // The model only interprets the message; the world computes its consequences.
    const outcome: ActionOutcome = {
      acts: pressReleaseActs(result.interpretation, state.world?.meta.partner ?? null),
      event: {
        title: 'Medienecho auf die Pressemitteilung',
        description: result.analyst.summary,
        type: 'neutral',
      },
      mediaNarrative: {
        topic: activeModuleCard.name,
        trigger: activeModuleCard.id,
        reactions: {
          bild: { headline: result.bild.headline, summary: result.bild.text, sentiment: result.bild.sentiment },
          taz: { headline: result.taz.headline, summary: result.taz.text, sentiment: result.taz.sentiment },
          faz: { headline: result.faz.headline, summary: result.faz.text, sentiment: result.faz.sentiment },
        },
        analystAssessment: {
          summary: result.analyst.summary,
          interpretation: result.interpretation,
        },
      },
    };

    playAction(activeModuleCard, outcome);
    setActiveModuleCard(null);
  };

  if (state.campaign.result) return <CampaignSummary state={state} onRestart={resetGame} />;

  const pendingDecision = !!state.campaign.pendingDilemma;
  const playedEvent = state.actionPlayed ? [...state.events].reverse().find(event => event.round === state.round.number && event.sourceActionId) : undefined;
  const unavailable = world?.procedures ? workshopBlockReason(state) : 'In diesem älteren Spielstand nicht verfügbar.';
  const free = world?.procedures ? capacity(world) : null;
  const endMonthReason = pendingDecision ? 'Zuerst die politische Entscheidung treffen.' : judging ? 'Der Game Master wägt ab: rote Linien und was die Personen tun …' : null;
  const menuOpen = !state.actionPlayed || menuShownRound === state.round.number;
  const teamBlocked = world?.people ? teamBlockReason(state) : null;
  const openAssignment = (initial?: { person?: string; task?: AssignmentTask }) => setAssignment(current => ({ open: true, key: current.key + 1, initial }));
  const openWorkshop = (draft?: BillDraft) => { setWorkshopDraft(draft ?? null); setWorkshopKey(key => key + 1); setWorkshopOpen(true); };
  // An introduced bill is confirmed where the player acted, and its dossier comes forward.
  const handleIntroduce = (draft: BillDraft) => { introduceBill(draft); setDossier('legislation'); };
  const introduced = world ? (world.proposals ?? []).filter(proposal => proposal.author === world.meta.player && proposal.createdRound === world.meta.round) : [];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Top bar: the month, the detail level and ending the month */}
      {/* Sticky from tablet width up; on a phone it would cover a third of the screen. */}
      <header className="border-b border-border bg-card/80 backdrop-blur-lg md:sticky top-0 z-50 relative">
        <div className="absolute top-0 left-0 right-0 h-1 bg-party-spd" />
        <div className="max-w-[1800px] mx-auto w-full px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="hidden sm:flex w-10 h-10 rounded-xl bg-party-spd items-center justify-center shadow-md">
              <span className="font-display text-lg font-bold text-white">S</span>
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-semibold">{t('title')}</h1>
              <p className="text-xs text-muted-foreground">{gameState.formattedDate} · Monat {state.round.number} von {CAMPAIGN_END_ROUND}</p>
            </div>
          </div>

          <div className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-between sm:justify-end gap-2 sm:gap-3">
            <DetailLevelSwitch />
            <Button variant="ghost" size="icon" className="rounded-lg" onClick={resetGame} title={t('reset')} aria-label={t('reset')}>
              <RotateCcw className="w-4 h-4" />
            </Button>
          </div>
          <Button onClick={() => void endMonth()} disabled={!!endMonthReason} title={endMonthReason ?? 'Die Welt rechnet einen Monat weiter; danach folgt die Monatsbilanz.'} className="order-2 sm:order-3 gap-2">
            {judging ? 'Game Master wägt ab …' : 'Monat beenden'} <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>
      </header>

      {/* News ticker */}
      <NewsTicker headlines={state.events.length ? state.events.slice(-5).reverse().map(event => event.title) : ['Neue Regierung vereidigt · Ihr Koalitionsvertrag bestimmt die verfügbaren Reformen.']} />

      {/* Main content */}
      <main className="flex-1 w-full px-4 sm:px-6 py-6">
        <div className="max-w-[1800px] mx-auto flex gap-6">
          <MetricsSidebar
            gameState={gameState}
            className="w-64 xl:w-72 shrink-0 hidden lg:flex"
            onNavigateToPolls={() => setShowPolls(true)}
          />

          <div className="flex-1 min-w-0 space-y-8">
            {/* 1. Orientation: the month's briefing */}
            <MonthBriefing state={state} onShowReport={() => setReportOpen(true)} />

            {/* 2. The player's move */}
            <section aria-labelledby="move-title" className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 id="move-title" className="font-display text-2xl font-semibold">Ihr Zug im {gameState.formattedDate}</h2>
                  <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
                    {pendingDecision ? 'Eine politische Entscheidung wartet. Wählen Sie einen Kurs; danach können Sie Ihren Monatszug machen.'
                      : state.actionPlayed ? 'Ihre Karte für diesen Monat ist gespielt. Sie können noch Gesetzentwürfe einbringen und dann den Monat beenden.'
                      : 'Eine Karte pro Monat. Gesetzentwürfe aus der Werkstatt kosten keinen Monat, binden aber Gestaltungskraft, bis sie entschieden sind.'}
                  </p>
                </div>
                {world?.procedures && (
                  <div className="flex flex-col items-end gap-1.5">
                    <Button variant="outline" onClick={() => openWorkshop()} disabled={!!unavailable} className="gap-2"><FilePen className="w-4 h-4" aria-hidden="true" />Gesetzentwurf schreiben</Button>
                    {free && <span className="text-xs text-muted-foreground tabular-nums" aria-label="Freie Gestaltungskraft">Gestaltungskraft: {Math.round(free.free)} von {Math.round(free.total.value)} frei</span>}
                    {unavailable && <span className="text-xs text-muted-foreground max-w-xs text-right">{unavailable}</span>}
                  </div>
                )}
              </div>

              {pendingDecision && <DilemmaPanel state={state} onChoose={resolveDilemma} />}

              {playedEvent && (
                <div className="flex items-start gap-2.5 rounded-lg border border-success/40 bg-success/5 p-3" role="status" aria-label="Gespielt">
                  <ToneIcon tone="positive" className="mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Gespielt: {playedEvent.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{playedEvent.facts?.length ? `${playedEvent.facts.join(' · ')}. ` : ''}Was daraus wird, zeigt die Monatsbilanz.</p>
                  </div>
                </div>
              )}

              {world && introduced.length > 0 && (
                <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/30 p-3" role="status" aria-label="Eingebracht">
                  <ToneIcon tone="neutral" className="mt-0.5" />
                  <ul className="space-y-1">
                    {introduced.map(proposal => (
                      <li key={proposal.id} className="text-sm">
                        <span className="font-medium">Eingebracht: {proposal.title}</span>
                        <span className="text-xs text-muted-foreground"> – die nächste Entscheidung fällt {stagePhrase(world, proposal)}.</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {world && (
                <GameMasterPanel
                  state={state}
                  onRecordIntent={recordIntent}
                  onIntroduce={(draft, gm) => { introduceBill(draft, gm); setDossier('legislation'); }}
                  onOpenWorkshop={draft => openWorkshop(draft)}
                  onPlayCard={handlePlayCard}
                  onAssign={assignTask}
                  onAppoint={appoint}
                />
              )}

              {!pendingDecision && world && <AdviserPanel state={state} onPlay={handlePlayCard} onDraft={openWorkshop} onTalk={talk => openAssignment({ person: talk.person, task: { kind: 'talk', proposal: talk.proposal, actor: talk.actor } })} />}

              {!pendingDecision && world?.people && <ContestCard world={world} onBack={backContest} blocked={teamBlocked} />}
              {!pendingDecision && world?.procedures && <MotionsCard world={world} onLine={setLine} blocked={state.campaign.result ? 'Die Kampagne ist beendet.' : null} />}
              {!pendingDecision && world?.people && <TeamMoves world={world} onOpen={person => openAssignment({ person })} onAmend={amendBill} blocked={teamBlocked} />}

              {!pendingDecision && (
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                    <h3 className="font-display text-base font-semibold">Alle Aktionen</h3>
                    {state.actionPlayed && (
                      <Button variant="ghost" size="sm" aria-expanded={menuOpen} aria-controls="action-menu" onClick={() => setMenuShownRound(menuOpen ? null : state.round.number)}>
                        {menuOpen ? 'Ausblenden' : 'Für den nächsten Monat ansehen'}
                      </Button>
                    )}
                  </div>
                  {state.actionPlayed && !menuOpen && <p className="text-sm text-muted-foreground">Ihre Karte für diesen Monat ist gespielt. Im nächsten Monat stehen die Aktionen wieder offen.</p>}
                  {menuOpen && <div id="action-menu"><ActionMenu state={state} onPlay={handlePlayCard} /></div>}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
                {endMonthReason && <span className="text-xs text-muted-foreground">{endMonthReason}</span>}
                <span role="status" className="text-xs text-muted-foreground">{gmBusy && !endMonthReason ? 'Der Game Master wägt im Hintergrund ab.' : ''}</span>
                <Button onClick={() => void endMonth()} disabled={!!endMonthReason} variant={state.actionPlayed ? 'default' : 'outline'} className="gap-2">
                  {judging ? 'Game Master wägt ab …' : state.actionPlayed ? 'Monat beenden' : 'Monat ohne Karte beenden'} <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Button>
              </div>
            </section>

            {/* 3. The dossiers: depth on demand */}
            {world && (
              <section aria-label="Dossiers">
                <Tabs value={dossier} onValueChange={setDossier}>
                  <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 bg-muted/60 p-1">
                    <TabsTrigger value="legislation">Gesetzgebung</TabsTrigger>
                    {world.people && <TabsTrigger value="team">Team</TabsTrigger>}
                    {world.fiscal && <TabsTrigger value="budget">Haushalt &amp; Wirtschaft</TabsTrigger>}
                    <TabsTrigger value="situation">Lage &amp; Akteure</TabsTrigger>
                    <TabsTrigger value="why">Warum?</TabsTrigger>
                    <TabsTrigger value="chronicle">Chronik</TabsTrigger>
                    <TabsTrigger value="rules">Spielregeln</TabsTrigger>
                    {level === 'expert' && <TabsTrigger value="model">Modellwerte</TabsTrigger>}
                  </TabsList>
                  <TabsContent value="legislation" className="mt-4 space-y-6">
                    {world.procedures && <LegislationPanel world={world} />}
                    <ImplementationQueue world={world} />
                  </TabsContent>
                  {world.people && <TabsContent value="team" className="mt-4"><TeamPanel world={world} onAppoint={appoint} blocked={teamBlocked} /></TabsContent>}
                  {world.fiscal && <TabsContent value="budget" className="mt-4"><BudgetPanel world={world} /></TabsContent>}
                  <TabsContent value="situation" className="mt-4"><WorldPanel world={world} onAssumption={setAssumption} /></TabsContent>
                  <TabsContent value="why" className="mt-4"><WhyPanel world={world} /></TabsContent>
                  <TabsContent value="chronicle" className="mt-4">
                    <section className="glass-card rounded-xl p-5" aria-label="Chronik">
                      <h2 className="font-display text-lg font-semibold mb-3">Chronik der Legislatur</h2>
                      <EventFeed events={[...state.events].reverse()} />
                    </section>
                  </TabsContent>
                  <TabsContent value="rules" className="mt-4"><GameRules state={state} /></TabsContent>
                  {level === 'expert' && <TabsContent value="model" className="mt-4"><ModelSettingsPanel world={world} onChange={setModelValue} /></TabsContent>}
                </Tabs>
              </section>
            )}
          </div>
        </div>
      </main>

      {/* Polls Modal */}
      <Dialog open={showPolls} onOpenChange={setShowPolls}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">{t('polling_trends')}</DialogTitle>
            <DialogDescription className="sr-only">
              Entwicklung der Parteiumfragen über die bisherigen Spielrunden.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <PollTrendChart
              pollHistory={state.pollHistory}
              currentPolls={latestPolls}
            />
          </div>
        </DialogContent>
      </Dialog>

      {/* Press Release Modal */}
      <Dialog
        open={activeModuleCard !== null}
        onOpenChange={(open) => {
          if (!open) setActiveModuleCard(null);
        }}
      >
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">
              {/* Hardcoded title or add to i18n later */}
              Press Office / Pressestelle
            </DialogTitle>
            <DialogDescription className="sr-only">
              Pressemitteilung verfassen und das simulierte Medienecho auswerten.
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto py-2">
            <PressReleaseModule
              key={`${activeModuleCard?.id ?? 'none'}:${pressDraft}`}
              initialText={pressDraft}
              onClose={() => setActiveModuleCard(null)}
              onComplete={handlePressReleaseComplete}
            />
          </div>
        </DialogContent>
      </Dialog>

      <BillWorkshop key={`workshop:${workshopKey}`} state={state} open={workshopOpen} onOpenChange={setWorkshopOpen} onIntroduce={handleIntroduce} initialDraft={workshopDraft ?? undefined} />
      <MonthReportDialog state={state} open={reportOpen} onOpenChange={setReportOpen} />
      {world?.people && (
        <AssignmentDialog key={`assignment:${assignment.key}`} world={world} open={assignment.open} initial={assignment.initial} blocked={teamBlocked}
          onOpenChange={open => setAssignment(current => ({ ...current, open }))} onAssign={assignTask} onAmend={amendBill} />
      )}
      <WelcomeDialog open={!welcomed} onChoose={choice => { setDetailLevel(choice); setWelcomed(true); }} />

      {/* Footer */}
      <footer className="border-t border-border bg-card/50 py-4">
        <div className="max-w-[1800px] mx-auto w-full px-6 flex items-center justify-between text-xs text-muted-foreground">
          <span>Mehrheiten · Kampagnen-Alpha</span>
          <span>Fiktive Szenarien · Modell mit ausgewiesenen Annahmen</span>
        </div>
      </footer>
    </div>
  );
};
