import { NextResponse } from 'next/server';
import { callModel, failureResponse, modelName } from '@/lib/server/model';
import { goalRequestSchema, goalSystemPrompt, goalUserPrompt, parseGoalTranslation } from '@/lib/modules/goal-interpretation';

/**
 * Translates a player's goal into conditions over the world's measurable
 * quantities. Returns the validated translation plus the model's raw answer,
 * which the game stores with the goal (no second call on replay). A failure
 * says what went wrong (`error` and a sentence in `message`).
 */
export async function POST(request: Request) {
  if (!process.env.OPENAI_API_KEY?.trim()) return NextResponse.json({ error: 'no_model' }, { status: 503 });

  const parsed = goalRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  const { text, vocabulary, role, model } = parsed.data;

  try {
    const answer = await callModel({ system: goalSystemPrompt(role), user: goalUserPrompt(text, vocabulary), model: modelName(model) });
    let json: unknown = null;
    try { json = JSON.parse(answer.raw || '{}'); } catch { json = null; }
    const translation = parseGoalTranslation(json, vocabulary);
    return NextResponse.json({ ...translation, interpretation: { model: answer.model, raw: answer.raw } });
  } catch (error: unknown) {
    return failureResponse(error);
  }
}
