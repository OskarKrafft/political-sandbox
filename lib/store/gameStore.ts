import type { Party } from '../types/enums';
import type { AssignmentTask, GmProvenance, GmReading, IssueId, PartyChoice, PartyLine, PersonChoice, PersonId, RuleDraft } from '../types/world';
import { nextIntentId, type JudgedLine } from '../game-engine/world/gm-records';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ActionCard,
  ActionOutcome,
  CabinetAssignment,
  CoalitionAgreement,
  CoalitionState,
  GameState,
} from '../types/game-state';
import { createInitialState } from '../game-engine/GameState';
import { GameLoop, type BillFromGameMaster } from '../game-engine/GameLoop';
import { ACTION_DECKS, type ActionDeckId } from '../game-data/action-cards';
import { getAvailableCards, HAND_LIMIT } from '../game-engine/action-availability';
import { concludeCampaign, forming, LEGACY_ELECTION_ROUND, roundDate } from '../game-engine/Campaign';
import { setAssumption } from '../game-engine/world/engine';
import { setModelValue } from '../game-engine/world/settings';
import { formGovernment, openingState, withWorld } from '../game-engine/government';
import { goalSuggestions, legacyGoals, setGoals, validateGoal, type GoalDraft } from '../game-engine/goals';
import type { BillDraft } from '../game-engine/bills';
import { newSaveId } from '../saves/library';

export interface GameStore {
  state: GameState;
  /** Starts a game as a party (Level 5; the SPD when none is given). */
  startGame: (party?: Party) => void;
  /** Gives a game from before the library its id (October 28: save games). */
  ensureGameId: () => void;
  /** Puts a loaded save in play: the state goes through the same migration as the browser's own save. */
  loadState: (saved: unknown) => boolean;
  advanceRound: () => void;
  resetGame: () => void;
  formGovernment: (
    coalition: CoalitionState,
    agreement: CoalitionAgreement,
    cabinet: CabinetAssignment[],
    seed?: number,
    partyOffices?: Record<string, string>,
  ) => void;
  setHand: (hand: ActionCard[]) => void;
  drawCard: (deck: ActionDeckId, cardId?: string) => void;
  resolveDilemma: (instanceId: string, choiceId: string) => void;
  /** Plays a card from the action menu; the month continues until the player ends it. */
  playAction: (action: ActionCard, moduleOutcome?: ActionOutcome) => void;
  /** The wedge card with the motion and talks the player built in the wedge builder (opposition). */
  tableWedge: (motion: { institution: string; parameter: string; value: number }, talkPersons: string[]) => void;
  /** Holds the Aktuelle Stunde on the topic the player picked (`GameLoop.holdDebate`). */
  holdDebate: (issue: string) => void;
  /** Introduces a bill drafted in the workshop or by the Game Master; it binds capacity, it does not end the month. */
  introduceBill: (draft: BillDraft, gm?: BillFromGameMaster) => void;
  /** Logs the Game Master's reading of an intent; returns its id (the bills it drafts carry it). */
  recordIntent: (text: string, reading: GmReading, provenance: GmProvenance) => string | null;
  /** Logs the Game Master's judgements of red lines on a pending bill. */
  recordJudgements: (proposalId: string, lines: JudgedLine[], ruleFirmness: Record<string, number>, provenance: GmProvenance) => void;
  /** Takes a rule the rule smith drafted into the world (M4); returns the rule as the world holds it, or null. */
  growWorld: (draft: RuleDraft, intent: string, provenance: GmProvenance) => RuleDraft | null;
  /** What persons chose to do on their own this month (G29; a logged input). */
  recordPersons: (choices: PersonChoice[], convictions: Record<PersonId, Partial<Record<IssueId, number>>> | undefined, provenance: GmProvenance, parties?: PartyChoice[]) => void;
  /** The player's party's line on an opposition motion (M3, third slice). */
  setLine: (proposalId: string, vote: PartyLine) => void;
  setAssumption: (id: string, option: string) => void;
  /** Sets one of the model's values (a coefficient or an actor's disposition); logged like an assumption. */
  setModelValue: (id: string, value: number) => void;
  /** The team (data model 2.10): an assignment, a reshuffle, an amendment after a talk. */
  assignTask: (personId: string, task: AssignmentTask) => void;
  appoint: (officeId: string, personId: string) => void;
  /** Back a side in the challenge for the chair, or stay neutral (null). */
  backContest: (personId: string | null) => void;
  amendBill: (proposalId: string, actor: string, personId: string, scale: number) => void;
  /** Stores the player's goals; invalid drafts are rejected as a whole. */
  setGoals: (goals: GoalDraft[]) => void;
  devSkipToDashboard: () => void;
  /** Continues in a world the idea mode played (the same seed, log and history): the full game takes over. */
  adoptState: (state: GameState) => void;
  /** After an election (several terms), or on election day 2025 for a party other than the SPD: the player's party goes into opposition; the others form their government. */
  formOpposition: () => void;
  /** After an election (or on election day 2025): the player's party governs with the coalition its talks agreed and the team the player chose. */
  formGovernmentAfterElection: (coalition: CoalitionState, agreement: CoalitionAgreement, cabinet: CabinetAssignment[], partyOffices?: Record<string, string>) => void;
  /** After an election: the player ends the game; the balance of the term follows. */
  endGame: () => void;
  /** Steps down in the middle of a term: the era's balance. */
  resign: () => void;
}

const gameLoop = new GameLoop();

export const STORAGE_KEY = 'political-sandbox-v5';
export const SCHEMA_VERSION = 5;

/**
 * Seed for a new world. A `?seed=` URL parameter makes a game reproducible
 * (tests, shared scenarios); otherwise every government gets a fresh one.
 * Randomness lives here in the UI layer, never in the engine.
 */
export function chooseSeed(): number {
  if (typeof window !== 'undefined') {
    const fromUrl = Number(new URLSearchParams(window.location.search).get('seed'));
    if (Number.isInteger(fromUrl) && fromUrl > 0) return fromUrl;
  }
  return Math.floor(Math.random() * 2 ** 31);
}

export const migratePersistedState = (persistedState: unknown) => {
  const defaults = createInitialState();
  const persisted = persistedState && typeof persistedState === 'object' && 'state' in persistedState
    && persistedState.state && typeof persistedState.state === 'object'
    ? persistedState.state as Partial<GameState> & { campaign?: Partial<GameState['campaign']> & { scheduledConsequences?: unknown } } : {};
  const round = Number.isFinite(persisted.round?.number)
    ? Math.max(1, Math.floor(persisted.round!.number)) : 1;
  const authoredCards = Object.values(ACTION_DECKS).flat();
  const handIds = new Set(Array.isArray(persisted.hand) ? persisted.hand.map(card => card?.id) : []);
  const { scheduledConsequences: _dropped, ...campaign } = persisted.campaign ?? {};
  void _dropped;
  // Pre-world party moods (aggression, patience) and the old negotiation state are gone.
  const { partyStates: _moods, negotiation: _negotiation, ...rest } = persisted as Partial<GameState> & { partyStates?: unknown; negotiation?: unknown };
  void _moods; void _negotiation;
  let migrated: GameState = {
    ...defaults, ...rest,
    round: roundDate(round),
    polls: { ...defaults.polls, ...persisted.polls },
    factionApproval: { ...defaults.factionApproval, ...persisted.factionApproval },
    partyRelationships: { ...defaults.partyRelationships, ...persisted.partyRelationships },
    hand: authoredCards.filter(card => handIds.has(card.id)).slice(0, HAND_LIMIT),
    events: Array.isArray(persisted.events) ? persisted.events.map(({ effects: _effects, ...event }: GameState['events'][number] & { effects?: unknown }) => { void _effects; return event; }) : [],
    discardedActionIds: Array.isArray(persisted.discardedActionIds) ? [...new Set(persisted.discardedActionIds)] : [],
    campaign: { ...defaults.campaign, ...campaign },
    world: persisted.world ?? null,
  };
  // Saves from before the causal core get a world calibrated to their current standing. They were made for the election
  // in September 2029 (round 56) and keep it; new games hold it in March 2029 (Art. 39 GG, December 22, 2026).
  if (!migrated.world && migrated.coalition && !migrated.campaign.result) {
    const calibrated = withWorld(migrated, migrated.coalition, migrated.agreement, chooseSeed());
    migrated = { ...calibrated, world: { ...calibrated.world!, meta: { ...calibrated.world!.meta, electionRound: LEGACY_ELECTION_ROUND } } };
  }
  // Saves from before player-defined goals keep the former win condition as their goal.
  if (migrated.world && !migrated.world.goals && !migrated.campaign.result) {
    migrated = { ...migrated, world: setGoals(migrated.world, legacyGoals(migrated.world).map(goal => ({ ...goal, source: 'legacy' as const })), migrated.round.number) };
  }
  // Results from before the goal balance carry no evaluations; the former win flag is gone.
  if (migrated.campaign.result) {
    const { won: _won, ...result } = migrated.campaign.result as GameState['campaign']['result'] & { won?: boolean };
    void _won;
    migrated = { ...migrated, campaign: { ...migrated.campaign, result: { ...result!, goals: result!.goals ?? [] } } };
  }
  return { state: concludeCampaign(migrated) };
};

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      state: createInitialState(),

      startGame: (party) => set((store) => {
        const started = party && party !== 'SPD' ? openingState(store.state, party, chooseSeed()) : { ...store.state, gameStarted: true };
        return { state: { ...started, gameId: newSaveId(), startedAt: Date.now() } };
      }),

      ensureGameId: () => set((store) => (store.state.gameStarted && !store.state.gameId ? { state: { ...store.state, gameId: newSaveId(), startedAt: store.state.startedAt ?? Date.now() } } : {})),

      loadState: (saved) => {
        if (!saved || typeof saved !== 'object') return false;
        const { state } = migratePersistedState({ state: saved });
        if (!state.gameStarted) return false;
        set({ state });
        return true;
      },

      advanceRound: () => set((store) => ({
        state: gameLoop.advanceRound(store.state),
      })),

      resetGame: () => {
        if (typeof window !== 'undefined') {
          localStorage.removeItem(STORAGE_KEY);
        }
        return set({ state: createInitialState() });
      },

      formGovernment: (coalition, agreement, cabinet, seed, partyOffices) => set((store) => store.state.campaign.result ? {} : ({
        state: formGovernment(store.state, coalition, agreement, cabinet, seed ?? chooseSeed(), partyOffices),
      })),

      assignTask: (personId, task) => set((store) => ({ state: gameLoop.assignTask(store.state, personId, task) })),
      appoint: (officeId, personId) => set((store) => ({ state: gameLoop.appoint(store.state, officeId, personId) })),
      backContest: (personId) => set((store) => ({ state: gameLoop.backContest(store.state, personId) })),
      amendBill: (proposalId, actor, personId, scale) => set((store) => ({ state: gameLoop.amendBill(store.state, proposalId, actor, personId, scale) })),

      setHand: (hand) => set((store) => store.state.campaign.result || forming(store.state) ? {} : ({
        state: {
          ...store.state,
          hand,
        },
      })),

      drawCard: (deck, cardId) => set((store) => {
        const available = getAvailableCards(store.state, deck);
        const card = cardId ? available.find(candidate => candidate.id === cardId) : available[0];
        return card ? { state: { ...store.state, hand: [...store.state.hand, card] } } : {};
      }),

      resolveDilemma: (instanceId, choiceId) => set((store) => ({
        state: gameLoop.resolveDilemma(store.state, instanceId, choiceId),
      })),

      // The card is the month's main action; the player ends the month when ready (bills may follow).
      tableWedge: (motion, talkPersons) => set((store) => {
        const next = gameLoop.tableWedge(store.state, motion, talkPersons);
        return next === store.state ? {} : { state: next };
      }),
      holdDebate: (issue) => set((store) => {
        const next = gameLoop.holdDebate(store.state, issue);
        return next === store.state ? {} : { state: next };
      }),
      playAction: (action, moduleOutcome) => set((store) => {
        const resolvedState = gameLoop.resolveAction(store.state, action, moduleOutcome);
        if (resolvedState === store.state) return {};
        return { state: resolvedState };
      }),

      introduceBill: (draft, gm) => set((store) => {
        const introduced = gameLoop.introduceBill(store.state, draft, gm);
        return introduced === store.state ? {} : { state: introduced };
      }),

      recordIntent: (text, reading, provenance) => {
        const before = get().state;
        if (!before.world || before.campaign.result) return null;
        const id = nextIntentId(before.world);
        set({ state: gameLoop.recordIntent(before, text, reading, provenance) });
        return id;
      },

      growWorld: (draft, intent, provenance) => {
        const before = get().state;
        const grown = gameLoop.extendWorld(before, draft, intent, provenance);
        if (grown === before) return null;
        set({ state: grown });
        const entry = grown.world!.log.at(-1);
        return entry?.kind === 'extension' ? entry.draft : null;
      },

      recordJudgements: (proposalId, lines, ruleFirmness, provenance) => set((store) => {
        const judged = gameLoop.recordJudgements(store.state, proposalId, lines, ruleFirmness, provenance);
        return judged === store.state ? {} : { state: judged };
      }),

      setLine: (proposalId, vote) => set((store) => {
        const next = gameLoop.setLine(store.state, proposalId, vote);
        return next === store.state ? {} : { state: next };
      }),

      recordPersons: (choices, convictions, provenance, parties) => set((store) => {
        const recorded = gameLoop.recordPersons(store.state, choices, convictions, provenance, parties);
        return recorded === store.state ? {} : { state: recorded };
      }),

      setAssumption: (id, option) => set((store) => store.state.world ? ({
        state: { ...store.state, world: setAssumption(store.state.world, id, option) },
      }) : {}),

      setModelValue: (id, value) => set((store) => store.state.world && !store.state.campaign.result ? ({
        state: { ...store.state, world: setModelValue(store.state.world, id, value) },
      }) : {}),

      setGoals: (goals) => set((store) => {
        const world = store.state.world;
        if (!world || store.state.campaign.result || !goals.length) return {};
        if (goals.some(goal => validateGoal(world, goal).length > 0)) return {};
        return { state: { ...store.state, world: setGoals(world, goals, store.state.round.number) } };
      }),

      adoptState: (adopted) => set(() => (adopted.world ? { state: { ...adopted, gameId: adopted.gameId ?? newSaveId(), startedAt: adopted.startedAt ?? Date.now() } } : {})),
      formOpposition: () => set((store) => ({ state: gameLoop.formOpposition(store.state) })),
      formGovernmentAfterElection: (coalition, agreement, cabinet, partyOffices) => set((store) => ({ state: gameLoop.formGovernmentAfterElection(store.state, coalition, agreement, cabinet, partyOffices) })),
      endGame: () => set((store) => ({ state: gameLoop.endGame(store.state) })),
      resign: () => set((store) => ({ state: gameLoop.resign(store.state) })),
      devSkipToDashboard: () => set(() => {
        const initialState = { ...createInitialState(), gameStarted: true };
        const coalition: CoalitionState = {
          isActive: true,
          partners: ['SPD', 'CDU'],
          leadingParty: 'CDU',
          playerRole: 'vice-chancellor',
          ministryAllocation: {},
          stability: 80,
        };
        const governed = withWorld(initialState, coalition, null, chooseSeed());
        return { state: { ...governed, world: setGoals(governed.world!, goalSuggestions(governed.world!).slice(0, 2), governed.round.number) } };
      }),
    }),
    {
      name: STORAGE_KEY,
      version: SCHEMA_VERSION,
      migrate: migratePersistedState,
    },
  ),
);
