// @vitest-environment node
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { callModel, classify, modelName, rateLimitWait, reasoningEffort, timeoutMs, wireEffort } from './model';
import { failureText, readRateLimit } from '@/lib/modules/model-status';

const mockCreate = vi.fn();
vi.mock('openai', () => ({ default: vi.fn(function () { return { chat: { completions: { create: mockCreate } } }; }) }));

const error = (message: string, extra: Record<string, unknown> = {}) => Object.assign(new Error(message), extra);

describe('the one way the server calls a model (owner: "make sure this is an AI-centric game")', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.OPENAI_API_KEY = 'test-key';
    delete process.env.GM_MODEL;
    delete process.env.GM_REASONING;
  });

  it('picks the model from the request, the configuration or the default, and keeps reasoning models quick', () => {
    expect(modelName()).toBe('gpt-5.4-mini');
    process.env.GM_MODEL = 'gpt-4.1-mini';
    expect(modelName()).toBe('gpt-4.1-mini');
    expect(modelName('gpt-5')).toBe('gpt-5');
    expect(modelName('rm -rf /')).toBe('gpt-4.1-mini');
    expect(reasoningEffort('gpt-5.4-mini')).toBe('low');
    expect(reasoningEffort('gpt-4o')).toBeUndefined();
    process.env.GM_REASONING = 'minimal';
    expect(reasoningEffort('o3')).toBe('minimal');
    // The player's choice wins over the configuration, and only for models that think.
    expect(reasoningEffort('o3', 'high')).toBe('high');
    expect(reasoningEffort('gpt-4o', 'high')).toBeUndefined();
  });

  it('waits five minutes by default, as long as the player allows (10 s to 15 min), or as configured', () => {
    delete process.env.GM_TIMEOUT_MS;
    expect(timeoutMs()).toBe(300_000);
    expect(timeoutMs(600_000)).toBe(600_000);
    expect(timeoutMs(10 ** 9)).toBe(900_000);
    process.env.GM_TIMEOUT_MS = '90000';
    expect(timeoutMs()).toBe(90_000);
    delete process.env.GM_TIMEOUT_MS;
  });

  it('asks for JSON with low reasoning effort, and asks again without optional parameters a model rejects', async () => {
    mockCreate.mockResolvedValueOnce({ choices: [{ message: { content: '{"a":1}' } }] });
    const answer = await callModel({ system: 's', user: 'u' });
    expect(answer).toMatchObject({ raw: '{"a":1}', model: 'gpt-5.4-mini' });
    expect(mockCreate).toHaveBeenLastCalledWith(expect.objectContaining({ model: 'gpt-5.4-mini', response_format: { type: 'json_object' }, reasoning_effort: 'low' }));

    mockCreate.mockRejectedValueOnce(error("Unsupported parameter: 'reasoning_effort'", { status: 400 }));
    mockCreate.mockResolvedValueOnce({ choices: [{ message: { content: '{"b":2}' } }] });
    expect((await callModel({ system: 's', user: 'u', model: 'gpt-5-nano' })).raw).toBe('{"b":2}');
    expect(mockCreate.mock.calls.at(-1)![0]).not.toHaveProperty('reasoning_effort');
    // Only what the model names goes: JSON mode stays when it is the effort that was refused, and the other way round.
    expect(mockCreate.mock.calls.at(-1)![0]).toHaveProperty('response_format');
    mockCreate.mockRejectedValueOnce(error("Invalid parameter: 'response_format' is not supported with this model", { status: 400 }));
    mockCreate.mockResolvedValueOnce({ choices: [{ message: { content: '{"c":3}' } }] });
    await callModel({ system: 's', user: 'u' });
    expect(mockCreate.mock.calls.at(-1)![0]).not.toHaveProperty('response_format');
    expect(mockCreate.mock.calls.at(-1)![0]).toMatchObject({ reasoning_effort: 'low' });
  });

  it('asks for the least effort by the name the model knows (January 1, 2027: gpt-5.4-mini refused „minimal“)', () => {
    expect(['gpt-5.4-mini', 'gpt-6-luna', 'gpt-6.1-terra'].map(model => wireEffort(model, 'minimal'))).toEqual(['none', 'none', 'none']);
    expect(['gpt-5', 'gpt-5-mini', 'o3'].map(model => wireEffort(model, 'minimal'))).toEqual(['minimal', 'minimal', 'minimal']);
    expect(wireEffort('gpt-6-luna', 'low')).toBe('low');
  });

  it('names a prompt cache key per task and logs the usage when a playtest asks for it (cost, December 4)', async () => {
    const usage = { prompt_tokens: 3000, prompt_tokens_details: { cached_tokens: 2048 }, completion_tokens: 200 };
    mockCreate.mockResolvedValueOnce({ choices: [{ message: { content: '{}' } }], usage });
    await callModel({ system: 's', user: 'u' });
    expect(mockCreate).toHaveBeenLastCalledWith(expect.objectContaining({ prompt_cache_key: 'model' }));

    const log = join(mkdtempSync(join(tmpdir(), 'usage-')), 'usage.jsonl');
    process.env.MODEL_USAGE_LOG = log;
    mockCreate.mockResolvedValueOnce({ choices: [{ message: { content: '{}' } }], usage });
    await callModel({ system: 's', user: 'u', task: 'gm-persons' });
    delete process.env.MODEL_USAGE_LOG;
    expect(mockCreate).toHaveBeenLastCalledWith(expect.objectContaining({ prompt_cache_key: 'gm-persons' }));
    expect(JSON.parse(readFileSync(log, 'utf8').trim())).toEqual({ task: 'gm-persons', model: 'gpt-5.4-mini', usage });
  });

  it('names every failure so the game can say what to fix', async () => {
    expect(classify(error('Incorrect API key', { status: 401 })).failure).toBe('auth');
    expect(classify(error('The model does not exist', { status: 404 })).failure).toBe('model');
    expect(classify(error('You exceeded your current quota', { status: 429, code: 'insufficient_quota' })).failure).toBe('quota');
    // A key's spend limit (December 23, 2026): the quota, never waited out and retried.
    const spent = error('429 Your API key has reached its configured spend limit. Update your limit at https://platform.openai.com/goto/api-keys/key_x.', { status: 429, code: 'api_key_spend_limit_exceeded', type: 'insufficient_quota' });
    expect(classify(spent).failure).toBe('quota');
    expect(rateLimitWait(spent)).toBeNull();
    expect(classify(error('Rate limit reached', { status: 429 })).failure).toBe('rate_limit');
    expect(classify(error('Request timed out.', { name: 'APIConnectionTimeoutError' })).failure).toBe('timeout');
    expect(classify(error('Connection error.', { name: 'APIConnectionError' })).failure).toBe('network');
    expect(classify(error('Something odd')).failure).toBe('unknown');
    delete process.env.OPENAI_API_KEY;
    await expect(callModel({ system: 's', user: 'u' })).rejects.toMatchObject({ failure: 'no_key' });
  });

  // Owner, October 15: "warum funktioniert meine ai verbindung nicht?" – the game said only "too many requests".
  const RPM = 'Rate limit reached for gpt-5.4-mini in organization org-AbC123 on requests per min (RPM): Limit 3, Used 3, Requested 1. Please try again in 20ms. Visit https://platform.openai.com/account/rate-limits to learn more. You can increase your rate limit by adding a payment method to your account at https://platform.openai.com/account/billing.';
  const TOO_LARGE = 'Request too large for gpt-5.4-mini in organization org-AbC123 on tokens per min (TPM): Limit 30000, Requested 45000. The input or output tokens must be reduced in order to run successfully.';
  const DAILY = 'Rate limit reached for gpt-5.4-mini in organization org-AbC123 on requests per day (RPD): Limit 200, Used 200, Requested 1. Please try again in 7m12s.';

  it('waits once for a per-minute limit as OpenAI asks, and does not wait where waiting cannot help', async () => {
    mockCreate.mockRejectedValueOnce(error(RPM, { status: 429, code: 'rate_limit_exceeded' }));
    mockCreate.mockResolvedValueOnce({ choices: [{ message: { content: '{"ok":true}' } }] });
    expect((await callModel({ system: 's', user: 'u' })).raw).toBe('{"ok":true}');
    expect(mockCreate).toHaveBeenCalledTimes(2);

    for (const message of [TOO_LARGE, DAILY]) {
      mockCreate.mockClear();
      mockCreate.mockRejectedValueOnce(error(message, { status: 429, code: 'rate_limit_exceeded' }));
      await expect(callModel({ system: 's', user: 'u' })).rejects.toMatchObject({ failure: 'rate_limit' });
      expect(mockCreate).toHaveBeenCalledTimes(1);
    }
    expect(rateLimitWait(error(RPM, { status: 429, headers: { get: (name: string) => (name === 'retry-after' ? '60' : null) } }))).toBeNull();
  });

  it('says which limit of the account was hit, without its identifiers', () => {
    const rpm = failureText('rate_limit', RPM);
    expect(rpm).toContain('3 Anfragen pro Minute');
    expect(rpm).toContain('Guthaben bei OpenAI');
    expect(rpm).not.toMatch(/org-|https?:/);
    expect(failureText('rate_limit', TOO_LARGE)).toContain('(45.000 Tokens) ist größer als das Limit deines OpenAI-Kontos (30.000 Tokens pro Minute) – Warten hilft nicht.');
    expect(failureText('rate_limit', DAILY)).toContain('200 Anfragen pro Tag. Wieder möglich in etwa 7 min.');
    expect(readRateLimit(DAILY).waitMs).toBe(432_000);
    expect(failureText('rate_limit')).toContain('Gleich noch einmal versuchen');
  });
});
