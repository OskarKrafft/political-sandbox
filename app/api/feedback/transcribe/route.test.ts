import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from '@/app/api/feedback/transcribe/route';

const mockTranscribe = vi.fn();

vi.mock('openai', () => {
  const MockOpenAI = vi.fn(function () {
    return { audio: { transcriptions: { create: mockTranscribe } } };
  });
  return { default: MockOpenAI };
});

const upload = (audio?: Blob) => {
  const form = new FormData();
  if (audio) form.append('audio', audio, 'notiz.webm');
  return new Request('http://localhost/api/feedback/transcribe', { method: 'POST', body: form });
};

describe('/api/feedback/transcribe', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.OPENAI_API_KEY = 'test-key';
    delete process.env.TRANSCRIBE_MODEL;
  });

  it('says whether voice notes can be transcribed', async () => {
    expect(await (await GET(new Request('http://localhost/api'))).json()).toEqual({ available: true });
    delete process.env.OPENAI_API_KEY;
    expect(await (await GET(new Request('http://localhost/api'))).json()).toEqual({ available: false });
  });

  it('refuses without a key or without audio', async () => {
    expect((await POST(upload())).status).toBe(400);
    delete process.env.OPENAI_API_KEY;
    const response = await POST(upload(new Blob(['x'], { type: 'audio/webm' })));
    expect(response.status).toBe(503);
    expect(mockTranscribe).not.toHaveBeenCalled();
  });

  it('transcribes in German with the configured model and names the model', async () => {
    process.env.TRANSCRIBE_MODEL = 'whisper-1';
    mockTranscribe.mockResolvedValue({ text: 'Die Rente ist mir zu einfach.' });
    const response = await POST(upload(new Blob(['x'], { type: 'audio/webm' })));
    expect(await response.json()).toEqual({ ok: true, text: 'Die Rente ist mir zu einfach.', model: 'whisper-1' });
    expect(mockTranscribe).toHaveBeenCalledWith(expect.objectContaining({ model: 'whisper-1', language: 'de' }));
  });

  it('reports a failed transcription without losing anything', async () => {
    mockTranscribe.mockRejectedValue(new Error('down'));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const response = await POST(upload(new Blob(['x'], { type: 'audio/webm' })));
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ ok: false, error: 'failed' });
  });
});
