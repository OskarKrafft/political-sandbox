/**
 * Calling the Game Master from the game screen (UI layer: network and time
 * live here, never in the engine). Every answer is validated twice — by the
 * route against the vocabulary and by the engine against the live game — and
 * the caller logs it, so a replay never asks again.
 *
 * Without a model (no key, a failed call, an unreadable answer) the game does
 * not stall (owner, October 2026): readings fall back to the keyword search,
 * judgements to the rule-based firmness, the persons' choices to the rules.
 * The player is told which one they got.
 */

import type { GameState } from './types/game-state';
import type { GmProvenance, GmReading, IssueId, PartyChoice, PersonChoice, PersonId, ProcedureStage, Proposal, World } from './types/world';
import type { JudgedLine } from './game-engine/world/gm-records';
import { dueJudgements, gmVocabulary, judgeRequest, localReading, personsRequest, ruleFirmnessOf, toPartyChoices, toPersonChoices, type AskedThisMonth, type CrossingInfo, type DueJudgement } from './game-engine/game-master';
import { requestHash, type ParsedPartyChoice, type ParsedPersonChoice } from './modules/game-master';

export type GmSource = 'model' | 'local';

export interface GmAnswer {
  reading: GmReading;
  provenance: GmProvenance;
  source: GmSource;
  /** Why the keyword search answered instead of the model. */
  fallback?: string;
}

/** Set when the server reports that no model is configured: the session stops asking. */
let noModel = false;
let checked: Promise<boolean> | null = null;
/** What the session knows now: true until the server has said that no model is configured. */
export const gameMasterAvailable = (): boolean => !noModel;
/** For tests: forget what the session learned about the model. */
export const resetGameMasterAvailability = (): void => { noModel = false; checked = null; };

/**
 * Asks the server once per session whether a model is configured (a free
 * request, no model call). A failed check is not remembered: the next call
 * asks again.
 */
export function checkGameMaster(fetcher: typeof fetch = fetch): Promise<boolean> {
  if (noModel) return Promise.resolve(false);
  if (!checked) {
    checked = fetcher('/api/game-master', { method: 'GET' })
      .then(response => (response.ok ? response.json() : null))
      .then((data: { available?: boolean } | null) => {
        if (data && data.available === false) noModel = true;
        if (!data) checked = null;
        return !!data?.available;
      })
      .catch(() => { checked = null; return false; });
  }
  return checked;
}

const TIMEOUT_MS = 60_000;

async function post(body: unknown, fetcher: typeof fetch): Promise<{ status: number; data: Record<string, unknown> | null }> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), TIMEOUT_MS) : null;
  try {
    const response = await fetcher('/api/game-master', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: controller?.signal,
    });
    const data = await response.json().catch(() => null) as Record<string, unknown> | null;
    if (response.status === 503) noModel = true;
    return { status: response.status, data };
  } catch {
    return { status: 0, data: null };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function local(state: GameState, text: string, fallback: string): GmAnswer {
  return { reading: localReading(state, text), provenance: { model: 'local', hash: requestHash('local', text) }, source: 'local', fallback };
}

/** Asks the GM to read an intent; falls back to the keyword search. */
export async function askGameMaster(state: GameState, text: string, fetcher: typeof fetch = fetch): Promise<GmAnswer> {
  if (!(await checkGameMaster(fetcher))) return local(state, text, noModel ? 'kein KI-Modell eingerichtet' : 'die KI war nicht erreichbar');
  const { status, data } = await post({ task: 'interpret', text, vocabulary: gmVocabulary(state) }, fetcher);
  if (status === 200 && data?.ok && data.reading && data.provenance) {
    return { reading: data.reading as GmReading, provenance: data.provenance as GmProvenance, source: 'model' };
  }
  const reason = status === 503 ? 'kein KI-Modell eingerichtet' : status === 200 ? 'die Antwort der KI war nicht lesbar' : 'die KI war nicht erreichbar';
  return local(state, text, reason);
}

export interface Judged { lines: JudgedLine[]; ruleFirmness: Record<string, number>; provenance: GmProvenance }

/** Asks the GM to judge the red lines a bill crosses; null keeps the rule-based firmness. */
export async function judgeLines(world: World, proposal: Proposal, crossings: CrossingInfo[], stages: ProcedureStage[], fetcher: typeof fetch = fetch): Promise<Judged | null> {
  if (!crossings.length || !(await checkGameMaster(fetcher))) return null;
  const { status, data } = await post(judgeRequest(world, proposal, crossings, stages), fetcher);
  if (status !== 200 || !data?.ok || !Array.isArray(data.judgements) || !data.provenance) return null;
  const lines = data.judgements as JudgedLine[];
  return lines.length ? { lines, ruleFirmness: ruleFirmnessOf(crossings), provenance: data.provenance as GmProvenance } : null;
}

/**
 * Before the month ends (owner: "wann es Sinn ergibt"): asks the GM about the
 * red lines of every bill decided in the coming step where a judgement could
 * change the decision or the partner's resentment, and records the answers
 * through `record` (a logged input). Returns how many bills were judged;
 * without a model nothing is asked and the rule values hold.
 */
export async function judgeDueBills(
  world: World,
  record: (proposalId: string, lines: JudgedLine[], ruleFirmness: Record<string, number>, provenance: GmProvenance) => void,
  due: DueJudgement[] = dueJudgements(world),
  fetcher: typeof fetch = fetch,
): Promise<number> {
  if (!due.length || !(await checkGameMaster(fetcher))) return 0;
  const results = await Promise.all(due.map(entry => judgeLines(world, entry.proposal, entry.crossings, entry.stages, fetcher)));
  let judged = 0;
  results.forEach((result, index) => {
    if (!result) return;
    record(due[index].proposal.id, result.lines, result.ruleFirmness, result.provenance);
    judged++;
  });
  return judged;
}

export type RecordPersons = (
  choices: PersonChoice[], convictions: Record<PersonId, Partial<Record<IssueId, number>>> | undefined, provenance: GmProvenance, parties?: PartyChoice[],
) => void;

/**
 * Asks the model which of the actions on offer the persons take in the
 * coming step, the convictions of new talents, and which actions the parties
 * other than the player's take (G29, owner: "immer KI"; M3, third slice), and
 * records the answer through `record` (a logged input; an answer in which
 * nobody acts is recorded too, so the rules do not step in). Returns how many
 * persons and parties act, or null when nothing was asked or no model
 * answered — then the rules choose.
 *
 * With this month's memory (`asked`) only what the model has not been offered
 * yet is asked (see `personsRequest`); the memory notes the request when it is
 * sent. A failed call is forgotten again (twice a month at most), so that the
 * next attempt asks the same and the month is not left to a partial answer.
 */
export async function decidePersons(world: World, record: RecordPersons, fetcher: typeof fetch = fetch, asked?: AskedThisMonth): Promise<number | null> {
  const ask = personsRequest(world, asked);
  if (!ask) return null;
  const before = asked ? { offered: new Set(asked.offered), talents: new Set(asked.talents), calls: asked.calls } : null;
  if (asked) {
    for (const key of ask.keys) asked.offered.add(key);
    for (const id of ask.talents) asked.talents.add(id);
    asked.calls++;
  }
  const forget = () => {
    if (!asked || !before || asked.failures >= 2) return;
    asked.failures++;
    asked.offered = before.offered;
    asked.talents = before.talents;
    asked.calls = before.calls;
  };
  if (!(await checkGameMaster(fetcher))) return null;
  const { status, data } = await post(ask.request, fetcher);
  if (status !== 200 || !data?.ok || !Array.isArray(data.choices) || !data.provenance) {
    forget();
    return null;
  }
  const choices = toPersonChoices(ask.options, data.choices as ParsedPersonChoice[]);
  const convictions = data.convictions && typeof data.convictions === 'object' ? data.convictions as Record<PersonId, Partial<Record<IssueId, number>>> : undefined;
  const parties = toPartyChoices(ask.partyOptions, Array.isArray(data.parties) ? data.parties as ParsedPartyChoice[] : []);
  record(choices, convictions, data.provenance as GmProvenance, parties);
  return choices.length + parties.length;
}
