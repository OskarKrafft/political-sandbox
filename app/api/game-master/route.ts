import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import {
  gmInterpretRequestSchema, gmInterpretSystemPrompt, gmInterpretUserPrompt, gmJudgeRequestSchema, gmJudgeSystemPrompt, gmJudgeUserPrompt,
  gmPersonsRequestSchema, gmPersonsSystemPrompt, gmPersonsUserPrompt, parseGmJudgements, parseGmPersons, parseGmReading, RAW_LIMIT, requestHash,
} from '@/lib/modules/game-master';

const VALID_MODELS = ['gpt-4o', 'gpt-5-nano', 'gpt-5-mini', 'gpt-5'];
const VALID_EFFORTS = ['minimal', 'low', 'medium', 'high'] as const;
type Effort = (typeof VALID_EFFORTS)[number];

/**
 * How much a reasoning model deliberates before answering (`GM_EFFORT`,
 * default `low`). Unset, gpt-5-mini runs at `medium`: 2,267 reasoning tokens
 * for answers of 119-650 tokens and a month end of 23 s in the median. `low`
 * halves that with the same choices; `minimal` is faster but stops choosing
 * (docs/reviews/20261022_measurement_game_master_performance.md). Models
 * without reasoning (gpt-4o) get none.
 */
function effortFor(model: string): Effort | undefined {
  if (!model.startsWith('gpt-5')) return undefined;
  const configured = process.env.GM_EFFORT as Effort | undefined;
  return configured && VALID_EFFORTS.includes(configured) ? configured : 'low';
}

interface Job {
  requested?: string;
  system: string;
  user: string;
  /** The validated answer as the response's fields, or null when it is unreadable. */
  parse(json: unknown): Record<string, unknown> | null;
}

/** Which task the body asks for, validated against its contract. */
function jobFor(body: unknown): Job | null {
  const interpret = gmInterpretRequestSchema.safeParse(body);
  if (interpret.success) {
    const request = interpret.data;
    return {
      requested: request.model, system: gmInterpretSystemPrompt(), user: gmInterpretUserPrompt(request.text, request.vocabulary),
      parse: json => { const reading = parseGmReading(json, request.vocabulary); return reading ? { reading } : null; },
    };
  }
  const judge = gmJudgeRequestSchema.safeParse(body);
  if (judge.success) {
    const request = judge.data;
    return {
      requested: request.model, system: gmJudgeSystemPrompt(), user: gmJudgeUserPrompt(request),
      parse: json => { const judgements = parseGmJudgements(json, request); return judgements ? { judgements } : null; },
    };
  }
  const persons = gmPersonsRequestSchema.safeParse(body);
  if (persons.success) {
    const request = persons.data;
    return {
      requested: request.model, system: gmPersonsSystemPrompt(), user: gmPersonsUserPrompt(request),
      parse: json => { const answer = parseGmPersons(json, request); return answer ? { ...answer } : null; },
    };
  }
  return null;
}

/**
 * The Game Master (vision Section 5). Three tasks:
 * - `interpret`: the player's intent → a reading with moves, validated
 *   against the vocabulary the client sent;
 * - `judge`: the firmness of red lines a bill crosses → bounded factors;
 * - `persons`: which of the offered actions the persons take this month, and
 *   the convictions of new talents (G29).
 * Every answer carries the model, its reasoning effort, the request's hash and the raw answer, which
 * the game logs so that a replay never asks again. Without an API key the
 * route says so and the game falls back to its local search and rule values.
 */
export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: 'no_model' }, { status: 503 });

  const job = jobFor(await request.json().catch(() => null));
  if (!job) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });

  const configured = process.env.GM_MODEL && VALID_MODELS.includes(process.env.GM_MODEL) ? process.env.GM_MODEL : 'gpt-5-mini';
  const model = job.requested && VALID_MODELS.includes(job.requested) ? job.requested : configured;
  const effort = effortFor(model);
  const hash = requestHash(model, effort ?? '', job.system, job.user);

  try {
    const completion = await new OpenAI({ apiKey, timeout: 60_000 }).chat.completions.create({
      model,
      messages: [{ role: 'system', content: job.system }, { role: 'user', content: job.user }],
      response_format: { type: 'json_object' },
      ...(effort ? { reasoning_effort: effort } : {}),
    });
    const raw = completion.choices[0].message.content ?? '{}';
    let json: unknown = null;
    try { json = JSON.parse(raw); } catch { json = null; }
    const provenance = { model, ...(effort ? { effort } : {}), hash, raw: raw.slice(0, RAW_LIMIT) };
    const answer = job.parse(json);
    return answer ? NextResponse.json({ ok: true, ...answer, provenance }) : NextResponse.json({ ok: false, error: 'unreadable', provenance });
  } catch (error: unknown) {
    console.error('Game Master error:', error);
    return NextResponse.json({ error: 'model_failed' }, { status: 502 });
  }
}

/** Whether a model is configured: the game asks once per session instead of probing with a paid call. */
export async function GET() {
  return NextResponse.json({ available: !!process.env.OPENAI_API_KEY });
}
