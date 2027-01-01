import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { aiRefusal, refusalDetail } from '@/lib/server/ai-access';
import { openAiKey } from '@/lib/server/openai-key';
import { modelName, reasoningEffort, timeoutMs } from '@/lib/server/model';
import { CHAT_MODEL_PATTERN, IDEA_MODEL, SPEECH_MODEL_PATTERN, type ModelList } from '@/lib/modules/ai-settings';

/**
 * The models the configured key can use, for the game's AI settings
 * (October 28: the player picks the model per role). Asks OpenAI once and
 * keeps the list for ten minutes; no model is called. Without a key, or when
 * the list cannot be read, the settings still offer the server's defaults and
 * a field for any model name.
 */

const TEN_MINUTES = 10 * 60_000;
/** Chat models that are not for conversation in text: audio, realtime and live voice, search, images, embeddings and the like. */
const NOT_TEXT = /(audio|realtime|live|tts|transcribe|search|image|embedding|moderation|instruct|computer-use|codex)/i;
/** Left out too: models only the Responses interface serves (the "pro" models, deep research), and dated snapshots of an alias already listed (any of them can still be typed in). */
const NOT_OFFERED = /(-pro($|-)|deep-research|-\d{4}-\d{2}-\d{2}$|-\d{4}$)/i;
let cache: { at: number; chat: string[]; speech: string[] } | null = null;

export async function GET(request: Request) {
  const refusal = aiRefusal(request);
  const model = modelName();
  const ideas = modelName(undefined, IDEA_MODEL);
  const defaults = { model, ...(ideas !== model ? { ideas } : {}), effort: reasoningEffort(model) ?? null, timeoutMs: timeoutMs(), transcribe: process.env.TRANSCRIBE_MODEL?.trim() || 'gpt-4o-mini-transcribe' };
  if (refusal) return NextResponse.json({ available: false, ...refusalDetail(refusal), defaults, chat: [], speech: [] } satisfies ModelList);
  if (!cache || Date.now() - cache.at > TEN_MINUTES) {
    try {
      const client = new OpenAI({ apiKey: openAiKey(), timeout: 20_000, maxRetries: 1 });
      const listed: { id: string; created: number }[] = [];
      for await (const entry of client.models.list()) listed.push({ id: entry.id, created: entry.created });
      const newest = (pattern: RegExp, exclude?: RegExp) => listed
        .filter(entry => pattern.test(entry.id) && !exclude?.test(entry.id))
        .sort((a, b) => b.created - a.created || a.id.localeCompare(b.id))
        .map(entry => entry.id);
      const hidden = new RegExp(`${NOT_TEXT.source}|${NOT_OFFERED.source}`, 'i');
      cache = { at: Date.now(), chat: newest(CHAT_MODEL_PATTERN, hidden), speech: newest(SPEECH_MODEL_PATTERN, /-\d{4}-\d{2}-\d{2}$/) };
    } catch (error) {
      return NextResponse.json({ available: true, defaults, chat: [], speech: [], error: (error as Error).message?.slice(0, 200) ?? 'unbekannt' } satisfies ModelList);
    }
  }
  return NextResponse.json({ available: true, defaults, chat: cache.chat, speech: cache.speech } satisfies ModelList);
}
