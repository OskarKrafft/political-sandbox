import { beforeEach, describe, expect, it, vi } from 'vitest';

const listed = vi.fn();
vi.mock('openai', () => ({
  default: vi.fn(function () {
    return { models: { list: listed } };
  }),
}));

async function* models(...entries: [string, number][]) {
  for (const [id, created] of entries) yield { id, created };
}

/* The models the key can use, for the AI settings: text models newest first, speech models apart, no model called. */
describe('GET /api/models', () => {
  beforeEach(() => { vi.resetModules(); listed.mockReset(); process.env.OPENAI_API_KEY = 'test-key'; delete process.env.GM_MODEL; });

  it('lists text models newest first and speech models apart, leaving out audio, images and embeddings', async () => {
    listed.mockReturnValue(models(['gpt-4.1', 1], ['gpt-5', 3], ['gpt-4o-audio-preview', 4], ['text-embedding-3-large', 5], ['o3', 2], ['gpt-4o-mini-transcribe', 6], ['whisper-1', 1], ['dall-e-3', 7],
      // Only the Responses interface serves these; dated snapshots repeat an alias; a live voice model is not for text.
      ['gpt-5-pro', 8], ['o1-pro', 8], ['gpt-5-2025-08-07', 8], ['gpt-3.5-turbo-0125', 8], ['gpt-live-1', 9], ['gpt-4o-mini-transcribe-2025-03-20', 9]));
    const { GET } = await import('./route');
    const data = await (await GET(new Request('http://localhost/api'))).json();
    expect(data).toMatchObject({ available: true, chat: ['gpt-5', 'o3', 'gpt-4.1'], speech: ['gpt-4o-mini-transcribe', 'whisper-1'] });
    expect(data.defaults).toMatchObject({ model: 'gpt-5.4-mini', ideas: 'gpt-6-luna', effort: 'low', timeoutMs: 300_000 });
  });

  it('says when no key is set, and when the list cannot be read', async () => {
    delete process.env.OPENAI_API_KEY;
    let { GET } = await import('./route');
    expect(await (await GET(new Request('http://localhost/api'))).json()).toMatchObject({ available: false, chat: [] });
    process.env.OPENAI_API_KEY = 'test-key';
    vi.resetModules();
    listed.mockImplementation(() => { throw new Error('401 Incorrect API key'); });
    ({ GET } = await import('./route'));
    expect(await (await GET(new Request('http://localhost/api'))).json()).toMatchObject({ available: true, chat: [], error: '401 Incorrect API key' });
  });
});
