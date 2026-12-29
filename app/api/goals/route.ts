import { NextResponse } from 'next/server';
import { callModel, failureResponse, modelName } from '@/lib/server/model';
import { aiRefusal, refusalResponse } from '@/lib/server/ai-access';
import { goalRequestSchema, goalSystemPrompt, goalUserPrompt, parseGoalTranslation } from '@/lib/modules/goal-interpretation';
import { readAiOptions } from '@/lib/modules/ai-settings';

// Vercel caps functions at 300 s on the Hobby plan (December 2026); locally `next start` ignores this.
export const maxDuration = 300;

/**
 * Translates a player's goal into conditions over the world's measurable
 * quantities. Returns the validated translation plus the model's raw answer,
 * which the game stores with the goal (no second call on replay). A failure
 * says what went wrong (`error` and a sentence in `message`).
 */
export async function POST(request: Request) {
  const refusal = aiRefusal(request);
  if (refusal) return refusalResponse(refusal);

  const body = await request.json().catch(() => null);
  const parsed = goalRequestSchema.safeParse(body);
  const options = readAiOptions(body);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  const { text, vocabulary, role, model } = parsed.data;

  try {
    const answer = await callModel({ system: goalSystemPrompt(role), user: goalUserPrompt(text, vocabulary), model: modelName(options.model ?? model), effort: options.effort, timeoutMs: options.timeoutMs, task: `goals-${role}` });
    let json: unknown = null;
    try { json = JSON.parse(answer.raw || '{}'); } catch { json = null; }
    const translation = parseGoalTranslation(json, vocabulary);
    return NextResponse.json({ ...translation, interpretation: { model: answer.model, raw: answer.raw } });
  } catch (error: unknown) {
    return failureResponse(error);
  }
}
