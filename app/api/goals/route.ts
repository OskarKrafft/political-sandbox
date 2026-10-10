import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { goalRequestSchema, goalSystemPrompt, goalUserPrompt, parseGoalTranslation } from '@/lib/modules/goal-interpretation';

const VALID_MODELS = ['gpt-4o', 'gpt-5-nano', 'gpt-5-mini', 'gpt-5'];

/**
 * Translates a player's goal into conditions over the world's measurable
 * quantities. Returns the validated translation plus the model's raw answer,
 * which the game stores with the goal (no second call on replay).
 */
export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: 'no_model' }, { status: 503 });

  const parsed = goalRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  const { text, vocabulary, model } = parsed.data;
  const selectedModel = model && VALID_MODELS.includes(model) ? model : 'gpt-5-mini';

  try {
    const completion = await new OpenAI({ apiKey }).chat.completions.create({
      model: selectedModel,
      messages: [
        { role: 'system', content: goalSystemPrompt() },
        { role: 'user', content: goalUserPrompt(text, vocabulary) },
      ],
      response_format: { type: 'json_object' },
    });
    const raw = completion.choices[0].message.content ?? '{}';
    let json: unknown = null;
    try { json = JSON.parse(raw); } catch { json = null; }
    const translation = parseGoalTranslation(json, vocabulary);
    return NextResponse.json({ ...translation, interpretation: { model: selectedModel, raw } });
  } catch (error: unknown) {
    console.error('Goal translation error:', error);
    return NextResponse.json({ error: 'model_failed' }, { status: 502 });
  }
}
