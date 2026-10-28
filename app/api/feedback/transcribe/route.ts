import { NextResponse } from 'next/server';
import OpenAI from 'openai';

/**
 * Voice notes from a playtest, transcribed (owner, October 28: "recording
 * audios ... during playtesting"). The audio goes to the OpenAI interface
 * only when the player asks for it in the note; the note keeps the audio
 * either way. `TRANSCRIBE_MODEL` in `.env.local` chooses the model.
 */
const DEFAULT_TRANSCRIBE_MODEL = 'gpt-4o-mini-transcribe';
const MAX_BYTES = 24 * 1024 * 1024;

export async function GET() {
  return NextResponse.json({ available: !!process.env.OPENAI_API_KEY?.trim() });
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return NextResponse.json({ ok: false, error: 'no_model' }, { status: 503 });
  let audio: FormDataEntryValue | null = null;
  try { audio = (await request.formData()).get('audio'); } catch { /* not a form */ }
  if (!audio || typeof audio === 'string') return NextResponse.json({ ok: false, error: 'no_audio' }, { status: 400 });
  if (audio.size > MAX_BYTES) return NextResponse.json({ ok: false, error: 'too_large' }, { status: 413 });
  const model = process.env.TRANSCRIBE_MODEL?.trim() || DEFAULT_TRANSCRIBE_MODEL;
  try {
    const client = new OpenAI({ apiKey, timeout: 60_000, maxRetries: 1 });
    const result = await client.audio.transcriptions.create({ file: audio, model, language: 'de' });
    return NextResponse.json({ ok: true, text: result.text, model });
  } catch (error) {
    console.warn('Transkription fehlgeschlagen', error);
    return NextResponse.json({ ok: false, error: 'failed' }, { status: 502 });
  }
}
