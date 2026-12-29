import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { aiRefusal } from '@/lib/server/ai-access';
import { openAiKey } from '@/lib/server/openai-key';
import { readAiOptions } from '@/lib/modules/ai-settings';

// Vercel caps functions at 300 s on the Hobby plan (December 2026); locally `next start` ignores this.
export const maxDuration = 300;

/**
 * Voice notes from a playtest, transcribed (owner, October 28: "recording
 * audios ... during playtesting"). The audio goes to the OpenAI interface
 * only when the player asks for it in the note; the note keeps the audio
 * either way. `TRANSCRIBE_MODEL` in `.env.local` chooses the model.
 */
const DEFAULT_TRANSCRIBE_MODEL = 'gpt-4o-mini-transcribe';
const MAX_BYTES = 24 * 1024 * 1024;

export async function GET(request: Request) {
  return NextResponse.json({ available: !aiRefusal(request) });
}

export async function POST(request: Request) {
  if (aiRefusal(request)) return NextResponse.json({ ok: false, error: 'no_model' }, { status: 503 });
  const apiKey = openAiKey();
  let audio: FormDataEntryValue | null = null;
  let form: FormData | null = null;
  try { form = await request.formData(); audio = form.get('audio'); } catch { /* not a form */ }
  // The player's choice of speech model and waiting time (KI-Einstellungen), validated.
  const options = readAiOptions(form ? { model: form.get('model'), timeoutMs: form.get('timeoutMs') } : null, true);
  if (!audio || typeof audio === 'string') return NextResponse.json({ ok: false, error: 'no_audio' }, { status: 400 });
  if (audio.size > MAX_BYTES) return NextResponse.json({ ok: false, error: 'too_large' }, { status: 413 });
  const model = options.model ?? (process.env.TRANSCRIBE_MODEL?.trim() || DEFAULT_TRANSCRIBE_MODEL);
  try {
    const client = new OpenAI({ apiKey, timeout: options.timeoutMs ?? 120_000, maxRetries: 1 });
    const result = await client.audio.transcriptions.create({ file: audio, model, language: 'de' });
    return NextResponse.json({ ok: true, text: result.text, model });
  } catch (error) {
    console.warn('Transkription fehlgeschlagen', error);
    return NextResponse.json({ ok: false, error: 'failed' }, { status: 502 });
  }
}
