// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { callModel, classify, modelName, reasoningEffort } from './model';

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
    expect(modelName()).toBe('gpt-5-mini');
    process.env.GM_MODEL = 'gpt-4.1-mini';
    expect(modelName()).toBe('gpt-4.1-mini');
    expect(modelName('gpt-5')).toBe('gpt-5');
    expect(modelName('rm -rf /')).toBe('gpt-4.1-mini');
    expect(reasoningEffort('gpt-5-mini')).toBe('low');
    expect(reasoningEffort('gpt-4o')).toBeUndefined();
    process.env.GM_REASONING = 'minimal';
    expect(reasoningEffort('o3')).toBe('minimal');
  });

  it('asks for JSON with low reasoning effort, and asks again without optional parameters a model rejects', async () => {
    mockCreate.mockResolvedValueOnce({ choices: [{ message: { content: '{"a":1}' } }] });
    const answer = await callModel({ system: 's', user: 'u' });
    expect(answer).toMatchObject({ raw: '{"a":1}', model: 'gpt-5-mini' });
    expect(mockCreate).toHaveBeenLastCalledWith(expect.objectContaining({ model: 'gpt-5-mini', response_format: { type: 'json_object' }, reasoning_effort: 'low' }));

    mockCreate.mockRejectedValueOnce(error("Unsupported parameter: 'reasoning_effort'", { status: 400 }));
    mockCreate.mockResolvedValueOnce({ choices: [{ message: { content: '{"b":2}' } }] });
    expect((await callModel({ system: 's', user: 'u', model: 'gpt-5-nano' })).raw).toBe('{"b":2}');
    expect(mockCreate.mock.calls.at(-1)![0]).not.toHaveProperty('reasoning_effort');
  });

  it('names every failure so the game can say what to fix', async () => {
    expect(classify(error('Incorrect API key', { status: 401 })).failure).toBe('auth');
    expect(classify(error('The model does not exist', { status: 404 })).failure).toBe('model');
    expect(classify(error('You exceeded your current quota', { status: 429, code: 'insufficient_quota' })).failure).toBe('quota');
    expect(classify(error('Rate limit reached', { status: 429 })).failure).toBe('rate_limit');
    expect(classify(error('Request timed out.', { name: 'APIConnectionTimeoutError' })).failure).toBe('timeout');
    expect(classify(error('Connection error.', { name: 'APIConnectionError' })).failure).toBe('network');
    expect(classify(error('Something odd')).failure).toBe('unknown');
    delete process.env.OPENAI_API_KEY;
    await expect(callModel({ system: 's', user: 'u' })).rejects.toMatchObject({ failure: 'no_key' });
  });
});
