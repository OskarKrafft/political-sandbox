/**
 * The one way the server calls a language model (Game Master, goals, press
 * office). Network and time live here, never in the engine. Every failure is
 * classified (`ModelFailure`) so the game can say what went wrong instead of
 * a silent "not reachable" (owner, October 14).
 *
 * Settings in `.env.local`: `OPENAI_API_KEY` (required), `GM_MODEL` (one
 * model for every task; without it gpt-5.4-mini, and `IDEA_MODEL` for reading
 * ideas and drafting rules), `GM_REASONING` (thinking effort of reasoning models, default
 * low: the Game Master's large requests otherwise take minutes),
 * `GM_TIMEOUT_MS` (default 300 000). Since October 28 the player can choose a
 * model, its thinking effort and the waiting time per role in the game
 * ("KI-Einstellungen", `lib/modules/ai-settings.ts`); a request carries the
 * choice and this module validates it.
 *
 * Cost (December 4): every call names a `prompt_cache_key` per task (OpenAI
 * routes calls with the same key together, which is what caching needs).
 * The provider caches a request's longest prefix that an earlier one shared,
 * so a prompt puts what stays the same first and what varies last: the
 * persons' turn has 7,808 of 7,909 input tokens cached, the interpreter
 * (its intent last since December 23, 2026) 10,368 of 10,526 from the second
 * reading in a state on (December 4 both were at zero). `MODEL_USAGE_LOG` (a
 * file path, set by the persona playtest) appends each call's token usage as
 * one JSON line, so a run can count what the Game Master cost it.
 */

import { appendFileSync } from 'node:fs';
import OpenAI from 'openai';
import { NextResponse } from 'next/server';
import { failureText, readRateLimit, type ModelCheck, type ModelFailure } from '@/lib/modules/model-status';
import { openAiKey } from './openai-key';
import { CHAT_MODEL_PATTERN, EFFORTS, MAX_TIMEOUT_MS, MIN_TIMEOUT_MS, reasoningModel, type AiRequestOptions, type Effort } from '@/lib/modules/ai-settings';

export const DEFAULT_MODEL = 'gpt-5.4-mini';
const MODEL_PATTERN = CHAT_MODEL_PATTERN;

export class ModelError extends Error {
  constructor(public readonly failure: ModelFailure, message: string, public readonly status?: number) {
    super(message);
    this.name = 'ModelError';
  }
}

/** The model to use: a valid one the client asked for, else GM_MODEL, else the task's own, else the default. */
export function modelName(requested?: string, task: string = DEFAULT_MODEL): string {
  if (requested && MODEL_PATTERN.test(requested)) return requested;
  const configured = process.env.GM_MODEL?.trim();
  return configured && MODEL_PATTERN.test(configured) ? configured : task;
}

/** Reasoning models think before answering; the effort is the player's choice, else configured, else low. */
export function reasoningEffort(model: string, requested?: Effort): Effort | undefined {
  if (!reasoningModel(model)) return undefined;
  if (requested && (EFFORTS as readonly string[]).includes(requested)) return requested;
  const configured = process.env.GM_REASONING?.trim().toLowerCase();
  return (configured && (EFFORTS as readonly string[]).includes(configured) ? configured : 'low') as Effort;
}

/**
 * The effort as the model's interface names it. From gpt-5.1 on the least
 * effort is called `none`; `minimal` is refused (January 1, 2027: gpt-5.4-mini
 * refused it in every persons' turn, which then ran a second time without
 * JSON mode). The game keeps its own word in the settings and in the log.
 */
export const wireEffort = (model: string, effort: Effort): Effort | 'none' =>
  effort === 'minimal' && /^gpt-(5\.[1-9]|[6-9]|\d{2,})/i.test(model) ? 'none' : effort;

/** How long a call may take: the player's choice (10 s to 15 min), else GM_TIMEOUT_MS, else five minutes. */
export const timeoutMs = (requested?: number): number => {
  if (requested && Number.isFinite(requested)) return Math.min(MAX_TIMEOUT_MS, Math.max(MIN_TIMEOUT_MS, requested));
  const configured = Number(process.env.GM_TIMEOUT_MS);
  return Number.isFinite(configured) && configured >= 5_000 ? configured : 300_000;
};

/** Sorts an error from the OpenAI client (or the network) into a failure the player can act on. */
export function classify(error: unknown): ModelError {
  if (error instanceof ModelError) return error;
  const e = error as { status?: number; code?: string; type?: string; name?: string; message?: string; error?: { message?: string; code?: string; type?: string } };
  const message = e?.error?.message ?? e?.message ?? '';
  const code = e?.code ?? e?.error?.code;
  const type = e?.type ?? e?.error?.type;
  const status = typeof e?.status === 'number' ? e.status : undefined;
  if (status === 401 || status === 403) return new ModelError('auth', message, status);
  if (status === 404) return new ModelError('model', message, status);
  // A key's own spend limit comes as `api_key_spend_limit_exceeded` of type `insufficient_quota` (December 23, 2026): it does
  // not clear in seconds, so it is the quota, not a rate limit to wait out and retry.
  if (status === 429) return new ModelError(code === 'insufficient_quota' || type === 'insufficient_quota' || /spend limit/i.test(message) ? 'quota' : 'rate_limit', message, status);
  if (status === 400 || status === 422) return new ModelError('bad_request', message, status);
  if (/timeout|timed out/i.test(`${e?.name ?? ''} ${message}`)) return new ModelError('timeout', message);
  if (/connection|ECONNREFUSED|ENOTFOUND|fetch failed|network/i.test(`${e?.name ?? ''} ${message}`)) return new ModelError('network', message);
  return new ModelError('unknown', message, status);
}

export interface ModelCall {
  system: string;
  user: string;
  /** Ask for a JSON object (default true). */
  json?: boolean;
  /** A model the client asked for. */
  model?: string;
  /** The thinking effort the client asked for (reasoning models only). */
  effort?: Effort;
  /** How long the call may take, as the client asked (bounded). */
  timeoutMs?: number;
  /** The task (`gm-interpret`, `goals` …): the prompt cache key, so calls with the same system prompt share its cache. */
  task?: string;
}

/** Appends one call's usage to `MODEL_USAGE_LOG` when it is set (persona playtests); never fails the call. */
function logUsage(task: string | undefined, model: string, usage: unknown) {
  const path = process.env.MODEL_USAGE_LOG?.trim();
  if (!path || !usage) return;
  try { appendFileSync(path, `${JSON.stringify({ task: task ?? 'model', model, usage })}\n`); } catch { /* the log is a convenience */ }
}

export interface ModelAnswer {
  raw: string;
  model: string;
  ms: number;
  /** The reasoning effort the model answered with; absent for models without reasoning or when the model rejected it. */
  effort?: 'minimal' | 'low' | 'medium' | 'high';
}

/** Calls the model once (and once more without optional parameters the model rejects). Throws `ModelError`. */
export async function callModel(call: ModelCall): Promise<ModelAnswer> {
  const apiKey = openAiKey();
  if (!apiKey) throw new ModelError('no_key', 'OPENAI_API_KEY fehlt');
  const model = modelName(call.model);
  const client = new OpenAI({ apiKey, timeout: timeoutMs(call.timeoutMs), maxRetries: 0 });
  const effort = reasoningEffort(model, call.effort);
  const started = Date.now();
  let answeredWithEffort = false;
  const attempt = async ({ think, asJson }: { think: boolean; asJson: boolean }) => {
    answeredWithEffort = !!effort && think;
    const completion = await client.chat.completions.create({
      model,
      messages: [{ role: 'system', content: call.system }, { role: 'user', content: call.user }],
      prompt_cache_key: call.task ?? 'model',
      ...(call.json !== false && asJson ? { response_format: { type: 'json_object' as const } } : {}),
      ...(effort && think ? { reasoning_effort: wireEffort(model, effort) } : {}),
    });
    logUsage(call.task, model, completion.usage);
    return completion.choices[0]?.message?.content ?? '';
  };
  const run = async () => {
    try {
      return await attempt({ think: true, asJson: true });
    } catch (error) {
      const failure = classify(error);
      // Some models reject an optional parameter: ask once more without the one it names (the thinking effort or JSON
      // mode), or without both where it names neither.
      if (failure.failure !== 'bad_request' || !/reasoning|response_format|json|unsupported/i.test(failure.message)) throw error;
      const effortRefused = /reasoning/i.test(failure.message);
      const jsonRefused = /response_format|json/i.test(failure.message);
      return attempt({ think: !effortRefused && jsonRefused, asJson: effortRefused && !jsonRefused });
    }
  };
  try {
    let raw: string;
    try {
      raw = await run();
    } catch (error) {
      // A per-minute limit that clears soon: wait as OpenAI asks and try once more.
      const wait = rateLimitWait(error);
      if (wait === null) throw error;
      await new Promise(resolve => setTimeout(resolve, wait));
      raw = await run();
    }
    return { raw, model, ms: Date.now() - started, ...(answeredWithEffort && effort ? { effort } : {}) };
  } catch (error) {
    throw classify(error);
  }
}

/** The longest wait for a rate limit before one more try: the client waits 150 s, a call may take 120 s. */
export const MAX_RATE_LIMIT_WAIT_MS = 20_000;

/** How long to wait before retrying a rate-limited call, or null when waiting does not help (too large, a daily limit, too long). */
export function rateLimitWait(error: unknown): number | null {
  const failure = classify(error);
  if (failure.failure !== 'rate_limit') return null;
  const read = readRateLimit(failure.message);
  if (read.tooLarge || read.per === 'day') return null;
  const headers = (error as { headers?: { get?: (name: string) => string | null } })?.headers;
  const fromMs = Number(headers?.get?.('retry-after-ms'));
  const fromSeconds = Number(headers?.get?.('retry-after')) * 1000;
  const wait = fromMs > 0 ? fromMs : fromSeconds > 0 ? fromSeconds : read.waitMs ?? 2_000;
  return wait <= MAX_RATE_LIMIT_WAIT_MS ? wait + 250 : null;
}

/** The response a route sends when a call failed: the failure, a sentence for the player, and an HTTP status. */
export function failureResponse(error: unknown): NextResponse {
  const failure = classify(error);
  if (failure.failure !== 'no_key') console.error(`Model call failed (${failure.failure}):`, failure.message);
  const status = failure.failure === 'no_key' ? 503 : failure.failure === 'bad_request' ? 502 : failure.failure === 'timeout' ? 504 : 502;
  return NextResponse.json({ error: failure.failure === 'no_key' ? 'no_model' : failure.failure, message: failureText(failure.failure, failure.message) }, { status });
}

/** A tiny call that proves the key, the model and the network work (a fraction of a cent); with options, for that model and effort. */
export async function checkModel(options: AiRequestOptions = {}): Promise<ModelCheck> {
  if (!openAiKey()) return { available: false, error: 'no_key', message: failureText('no_key') };
  const model = modelName(options.model);
  try {
    const answer = await callModel({ system: 'Antworte nur mit JSON.', user: 'Gib {"ok": true} zurück.', model, effort: options.effort, timeoutMs: options.timeoutMs });
    return { available: true, ok: true, model: answer.model, ms: answer.ms, ...(answer.effort ? { effort: answer.effort } : {}) };
  } catch (error) {
    const failure = classify(error);
    return { available: true, ok: false, model, error: failure.failure, message: failureText(failure.failure, failure.message) };
  }
}
