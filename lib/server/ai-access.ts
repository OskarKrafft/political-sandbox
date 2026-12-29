/**
 * Who may spend the server's OpenAI key (owner, December 29, 2026: the key on
 * Vercel is "for my testing only"). A deployed game is public, and its key
 * answers whoever visits: strangers, link previews, an agent's browser. So on
 * a deployed address the model answers only on a device that was unlocked with
 * the access code (`AI_ACCESS_CODE`, set on the server by the owner; agents
 * never have it). Everyone else plays by the game's own rules, as without a key.
 *
 * - Deployed (Vercel): only the owner's key `OPENAI_API_KEY_TESTING` is used, never `OPENAI_API_KEY`.
 *   Without that key or a code of proper length the AI is off for all.
 * - A code set anywhere, also locally: needed there.
 * - Local server without a code: open, with whatever key that machine has.
 *
 * The device keeps a hash of the code in a cookie the page's scripts cannot
 * read. A new code locks every device again.
 */

import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { failureText, type ModelFailure } from '@/lib/modules/model-status';
import { openAiKey } from './openai-key';

export const ACCESS_COOKIE = 'mehrheiten-ai-access';
/** Short codes could be guessed: there is no login to lock after failed tries. */
export const MIN_CODE_LENGTH = 16;
const ONE_YEAR_S = 365 * 24 * 60 * 60;

type Refusal = Extract<ModelFailure, 'no_key' | 'locked' | 'no_code'>;

const accessCode = (): string => process.env.AI_ACCESS_CODE?.trim() ?? '';
const tokenOf = (code: string): string => createHash('sha256').update(`mehrheiten-ai:${code}`).digest('hex');
const same = (a: string, b: string): boolean => {
  const digest = (text: string) => createHash('sha256').update(text).digest();
  return timingSafeEqual(digest(a), digest(b));
};

/** Whether this address is a deployment. Vercel's own variable can be switched off in the project, so its address counts too. */
function deployed(request: Request): boolean {
  if (process.env.VERCEL?.trim()) return true;
  const host = request.headers.get('host') ?? new URL(request.url).host;
  return /\.vercel\.app(:\d+)?$/i.test(host);
}

function cookieOf(request: Request): string {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const [name, ...value] = part.trim().split('=');
    if (name === ACCESS_COOKIE) return value.join('=');
  }
  return '';
}

/** Why the model does not answer this request, or null when it may. */
export function aiRefusal(request: Request): Refusal | null {
  const live = deployed(request);
  // Never a silent fallback to another key on a deployment: `openAiKey` is only reached past this line.
  if (live && !process.env.OPENAI_API_KEY_TESTING?.trim()) return 'no_code';
  if (!openAiKey()) return 'no_key';
  const code = accessCode();
  if (!code) return live ? 'no_code' : null;
  if (code.length < MIN_CODE_LENGTH) return 'no_code';
  return same(cookieOf(request), tokenOf(code)) ? null : 'locked';
}

/** What a route says beside `available: false` or `error: 'no_model'`; a missing key keeps its old, bare answer. */
export const refusalDetail = (refusal: Refusal): { reason?: ModelFailure; message?: string } =>
  refusal === 'no_key' ? {} : { reason: refusal, message: failureText(refusal) };

/** The refusal as a model route's response: `no_model`, so every fallback of the game works as without a key. */
export const refusalResponse = (refusal: Refusal): NextResponse => NextResponse.json({ error: 'no_model', ...refusalDetail(refusal) }, { status: 503 });

/** Checks a typed code; unlocks the device by cookie when it is right. */
export function unlock(request: Request, typed: string): NextResponse {
  const code = accessCode();
  if (code.length < MIN_CODE_LENGTH) return NextResponse.json({ ok: false, message: failureText('no_code') }, { status: 503 });
  if (!same(typed.trim(), code)) return NextResponse.json({ ok: false, message: 'Der Code stimmt nicht.' }, { status: 403 });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ACCESS_COOKIE, tokenOf(code), {
    httpOnly: true, sameSite: 'strict', secure: deployed(request) || new URL(request.url).protocol === 'https:', path: '/api', maxAge: ONE_YEAR_S,
  });
  return response;
}
