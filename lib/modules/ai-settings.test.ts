// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { MAX_TIMEOUT_MS, MIN_TIMEOUT_MS, readAiOptions, reasoningModel } from './ai-settings';

/* The player's AI settings travel with each request; the server trusts none of it unchecked. */
describe('AI options in a request', () => {
  it('keeps a valid chat model, effort and waiting time, and drops anything else', () => {
    expect(readAiOptions({ model: 'gpt-5', effort: 'high', timeoutMs: 600_000 })).toEqual({ model: 'gpt-5', effort: 'high', timeoutMs: 600_000 });
    expect(readAiOptions({ model: 'rm -rf /', effort: 'extreme', timeoutMs: 'soon' })).toEqual({});
    expect(readAiOptions(null)).toEqual({});
    // The waiting time is held between ten seconds and fifteen minutes.
    expect(readAiOptions({ timeoutMs: 1 }).timeoutMs).toBe(MIN_TIMEOUT_MS);
    expect(readAiOptions({ timeoutMs: 10 ** 9 }).timeoutMs).toBe(MAX_TIMEOUT_MS);
  });

  it('knows speech models from chat models, and which models think', () => {
    expect(readAiOptions({ model: 'gpt-4o-transcribe' }, true)).toEqual({ model: 'gpt-4o-transcribe' });
    expect(readAiOptions({ model: 'whisper-1' }, true)).toEqual({ model: 'whisper-1' });
    expect(readAiOptions({ model: 'gpt-5' }, true)).toEqual({});
    // "o3" alone is a model too (the former pattern wanted a suffix).
    expect(readAiOptions({ model: 'o3' })).toEqual({ model: 'o3' });
    expect(reasoningModel('gpt-5-mini')).toBe(true);
    expect(reasoningModel('o3')).toBe(true);
    expect(reasoningModel('gpt-4.1')).toBe(false);
    // Newer generations think too; chat snapshots and other families do not.
    expect(reasoningModel('gpt-5.4-mini')).toBe(true);
    expect(reasoningModel('gpt-6.1-terra')).toBe(true);
    expect(reasoningModel('gpt-10')).toBe(true);
    expect(reasoningModel('gpt-5-chat-latest')).toBe(false);
    expect(reasoningModel('gpt-4o-mini')).toBe(false);
    expect(reasoningModel('gpt-live-1')).toBe(false);
  });
});
