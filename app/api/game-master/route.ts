import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import {
  gmInterpretRequestSchema, gmInterpretSystemPrompt, gmInterpretUserPrompt, gmJudgeRequestSchema, gmJudgeSystemPrompt, gmJudgeUserPrompt,
  parseGmJudgements, parseGmReading, RAW_LIMIT, requestHash,
} from '@/lib/modules/game-master';

const VALID_MODELS = ['gpt-4o', 'gpt-5-nano', 'gpt-5-mini', 'gpt-5'];

/**
 * The Game Master (vision Section 5). Two tasks:
 * - `interpret`: the player's intent → a reading with moves, validated
 *   against the vocabulary the client sent;
 * - `judge`: the firmness of red lines a bill crosses → bounded factors.
 * Every answer carries the model, the request's hash and the raw answer, which
 * the game logs so that a replay never asks again. Without an API key the
 * route says so and the game falls back to its local search and rule values.
 */
export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: 'no_model' }, { status: 503 });

  const body = await request.json().catch(() => null);
  const interpret = gmInterpretRequestSchema.safeParse(body);
  const judge = interpret.success ? null : gmJudgeRequestSchema.safeParse(body);
  if (!interpret.success && !judge?.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });

  const requested = interpret.success ? interpret.data.model : judge!.data!.model;
  const model = requested && VALID_MODELS.includes(requested) ? requested : process.env.GM_MODEL && VALID_MODELS.includes(process.env.GM_MODEL) ? process.env.GM_MODEL : 'gpt-5-mini';
  const system = interpret.success ? gmInterpretSystemPrompt() : gmJudgeSystemPrompt();
  const user = interpret.success ? gmInterpretUserPrompt(interpret.data.text, interpret.data.vocabulary) : gmJudgeUserPrompt(judge!.data!);
  const hash = requestHash(model, system, user);

  try {
    const completion = await new OpenAI({ apiKey, timeout: 60_000 }).chat.completions.create({
      model,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      response_format: { type: 'json_object' },
    });
    const raw = completion.choices[0].message.content ?? '{}';
    let json: unknown = null;
    try { json = JSON.parse(raw); } catch { json = null; }
    const provenance = { model, hash, raw: raw.slice(0, RAW_LIMIT) };
    if (interpret.success) {
      const reading = parseGmReading(json, interpret.data.vocabulary);
      return reading ? NextResponse.json({ ok: true, reading, provenance }) : NextResponse.json({ ok: false, error: 'unreadable', provenance });
    }
    const judgements = parseGmJudgements(json, judge!.data!);
    return judgements ? NextResponse.json({ ok: true, judgements, provenance }) : NextResponse.json({ ok: false, error: 'unreadable', provenance });
  } catch (error: unknown) {
    console.error('Game Master error:', error);
    return NextResponse.json({ error: 'model_failed' }, { status: 502 });
  }
}

/** Whether a model is configured: the game asks once per session instead of probing with a paid call. */
export async function GET() {
  return NextResponse.json({ available: !!process.env.OPENAI_API_KEY });
}
