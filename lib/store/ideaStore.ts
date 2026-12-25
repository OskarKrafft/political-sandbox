"use client";

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { GameState } from '../types/game-state';
import type { GmProvenance, GmReading, RuleDraft, WorldChange } from '../types/world';
import { GameLoop } from '../game-engine/GameLoop';
import { quickGovernment } from '../game-engine/quick-start';
import { readingsDue, type PackageCrossings } from '../game-engine/game-master';
import { choose, debriefNarration, introducePackage, knownReadings, monthNarration, narratedFeed, nextFork, startIdea, stepMonth, withJudgedAhead, withWords, type IdeaRun, type NarrationAnswer } from '../game-engine/idea';
import { buildBoard, readingAheadText, startValues, type Board, type Offer, type TalkCard } from '../game-engine/majority';
import type { DailyChallenge } from '../game-engine/daily';
import { askGameMaster, checkGameMaster, decidePersons, gameMasterAvailable, judgeDueBills, judgeLines, narrate } from '../game-master-client';
import { beginIdea, dailyStart, exampleAnswer, type IdeaReading } from '../game-engine/idea-start';
import { dailyBest, preparedGovernment, startInWorker, takePreparedDaily, takePreparedExample } from '../idea-prepare';
import { judgementKey } from '../game-engine/world/gm-records';
import { subjectName, verbFor, withArticle } from '../game-engine/world/party-names';
import { chooseSeed } from './gameStore';
import { clarifyIdea, type IdeaClarification } from '../idea-clarification';

const loop = new GameLoop();

/**
 * The Game Master's turn for a month, asked as soon as the month before is on
 * screen, so that its answer is usually there when the autopilot moves on
 * (persona playtest, Dec 4: every persona waited 25–45 s on "Der Game Master
 * entscheidet …"). Answers are kept as recorders and applied in arrival order,
 * as before; only when the month is due does the run wait, and at most
 * GM_WAIT_MS: then the rules decide (as without a model) and later answers are
 * dropped, never applied to another month.
 */
type Recorder = (state: GameState) => GameState;
interface GameMasterTurn { recorders: Recorder[]; done: Promise<void>; closed: boolean }
const turns = new WeakMap<object, GameMasterTurn>();
const GM_WAIT_MS = 10_000;

function gameMasterTurn(world: NonNullable<GameState['world']>): GameMasterTurn {
  const known = turns.get(world);
  if (known) return known;
  const turn: GameMasterTurn = { recorders: [], done: Promise.resolve(), closed: false };
  const keep = (recorder: Recorder) => { if (!turn.closed) turn.recorders.push(recorder); };
  turn.done = Promise.all([
    judgeDueBills(world, (proposalId, lines, ruleFirmness, provenance) => keep(state => loop.recordJudgements(state, proposalId, lines, ruleFirmness, provenance))),
    decidePersons(world, (choices, convictions, provenance, parties) => keep(state => loop.recordPersons(state, choices, convictions, provenance, parties))),
  ]).then(() => undefined, () => undefined);
  turns.set(world, turn);
  return turn;
}

/** Asks the Game Master about the month ahead while the player reads this one. */
function prefetchTurn(run: IdeaRun): void {
  // A fork ahead changes the world before the month runs: asking now would pay for an answer nobody uses.
  // While Karlsruhe decides on the enacted law, the months only wait for the ruling: no model calls (cost rules).
  if (run.outcome === 'running' && !run.fork && !run.court && run.state.world && gameMasterAvailable() && !nextFork(run) && !useIdeaStore.getState().daily) gameMasterTurn(run.state.world);
}

export type IdeaPhase = 'idea' | 'routes' | 'play' | 'debrief';

/**
 * The package the player assembled in the majority builder, kept for the
 * debrief's score (text beside the run, never read by the world).
 */
export interface IdeaPlan {
  share: number;
  offers: Pick<Offer, 'id' | 'partyName' | 'label' | 'cost' | 'color' | 'group'>[];
  /** The talks held with the package (absent in older saves). */
  talks?: Pick<TalkCard, 'id' | 'personName' | 'actorName' | 'cost'>[];
  lines: string[];
  conference: number;
  /** Where the idea's rules stood when the bill went in. */
  from: Record<string, number>;
  /** The board's score and gates when the bill went in. */
  planned: number;
  gates: string[];
  /** The chance the board gave the package (below 1: a gamble on the coalition partners' form on the day). Absent in older saves: 1. */
  chance?: number;
  /** The best package the board knew today (all shares, as many concessions as the builder allows; by score weighted with its chance). */
  best: { score: number; share: number; offers: string[]; chance?: number; talks?: string[] } | null;
  daily?: { number: number; seed: number; ideaId: string; title: string; icon: string };
  /** The bill the package went in as (absent in older saves: the run's last bill). */
  bill?: string;
}

export type { IdeaReading } from '../game-engine/idea-start';

interface IdeaStore {
  open: boolean;
  phase: IdeaPhase;
  run: IdeaRun | null;
  reading: IdeaReading | null;
  /** What the game is waiting for ("Ihre Büroleiterin liest Ihre Idee …"), or null. */
  busy: string | null;
  /**
   * The words being read, from the idea field or the start page, while the
   * office reads them: the field shows them and holds still (persona run,
   * December 22, 2026: from the start page the field stayed empty, an example
   * tapped meanwhile was ignored, and the builder opened on the other idea).
   * Not saved.
   */
  pending: string | null;
  /** Unconfirmed words stay outside the run, its saved reading and its intent log. */
  clarification: IdeaClarification | null;
  /** A message when the idea could not be turned into a bill. */
  problem: string | null;
  /**
   * An idea the world has no rule for yet (M4, first slice): its world and
   * reading, kept so that the rule smith can grow the world and the run can
   * start on the new rule. Not saved.
   */
  unruled: { state: GameState; text: string; intent: { id: string; text: string }; gap: string } | null;
  paused: boolean;
  /**
   * The narrator's answers by month (the month marker's round): the chief of
   * staff's line and the papers' headlines from the Game Master. Text beside
   * the run, never part of its worlds.
   */
  narrations: Record<string, NarrationAnswer>;
  /** The month the narrator is writing about, or null. */
  narrating: number | null;
  /** The chief of staff's last word on the run, from the Game Master. */
  epilogue: { text: string; by: string } | null;
  /** The builder's package, once introduced (the debrief scores it). */
  plan: IdeaPlan | null;
  /** The day's challenge, when this run is one: no model is asked, the rules decide (same world for everyone). */
  daily: IdeaPlan['daily'] | null;
  /**
   * The Game Master reading red lines on the builder's packages ahead of "Einbringen" (December 23, 2026): what the
   * builder says meanwhile, or null. Not saved.
   */
  readingAhead: ReadingAhead | null;
  /** How often "Einbringen" kept the builder open because a reading turned the package's verdict: the builder shows it. Not saved. */
  turned: number;
  openIdea: () => void;
  closeIdea: () => void;
  reset: () => void;
  /** Reads the player's words (the Game Master or the keyword search) and offers the routes. */
  submitIdea: (text: string, preset?: WorldChange[]) => Promise<void>;
  /** Takes the rule smith's draft into the idea's world and plays the idea on it (as the draft's first route means it). */
  growIdea: (draft: RuleDraft, provenance: GmProvenance) => RuleDraft | null;
  /** Starts the day's challenge: its seeded world and idea, straight to the builder, without a model. */
  startDaily: (challenge: DailyChallenge) => void;
  /**
   * Introduces the builder's package as the route and starts the play. Where the Game Master's reading of a red line
   * could decide a stage, it is asked first; if it turns the package's verdict, the builder stays open with it.
   */
  introduceBoard: (board: Board, offers: Offer[], best: Board | null, talks?: TalkCard[]) => Promise<void>;
  /**
   * Asks the Game Master, while the player builds, how the parties read the red lines the builder's packages cross (the
   * package on screen first, then the remedy at its gate), one reading at a time; "Einbringen" waits for one under way.
   */
  readAhead: (packages: { changes: WorldChange[]; title: string }[]) => void;
  /** Takes an option at the current fork; a route starts the play. */
  chooseOption: (optionId: string) => void;
  /** One month on autopilot (with the Game Master's decisions when a model answers), or the next fork. */
  advance: () => Promise<void>;
  /** The player's own words at a fork: the Game Master turns them into moves. */
  answerInWords: (text: string) => Promise<void>;
  setPaused: (paused: boolean) => void;
  showDebrief: () => void;
}

/** What the idea screen waits for: the world alone (an example brings its rule), or the world and the reading of the player's words. */
export const BUILDING = 'Die Regierung wird gebildet …';
export const READING = 'Die Regierung wird gebildet, und deine Büroleiterin liest deine Idee …';

/** A reading asked ahead: what the builder says ("Die CDU/CSU liest ihre rote Linie „…“ …"), and what "Einbringen" waits with. */
export interface ReadingAhead { text: string; busy: string }

/** Readings asked ahead per builder at most (a run and its bills so far): a line is read once, so a few cover any idea. */
const AHEAD_READS = 4;

/** "Die CDU/CSU prüft deinen Entwurf …": the parties whose reading can decide a stage (the others are asked along). */
function checking(due: PackageCrossings): string {
  const names = [...new Set(due.crossings.filter(crossing => crossing.matters).map(crossing => crossing.name))];
  if (!names.length) return 'Die Parteien prüfen deinen Entwurf …';
  const who = names.length === 1 ? subjectName(names[0]) : `${subjectName(names[0])} und ${names.slice(1).map(name => withArticle(name, 'nominative')).join(' und ')}`;
  return `${who} ${names.length === 1 ? verbFor(names[0], 'prüft', 'prüfen') : 'prüfen'} deinen Entwurf …`;
}

const INITIAL = { open: false, phase: 'idea' as IdeaPhase, run: null, reading: null, busy: null, pending: null, clarification: null, problem: null, unruled: null, paused: false, narrations: {}, narrating: null, epilogue: null, plan: null, daily: null, readingAhead: null, turned: 0 };

/** The best package as the plan keeps it. */
const bestOf = (board: Board): IdeaPlan['best'] => ({ score: board.score.total, share: board.share, offers: board.offers, chance: board.chance, talks: board.talks });

/** Whether two runs are the same play (a narration may have arrived in between, which changes no world). */
const sameRun = (a: IdeaRun | null, b: IdeaRun | null) => !!a && !!b && a.text === b.text && a.startRound === b.startRound && a.state.round.number === b.state.round.number && a.answered.length === b.answered.length;

/**
 * The idea mode's state (vision Section 10). The run holds two game states
 * (with and without the idea); the game master's answers are recorded into
 * the run's state as logged inputs, exactly as in the full game.
 */
export const useIdeaStore = create<IdeaStore>()(
  persist(
    (set, get) => {
      /** Asks the narrator about the latest month, without holding up the autopilot. */
      const narrateMonth = async (run: IdeaRun) => {
        if (!gameMasterAvailable() || get().daily) return;
        const asked = monthNarration({ ...run, feed: narratedFeed(run, get().narrations) });
        if (!asked || get().narrations[asked.at]) return;
        set({ narrating: asked.at });
        const answer = await narrate(asked.ask).catch(() => null);
        const current = get().run;
        set(store => ({ narrating: store.narrating === asked.at ? null : store.narrating }));
        if (!answer || !current || current.text !== run.text || current.startRound !== run.startRound) return;
        set(store => ({ narrations: { ...store.narrations, [asked.at]: { aside: answer.aside, headlines: answer.headlines, provenance: { model: answer.provenance.model } } } }));
      };
      /** Asks for the chief of staff's last word once the run is over. */
      const narrateEnd = async (run: IdeaRun) => {
        if (!gameMasterAvailable() || get().epilogue || get().daily) return;
        const ask = debriefNarration({ ...run, feed: narratedFeed(run, get().narrations) });
        if (!ask) return;
        const answer = await narrate(ask).catch(() => null);
        const current = get().run;
        if (!answer?.aside || !current || current.text !== run.text || current.startRound !== run.startRound) return;
        set({ epilogue: { text: answer.aside, by: answer.provenance.model } });
      };
      /**
       * The Game Master's reading of red lines, asked while the builder is open (persona quick check, December 23, 2026:
       * the office's package for the wealth tax carried, and turned at "Einbringen" when the Union's line was read harder;
       * „Mist, das kippt direkt weg“). A reading is a factor on the line, so one per line serves every package the player
       * builds: the verdict, the office's suggestions and the gate's remedy know it before the tap. One reading at a time;
       * the packages the builder showed meanwhile wait (only the latest), a few readings per builder at most, and a line
       * whose reading failed is left to "Einbringen", which asks as before.
       */
      let ahead: Promise<void> | null = null;
      let wanted: { changes: WorldChange[]; title: string }[] | null = null;
      const asked = { builder: '', count: 0, failed: new Set<string>() };
      const readAheadLoop = async () => {
        while (wanted) {
          const packages = wanted;
          wanted = null;
          // Without a model nothing is read ahead, and nothing says so.
          if (get().daily || !gameMasterAvailable() || !(await checkGameMaster())) return;
          const run = get().run;
          const world = run?.state.world;
          if (!run || !world || run.fork?.kind !== 'route' || get().daily || get().busy) return;
          const builder = `${run.text}|${run.startRound}|${run.state.round.number}|${run.proposals.length}`;
          if (asked.builder !== builder) Object.assign(asked, { builder, count: 0, failed: new Set<string>() });
          if (asked.count >= AHEAD_READS) return;
          const known = knownReadings(run);
          const due = packages.map(entry => readingsDue(world, entry.changes, entry.title, known))
            .find(found => found && !found.crossings.some(crossing => asked.failed.has(judgementKey(crossing.actor, crossing.line)))) ?? null;
          if (!due) continue;
          asked.count++;
          // The builder names the lines its notes will show: the partner's always, the others' where they can decide.
          const governing = new Set(world.meta.governingParties);
          const shown = due.crossings.filter(crossing => crossing.matters || governing.has(crossing.actor));
          set({ readingAhead: { text: readingAheadText(world, shown.length ? shown : due.crossings), busy: checking(due) } });
          const judged = await judgeLines(world, due.proposal, due.crossings, due.stages).catch(() => null);
          set({ readingAhead: null });
          if (!judged) {
            for (const crossing of due.crossings) asked.failed.add(judgementKey(crossing.actor, crossing.line));
            continue;
          }
          const current = get().run;
          if (!current || !sameRun(current, run) || current.fork?.kind !== 'route') continue;
          set({ run: withJudgedAhead(current, { lines: judged.lines, ruleFirmness: judged.ruleFirmness, provenance: judged.provenance }) });
        }
      };
      const startReading = () => {
        if (ahead) return;
        ahead = readAheadLoop().finally(() => {
          ahead = null;
          if (wanted) startReading();
        });
      };
      return {
      ...INITIAL,
      openIdea: () => set({ open: true }),
      closeIdea: () => set({ open: false }),
      reset: () => set({ ...INITIAL, open: true }),
      setPaused: (paused) => set({ paused }),
      showDebrief: () => { set({ phase: 'debrief' }); const run = get().run; if (run) void narrateEnd(run); },

      submitIdea: async (text, preset) => {
        const words = text.trim();
        if (!words || get().busy) return;
        // A new idea starts on the idea screen: an earlier run's debrief must not show while this one is read
        // (persona run 5: from the start page, an example opened the old „Abgebrochen“ debrief).
        const example = !!preset?.length;
        const clarification = !example && clarifyIdea(words);
        if (clarification) {
          set({ ...INITIAL, open: true, clarification });
          return;
        }
        set({ ...INITIAL, open: true, pending: words, busy: example ? BUILDING : READING });
        // Let the busy state paint before the world is built.
        await new Promise(resolve => setTimeout(resolve, 20));
        // The start page's example, prepared in the engine worker while the visitor read, opens at once (December 23, 2026).
        let begun = example ? await takePreparedExample(words, preset) : null;
        if (!begun) {
          // The player's own words are read against the government the engine worker built for the start page's
          // example, and start in the worker once read (December 23, 2026): the phone stays free while they are read.
          const ready = example ? null : preparedGovernment();
          const seed = ready?.seed ?? chooseSeed();
          const state = ready?.state ?? quickGovernment(seed);
          // The Game Master reads the player's own words. An example starts on its own rule at once (December 23, 2026);
          // its rule also stands in when only the keyword search answers.
          const answer = example ? exampleAnswer(state, words) : await askGameMaster(state, words);
          begun = (example ? null : await startInWorker(seed, words, answer)) ?? beginIdea(state, words, answer, preset);
        }
        if (begun.kind === 'unruled') {
          // The world has no rule for it: the rule smith can draft one (with a model), the run then starts on it.
          set({ busy: null, pending: null, reading: begun.reading, problem: noBill(begun.gm), unruled: { state: begun.state, text: words, intent: begun.intent, gap: (begun.gm.gaps ?? []).join(' ') || begun.gm.summary } });
          return;
        }
        set({ run: begun.run, reading: begun.reading, phase: 'routes', busy: null, pending: null, paused: false, narrations: {}, narrating: null, epilogue: null });
      },

      growIdea: (draft, provenance) => {
        const unruled = get().unruled;
        if (!unruled) return null;
        const state = loop.extendWorld(unruled.state, draft, unruled.text, provenance);
        const entry = state.world?.log.at(-1);
        if (state === unruled.state || entry?.kind !== 'extension') return null;
        const grown = entry.draft;
        const changes: WorldChange[] = Object.entries(grown.routes[0].values).map(([parameter, value]) => ({ kind: 'set_parameter', institution: grown.id, parameter, value }));
        const run = startIdea(state, unruled.text, changes, unruled.intent);
        set({ run, phase: 'routes', problem: null, unruled: null, paused: false, narrations: {}, narrating: null, epilogue: null });
        return grown;
      },

      startDaily: (challenge) => {
        const idea = challenge.idea;
        // Prepared by the engine worker while the start page was idle, else computed here: the same run either way.
        const run = takePreparedDaily(challenge.number) ?? dailyStart(challenge);
        const daily = { number: challenge.number, seed: challenge.seed, ideaId: idea.id, title: idea.title, icon: idea.icon };
        set({ ...INITIAL, open: true, run, phase: 'routes', daily, reading: { text: idea.text, summary: idea.title, gaps: [], source: 'local' } });
      },

      introduceBoard: async (shown, offers, best, talks = []) => {
        const tapped = get().run;
        if (!tapped?.fork || tapped.fork.kind !== 'route' || get().busy) return;
        // A reading asked while the player built is under way: the package waits for it rather than asking the same again.
        if (ahead) {
          set({ busy: get().readingAhead?.busy ?? 'Einen Moment …' });
          await ahead;
          set({ busy: null });
        }
        let run = get().run;
        if (!run || !sameRun(run, tapped) || run.fork?.kind !== 'route') return;
        let board = shown;
        // The partner's reading of its red lines before the package goes in, where none was read ahead (persona run,
        // December 22, 2026: "Trägt heute, mit Puffer" failed when the Game Master read the Union's line harder only before
        // the vote). The day's challenge asks no model; without a model the rules decide, as before.
        const due = !get().daily && gameMasterAvailable() ? readingsDue(run.state.world!, shown.changes, shown.title, knownReadings(run)) : null;
        let judgedNow = false;
        if (due && await checkGameMaster()) {
          const asking = run;
          set({ busy: checking(due) });
          const judged = await judgeLines(asking.state.world!, due.proposal, due.crossings, due.stages);
          if (!sameRun(get().run, asking) || get().run?.fork?.kind !== 'route') { set({ busy: null }); return; }
          set({ busy: null });
          if (judged) {
            run = withJudgedAhead(asking, { lines: judged.lines, ruleFirmness: judged.ruleFirmness, provenance: judged.provenance });
            judgedNow = true;
          }
        }
        // A reading that came after the player saw the package (asked now, or ahead while it was on its way) and turns the
        // verdict keeps the builder open: it now judges with it, says where, and the player decides. Otherwise the package
        // goes in as the readings judge it (the debrief's plan, its chance).
        if (judgedNow || run !== tapped) {
          const reread = buildBoard(run.state.world!, run.changes, shown.share, offers, shown.offers, talks, shown.talks, knownReadings(run));
          if (reread && ((shown.today && !reread.today) || reread.chance < shown.chance - 0.05)) { set({ run, turned: get().turned + 1 }); return; }
          if (reread) board = reread;
        }
        const picked = board.offers.map(id => offers.find(offer => offer.id === id)).filter((offer): offer is Offer => !!offer);
        const label = `Dein Paket: ${Math.round(board.share * 100)} % deiner Idee${picked.length ? ` – ${picked.map(offer => `${offer.label} (${offer.group ? 'für' : 'Preis'} ${offer.partyName})`).join('; ')}` : ', ohne Zugeständnis'}`;
        const held = board.talks.map(id => talks.find(talk => talk.id === id)).filter((talk): talk is TalkCard => !!talk);
        const next = introducePackage(run, board.changes, board.title, label, held.map(talk => ({ actor: talk.actor, person: talk.person, label: `${talk.personName} spricht mit ${withArticle(talk.actorName, 'dative')}` })));
        if (next === run) return;
        // The day's challenge counts its first package: a new attempt after a defeat plays on in the world, the score stays.
        const day = get().daily ? get().plan : null;
        if (day) {
          set({ run: next, plan: { ...day, bill: day.bill ?? run.proposals[0] }, phase: next.outcome !== 'running' ? 'debrief' : 'play' });
          prefetchTurn(next);
          return;
        }
        const plan: IdeaPlan = {
          share: board.share, offers: picked.map(offer => ({ id: offer.id, partyName: offer.partyName, label: offer.label, cost: offer.cost, color: offer.color, ...(offer.group ? { group: true } : {}) })),
          lines: board.lines, conference: board.conference, from: startValues(run.state.world!, run.changes), planned: board.score.total,
          gates: board.gates.map(gate => gate.label), chance: board.chance,
          talks: held.map(talk => ({ id: talk.id, personName: talk.personName, actorName: talk.actorName, cost: talk.cost })),
          best: best ? bestOf(best) : null,
          ...(get().daily ? { daily: get().daily! } : {}),
          ...(next.proposals.length ? { bill: next.proposals.at(-1)! } : {}),
        };
        set({ run: next, plan, phase: next.outcome !== 'running' ? 'debrief' : 'play' });
        prefetchTurn(next);
        // The day's best package from the engine worker, which may still be searching: nothing waits for it, the result
        // card shows it once it is found (December 23, 2026).
        const counted = plan.daily;
        if (counted && !best) void dailyBest(counted.number)?.then(found => {
          const now = get().plan;
          if (found && now?.daily?.number === counted.number && !now.best) set({ plan: { ...now, best: bestOf(found) } });
        });
      },

      readAhead: (packages) => {
        wanted = packages;
        startReading();
      },

      chooseOption: (optionId) => {
        const run = get().run;
        if (!run?.fork) return;
        const wasRoute = run.fork.kind === 'route';
        const next = choose(run, optionId);
        // After a defeat the player may build the next package themselves: the run goes back to the builder.
        const rebuild = !wasRoute && next.fork?.kind === 'route';
        set({ run: next, ...(wasRoute ? { phase: 'play' as IdeaPhase } : {}), ...(rebuild ? { phase: 'routes' as IdeaPhase } : {}), ...(next.outcome !== 'running' ? { phase: 'debrief' as IdeaPhase } : {}) });
        prefetchTurn(next);
        if (next.outcome !== 'running') void narrateEnd(next);
      },

      advance: async () => {
        const start = get().run;
        if (!start || get().busy || start.fork || start.outcome !== 'running') return;
        const fork = nextFork(start);
        if (fork) { set({ run: { ...start, fork } }); return; }
        let run = start;
        if (gameMasterAvailable() && run.state.world && !get().daily && !run.court) {
          const turn = gameMasterTurn(run.state.world);
          let settled = false;
          void turn.done.then(() => { settled = true; });
          await Promise.resolve();
          if (!settled) set({ busy: 'Der Game Master entscheidet, was die anderen tun …' });
          let timer: ReturnType<typeof setTimeout> | undefined;
          // Without an answer in time the rules decide, as in the full game.
          await Promise.race([turn.done, new Promise<void>(resolve => { timer = setTimeout(resolve, GM_WAIT_MS); })]);
          clearTimeout(timer);
          turn.closed = true;
          for (const record of turn.recorders) run = { ...run, state: record(run.state) };
        }
        // The player may have reset or closed the mode while the model answered.
        if (!sameRun(get().run, start)) { set({ busy: null }); return; }
        const next = stepMonth(run);
        set({ run: next, busy: null, ...(next.outcome !== 'running' ? { phase: 'debrief' as IdeaPhase } : {}) });
        prefetchTurn(next);
        void narrateMonth(next).then(() => (next.outcome !== 'running' ? narrateEnd(next) : undefined));
      },

      answerInWords: async (text) => {
        const run = get().run;
        const words = text.trim();
        if (!run?.fork || !words || get().busy) return;
        set({ busy: 'Deine Büroleiterin liest deine Antwort …' });
        const answer = await askGameMaster(run.state, words);
        const current = get().run;
        if (!sameRun(current, run)) { set({ busy: null }); return; }
        const state = loop.recordIntent(run.state, words, answer.reading, answer.provenance);
        set({ run: withWords({ ...run, state }, answer.reading), busy: null });
      },
    };
    },
    {
      name: 'mehrheiten-idea-v1',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (store) => ({ open: store.open, phase: store.phase, run: store.run, reading: store.reading, narrations: store.narrations, epilogue: store.epilogue, plan: store.plan, daily: store.daily }),
    },
  ),
);

function noBill(reading: GmReading): string {
  const gaps = reading.gaps?.length ? ' Dafür kennt diese Welt noch keine Regel.' : '';
  return `Der Game Master hat daraus keinen Gesetzentwurf gemacht: „${reading.summary}“.${gaps} Der Ideen-Modus spielt Gesetze durch; versuch es mit einer Regel, die sich ändern lässt, oder wähl ein Beispiel.`;
}
