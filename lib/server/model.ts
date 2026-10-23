/**
 * The one way the server calls a language model (Game Master, goals, press
 * office). Network and time live here, never in the engine. Every failure is
 * classified (`ModelFailure`) so the game can say what went wrong instead of
 * a silent "not reachable" (owner, October 14).
 *
 * Settings in `.env.local`: `OPENAI_API_KEY` (required), `GM_MODEL` (default
 * gpt-5-mini), `GM_REASONING` (thinking effort of reasoning models, default
 * low: the Game Master's large requests otherwise take minutes),
 * `GM_TIMEOUT_MS` (default 120 000).
 */

import OpenAI from 'openai';
import { NextResponse } from 'next/server';
import { failureText, readRateLimit, type ModelCheck, type ModelFailure } from '@/lib/modules/model-status';

export const DEFAULT_MODEL = 'gpt-5-mini';
const MODEL_PATTERN = /^(gpt-|o\d|chatgpt-)[a-z0-9.-]+$/i;
const EFFORTS = new Set(['minimal', 'low', 'medium', 'high']);

export class ModelError extends Error {
  constructor(public readonly failure: ModelFailure, message: string, public readonly status?: number) {
    super(message);
    this.name = 'ModelError';
  }
}

/** The model to use: a valid one the client asked for, else GM_MODEL, else the default. */
export function modelName(requested?: string): string {
  if (requested && MODEL_PATTERN.test(requested)) return requested;
  const configured = process.env.GM_MODEL?.trim();
  return configured && MODEL_PATTERN.test(configured) ? configured : DEFAULT_MODEL;
}

/** Reasoning models think before answering; the effort is kept low unless configured. */
export function reasoningEffort(model: string): 'minimal' | 'low' | 'medium' | 'high' | undefined {
  if (!/^(gpt-5|o\d)/i.test(model)) return undefined;
  const configured = process.env.GM_REASONING?.trim().toLowerCase();
  return (configured && EFFORTS.has(configured) ? configured : 'low') as 'minimal' | 'low' | 'medium' | 'high';
}

export const timeoutMs = (): number => {
  const configured = Number(process.env.GM_TIMEOUT_MS);
  return Number.isFinite(configured) && configured >= 5_000 ? configured : 120_000;
};

/** Sorts an error from the OpenAI client (or the network) into a failure the player can act on. */
export function classify(error: unknown): ModelError {
  if (error instanceof ModelError) return error;
  const e = error as { status?: number; code?: string; name?: string; message?: string; error?: { message?: string; code?: string } };
  const message = e?.error?.message ?? e?.message ?? '';
  const code = e?.code ?? e?.error?.code;
  const status = typeof e?.status === 'number' ? e.status : undefined;
  if (status === 401 || status === 403) return new ModelError('auth', message, status);
  if (status === 404) return new ModelError('model', message, status);
  if (status === 429) return new ModelError(code === 'insufficient_quota' ? 'quota' : 'rate_limit', message, status);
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
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) throw new ModelError('no_key', 'OPENAI_API_KEY fehlt');
  const model = modelName(call.model);
  const client = new OpenAI({ apiKey, timeout: timeoutMs(), maxRetries: 0 });
  const effort = reasoningEffort(model);
  const started = Date.now();
  let answeredWithEffort = false;
  const attempt = async (optional: boolean) => {
    answeredWithEffort = !!effort && optional;
    const completion = await client.chat.completions.create({
      model,
      messages: [{ role: 'system', content: call.system }, { role: 'user', content: call.user }],
      ...(call.json !== false && optional ? { response_format: { type: 'json_object' as const } } : {}),
      ...(effort && optional ? { reasoning_effort: effort } : {}),
    });
    return completion.choices[0]?.message?.content ?? '';
  };
  const run = async () => {
    try {
      return await attempt(true);
    } catch (error) {
      const failure = classify(error);
      // Some models reject an optional parameter (the thinking effort, JSON mode): ask once more without them.
      if (failure.failure !== 'bad_request' || !/reasoning|response_format|json|unsupported/i.test(failure.message)) throw error;
      return attempt(false);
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

/** A tiny call that proves the key, the model and the network work (a fraction of a cent). */
export async function checkModel(): Promise<ModelCheck> {
  if (!process.env.OPENAI_API_KEY?.trim()) return { available: false, error: 'no_key', message: failureText('no_key') };
  const model = modelName();
  try {
    const answer = await callModel({ system: 'Antworte nur mit JSON.', user: 'Gib {"ok": true} zurück.' });
    return { available: true, ok: true, model: answer.model, ms: answer.ms };
  } catch (error) {
    const failure = classify(error);
    return { available: true, ok: false, model, error: failure.failure, message: failureText(failure.failure, failure.message) };
  }
}
