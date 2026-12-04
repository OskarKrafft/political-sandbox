import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/goals/route';

const mockCreate = vi.fn();

vi.mock('openai', () => {
  const MockOpenAI = vi.fn(function () {
    return { chat: { completions: { create: mockCreate } } };
  });
  return { default: MockOpenAI };
});

const VOCABULARY = [
  { ref: 'poll.SPD', measure: { kind: 'variable', variable: 'poll.SPD' }, label: 'Umfrage SPD', unit: '%', min: 0, max: 100, current: 16.4 },
];

const request = (body: unknown) => new NextRequest('http://localhost/api/goals', { method: 'POST', body: JSON.stringify(body) });

describe('POST /api/goals', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.OPENAI_API_KEY = 'test-key';
  });

  it('reports that no model is available without an API key', async () => {
    delete process.env.OPENAI_API_KEY;
    const response = await POST(request({ text: 'SPD über 20 %', vocabulary: VOCABULARY }));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'no_model' });
  });

  it('rejects malformed requests', async () => {
    const response = await POST(request({ text: '', vocabulary: [] }));
    expect(response.status).toBe(400);
  });

  it('returns the validated translation together with the raw model answer', async () => {
    const raw = JSON.stringify({ understood: true, summary: 'SPD mindestens 20 %', conditions: [{ ref: 'poll.SPD', op: '>=', target: 20 }], note: '' });
    mockCreate.mockResolvedValue({ choices: [{ message: { content: raw } }] });
    const response = await POST(request({ text: 'Die SPD soll über 20 % kommen', vocabulary: VOCABULARY }));
    const data = await response.json();
    expect(data).toMatchObject({
      ok: true, summary: 'SPD mindestens 20 %',
      conditions: [{ measure: { kind: 'variable', variable: 'poll.SPD' }, op: '>=', target: 20 }],
      interpretation: { model: 'gpt-5.4-mini', raw },
    });
    expect(mockCreate.mock.calls[0][0].messages[1].content).toContain('poll.SPD');
  });

  it('passes on a refusal to measure, and survives unreadable output', async () => {
    mockCreate.mockResolvedValueOnce({ choices: [{ message: { content: '{"understood": false, "note": "Nicht messbar."}' } }] });
    expect(await (await POST(request({ text: 'Glücklichere Menschen', vocabulary: VOCABULARY }))).json()).toMatchObject({ ok: false, note: 'Nicht messbar.' });
    mockCreate.mockResolvedValueOnce({ choices: [{ message: { content: 'kein json' } }] });
    expect(await (await POST(request({ text: 'Irgendwas', vocabulary: VOCABULARY }))).json()).toMatchObject({ ok: false });
  });
});
