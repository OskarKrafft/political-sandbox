import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from '@/app/api/feedback/notes/route';
import { issueBody, issueTitle, readNote } from '@/lib/feedback/note-issue';

const note = {
  id: 'abc-1', createdAt: Date.UTC(2026, 11, 16, 8, 30), text: 'Warum stimmt die Union zu?', tags: ['Unrealistisch'],
  context: { party: 'SPD', month: 'März 2025', round: 2, term: 1, role: 'Regierung', seed: 42, screen: 'Lage', recent: ['Kabinett beschließt'], url: 'https://x/de' },
  audio: 'data:should-be-dropped', evil: '<script>',
};
const send = (body: unknown) => new Request('http://localhost/api/feedback/notes', { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });

describe('/api/feedback/notes', () => {
  beforeEach(() => { process.env.FEEDBACK_GITHUB_TOKEN = 'token'; delete process.env.FEEDBACK_GITHUB_REPO; });
  afterEach(() => { vi.unstubAllGlobals(); delete process.env.FEEDBACK_GITHUB_TOKEN; });

  it('says whether notes can be filed', async () => {
    expect(await (await GET()).json()).toEqual({ available: true });
    delete process.env.FEEDBACK_GITHUB_TOKEN;
    expect(await (await GET()).json()).toEqual({ available: false });
    expect((await POST(send(note))).status).toBe(503);
  });

  it('reads only the fields it knows and refuses an empty or unnamed note', () => {
    const read = readNote(note)!;
    expect(read).not.toHaveProperty('audio');
    expect(read).not.toHaveProperty('evil');
    expect(read.context).toMatchObject({ party: 'SPD', seed: 42, screen: 'Lage' });
    expect(readNote({ ...note, text: '', tags: [] })).toBeNull();
    expect(readNote({ ...note, id: '../x' })).toBeNull();
    expect(readNote('nope')).toBeNull();
  });

  it('writes a title and a body an agent can read', () => {
    const read = readNote(note)!;
    expect(issueTitle(read)).toBe('Notiz (März 2025 · Lage): Warum stimmt die Union zu?');
    const body = issueBody(read);
    expect(body).toContain('> Warum stimmt die Union zu?');
    expect(body).toContain('- Saat: 42');
    expect(body).toContain('<!-- playtest-note-id: abc-1 -->');
  });

  it('creates a labelled issue, then updates the same one', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ number: 7, html_url: 'https://github.com/OskarKrafft/political-sandbox/issues/7' }));
    }));
    expect(await (await POST(send(note))).json()).toEqual({ ok: true, issue: 7, url: 'https://github.com/OskarKrafft/political-sandbox/issues/7' });
    expect(calls[0].url).toBe('https://api.github.com/repos/OskarKrafft/political-sandbox/issues');
    expect(calls[0].init.method).toBe('POST');
    expect(JSON.parse(String(calls[0].init.body)).labels).toEqual(['playtest-note']);
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe('Bearer token');
    await POST(send({ ...note, transcript: 'Später gehört.', issue: 7 }));
    expect(calls[1].url).toBe('https://api.github.com/repos/OskarKrafft/political-sandbox/issues/7');
    expect(calls[1].init.method).toBe('PATCH');
    expect(JSON.parse(String(calls[1].init.body)).body).toContain('Später gehört.');
  });

  it('reports a GitHub failure without losing anything on the client', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('bad credentials', { status: 401 })));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const response = await POST(send(note));
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ ok: false, error: 'github', status: 401 });
  });
});
