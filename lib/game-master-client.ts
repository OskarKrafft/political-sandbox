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
import type { GmProvenance, GmReading, IssueId, PartyChoice, PersonChoice, PersonId, ProcedureStage, Proposal, RuleDraft, World } from './types/world';
import { mechanicTest, ruleCatalog } from './game-engine/world/extensions';
import type { JudgedLine } from './game-engine/world/gm-records';
import { dueJudgements, gmVocabulary, judgeRequest, localReading, personsRequest, ruleFirmnessOf, toPartyChoices, toPersonChoices, type AskedThisMonth, type CrossingInfo, type DueJudgement } from './game-engine/game-master';
import { requestHash, type GmNarrateRequest, type ParsedNarration, type ParsedPartyChoice, type ParsedPersonChoice } from './modules/game-master';
import { failureText, type ModelCheck } from './modules/model-status';
import type { AiRole } from './modules/ai-settings';
import { aiOptions, clientTimeoutMs } from './store/aiSettings';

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


/** The last failure of a model call in this session, for the connection status (null after a success). */
let lastFailure: string | null = null;
export const lastModelFailure = (): string | null => lastFailure;

/** Why a call did not bring a model's answer, in words the player can act on. */
function failureReason(status: number, data: Record<string, unknown> | null): string {
  if (typeof data?.message === 'string' && data.message) return data.message;
  if (status === 503) return failureText('no_key');
  if (status === 0) return 'Die KI hat nicht rechtzeitig geantwortet, oder der Spielserver ist nicht erreichbar.';
  if (status === 200) return failureText('unreadable');
  return failureText(typeof data?.error === 'string' ? data.error : 'unknown');
}

/**
 * Tests the connection with one tiny model call ("KI-Verbindung testen"):
 * key, model and network — with the model and effort chosen for the role in
 * the AI settings. A success lets the session ask the model again.
 */
export async function testModelConnection(fetcher: typeof fetch = fetch, role: AiRole = 'gm'): Promise<ModelCheck> {
  try {
    const options = aiOptions(role);
    const query = new URLSearchParams({ check: '1', ...(options.model ? { model: options.model } : {}), ...(options.effort ? { effort: options.effort } : {}), ...(options.timeoutMs ? { timeoutMs: String(options.timeoutMs) } : {}) });
    const response = await fetcher(`/api/game-master?${query}`, { method: 'GET' });
    const data = await response.json() as ModelCheck;
    if (data.available === false) noModel = true;
    if (data.ok) { noModel = false; checked = Promise.resolve(true); lastFailure = null; } else lastFailure = data.message ?? failureText(data.error);
    return data;
  } catch {
    const check: ModelCheck = { available: false, error: 'network', message: 'Der Spielserver ist nicht erreichbar.' };
    lastFailure = check.message!;
    return check;
  }
}

/**
 * One request to the Game Master's route, with the model, effort and waiting time chosen in the AI settings
 * (narration has its own role). The browser waits as long as the server may, and half a minute more, so the
 * server's answer, not the browser, reports a timeout; `calls` for a task that may ask the model twice.
 */
async function post(body: { task?: unknown; [key: string]: unknown } | object, fetcher: typeof fetch, calls = 1): Promise<{ status: number; data: Record<string, unknown> | null }> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), clientTimeoutMs(calls)) : null;
  try {
    const response = await fetcher('/api/game-master', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, ...aiOptions((body as { task?: unknown }).task === 'narrate' ? 'narrator' : 'gm') }), signal: controller?.signal,
    });
    const data = await response.json().catch(() => null) as Record<string, unknown> | null;
    if (response.status === 503) noModel = true;
    lastFailure = response.status === 200 && data?.ok ? null : failureReason(response.status, data);
    return { status: response.status, data };
  } catch {
    lastFailure = failureReason(0, null);
    return { status: 0, data: null };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function local(state: GameState, text: string, fallback: string): GmAnswer {
  return { reading: localReading(state, text), provenance: { model: 'local', hash: requestHash('local', text) }, source: 'local', fallback };
}

/**
 * The reading of an example, which brings its own rule: the model is not
 * asked, and nothing failed, so there is no fallback to report (persona quick
 * check, December 23, 2026: three of five waits were an example being read,
 * five to twenty-five seconds each). The keyword search records what the
 * words name; the Game Master reads the player's own words.
 */
export function exampleAnswer(state: GameState, text: string): GmAnswer {
  return { reading: localReading(state, text), provenance: { model: 'local', hash: requestHash('local', text) }, source: 'local' };
}

/** Asks the GM to read an intent; falls back to the keyword search. */
export async function askGameMaster(state: GameState, text: string, fetcher: typeof fetch = fetch): Promise<GmAnswer> {
  if (!(await checkGameMaster(fetcher))) return local(state, text, noModel ? failureText('no_key') : 'Der Spielserver hat nicht gesagt, ob eine KI eingerichtet ist.');
  const { status, data } = await post({ task: 'interpret', text, vocabulary: gmVocabulary(state) }, fetcher);
  if (status === 200 && data?.ok && data.reading && data.provenance) {
    return { reading: data.reading as GmReading, provenance: data.provenance as GmProvenance, source: 'model' };
  }
  return local(state, text, failureReason(status, data));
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

export interface Narration extends ParsedNarration { provenance: GmProvenance }

/**
 * The chief of staff's line and the papers' headlines (owner: "Yes" to an AI
 * narrator). Text only: nothing in the world reads it. Null without a model —
 * then the game's own lines stand.
 */
export async function narrate(request: Omit<GmNarrateRequest, 'task' | 'previous' | 'headlines'> & Partial<Pick<GmNarrateRequest, 'previous' | 'headlines'>>, fetcher: typeof fetch = fetch): Promise<Narration | null> {
  if (!request.facts.length || !(await checkGameMaster(fetcher))) return null;
  const { status, data } = await post({ task: 'narrate', previous: [], headlines: true, ...request }, fetcher);
  if (status !== 200 || !data?.ok || !data.narration || !data.provenance) return null;
  return { ...(data.narration as ParsedNarration), provenance: data.provenance as GmProvenance };
}

/** What the rule smith answered: a drafted rule, a reasoned refusal, or why nothing came back. */
export type RuleAnswer =
  | { draft: RuleDraft; provenance: GmProvenance }
  | { refused: string; provenance: GmProvenance }
  | { failure: string };

/**
 * Asks the Game Master's rule smith (M4, first slice) to draft the rule an
 * idea needs and the world lacks. Nothing changes until the player takes the
 * draft into the world (a logged input). Needs a model: without one the
 * answer says so.
 */
export async function draftRule(world: World, text: string, gap?: string, fetcher: typeof fetch = fetch, revised = false): Promise<RuleAnswer> {
  if (!(await checkGameMaster(fetcher))) return { failure: noModel ? failureText('no_key') : 'Der Spielserver hat nicht gesagt, ob eine KI eingerichtet ist.' };
  // A draft may take a second try on the server (told what was wrong): wait for both.
  const { status, data } = await post({ task: 'extend', text, ...(gap ? { gap: gap.slice(0, 600) } : {}), catalog: ruleCatalog(world) }, fetcher, 2);
  if (status === 200 && data?.ok && data.provenance) {
    if (data.draft) {
      const answer = { draft: data.draft as RuleDraft, provenance: data.provenance as GmProvenance };
      // A mechanic that fails the world's self-test goes back to the Game Master once, with the reason (vision 6.3: "the GM revises").
      const test = !revised ? mechanicTest(world, answer.draft) : null;
      if (test && !test.passed) {
        const reason = `Die Mechanik deines letzten Entwurfs bestand den Selbsttest der Welt nicht: ${test.failure} Überarbeite sie (Formeln, erwartete Richtung) oder lass sie weg.`;
        const second = await draftRule(world, text, `${gap ? `${gap} ` : ''}${reason}`.slice(-600), fetcher, true);
        return 'draft' in second ? second : answer;
      }
      return answer;
    }
    if (typeof data.refused === 'string') return { refused: data.refused, provenance: data.provenance as GmProvenance };
    if (typeof data.invalid === 'string') return { failure: `Der Entwurf passte nicht zu dieser Welt: ${data.invalid}` };
  }
  return { failure: failureReason(status, data) };
}
