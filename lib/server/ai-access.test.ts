import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as unlockRoute } from '@/app/api/ai-access/route';
import { GET as gmGet, POST as gmPost } from '@/app/api/game-master/route';
import { POST as goals } from '@/app/api/goals/route';
import { POST as simulate } from '@/app/api/simulate/route';
import { GET as models } from '@/app/api/models/route';
import { GET as transcribeGet, POST as transcribe } from '@/app/api/feedback/transcribe/route';
import { aiRefusal } from './ai-access';
import { openAiKey } from './openai-key';

/* The deployed key is the owner's own (December 29, 2026): no visitor and no agent's browser may spend it. */
const openai = vi.hoisted(() => vi.fn());
vi.mock('openai', () => ({ default: openai }));

const CODE = 'kaffee-wahlurne-turnhalle';
const LIVE = 'https://majorities.vercel.app';
const at = (base: string, path = '/api/x', init: RequestInit = {}) => new Request(`${base}${path}`, init);
const post = (base: string, path: string, body: unknown, cookie?: string) =>
  at(base, path, { method: 'POST', body: JSON.stringify(body), headers: cookie ? { cookie } : {} });
const cookieFrom = (response: Response) => response.headers.get('set-cookie')!.split(';')[0];

beforeEach(() => { openai.mockReset(); vi.stubEnv('OPENAI_API_KEY', 'agents-key'); vi.stubEnv('OPENAI_API_KEY_TESTING', 'owners-key'); vi.stubEnv('AI_ACCESS_CODE', ''); vi.stubEnv('VERCEL', ''); });
afterEach(() => { vi.unstubAllEnvs(); });

describe('who may spend the key', () => {
  it('leaves a local server open with its own key and says when there is none', () => {
    vi.stubEnv('OPENAI_API_KEY_TESTING', '');
    expect(aiRefusal(at('http://localhost:3000'))).toBeNull();
    expect(openAiKey()).toBe('agents-key');
    vi.stubEnv('OPENAI_API_KEY', '');
    expect(aiRefusal(at('http://localhost:3000'))).toBe('no_key');
  });

  it("spends only the owner's key on a deployment, never the other one instead", async () => {
    vi.stubEnv('AI_ACCESS_CODE', CODE);
    const cookie = cookieFrom(await unlockRoute(post(LIVE, '/api/ai-access', { code: CODE })));
    const unlocked = at(LIVE, '/api/models', { headers: { cookie } });
    openai.mockImplementation(function () { return { models: { list: async function* () { yield { id: 'gpt-5', created: 1 }; } } }; });
    expect(await (await models(unlocked)).json()).toMatchObject({ available: true, chat: ['gpt-5'] });
    expect(openai).toHaveBeenCalledWith(expect.objectContaining({ apiKey: 'owners-key' }));
    vi.stubEnv('OPENAI_API_KEY_TESTING', '');
    expect(aiRefusal(unlocked)).toBe('no_code');
  });

  it('is closed on every deployment without a proper code, previews and own domains included', () => {
    expect(aiRefusal(at(LIVE))).toBe('no_code');
    expect(aiRefusal(at('https://political-sandbox-git-feat-x.vercel.app'))).toBe('no_code');
    vi.stubEnv('VERCEL', '1');
    expect(aiRefusal(at('https://example.org'))).toBe('no_code');
    vi.stubEnv('AI_ACCESS_CODE', 'kurz');
    expect(aiRefusal(at(LIVE))).toBe('no_code');
  });

  it('opens a device with the code, and locks it again when the code changes', async () => {
    vi.stubEnv('AI_ACCESS_CODE', CODE);
    expect(aiRefusal(at(LIVE))).toBe('locked');
    const wrong = await unlockRoute(post(LIVE, '/api/ai-access', { code: 'falsch' }));
    expect(wrong.status).toBe(403);
    expect(wrong.headers.get('set-cookie')).toBeNull();
    const right = await unlockRoute(post(LIVE, '/api/ai-access', { code: ` ${CODE} ` }));
    const header = right.headers.get('set-cookie')!;
    expect(header).toMatch(/HttpOnly/i);
    expect(header).toMatch(/Secure/i);
    expect(header).toMatch(/SameSite=strict/i);
    expect(header).not.toContain(CODE);
    const cookie = cookieFrom(right);
    expect(aiRefusal(at(LIVE, '/api/x', { headers: { cookie: `a=b; ${cookie}` } }))).toBeNull();
    vi.stubEnv('AI_ACCESS_CODE', 'ein-ganz-anderer-code');
    expect(aiRefusal(at(LIVE, '/api/x', { headers: { cookie } }))).toBe('locked');
  });

  it('does not unlock where no code is set', async () => {
    expect((await unlockRoute(post(LIVE, '/api/ai-access', { code: '' }))).status).toBe(503);
  });
});

describe('every route that uses the key', () => {
  it('turns a locked device away before OpenAI is reached', async () => {
    vi.stubEnv('AI_ACCESS_CODE', CODE);
    const form = new FormData();
    form.set('audio', new Blob(['x'], { type: 'audio/webm' }));
    const answers = await Promise.all([
      gmPost(post(LIVE, '/api/game-master', { task: 'interpret' })), goals(post(LIVE, '/api/goals', {})), simulate(post(LIVE, '/api/simulate', {})),
      transcribe(at(LIVE, '/api/feedback/transcribe', { method: 'POST', body: form })),
    ]);
    for (const answer of answers) {
      expect(answer.status).toBe(503);
      expect(await answer.json()).toMatchObject({ error: 'no_model' });
    }
    expect(await (await gmGet(at(LIVE, '/api/game-master'))).json()).toMatchObject({ available: false, reason: 'locked' });
    expect(await (await gmGet(at(LIVE, '/api/game-master?check=1'))).json()).toMatchObject({ available: false, error: 'locked' });
    expect(await (await models(at(LIVE, '/api/models'))).json()).toMatchObject({ available: false, reason: 'locked', chat: [] });
    expect(await (await transcribeGet(at(LIVE))).json()).toEqual({ available: false });
    expect(openai).not.toHaveBeenCalled();
  });

  it('has the guard wherever a route touches the key or the model', async () => {
    const { readFileSync, readdirSync } = await import('node:fs');
    const routes = readdirSync('app/api', { recursive: true, encoding: 'utf8' }).filter(file => file.endsWith('route.ts')).map(file => ({ file, code: readFileSync(`app/api/${file}`, 'utf8') }));
    const spending = routes.filter(route => /from 'openai'|lib\/server\/model'/.test(route.code));
    expect(spending.length).toBeGreaterThanOrEqual(5);
    for (const route of spending) expect(route.code, route.file).toContain('aiRefusal(request)');
  });
});
