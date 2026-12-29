"use client";

import { headlineTones } from '@/lib/game-engine/press-tone';
import { ScenePhoto, dateScene } from '@/components/common/ScenePhoto';
import { playerRole } from '@/lib/game-engine/world/parties';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useGameStore } from '@/lib/store/gameStore';
import { EventFeed } from '@/components/game/EventFeed';
import { PollTrendChart } from '@/components/game/PollTrendChart';
import { RealityComparison } from '@/components/game/RealityComparison';
import { RecordPanel } from '@/components/screens/analysis/RecordPanel';
import { AtlasCard, BudgetCard, EconomyCard, GainsCard } from '@/components/screens/analysis/Overview';
import { forming, monthsUntilElection, nextElectionRound, playerGoverns, termNumber } from '@/lib/game-engine/Campaign';
import { actionMenu, getCardBlockReason } from '@/lib/game-engine/action-availability';
import { DecidedCard, DilemmaPanel, GameRules, ImplementationQueue, type DecidedView } from '@/components/game/CampaignPanel';
import { CampaignEnd } from './CampaignSummary';
import { Button } from '@/components/ui/button';
import { FolderOpen, Home, Users } from 'lucide-react';
import { SavesDialog } from '@/components/saves/SavesDialog';
import { ResumeRecap } from '@/components/saves/ResumeRecap';
import { CockpitTour } from '@/components/cockpit/CockpitTour';
import { AiSettingsButton } from '@/components/settings/AiSettings';
import { InsightList } from '@/components/cockpit/Insights';
import { assess, leverFor, type Insight, type InsightAction } from '@/lib/game-engine/insights';
import { leaveGame, useResumeStore } from '@/lib/saves/session';
import { useScreenStore } from '@/lib/feedback/screen';
import type {
  ActionCard as ActionCardType,
  ActionOutcome,
  GameState,
} from '@/lib/types/game-state';
import { PARTY_COLORS, type Party } from '@/lib/types/enums';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useTranslations, useFormatter } from 'next-intl';
import { PressReleaseModule } from '@/components/game/PressReleaseModule';
import { ArrowRight, ArrowUp } from 'lucide-react';
import type { MediaSimulationOutput } from '@/lib/types/ai-contracts';
import { pressReleaseActs } from '@/lib/modules/press-interpretation';
import { LegislationChecks } from '@/components/game/LegislationPanel';
import { BudgetPanel } from '@/components/game/BudgetPanel';
import { WhyPanel } from '@/components/game/WhyPanel';
import { WorldPanel } from '@/components/game/WorldPanel';
import { WorldAffairsPanel } from '@/components/game/WorldAffairsPanel';
import { BillWorkshop } from '@/components/game/BillWorkshop';
import { capacity, workshopBlockReason, type BillDraft } from '@/lib/game-engine/bills';
import { FilePen, Sparkles } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MonthBriefing } from '@/components/game/MonthBriefing';
import { LawEffectsPanel } from '@/components/game/LawEffects';
import { lawsTakingEffect } from '@/lib/game-engine/law-effects';
import { Lesson } from '@/components/game/Lesson';
import { lessonMonth } from '@/lib/game-engine/onboarding';
import { OppositionMoves } from '@/components/game/OppositionMoves';
import { WedgeOverlay } from '@/components/game/WedgeOverlay';
import { AdviserPanel } from '@/components/game/AdviserPanel';
import { ActionMenu } from '@/components/game/ActionMenu';
import { MonthReportDialog } from '@/components/game/MonthReportDialog';
import { DetailLevelSwitch } from '@/components/game/DetailLevel';
import { ThemeSwitch } from '@/components/ThemeSwitch';
import { ToneIcon } from '@/components/game/ReportList';
import { useUiPreferences } from '@/lib/store/uiPreferences';
import { TeamMoves } from '@/components/game/team/TeamMoves';
import { TeamScreen } from '@/components/screens/team/TeamScreen';
import { SettingsScreen } from '@/components/screens/settings/SettingsScreen';
import { PresseScreen } from '@/components/screens/press/PresseScreen';
import { ConferenceScreen, MotionCard } from '@/components/screens/conference/ConferenceScreen';
import { ContestCard } from '@/components/game/team/ContestCard';
import { MotionsCard } from '@/components/game/MotionsCard';
import { MonthAims } from '@/components/game/MonthAims';
import { LookUp } from '@/components/game/Desk';
import { BriefingLookUp, GoalLine, LageDesk, LegacyLookUp } from '@/components/screens/LageDesk';
import { MonthAgenda } from '@/components/game/MonthAgenda';
import { AssignmentDialog } from '@/components/game/team/AssignmentDialog';
import { teamBlockReason } from '@/lib/game-engine/GameLoop';
import { decisionFirst, waitingDecision } from '@/lib/game-engine/decision-first';
import { scrollToDecision } from '@/components/game/scroll-to-decision';
import type { AssignmentTask } from '@/lib/types/world';
import { GameMasterPanel } from '@/components/game/GameMasterPanel';
import { gameMasterAvailable, narrate } from '@/lib/game-master-client';
import { GameMasterMonth } from '@/lib/game-master-month';
import { KpiStrip } from '@/components/cockpit/KpiStrip';
import { TeamProposal } from '@/components/cockpit/ContextColumn';
import { GlossaryText } from '@/components/game/GlossaryText';
import { AtlasScreen } from '@/components/atlas/AtlasScreen';
import { MonthVoice } from '@/components/cockpit/MonthVoice';
import { MonthTurn, canAnimate } from '@/components/cockpit/MonthTurn';
import { monthLabel } from '@/lib/game-engine/world/fiscal';
import { capacityWords } from '@/lib/game-engine/plain-words';
import { cockpitKpis, deskCounts } from '@/lib/game-engine/cockpit';
import { monthFacts, monthReport } from '@/lib/game-engine/briefing';
import { narrationKey, useNarrationStore } from '@/lib/store/narrationStore';
import { DelegationDialog, type RunAdvisers } from '@/components/game/DelegationDialog';
import { stopBefore } from '@/lib/game-engine/delegation';
import { runDelegation } from '@/lib/delegation-run';
import { insightsFor, movesFor } from '@/lib/advisers-client';
import { MilestoneCard, MilestoneCelebration } from '@/components/game/Milestones';
import { AppShell, type ShellView } from '@/components/shell/AppShell';
import { FocusBill, focusBill } from '@/components/screens/FocusBill';
import { PlayedNote } from '@/components/game/PlayedNote';
import { billVerdict } from '@/lib/game-engine/bill-outlook';
import { prefersReducedMotion } from '@/lib/motion';
import { Accent, Eyebrow, GmMove, PageHeader, Panel, PanelLink } from '@/components/shell/primitives';
import { CalendarScreen } from '@/components/screens/CalendarScreen';
import { PlansScreen } from '@/components/screens/PlansScreen';
import { termProgress, upcoming } from '@/lib/game-engine/calendar';
import { cn } from '@/lib/utils';

/** How long the calendar takes to turn at the end of a month (the world computes meanwhile): 92 % of the turn in
 *  globals.css (.month-turn), a quarter shorter since December 23, 2026. */
const MONTH_TURN_MS = 875;

/** How long the move rests before the Game Master is asked about it (a burst of moves is one question). */
const GM_SYNC_DELAY_MS = 1_200;

const AREA_NAMES: Record<ShellView, string> = {
  lage: 'Lage', kalender: 'Kalender', vorhaben: 'Vorhaben', analyse: 'Analyse', team: 'Team', presse: 'Presse', settings: 'Einstellungen',
};

/**
 * The Analyse tab's views (concept board 2e, "nur Zahlen"): Übersicht, Umfragen,
 * Wirtschaft, Haushalt, Haushalte and the Atlas (with the world outside at its
 * world level), then the three that explain the numbers: Lagebild, Warum?, Chronik.
 */
type AnalysisView = 'uebersicht' | 'umfragen' | 'wirtschaft' | 'haushalt' | 'haushalte' | 'atlas' | 'lagebild' | 'warum' | 'chronik';
const ANALYSIS: { value: AnalysisView; label: string; needs?: 'world' | 'fiscal' }[] = [
  { value: 'uebersicht', label: 'Übersicht' }, { value: 'umfragen', label: 'Umfragen' }, { value: 'wirtschaft', label: 'Wirtschaft', needs: 'fiscal' },
  { value: 'haushalt', label: 'Haushalt', needs: 'fiscal' }, { value: 'haushalte', label: 'Haushalte', needs: 'fiscal' }, { value: 'atlas', label: 'Atlas', needs: 'world' },
  { value: 'lagebild', label: 'Lagebild', needs: 'world' }, { value: 'warum', label: 'Warum?', needs: 'world' }, { value: 'chronik', label: 'Chronik' },
];

/** Where an older area name (findings, the tour, the briefing's links) lives in the new frame. */
const AREA_HOME: Record<string, [ShellView, AnalysisView?]> = {
  month: ['lage'], legislation: ['vorhaben'], team: ['team'], budget: ['analyse', 'haushalt'], laender: ['analyse', 'atlas'],
  world: ['analyse', 'atlas'], situation: ['analyse', 'lagebild'], why: ['analyse', 'warum'], chronicle: ['analyse', 'chronik'],
  rules: ['settings'], model: ['settings'],
};

/** The event of the card played this month, if one was played. */
const playedEventOf = (state: GameState) => state.actionPlayed ? [...state.events].reverse().find(event => event.round === state.round.number && event.sourceActionId) : undefined;

export const GameDashboard = () => {
  const t = useTranslations('GameDashboard');
  const format = useFormatter();
  const { state, playAction, tableWedge, holdDebate, introduceBill, advanceRound, resolveDilemma, setAssumption, setModelValue, assignTask, appoint, amendBill, recordIntent, recordJudgements, recordPersons, backContest, setLine, growWorld, adoptState, resign } = useGameStore();
  const [pressDraft, setPressDraft] = useState('');
  // What the last decision sets off, shown until the month ends (a projection, never game state).
  const [decided, setDecided] = useState<DecidedView | null>(null);
  const [judging, setJudging] = useState(false);
  useEffect(() => {
    if (!judging) return;
    const started = Date.now();
    const timer = setInterval(() => setWaited(Math.round((Date.now() - started) / 1000)), 1000);
    return () => { clearInterval(timer); setWaited(0); };
  }, [judging]);
  const [gmBusy, setGmBusy] = useState(false);
  // The Game Master is asked when the month opens and as the move changes it, so the month end rarely waits (pillar 10).
  const [gmMonth] = useState(() => new GameMasterMonth(() => useGameStore.getState().state.world, { recordJudgements, recordPersons }, setGmBusy));
  const [showPolls, setShowPolls] = useState(false);
  const [wedgeOpen, setWedgeOpen] = useState(false);
  const [savesOpen, setSavesOpen] = useState(false);
  // The area the player is in, for the moment a playtest note keeps (October 28).
  const setScreen = useScreenStore(store => store.setScreen);
  const [activeModuleCard, setActiveModuleCard] = useState<ActionCardType | null>(null);
  const [workshopOpen, setWorkshopOpen] = useState(false);
  const [workshopDraft, setWorkshopDraft] = useState<BillDraft | null>(null);
  const [workshopKey, setWorkshopKey] = useState(0);
  const [reportOpen, setReportOpen] = useState(false);
  const [turning, setTurning] = useState<{ from: string; to: string } | null>(null);
  const skipWait = useRef<(() => void) | null>(null);
  // A sentence a finding hands to the Game Master's field ("Den Game Master fragen").
  const [intent, setIntent] = useState<{ text: string; key: number; ask?: boolean } | null>(null);
  const takeIntent = useCallback(() => setIntent(null), []);
  // The Büroleiterin's field waits behind one „Eigener Zug“ line on Lage (concept art board 2); a sentence handed in opens it.
  const [gmOpen, setGmOpen] = useState(false);
  // The matter open on the desk at „Einfach“ (`LageDesk`): `id` undefined is the one that leads the month, which changes by
  // itself once a decision has fallen; a choice of the player's holds for its month.
  const [desked, setDesked] = useState<{ round: number; id: string | null } | null>(null);
  /** The month in which an aim is open: the opposition's own three moves step aside for it. */
  const [insideAim, setInsideAim] = useState<number | null>(null);
  useEffect(() => { if (intent) { setGmOpen(true); setDesked({ round: useGameStore.getState().state.round.number, id: 'move' }); } }, [intent]);
  // How long the month end has been waiting for the Game Master (shown with "Nicht länger warten").
  const [waited, setWaited] = useState(0);
  // Handing the routine to the advisers (vision pillar 8, 9.1): months played through the store, the Game Master in between.
  const [delegation, setDelegation] = useState({ open: false, key: 0 });
  const [delegating, setDelegating] = useState(false);
  // The party conference as an event screen (concept art round 5).
  const [conferenceOpen, setConferenceOpen] = useState(false);
  const [assignment, setAssignment] = useState<{ open: boolean; key: number; initial?: { person?: string; task?: AssignmentTask } }>({ open: false, key: 0 });
  // The cockpit's areas (design: one stage, depth one click away): the month first.
  const [view, setView] = useState<ShellView>('lage');
  /** The bill a tap in the Kalender opens in Vorhaben. */
  const [planStart, setPlanStart] = useState<string | null>(null);
  // Who is in the TV studio: the Presse slot and the team's „Fernsehinterview“ are one door (screen audit 2).
  const [tvGuest, setTvGuest] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisView>('uebersicht');
  useEffect(() => { setScreen(`Cockpit: ${AREA_NAMES[view] ?? view}${view === 'analyse' ? ` · ${ANALYSIS.find(entry => entry.value === analysis)?.label}` : ''}`); }, [view, analysis, setScreen]);
  /** Opens an area by its older name, in the tab (and Analyse view) where it lives now. */
  const openArea = useCallback((area: string) => {
    const [tab, sub] = AREA_HOME[area] ?? ['lage'];
    setView(tab);
    if (sub) setAnalysis(sub);
  }, []);
  // Once the month's card is played, the menu folds away (it would only list cards for next month).
  // Opened for this round and this state of the move: playing the month's card folds it again.
  const [menuShown, setMenuShown] = useState<string | null>(null);
  const level = useUiPreferences(preferences => preferences.detailLevel);
  // The first month opens on Lage itself (owner, December 16: "es muss den Weg nicht aktiv zeigen … intuitiv"): no
  // welcome dialog, no tour that starts by itself, no step-by-step card and no locked tabs. The tour stays in the
  // settings for whoever asks for it.
  const setTourDone = useUiPreferences(preferences => preferences.setTourDone);
  const [tourAsked, setTourAsked] = useState(false);
  const recapOpen = useResumeStore(store => store.open);

  const world = state.world;
  const narrationEntry = useNarrationStore(store => (world ? store.entries[narrationKey(world)] : undefined));
  // The game screen opens at its top: the briefing comes first.
  useEffect(() => { if (typeof window !== 'undefined') window.scrollTo({ top: 0 }); }, []);
  // The Game Master judges red lines of bills decided next month and decides which of the actions on offer persons and
  // parties take (G29: "immer KI"): asked in the background when the month opens and after the player's moves.
  const ended = !!state.campaign.result || forming(state);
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
        // The player may stop waiting at any time ("Nicht länger warten"): answers still on their way then arrive for a
        // month that has passed and are dropped; for this month the rules decide (lib/game-master-month.ts).
        await Promise.race([gmMonth.settle(), new Promise<void>(resolve => { skipWait.current = resolve; })]);
      } finally {
        skipWait.current = null;
        setJudging(false);
      }
    }
    // The calendar turns while the world computes (never with reduced motion; nothing waits for it there).
    const animate = canAnimate() && !!world;
    const started = Date.now();
    if (animate) {
      setTurning({ from: monthLabel(world!, world!.meta.round), to: monthLabel(world!, world!.meta.round + 1) });
      // The month just played stays on screen a moment before the world computes (its leaving runs on the compositor).
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      await new Promise(resolve => setTimeout(resolve, 280));
    }
    advanceRound();
    // The month ends at the foot of the desk; the next one starts at its top.
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (animate) {
      await new Promise(resolve => setTimeout(resolve, Math.max(0, MONTH_TURN_MS - (Date.now() - started))));
      setTurning(null);
    }
    setReportOpen(true);
    setView('lage');
    void narrateMonth();
  };

  const runAdvisers: RunAdvisers = async (limit, policy, onMonth, stopped) => {
    const startRound = useGameStore.getState().state.round.number;
    setDelegating(true);
    try {
      return await runDelegation({
        state: () => useGameStore.getState().state,
        adopt: adoptState,
        advance: advanceRound,
        settle: () => (useGameStore.getState().state.world && gameMasterAvailable() ? gmMonth.settle() : Promise.resolve()),
        stopped,
        onMonth,
        moves: movesFor,
      }, limit, policy);
    } finally {
      setDelegating(false);
      setView('lage');
      // The narrator speaks once, on the last month played.
      if (useGameStore.getState().state.round.number !== startRound) void narrateMonth();
    }
  };

  // The Game Master narrates the month just past (owner: "Yes" to an AI narrator): text beside the game, never waited for.
  const narrateMonth = async () => {
    try {
      const next = useGameStore.getState().state;
      const nextWorld = next.world;
      if (!nextWorld || !gameMasterAvailable()) return;
      const report = monthReport(next);
      const facts = report ? monthFacts(report) : [];
      if (!report || !facts.length) return;
      const key = narrationKey(nextWorld);
      const store = useNarrationStore.getState();
      store.setPending(key);
      const previous = Object.values(store.entries).map(entry => entry.aside).filter((line): line is string => !!line).slice(-3);
      const standing = [playerRole(nextWorld), ...cockpitKpis(next).map(kpi => `${kpi.label}: ${kpi.value.toLocaleString('de-DE', { maximumFractionDigits: kpi.digits })}${kpi.unit}`)].join('\n');
      // The papers' headlines keep the tone the world computed for this month (G16).
      const answer = await narrate({ occasion: 'month', month: report.month, facts, standing, previous, tones: headlineTones(nextWorld) }).catch(() => null);
      useNarrationStore.getState().setPending(null);
      if (answer && (answer.aside || answer.headlines.length)) useNarrationStore.getState().put(key, { aside: answer.aside, headlines: answer.headlines, by: answer.provenance.model });
    } catch {
      // The narrator is optional: without her words the game's own line stands.
      useNarrationStore.getState().setPending(null);
    }
  };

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

  // The situation assessment (October 28: actionable analysis). The findings come at once; the best card for a number
  // needs forecasts (half a year each). They are made in the engine worker where one runs (December 23, 2026: on a phone
  // they held the month's report back by about a second and a half), else here one per tick after the screen has
  // painted, so no click waits for them. Forecasts known for the world already leave nothing to make.
  const assessed = useDeferredValue(state);
  const first = useMemo(() => assess(assessed), [assessed]);
  const quick = first.items;
  const [complete, setComplete] = useState<{ of: GameState; items: Insight[] } | null>(null);
  useEffect(() => {
    if (!first.next) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let live = true;
    const step = () => {
      const { items, next } = assess(assessed);
      if (!next) { setComplete({ of: assessed, items }); return; }
      timer = setTimeout(() => { next(); step(); }, 0);
    };
    const asked = insightsFor(assessed);
    if (asked) void asked.then(items => { if (!live) return; if (items) setComplete({ of: assessed, items }); else timer = setTimeout(step, 60); });
    else timer = setTimeout(step, 60);
    return () => { live = false; clearTimeout(timer); };
  }, [assessed, first]);
  const findings = complete?.of === assessed ? complete.items : quick;
  const lever = useCallback((metric: string) => leverFor(assessed, metric), [assessed]);

  if (state.campaign.result) return <CampaignEnd state={state} onRestart={() => void leaveGame()} />;

  const pendingDecision = !!state.campaign.pendingDilemma;
  const playedEvent = playedEventOf(state);
  const unavailable = world?.procedures ? workshopBlockReason(state) : 'In diesem älteren Spielstand nicht verfügbar.';
  const free = world?.procedures ? capacity(world) : null;
  const endMonthReason = pendingDecision ? decisionFirst(state) : judging ? 'Der Game Master wägt ab: rote Linien und was die Personen tun …' : null;
  // What only the player may decide comes first: then the advisers wait (lib/game-engine/delegation.ts).
  const delegateReason = !world ? 'In diesem älteren Spielstand nicht verfügbar.' : endMonthReason ?? stopBefore(state)?.text ?? null;
  // The advisers lead the move and the full menu waits behind one line at every level (vision 9.1 and 9.4, concept
  // board 2: Lage shows what needs a decision; the audit of December 15 counted ~12 phone screens with the menu open).
  const openActions = Object.values(actionMenu(state)).flat().filter(entry => !entry.blocked).length;
  const menuKey = `${state.round.number}:${state.actionPlayed ? 'played' : 'open'}`;
  const menuOpen = menuShown === menuKey;
  const teamBlocked = world?.people ? teamBlockReason(state) : null;
  const openAssignment = (initial?: { person?: string; task?: AssignmentTask }) => setAssignment(current => ({ open: true, key: current.key + 1, initial }));
  /** The waiting decision's card sits in the month: switch there from any area, then scroll to it (persona run 8). */
  const goToDecision = () => { setView('lage'); setDesked(null); scrollToDecision(); };
  // While a decision waits, the month's button leads to it instead of standing greyed (persona runs 1 and 8).
  const decisionButton = (className: string) => (
    <Button data-tour="end" onClick={goToDecision} className={className}>Zur Entscheidung <ArrowUp className="w-4 h-4" aria-hidden="true" /></Button>
  );
  const openWorkshop = (draft?: BillDraft) => { setWorkshopDraft(draft ?? null); setWorkshopKey(key => key + 1); setWorkshopOpen(true); };
  /** A move a finding points to: the same doors the rest of the screen opens. */
  const act = (action: InsightAction) => {
    setReportOpen(false);
    if (action.kind === 'card') handlePlayCard(action.card);
    else if (action.kind === 'talk') openAssignment({ person: action.person, task: { kind: 'talk', proposal: action.proposal, actor: action.actor } });
    else if (action.kind === 'assignment') openAssignment({ person: action.person, task: action.task });
    else if (action.kind === 'workshop') openWorkshop();
    else if (action.kind === 'intent') { setView('lage'); setIntent(current => ({ text: action.text, key: (current?.key ?? 0) + 1 })); }
    else openArea(action.view);
  };
  // The app's own game controls; the settings screen shows them under "Spiel".
  const gameControls = (
    <Panel title="Spiel">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setSavesOpen(true)} className="gap-2"><FolderOpen className="h-4 w-4" aria-hidden="true" />Spielstände</Button>
        {world && <Button variant="outline" size="sm" onClick={() => { setView('lage'); setTourAsked(true); }}>Rundgang starten</Button>}
        <Button variant="outline" size="sm" onClick={() => void leaveGame()} className="h-auto min-h-9 gap-2 whitespace-normal py-1.5 text-left"><Home className="h-4 w-4" aria-hidden="true" />{t('reset')}</Button>
      </div>
    </Panel>
  );
  const findingsFor = (area: string) => findings.filter(finding => finding.area === area);
  /** "Eigener Zug": the player's own words go to the Game Master on the Lage tab, which reads them at once. */
  const toGameMaster = (text: string) => { setView('lage'); setIntent(current => ({ text, key: (current?.key ?? 0) + 1, ask: true })); };
  // An introduced bill is confirmed where the player acted (the status in the move).
  const handleIntroduce = (draft: BillDraft) => { introduceBill(draft); };
  const introducedAll = world ? (world.proposals ?? []).filter(proposal => proposal.author === world.meta.player && proposal.createdRound === world.meta.round) : [];
  // The bills the played card introduced are said once, in the "Gespielt" note with their outlook (audit, December 15):
  // found by the card's log entry, or by a title the card's names (a card titled „Mindestlohn-Paket vorgelegt“ introduces
  // „Gesetz zur Erhöhung des Mindestlohns“).
  const playedBills = playedEvent && world ? introducedAll.filter(proposal => {
    const source = world.log.find(entry => entry.id === proposal.sourceLogId);
    return (source?.kind === 'action' && source.sourceId === playedEvent.sourceActionId) || playedEvent.title.includes(proposal.title);
  }) : [];
  const introduced = introducedAll.filter(proposal => !playedBills.includes(proposal));
  // The note links up to Lage's bill card where that card shows the bill just introduced.
  const focusedBill = world ? focusBill(world)?.proposal : undefined;
  const showBill = focusedBill && playedBills.includes(focusedBill) ? () => {
    document.getElementById('focus-bill')?.scrollIntoView?.({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  } : null;
  const formattedDate = format.dateTime(currentDate, { month: 'long', year: 'numeric' });
  const kpis = cockpitKpis(state);
  const desk = deskCounts(state);
  const deskCount = Number(desk.decision) + desk.motions + Number(desk.contest);
  const monthsLeft = monthsUntilElection(state);
  const role = world && !playerGoverns(world) ? ' · in der Opposition' : '';



  const term = termProgress(state);
  const party = { name: world?.actors[world.meta.player]?.displayName ?? state.party ?? 'SPD', color: (PARTY_COLORS as Record<string, string>)[world?.meta.player ?? state.party ?? 'SPD'] ?? PARTY_COLORS.SPD };
  const shortDate = format.dateTime(currentDate, { month: 'short', year: 'numeric' });
  const endButton = (className: string) => pendingDecision && !judging ? decisionButton(className) : (
    <Button data-tour="end" onClick={() => void endMonth()} disabled={!!endMonthReason} title={endMonthReason ?? 'Die Welt rechnet einen Monat weiter; danach folgt die Monatsbilanz.'} variant="outline" className={className}>
      {judging ? `Game Master wägt ab … ${waited ? `${waited} s` : ''}` : 'Monat beenden'} <ArrowRight className="w-4 h-4" aria-hidden="true" />
    </Button>
  );
  // What the player's month turns on: sittings, summits, elections and their own bills, not the holidays (screen audit, December 16).
  const coming = upcoming(state, 2).filter(entry => (entry.date || entry.own) && entry.kind !== 'media').slice(0, 4);
  const narration = narrationEntry?.headlines ?? [];
  const comingPanel = (
              <Panel title="Was ansteht" action={<PanelLink onClick={() => setView('kalender')}>Kalender</PanelLink>}>
                {coming.length ? (
                  <ul className="divide-y divide-border">
                    {coming.map((entry, index) => (
                      <li key={index} className="flex items-start gap-3 py-2 first:pt-0 last:pb-0">
                        <span className={cn('w-8 shrink-0 text-center font-numeric font-bold leading-tight', entry.date ? 'text-lg' : 'pt-1 text-[11px] uppercase tracking-wide text-muted-foreground')}>{entry.date ? Number(entry.date.slice(8, 10)) : world ? monthLabel(world, entry.round).slice(0, 3) : '·'}</span>
                        <span className="min-w-0 flex-1">
                          <span className={cn('block text-sm font-semibold leading-snug', entry.own && 'text-primary')}>{entry.title}</span>
                          <span className="block text-xs text-muted-foreground">{[entry.date ? format.dateTime(new Date(`${entry.date}T12:00:00Z`), { month: 'long' }) : null, entry.note].filter(Boolean).join(' · ')}</span>
                        </span>
                        {(() => { const scene = dateScene(`${entry.title} ${entry.note ?? ''}`); return scene && <span className="relative h-10 w-14 shrink-0 overflow-hidden rounded-md"><ScenePhoto scene={scene} className="absolute inset-0" /></span>; })()}
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-sm text-muted-foreground">Keine Sitzung, die eines deiner Vorhaben entscheidet.</p>}
              </Panel>
  );

  // „Eingebracht“: bills the player brought in beside the card, with whether they carry.
  const introducedNote = world && introduced.length > 0 && (
                  <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/30 p-3" role="status" aria-label="Eingebracht">
                    <ToneIcon tone="neutral" className="mt-0.5" />
                    <ul className="space-y-1">
                      {introduced.map(proposal => (
                        <li key={proposal.id} className="text-sm">
                          <span className="font-medium">Eingebracht: {proposal.title}</span>
                          {/* Whether it carries, as the note of a played card says it (month walk, December 23). */}
                          <span className="block text-xs text-muted-foreground"><GlossaryText text={billVerdict(world, proposal).text} /></span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
  const gmField = world && (
                  <div hidden={!gmOpen}><GameMasterPanel
                    state={state}
                    intent={intent} onIntentTaken={takeIntent}
                    onRecordIntent={recordIntent}
                    onGrowWorld={growWorld}
                    onIntroduce={(draft, gm) => { introduceBill(draft, gm); }}
                    onOpenWorkshop={draft => openWorkshop(draft)}
                    onPlayCard={handlePlayCard}
                    onAssign={assignTask}
                    onAppoint={appoint}
                  /></div>
                );
  // Lage at „Einfach“: one desk (owner, December 29, 2026). Every act takes the same way to the store as in the open layout.
  const onDesk = level === 'simple' && !!world;
  const openOwnWords = () => { setGmOpen(true); requestAnimationFrame(() => document.getElementById('gm-intent')?.focus()); };
  const showOnDesk = (bill: string) => {
    setDesked({ round: state.round.number, id: `bill:${bill}` });
    requestAnimationFrame(() => document.getElementById(`desk-bill-${bill}`)?.scrollIntoView?.({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' }));
  };
  const deskMove = world && (
    <div className="flex flex-col gap-5">
      {pendingDecision ? <p className="text-sm text-muted-foreground">Erst die Entscheidung oben, dann dein Zug.</p> : (
        <>
          {playedEvent && <PlayedNote event={playedEvent} bills={playedBills} world={world} onShowBill={playedBills.length ? () => showOnDesk(playedBills[0].id) : null} />}
          {/* A bill brought in beside the card lies on the desk itself: said once, with the way there. */}
          {introduced.map(proposal => (
            <p key={proposal.id} role="status" className="rounded-lg border border-success/40 bg-success/5 p-3 text-sm">
              <span className="font-medium">Eingebracht: {proposal.title}.</span>{' '}
              <button type="button" className="font-medium text-primary underline-offset-2 hover:underline" onClick={() => showOnDesk(proposal.id)}>Zum Gesetz</button>
            </p>
          ))}
          {!delegating && !(insideAim === state.round.number && !state.actionPlayed) && <OppositionMoves state={state} onPlay={handlePlayCard} onWedge={() => setWedgeOpen(true)} onDebate={holdDebate} embedded />}
          {!delegating && !gmOpen && <MonthAims key={state.round.number} state={state} onPlay={handlePlayCard} onDraft={openWorkshop} onOwnWords={openOwnWords} workshopBlocked={unavailable} onInside={inside => setInsideAim(inside ? state.round.number : null)} />}
          {gmOpen && <button type="button" className="self-start text-sm font-medium text-primary underline-offset-2 hover:underline" onClick={() => setGmOpen(false)}>Zurück zu den Zielen</button>}
        </>
      )}
      {gmField}
    </div>
  );
  const deskTeam = world?.people && (
    <div className="space-y-4">
      <TeamProposal state={state} embedded onTalk={talk => openAssignment({ person: talk.person.id, task: { kind: 'talk', proposal: talk.proposal.id, actor: talk.actor } })} onAssign={() => openAssignment()} onTeam={() => setView('team')} />
      <TeamMoves world={world} onOpen={person => openAssignment({ person })} onAmend={amendBill} blocked={teamBlocked} compact freeClassName="hidden" />
    </div>
  );
  const dilemmaPanel = (embedded: boolean) => (
    <>
      <DilemmaPanel state={state} embedded={embedded} onChoose={(instanceId, choiceId, view) => { setDecided(view ?? null); setDesked(null); resolveDilemma(instanceId, choiceId); }} />
      {world && <GmMove context="Zur offenen Entscheidung dieses Monats" onSubmit={toGameMaster} />}
    </>
  );
  const lageDesk = onDesk && (
    <>
      <GoalLine state={state} onOpen={() => setView('vorhaben')} />
      {!pendingDecision && decided?.round === state.round.number && <DecidedCard decided={decided} world={world} />}
      <LageDesk state={state} open={desked?.round === state.round.number ? desked.id : undefined} onOpen={id => setDesked({ round: state.round.number, id })}
        dilemma={<div className="space-y-3">{dilemmaPanel(true)}</div>} move={deskMove} team={deskTeam}
        contest={<ContestCard world={world} onBack={backContest} blocked={teamBlocked} />} conference={<MotionCard world={world} onOpen={() => setConferenceOpen(true)} />}
        onLine={setLine} onBill={id => { setView('vorhaben'); setPlanStart(id); }} onGm={toGameMaster}
        blocked={state.campaign.result ? 'Die Kampagne ist beendet.' : pendingDecision ? decisionFirst(state) : null}
        onDelegate={() => setDelegation(current => ({ open: true, key: current.key + 1 }))} delegateReason={delegateReason}
        end={pendingDecision && !judging
          ? <Button data-tour="end" onClick={goToDecision} className="gap-2">Zur Entscheidung <ArrowUp className="h-4 w-4" aria-hidden="true" /></Button>
          : <Button data-tour="end" onClick={() => void endMonth()} disabled={!!endMonthReason} variant={state.actionPlayed ? 'default' : 'outline'} className="gap-2">
              {judging ? 'Game Master wägt ab …' : state.actionPlayed ? 'Monat beenden' : 'Monat ohne Zug beenden'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>} />
    </>
  );

  return (
    <>
      {wedgeOpen && <WedgeOverlay state={state} onTable={tableWedge} onClose={() => setWedgeOpen(false)} />}
      <AppShell view={view} onView={next => { setPlanStart(null); setView(next); }} party={party} month={formattedDate} monthShort={shortDate} inert={!!turning}
        home={{ onClick: () => void leaveGame(), label: t('resetShort'), title: t('reset') }}
        tabs={{ lage: { badge: deskCount || null }, team: { badge: desk.freeAssignments || null } }}
        actions={
          <>
            {judging && <Button variant="outline" size="sm" className="h-8" onClick={() => skipWait.current?.()} title="Antworten, die noch unterwegs sind, verfallen; für diesen Monat entscheiden die Regeln.">Nicht länger warten</Button>}
            {/* Ending the month (or going to the decision that holds it) stays one click away from every tab. */}
            <span className="hidden md:inline-flex">{endButton('h-9 gap-2')}</span>
          </>
        }>

        {/* Lage: the month's business, one decision in focus (concept art round 5, docs/concept-art/2-lage.jpg). */}
        <TabsContent value="lage" className="mt-0 tab-in space-y-6">
          <PageHeader eyebrow={`Lage · Monat ${term.month} von ${term.of}${role}`} title={formattedDate}
            lead={<span className="hidden sm:inline">{termNumber(world)}. Legislatur{monthsLeft > 0 ? ` · noch ${monthsLeft} ${monthsLeft === 1 ? 'Monat' : 'Monate'} bis zur Wahl` : ''}</span>}
            right={
              <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
                <KpiStrip kpis={kpis} findings={findings} onAction={act} onPolls={() => setShowPolls(true)} onWhy={() => openArea('why')} className="max-w-full" />
                {/* On the desk the month ends below it; up here only once the move is made, or a new month would open with its end. */}
                {(!onDesk || state.actionPlayed) && <span className="md:hidden">{endButton('gap-2')}</span>}
              </div>
            } />

          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
            <div className="min-w-0 space-y-5">
              {world && <MilestoneCelebration state={state} />}
              {onDesk ? lageDesk : <>
              <MonthAgenda state={state} month={formattedDate} />
              {pendingDecision && (
                <div id="decision-dilemma" className="scroll-mt-28 space-y-2">
                  {dilemmaPanel(false)}
                </div>
              )}
              {!pendingDecision && decided?.round === state.round.number && <DecidedCard decided={decided} world={world} onToMove={state.actionPlayed ? undefined : () => document.getElementById('opposition-moves-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} />}
              {world && <FocusBill world={world} onOpen={() => setView('vorhaben')} onGm={toGameMaster} />}
              {world?.procedures && desk.motions > 0 && (
                <div id="decision-motions" className="scroll-mt-28">
                  <MotionsCard world={world} onLine={setLine} blocked={state.campaign.result ? 'Die Kampagne ist beendet.' : pendingDecision ? decisionFirst(state) : null} />
                </div>
              )}
              {world?.people?.contest && <div id="decision-contest" className="scroll-mt-28"><ContestCard world={world} onBack={backContest} blocked={teamBlocked} /></div>}
              {world?.people?.motion && <div id="decision-motion" className="scroll-mt-28"><MotionCard world={world} onOpen={() => setConferenceOpen(true)} /></div>}

              {/* 2. The player's move */}
              <section id="decision-move" aria-labelledby="move-title" className="scroll-mt-28 rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4" data-tour="move">
                  <div>
                    <h2 id="move-title" className="font-display text-2xl font-semibold">Dein Zug im {formattedDate}</h2>
                    <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
                      {pendingDecision ? 'Oben wartet eine politische Entscheidung. Wähl einen Kurs; danach kannst du deinen Monatszug machen.'
                        : state.actionPlayed ? 'Deine Karte für diesen Monat ist gespielt. Du kannst noch Gesetzentwürfe einbringen und dann den Monat beenden.'
                        : level === 'simple' && world && !playerGoverns(world) ? 'Ein Zug pro Monat. Tippe an, was du erreichen willst, und sieh dir an, was es bringt.'
                        : level === 'simple' ? 'Eine Karte pro Monat. Deine Beraterinnen und Berater schlagen drei vor; alle anderen öffnest du weiter unten.'
                        : 'Eine Karte pro Monat. Gesetzentwürfe aus der Werkstatt kosten keinen Monat, binden aber Gestaltungskraft, bis sie entschieden sind.'}
                    </p>
                  </div>
                  {world?.procedures && (
                    <div className="flex flex-col items-end gap-1.5">
                      <Button variant="outline" onClick={() => openWorkshop()} disabled={!!unavailable} className="gap-2"><FilePen className="w-4 h-4" aria-hidden="true" />Gesetzentwurf schreiben</Button>
                      {free && world && (level === 'simple' ? <span className="text-xs text-muted-foreground">{capacityWords(world)}</span>
                        : <span className="text-xs text-muted-foreground tabular-nums" aria-label="Freie Gestaltungskraft">Gestaltungskraft: {Math.round(free.free)} von {Math.round(free.total.value)} frei</span>)}
                      {unavailable && <span className="text-xs text-muted-foreground max-w-xs text-right">{unavailable}</span>}
                    </div>
                  )}
                </div>


                {playedEvent && <PlayedNote event={playedEvent} bills={playedBills} world={world} onShowBill={showBill} />}

                {introducedNote}

                {/* In opposition, the opposition's own moves first, with the chain they press on (persona run 12). */}
                {!delegating && world && <OppositionMoves state={state} onPlay={handlePlayCard} onWedge={() => setWedgeOpen(true)} onDebate={holdDebate} />}

                {level === 'simple' && !pendingDecision && !delegating && world && <AdviserPanel state={state} without={world.people ? ['talk'] : []} onPlay={handlePlayCard} onDraft={openWorkshop} onTalk={talk => openAssignment({ person: talk.person, task: { kind: 'talk', proposal: talk.proposal, actor: talk.actor } })} />}

                {world && !gmOpen && (
                  <button type="button" onClick={() => { setGmOpen(true); requestAnimationFrame(() => document.getElementById('gm-intent')?.focus()); }}
                    className="flex w-full items-center gap-3 rounded-xl border-[1.3px] border-dashed border-primary/45 bg-primary/[0.045] px-3.5 py-3 text-left transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[9px] bg-primary/15 text-primary"><Sparkles className="h-4 w-4" aria-hidden="true" /></span>
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-semibold text-foreground">Eigener Zug</span>
                      <span className="mt-0.5 block text-[11.5px] leading-snug text-muted-foreground">Sag deiner Büroleiterin, was du vorhast: ein Gesetz, ein Auftritt, ein Gespräch. Sie übersetzt es in Züge, die Welt rechnet nach.</span>
                    </span>
                  </button>
                )}
                {gmField}

                {level !== 'simple' && !pendingDecision && !delegating && world && <AdviserPanel state={state} without={world.people ? ['talk'] : []} onPlay={handlePlayCard} onDraft={openWorkshop} onTalk={talk => openAssignment({ person: talk.person, task: { kind: 'talk', proposal: talk.proposal, actor: talk.actor } })} />}

                {!pendingDecision && world?.people && <TeamMoves world={world} onOpen={person => openAssignment({ person })} onAmend={amendBill} blocked={teamBlocked} compact freeClassName="hidden" />}

                {!pendingDecision && (
                  <div>
                    <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                      <h3 className="font-display text-base font-semibold">Alle Aktionen</h3>
                      {(
                        <Button variant="ghost" size="sm" aria-expanded={menuOpen} aria-controls="action-menu" onClick={() => setMenuShown(menuOpen ? null : menuKey)}>
                          {menuOpen ? 'Ausblenden' : state.actionPlayed ? 'Für den nächsten Monat ansehen' : `Alle ${openActions} Aktionen ansehen`}
                        </Button>
                      )}
                    </div>
                    {state.actionPlayed && !menuOpen && <p className="text-sm text-muted-foreground">Deine Karte für diesen Monat ist gespielt. Im nächsten Monat stehen die Aktionen wieder offen.</p>}
                    {menuOpen && <div id="action-menu"><ActionMenu state={state} onPlay={handlePlayCard} /></div>}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
                  {world && (
                    <Button variant="ghost" onClick={() => setDelegation(current => ({ open: true, key: current.key + 1 }))} disabled={!!delegateReason}
                      title={delegateReason ?? 'Die Berater spielen die nächsten Monate nach deinen Zielen und geben zurück, sobald du gebraucht wirst.'} className="mr-auto gap-2">
                      <Users className="w-4 h-4" aria-hidden="true" />Den Beratern übergeben
                    </Button>
                  )}
                  {endMonthReason && <span className="text-xs text-muted-foreground">{endMonthReason}</span>}
                  <span role="status" className="text-xs text-muted-foreground">{gmBusy && !endMonthReason ? 'Der Game Master wägt im Hintergrund ab.' : ''}</span>
                  {pendingDecision && !judging
                    ? <Button data-tour="end" onClick={goToDecision} className="gap-2">Zur Entscheidung <ArrowUp className="w-4 h-4" aria-hidden="true" /></Button>
                    : <Button onClick={() => void endMonth()} disabled={!!endMonthReason} variant={state.actionPlayed ? 'default' : 'outline'} className="gap-2">
                        {judging ? 'Game Master wägt ab …' : state.actionPlayed ? 'Monat beenden' : 'Monat ohne Karte beenden'} <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </Button>}
                </div>
              </section>
              </>}

              {/* What runs without the player but acts on them: the narrator, the briefing, the findings. */}
              <section aria-label="Das läuft gerade" className="space-y-4">
                <Eyebrow tone="muted">Das läuft gerade</Eyebrow>
                {world && <MonthVoice state={state} />}
                {/* The player's laws while they take effect: what each does once it works, and how far it is (persona quick check, December 23, 2026). */}
                {world && lawsTakingEffect(world).slice(0, 2).map(effects => <LawEffectsPanel key={effects.proposal} world={world} effects={effects} electionRound={nextElectionRound(state)} compact />)}
                <Lesson state={state} anchor="briefing" />
                {onDesk
                  ? <BriefingLookUp state={state} onShowReport={() => setReportOpen(true)} />
                  : <MonthBriefing state={state} onShowReport={() => setReportOpen(true)} compact />}
              </section>
            </div>

            {/* The situation at a glance (concept art board 2): the days ahead, the papers, the team, the legacy, the polls. The Bundesrat and the world outside live in the Atlas. */}
            <section aria-label="Lage auf einen Blick" data-tour="glance" className="space-y-4 xl:sticky xl:top-[84px] xl:self-start">
              {onDesk ? <LookUp title="Was ansteht" gist={coming[0] ? `${coming[0].date ? format.dateTime(new Date(`${coming[0].date}T12:00:00Z`), { day: 'numeric', month: 'long' }) : 'Diesen Monat'}: ${coming[0].title}` : 'Nichts Wichtiges in den nächsten Wochen'}>{comingPanel}</LookUp> : comingPanel}
              {narration.length > 0 && (
                <Panel title="Presse heute" action={<PanelLink onClick={() => setView('presse')}>Presse</PanelLink>}>
                  <ul className="divide-y divide-border">
                    {narration.map(item => (
                      <li key={item.outlet} className="py-2 first:pt-0 last:pb-0">
                        <p className="text-[10.5px] font-bold tracking-[0.12em] text-muted-foreground">{item.outlet}</p>
                        <p className="font-serif text-[15px] leading-snug">{item.text}</p>
                      </li>
                    ))}
                  </ul>
                </Panel>
              )}
              {/* One proposal from the team, not the whole team (concept art board 2); everyone else is one tap away. */}
              {!onDesk && world?.people && !pendingDecision && <TeamProposal state={state} onTalk={talk => openAssignment({ person: talk.person.id, task: { kind: 'talk', proposal: talk.proposal.id, actor: talk.actor } })} onAssign={() => openAssignment()} onTeam={() => setView('team')} />}
              {world && (onDesk ? <LegacyLookUp state={state} onResign={resign} /> : <MilestoneCard state={state} onResign={resign} />)}
            </section>
          </div>
        </TabsContent>

        <TabsContent value="kalender" className="mt-0 tab-in">
          <CalendarScreen state={state} onGameMaster={toGameMaster} onOpenLage={() => setView('lage')} onOpenPress={() => setView('presse')}
            onOpenBill={id => { setView('vorhaben'); setPlanStart(id); }} />
        </TabsContent>

        <TabsContent value="vorhaben" className="mt-0 tab-in space-y-6">
          <PlansScreen onAlliance={task => openAssignment({ task })} start={planStart} state={state} onGameMaster={toGameMaster} onWorkshop={openWorkshop} workshopBlocked={unavailable}
            party={world ? (
              <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
                <div className="space-y-4">
                  <MilestoneCard state={state} onResign={resign} />
                  <InsightList items={findingsFor('situation')} onAction={act} level={2} title="Wo deine Chancen und Schwächen liegen" />
                </div>
                <GmMove className="self-start" title="Eigene Linie für die Partei" hint="Programm, Mitglieder, Nachwuchs: Sag, was du mit der Partei vorhast. Der Game Master übersetzt es ins Spiel." onSubmit={toGameMaster} />
              </div>
            ) : null}
            details={world ? (
              <>
                {world.procedures && <><InsightList items={findingsFor('legislation')} onAction={act} here="legislation" level={2} title="Was deine Entwürfe brauchen" /><LegislationChecks world={world} /></>}
                <ImplementationQueue world={world} />
              </>
            ) : null} />
        </TabsContent>

        {/* Analyse (concept board 2e): the numbers at a glance, then one tab per subject; the Atlas holds the world outside. */}
        <TabsContent value="analyse" className="mt-0 tab-in space-y-5">
          <PageHeader eyebrow="Analyse · nur Zahlen" title={<>Wie es <Accent>steht</Accent></>} />
          <Tabs value={analysis} onValueChange={value => setAnalysis(value as AnalysisView)}>
            <TabsList aria-label="Analyse" className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b border-border bg-transparent p-0">
              {ANALYSIS.filter(entry => !entry.needs || (world && (entry.needs === 'world' || world.fiscal))).map(entry => (
                <TabsTrigger key={entry.value} value={entry.value}
                  className={cn('relative rounded-none border-0 bg-transparent px-3 pb-2.5 pt-2 text-[13px] font-medium text-muted-foreground shadow-none after:absolute after:inset-x-2.5 after:-bottom-px after:h-0.5 after:rounded after:bg-primary after:opacity-0 data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none data-[state=active]:after:opacity-100',
                    entry.value === 'lagebild' && 'sm:ml-3 sm:border-l sm:border-border sm:pl-5')}>
                  {entry.label}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="uebersicht" className="mt-5 space-y-5">
              <KpiStrip kpis={kpis} findings={findings} onAction={act} onPolls={() => setAnalysis('umfragen')} onWhy={() => setAnalysis('warum')} />
              <div className={cn('grid gap-5', world && 'lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]')}>
                <Panel title="Sonntagsfrage" hint="in Prozent, jeweils zum Monatsende" action={<PanelLink onClick={() => setAnalysis('umfragen')}>Umfragen</PanelLink>}>
                  <PollTrendChart pollHistory={state.pollHistory} currentPolls={latestPolls} highlight={world?.meta.player ?? state.party ?? undefined} />
                </Panel>
                {world && <EconomyCard world={world} onOpen={setAnalysis} />}
              </div>
              {world && (
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  <GainsCard world={world} onOpen={setAnalysis} onSettings={() => setView('settings')} />
                  <BudgetCard world={world} onOpen={setAnalysis} />
                  <AtlasCard world={world} onOpen={setAnalysis} />
                </div>
              )}
              {/* Deine Bilanz (G58): what the laws in force do against the problems and what voters credit for it. */}
              {world && <RecordPanel world={world} onSettings={() => setView('settings')} />}
            </TabsContent>
            <TabsContent value="umfragen" className="mt-5 space-y-5">
              <Panel title="Umfragen im Verlauf"><PollTrendChart pollHistory={state.pollHistory} currentPolls={latestPolls} highlight={world?.meta.player ?? state.party ?? undefined} /></Panel>
              {world && <RealityComparison world={world} />}
            </TabsContent>
            {world && (
              <>
                {world.fiscal && <TabsContent value="wirtschaft" className="mt-5"><BudgetPanel world={world} part="economy" /></TabsContent>}
                {world.fiscal && <TabsContent value="haushalt" className="mt-5 space-y-6"><InsightList items={findingsFor('budget')} onAction={act} here="budget" level={2} title="Was der Haushalt zulässt" /><BudgetPanel world={world} part="budget" /></TabsContent>}
                {world.fiscal && <TabsContent value="haushalte" className="mt-5 space-y-5"><GainsCard world={world} billOnly onSettings={() => setView('settings')} /><BudgetPanel world={world} part="households" /></TabsContent>}
                {/* The Atlas (concept art board 5): world, Europe, Germany, Kommune, with the Game Master's own move for the place selected; the world outside below. */}
                <TabsContent value="atlas" className="mt-5 space-y-6">
                  <InsightList items={findingsFor('laender')} onAction={act} here="laender" level={2} title="Was die Länder für dich bedeuten" />
                  <AtlasScreen world={world} onWorkshop={openWorkshop} blocked={unavailable} action={({ detail }) => <GmMove compact title={`Eigener Zug für ${detail.title}`} context={`Im Atlas, zu ${detail.title}`} onSubmit={toGameMaster} />} />
                  {world.crises && <WorldAffairsPanel world={world} onAssumption={setAssumption} />}
                </TabsContent>
                <TabsContent value="lagebild" className="mt-5"><WorldPanel world={world} onAssumption={setAssumption} /></TabsContent>
                <TabsContent value="warum" className="mt-5"><WhyPanel world={world} findings={findings} lever={lever} onAction={act} /></TabsContent>
              </>
            )}
            <TabsContent value="chronik" className="mt-5">
              <section className="rounded-2xl border border-border bg-card p-5" aria-label="Chronik">
                <h2 className="font-display text-lg font-semibold mb-3">Chronik der Legislatur</h2>
                <EventFeed events={[...state.events].reverse()} when={world ? round => monthLabel(world, round) : undefined} byMonth={!!world} />
              </section>
            </TabsContent>
          </Tabs>
        </TabsContent>

        <TabsContent value="team" className="mt-0 tab-in space-y-5">
          {world?.people
            ? <TeamScreen world={world} actions={{ blocked: teamBlocked, onAppoint: appoint, onAssign: assignTask, onAssignment: openAssignment, onOwnMove: text => act({ kind: 'intent', text, label: 'Eigener Zug' }) }} />
            : <><PageHeader eyebrow="Team" title={<>Wer für dich <Accent>arbeitet</Accent></>} /><p className="text-sm text-muted-foreground">In diesem älteren Spielstand nicht verfügbar.</p></>}
        </TabsContent>

        <TabsContent value="presse" className="mt-0 tab-in space-y-5">
          {world ? (
            <PresseScreen world={world} narrated={narrationEntry?.headlines} dateLabel={formattedDate} voice={<MonthVoice state={state} />}
              mirror={state.mediaNarratives.length ? <Panel title="Echo deiner Pressemitteilungen">
            {state.mediaNarratives.length ? (
              <ul className="divide-y divide-border">
                {[...state.mediaNarratives].reverse().slice(0, 8).map(narrative => (
                  <li key={narrative.id} className="grid gap-3 py-3 first:pt-0 sm:grid-cols-3">
                    {(['bild', 'taz', 'faz'] as const).map(outlet => (
                      <div key={outlet}>
                        <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{outlet === 'bild' ? 'BILD' : outlet === 'taz' ? 'taz' : 'FAZ'}</p>
                        <p className="font-serif text-[15px] leading-snug">{narrative.reactions[outlet].headline}</p>
                      </div>
                    ))}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">Noch keine Pressemitteilung, über die berichtet wurde.</p>}
          </Panel> : undefined}
              actions={{ onAssign: assignTask, onOwnMove: text => act({ kind: 'intent', text, label: 'Eigener Zug' }), blocked: teamBlocked }}
              interview={tvGuest} onInterview={setTvGuest} />
          ) : (
            <PageHeader eyebrow="Presse" title={<>Was über dich <Accent>berichtet</Accent> wird</>} />
          )}
        </TabsContent>

        <TabsContent value="settings" className="mt-0 tab-in space-y-5">
          {world ? (
            <SettingsScreen world={world} actions={{ onAssumption: setAssumption, onModelValue: setModelValue }}
              game={<>{gameControls}<GameRules state={state} /></>} />
          ) : (
            <>
              <PageHeader eyebrow="Einstellungen" title="Wie du spielst" />
              <div className="grid gap-4 lg:grid-cols-2">
                <Panel title="Darstellung">
                  <div className="space-y-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3"><span>Detailstufe</span><DetailLevelSwitch /></div>
                    <div className="flex flex-wrap items-center justify-between gap-3"><span>Hell oder dunkel</span><ThemeSwitch /></div>
                    <div className="flex flex-wrap items-center justify-between gap-3"><span>KI-Modell und Game Master</span><AiSettingsButton /></div>
                  </div>
                </Panel>
                {gameControls}
              </div>
              <GameRules state={state} />
            </>
          )}
        </TabsContent>
      </AppShell>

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
              highlight={world?.meta.player ?? state.party ?? undefined}
            />
          </div>
          {world && <div className="max-h-[50vh] overflow-y-auto pr-1"><RealityComparison world={world} /></div>}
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

      <BillWorkshop key={`workshop:${workshopKey}`} state={state} open={workshopOpen} onOpenChange={setWorkshopOpen} onIntroduce={handleIntroduce} initialDraft={workshopDraft ?? undefined} onGoToDecision={goToDecision} />
      {turning && <MonthTurn from={turning.from} to={turning.to} />}
      <MonthReportDialog state={state} open={reportOpen} onOpenChange={setReportOpen} next={findings} onAction={act} />
      {world && <DelegationDialog key={delegation.key} state={state} open={delegation.open} onOpenChange={open => setDelegation(current => ({ ...current, open }))} onRun={runAdvisers} onReport={() => setReportOpen(true)} />}
      {conferenceOpen && world?.people?.motion && (
        <ConferenceScreen world={world} onClose={() => setConferenceOpen(false)} onAssign={assignTask} blocked={teamBlocked}
          onDecision={() => { setConferenceOpen(false); goToDecision(); }}
          onOwnMove={text => { setConferenceOpen(false); act({ kind: 'intent', text, label: 'Eigener Zug' }); }} />
      )}
      {world?.people && (
        <AssignmentDialog key={`assignment:${assignment.key}`} world={world} open={assignment.open} initial={assignment.initial} blocked={teamBlocked}
          decision={waitingDecision(state)}
          onGoToDecision={() => {
            setAssignment(current => ({ ...current, open: false }));
            goToDecision();
          }}
          onOpenChange={open => setAssignment(current => ({ ...current, open }))} onAssign={assignTask} onAmend={amendBill}
          onInterview={person => { setAssignment(current => ({ ...current, open: false })); setTvGuest(person); setView('presse'); }} />
      )}
      <SavesDialog open={savesOpen} onOpenChange={setSavesOpen} inGame />
      <ResumeRecap state={state} />
      <CockpitTour open={!!world && tourAsked && view === 'lage' && !reportOpen && !recapOpen && !turning && !delegating}
        opposition={!!world && !world.meta.governingParties.includes(world.meta.player)}
        decision={waitingDecision(state)}
        onClose={() => {
          setTourDone(true); setTourAsked(false);
          // A decision already waits (the opposition's first situation): the tour ends at its card (persona run 9).
          if (pendingDecision) goToDecision();
          // The tour has said what the first lesson says: it does not repeat it.
          if (!useUiPreferences.getState().lessonsSeen.includes('move')) useUiPreferences.getState().dismissLesson('move', lessonMonth(state));
        }} />

    </>
  );
};
